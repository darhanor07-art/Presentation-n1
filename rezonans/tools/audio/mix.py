#!/usr/bin/env python3
"""Soundtrack of «Понемногу. Каждый день.»: one wav per slide, all synthesised here (no samples, no downloads).

  python3 tools/audio/mix.py all | s01 s02 ...     writes out/audio/<seg>.wav: the ACTION (A/30 s) then ONE period of the TAIL
  python3 tools/audio/check.py [seg ...] [--pic s02]
(s00, the logo film, gets its sound from tools/intro.py.)

cues.py: every frame number and level.  beds.py: the looping layers.  synth.py, instruments.py, music.py: sounds.
slides.py: what each slide is made of.  Everything is seeded, so the output is the same on every run."""
import os
import sys
import time
import wave
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

for _v in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[_v] = '1'
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

import numpy as np

from encode import tail_samples, timeline
from intro import FLIGHT, way
from dsp import SR, db, sm, lp, hp, cfilt, peak_eq, lufs, limit, true_peak_env, rg
from cues import LEVELS, JOIN
from synth import fs
import beds
import slides

OUT = HERE.parent.parent / 'out' / 'audio'
CEILING = -1.9                      # limiter ceiling; the requirement is -1.5 dBTP
THIN_NOT = {'s02'}                  # elsewhere the 1-4 kHz band is kept thin for the speaker


@lru_cache(maxsize=None)
def seg_info(sid):
    return next(s for s in timeline()['segments'] if s['id'] == sid)


def ids():
    return [s['id'] for s in timeline()['segments'] if s['set'] != 'logo']     # the logo film brings its own sound (intro.py)


def thin(x):
    return peak_eq(x, 2200, 0.8, -4.0)


def envelope(curve, n):
    f = np.arange(n) * 30 / SR
    return np.interp(f, [p[0] for p in curve], [p[1] for p in curve])


def shape_bed(sid, x):
    """Filters of a whole bed, applied round the loop."""
    sc = slides.SCENES[sid]
    x = cfilt(lambda v: hp(v, 35, 2), x)
    if 'lp' in sc:
        x = cfilt(lambda v: lp(v, sc['lp'], 2), x)
    if sid not in THIN_NOT:
        x = cfilt(thin, x)
    return x


@lru_cache(maxsize=None)
def tail_bed(sid):
    """(one period of the slide's tail, the gain that brought it to its level)."""
    n = tail_samples(seg_info(sid)['L'])
    x = np.zeros((n, 2))
    for l in slides.SCENES[sid]['layers']:
        if l['tail']:
            x += beds.layer(l['name'], n) * db(l['g'])
    x = shape_bed(sid, x)
    k = db(LEVELS[sid][1] - lufs(x))
    x = x * k
    x.setflags(write=False)
    return x, k


def action_bed(sid, na):
    """(the slide's own bed run backwards from A with its level curves, the hump envelope in dB)."""
    n = tail_samples(seg_info(sid)['L'])
    x = np.zeros((na, 2))
    idx = (np.arange(na) - na) % n
    groups = {}
    for l in slides.SCENES[sid]['layers']:
        env = l['env']
        if env is None:
            assert l['tail'], l
        else:
            assert abs(env[-1][1] - (1.0 if l['tail'] else 0.0)) < 1e-9 and env[-1][0] <= seg_info(sid)['A'] - 6, (sid, l)
        groups.setdefault(tuple(env) if env else None, []).append(l)
    for env, ls in groups.items():
        sub = np.zeros((n, 2))
        for l in ls:
            sub += np.roll(beds.layer(l['name'], n), fs(l['shift']), axis=0) * db(l['g'])
        sub = shape_bed(sid, sub)[idx]
        x += sub if env is None else sub * envelope(list(env), na)[:, None]
    x *= tail_bed(sid)[1]
    hump = envelope(slides.HUMP[sid], na) if sid in slides.HUMP else np.zeros(na)
    return x, hump


def joined(sid, own, na):
    order = ids()
    k = order.index(sid)
    if k == 0:
        return own * sm(np.arange(na) / SR, 0, 0.4)[:, None]
    prev = tail_bed(order[k - 1])[0]
    a, b = JOIN[sid]
    u = sm(np.arange(na) * 30 / SR, a, b)
    old = prev[np.arange(na) % len(prev)]
    w0, w1 = np.cos(u * np.pi / 2), np.sin(u * np.pi / 2)
    span = slice(fs(a), fs(b))                          # two gardens share their rhythm: do not let the cross-fade add up
    p, q = old[span], own[span]
    rho = max(0.0, float(np.sum(p * q) / np.sqrt(np.sum(p * p) * np.sum(q * q) + 1e-20)))
    norm = np.sqrt(1 + 2 * rho * w0 * w1)
    return (old * w0[:, None] + own * w1[:, None]) / norm[:, None]


