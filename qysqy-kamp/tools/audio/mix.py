#!/usr/bin/env python3
# Soundtrack of «Кампқа қалай дайындаламыз?»: one wav per segment, all synthesised here (no samples, no downloads).
#
#   python3 tools/audio/mix.py [s01 s02 ...]        writes out/audio/<seg>.wav (48 kHz stereo 16 bit, segment + 1.6 s)
#   python3 tools/audio/check.py [s01 ...]          loudness, peaks, tail, onsets, notes, spectrograms
#
# All times come from src/timeline.json, read on every run. Seeds are fixed, so the output is deterministic.
# Parts: dsp.py (filters, rooms, meter, dynamics), instruments.py, music.py (theme and arrangements),
# effects.py (one function per cue name), clip.py (buses of one segment).
import json
import os
import sys
import time
import wave
from multiprocessing import Pool

for _v in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[_v] = '1'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np

import effects
import music
from clip import Clip, ROOM_NAMES
from dsp import SR, db, sm, lp, hp, bp, noise, rg, reverb, lufs, compress, limit, true_peak_env, fade

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'out', 'audio')
TARGET = -16.0
CEILING = -1.8           # true-peak ceiling of the limiter (the requirement is -1 dBTP)
MUSIC_PEAK = -14.0       # about 8 dB under the big effects (-5 to -9)


def timeline():
    with open(os.path.join(ROOT, 'src', 'timeline.json'), encoding='utf-8') as f:
        return json.load(f)


def build(seg_id, tl):
    """Arrange and place everything of one segment. Returns the clip with its buses filled."""
    seg = next(s for s in tl['segments'] if s['id'] == seg_id)
    c = Clip(seg, tl)
    score = music.compose(c)

    def run(name, frame, fn):
        c.cue = np.zeros((c.n, 2)) if name not in effects.BEDS else None
        fn()
        if c.cue is not None:
            c.cues.append((name, frame, c.cue[:, 0].astype(np.float32)))
        c.cue = None

    for e in c.sfx:
        if e['name'] not in effects.FX:
            print(f'WARNING {seg_id}: no effect for cue "{e["name"]}"', file=sys.stderr)
            continue
        run(e['name'], e['f'], lambda: effects.FX[e['name']](c, score, e))
    for k, d in enumerate(c.drops):
        run('drop:' + d['item'], d['f'], lambda: effects.drop(c, score, d, k))
        run('label:' + d['item'], d['f'] + 5, lambda: effects.label(c, d, k))

    if any(e['name'] == 'rewind' for e in c.sfx):
        add_rewind(c, tl)
    return c


def add_rewind(c, tl):
    """The previous segment's real sound, run backwards at about six times the speed, with tape flutter."""
    e = next(e for e in c.sfx if e['name'] == 'rewind')
    ids = [s['id'] for s in tl['segments']]
    src_id = ids[ids.index(c.id) - 1]
    src = premix(build(src_id, tl))
    t0, t1 = c.t(e['f']), c.t(e.get('f1', 36))
    n = int((t1 - t0) * SR)
    t = np.arange(n) / SR
    u = t / (t1 - t0)
    # the same curve as the picture (src/seg/s04.ts): s03 runs from its last frame, 223, back to 0; slow start, then faster and faster
    travel = u ** 1.4
    end = min(223 / c.fps, len(src) / SR)
    pos = end * (1 - travel) + 0.0030 * np.sin(2 * np.pi * 8.5 * t) + 0.0012 * np.sin(2 * np.pi * 23 * t)
    y = np.stack([np.interp(pos * SR, np.arange(len(src)), src[:, ch]) for ch in (0, 1)], axis=1)
    y = hp(lp(y, 6500, 3), 250)
    y *= (1 + 0.18 * np.sin(2 * np.pi * 13 * t))[:, None]
    y = fade(y, 0.008, 0.02)
    y *= db(-9) / np.abs(y).max()
    c.fx[int(t0 * SR):int(t0 * SR) + n] += y


def music_bus(c):
    m = c.music + reverb(c.msend, 'music')
    t = np.arange(c.n) / SR
    for a, b in c.gates:                                   # the music stops dead
        g = 1 - sm(t, a - 0.012, a) * (1 - sm(t, b - 0.004, b))
        m *= g[:, None]
    gain_db = np.zeros(c.n)
    for at, depth, length in c.ducks:
        g = -depth * sm(t, at - 0.02, at) * (1 - sm(t, at + 0.05, at + length))
        gain_db = np.minimum(gain_db, g)
    m *= db(gain_db)[:, None]
    peak = np.percentile(np.abs(m).max(axis=1), 99.95)
    return m * (db(MUSIC_PEAK) / peak if peak > 1e-6 else 1.0)


def fx_bus(c):
    f = c.fx.copy()
    for r in ROOM_NAMES:
        f += reverb(c.sends[r], r)
    return f


def premix(c):
    return music_bus(c) + fx_bus(c)


def end_fade(c):
    """Fade to true silence: the last 150 ms are zero."""
    t = np.arange(c.n) / SR
    a, b = c.dur - 1.25, c.dur - 0.15
    u = np.clip((t - a) / (b - a), 0, 1)
    return (np.cos(u * np.pi / 2) ** 2 * (u < 1))[:, None]


def master(c, y):
    y = hp(y, 55, 2)                                       # nothing boomy
    y = lp(y, 11500, 2)                                    # nothing harsh
    y = y - 0.25 * hp(y, 8500, 2)
    y *= db(TARGET - lufs(y))
    y = compress(y, thresh_db=-19, ratio=2.2)
    gain = db(TARGET - lufs(y))
    fadeout = end_fade(c)
    for _ in range(5):                                     # the limiter takes some loudness back: iterate
        out = limit(y * gain, CEILING) * fadeout
        err = TARGET - lufs(out)
        if abs(err) < 0.1:
            break
        gain *= db(err * 1.15)
    return out


def write(path, y):
    r = rg('dither', os.path.basename(path))
    d = (r.random(y.shape) - r.random(y.shape)) / 32768.0
    live = np.abs(y).max(axis=1, keepdims=True) > 0        # true zero stays zero
    pcm = np.clip(np.round((y + d * live) * 32767), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def render(seg_id):
    t0 = time.time()
    tl = timeline()
    c = build(seg_id, tl)
    y = master(c, premix(c))
    write(os.path.join(OUT, seg_id + '.wav'), y)
    tp = 20 * np.log10(true_peak_env(y).max() + 1e-12)
    return f'{seg_id}: {c.dur:6.2f} s   {lufs(y):6.2f} LUFS   {tp:6.2f} dBTP   ({time.time() - t0:.1f} s)'


if __name__ == '__main__':
    start = time.time()
    ids = sys.argv[1:] or [s['id'] for s in timeline()['segments']]
    os.makedirs(OUT, exist_ok=True)
    # longest first, so the four workers finish together
    frames = {s['id']: s['frames'] for s in timeline()['segments']}
    with Pool(min(4, len(ids))) as pool:
        lines = pool.map(render, sorted(ids, key=lambda i: -frames[i]), chunksize=1)
    print('\n'.join(sorted(lines)))
    print(f'total {time.time() - start:.1f} s')