def events(sid, na):
    """(the sounds the level solver may scale, the sounds at a fixed level, the list of hard events for check.py)."""
    s = slides.Shot(sid, na)
    s.die = None
    slides.SHOTS[sid](s)
    a = seg_info(sid)['A']
    f = np.arange(na) * 30 / SR
    out = {}
    for cls in (None, 'keep', 'fixed'):
        y = s.render(cls)
        y = hp(y, 40, 2)
        y = lp(y, 7500 if cls != 'fixed' else 11000, 2)
        if sid not in THIN_NOT:
            y = peak_eq(y, 2400, 0.8, -3.0)
        if cls is None and s.die:                          # a sound that must be gone before the action ends
            y *= np.cos(sm(f, *s.die) * np.pi / 2)[:, None] ** 2 if sid != 's15' else (1 - sm(f, *s.die))[:, None]
        y *= np.cos(sm(f, *((a - 24, a - 4) if cls is None else (a - 8, a - 2))) * np.pi / 2)[:, None] ** 2
        out[cls] = y
    return out[None] + 0, out['keep'], out['fixed'], s.log


def window(y):
    """s01 starts with the flight through the logo: the storm is heard dull, and opens as the lens passes the window."""
    n = FLIGHT * 1600
    dull = y[:n + SR]                                      # a second more, for the backward pass to settle
    dull = lp(lp(dull, 420)[::-1], 420)[::-1][:n]
    u = np.minimum(way(np.arange(n) / 1600) / 0.92, 1)[:, None]
    y[:n] = dull + u * (y[:n] - dull)
    return y


def build(sid):
    seg = seg_info(sid)
    na = seg['A'] * SR // 30
    tail = np.array(tail_bed(sid)[0])
    own, hump = action_bed(sid, na)
    ev, keep, fixed, _ = events(sid, na)
    ev = ev + keep
    target = LEVELS[sid][0]
    info = {}
    duck = envelope(slides.DUCK[sid], na) if sid in slides.DUCK else np.ones(na)
    bed_at = lambda h: joined(sid, own * db(hump * h)[:, None], na) * duck[:, None] + fixed
    if sid == 's01':                                       # here the storm itself is the action: solve its rise
        lo, hi = 0.0, 2.5
        for _ in range(14):
            h = (lo + hi) / 2
            lo, hi = (h, hi) if lufs(bed_at(h) + ev) < target else (lo, h)
        action, info['hump'], info['gain'] = bed_at(h) + ev, h, 0.0
    else:
        bed = bed_at(1.0)
        lo, hi = -30.0, 24.0
        for _ in range(16):
            g = (lo + hi) / 2
            lo, hi = (g, hi) if lufs(bed + ev * db(g)) < target else (lo, g)
        for _ in range(8):                                 # the limiter takes a little loudness back
            action = bed + ev * db(g)
            out = limit(np.concatenate([action, tail[:SR]]), CEILING)[:na]
            err = target - lufs(out)
            if err < 0.15:
                break
            g += err
        info['gain'] = g
        info['bed'] = lufs(bed)
    y = np.concatenate([action, tail, tail[:SR]])
    y = limit(y, CEILING)[:na + len(tail)]
    if sid == 's01':
        y = window(y)
    return y, na, info


def write(path, y, key):
    r = rg('dither', key)
    d = (r.random(y.shape) - r.random(y.shape)) / 32768.0
    pcm = np.clip(np.round((y + d) * 32767), -32768, 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def render(sid):
    t0 = time.time()
    y, na, info = build(sid)
    write(OUT / f'{sid}.wav', y, sid)
    seg = seg_info(sid)
    assert len(y) == seg['A'] * 1600 + tail_samples(seg['L']), sid
    tp = 20 * np.log10(true_peak_env(y).max() + 1e-12)
    note = ' '.join(f'{k} {v:+.1f}' for k, v in info.items())
    return (f'{sid}: {len(y)} samples  action {lufs(y[:na]):6.2f}  tail {lufs(y[na:]):6.2f} LUFS  TP {tp:5.2f}   [{note}]  ({time.time() - t0:.1f} s)')


if __name__ == '__main__':
    start = time.time()
    args = sys.argv[1:]
    want = ids() if not args or 'all' in args else args
    unknown = [a for a in want if a not in ids()]
    if unknown:
        sys.exit(f'unknown segment(s): {unknown}')
    OUT.mkdir(parents=True, exist_ok=True)
    if len(want) == 1:
        print(render(want[0]))
    else:
        with Pool(2) as pool:
            for line in pool.imap(render, want):
                print(line, flush=True)
    print(f'total {time.time() - start:.1f} s')
