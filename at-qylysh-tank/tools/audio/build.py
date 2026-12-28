#!/usr/bin/env python3
"""The soundtrack of the film: every sound is synthesised here; only the narrator is a recording (private, never leaves out/).

  python3 tools/audio/build.py              stems voice/music/fx/bed, mix.wav and mix.m4a in out/audio/
  python3 tools/audio/build.py --scene s05  one scene only: out/audio/s05_*.wav (uses the full mix's master gain)
"""
import json
import subprocess
import sys
import time
import wave

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d

from dsp import SR, db, sm, hp, lufs, limit_gain
from synth import fs
from core import ROOT, TL, TOTAL, BUSES, SEG, cues
import scenes_a
import scenes_b

OUT = ROOT / 'out' / 'audio'
SCENES = {f'{k}': getattr(scenes_a, k, None) or getattr(scenes_b, k) for k in SEG}

# scene level: (window in film frames, loudness of music + effects + bed there, LUFS, before ducking)
CAL = {
    's01': (0, 90, -17.6), 's02': (150, 235, -29.5), 's03': (352, 440, -25.0), 's04': (680, 800, -25.0),
    's05': (908, 1000, -22.0), 's06': (1196, 1244, -23.0), 's07': (cues('time_starts', 1300, 1500)[0], cues('time_starts', 1300, 1500)[0] + 13, -12.33), 's08': (1485, 1600, -30.0),
    's09': (1716, 1850, -25.0), 's10': (1866, 2000, -23.0), 's11': (2016, 2160, -26.0),
}
UNDER = 17.0                                    # LU between the narrator and everything else while he speaks
TARGET = -14.0                                  # the narrator before mastering
MIX = -14.35                                    # whole film: inside -14 +-0.5 and keeps the narrator nearer -14


def silent_span():
    """[first, last) sample of the real silence after the charge."""
    stop = cues('silence', 1400, 1500)[0]
    return fs(stop) + int(0.015 * SR), fs(1482)


def load_voice():
    sr, x = wavfile.read(ROOT / 'assets' / 'voice' / 'voice.wav')
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if x.ndim == 2:
        x = x.mean(axis=1)
    if sr != SR:
        g = np.gcd(SR, sr)
        x = signal.resample_poly(x, SR // g, sr // g)
    y = np.zeros(TOTAL)
    y[:min(TOTAL, len(x))] = x[:TOTAL]
    y = hp(y, 40.0, 2)
    st = np.stack([y, y], axis=1)
    return st * db(TARGET - lufs(st))


def render(sid):
    """One scene, baked and set to its level: (first sample, {bus: array})."""
    film = SCENES[sid]().bake()
    a, b, target = CAL[sid]
    i, j = film.at(a), film.at(b)
    total = sum(film.bus.values())
    g = db(target - lufs(total[i:j]))
    return fs(film.f0), {k: v * g for k, v in film.bus.items()}


def assemble(ids):
    bus = {k: np.zeros((TOTAL, 2)) for k in BUSES}
    for sid in ids:
        t = time.time()
        start, parts = render(sid)
        for k, x in parts.items():
            i, j = max(start, 0), min(start + len(x), TOTAL)
            bus[k][i:j] += x[i - start:j - start]
        print(f'{sid} {time.time() - t:5.1f} s', flush=True)
    a, b = silent_span()
    for k in bus:
        bus[k] = hp(bus[k], 24.0, 2)
        n = int(0.004 * SR)
        bus[k][a - n:a] *= np.linspace(1, 0, n)[:, None]
        bus[k][a:b] = 0
    return bus


def duck_curve(voice, rest):
    """Gain (dB) for everything that is not the narrator: one level per line, 80 ms down, 400 ms back."""
    t = np.arange(TOTAL) / SR
    g = np.zeros(TOTAL)
    lines = []
    for v in TL['voice']:
        i, j = int(v['a'] * SR), min(TOTAL, int(v['b'] * SR))
        lv, lr = lufs(voice[i:j]), lufs(rest[i:j])
        lines.append((v['a'], v['b'], lv, float(np.clip(lv - UNDER - lr, -26.0, 5.0))))
    for k, (a, b, lv, gdb) in enumerate(lines):
        up = sm(t, a - 0.10, a - 0.02)
        down = 1 - sm(t, b, b + 0.40)
        if k and a - lines[k - 1][1] < 0.6:                  # a breath between lines: go straight from one level to the next
            pa, pb, _, pg = lines[k - 1]
            m = (t >= pb) & (t < a)
            g[m] = pg + (gdb - pg) * sm(t[m], pb, a)
            up = (t >= a).astype(float)
        if k + 1 < len(lines) and lines[k + 1][0] - b < 0.6:
            down = (t < b).astype(float)
        w = up * down
        g = np.where(w > 0, g * (1 - w) + gdb * w, g)
    # and no single event may climb over him: a slow cap on the momentary level
    p = (signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], rest, axis=0) ** 2).sum(axis=1) * db(g) ** 2
    mom = -0.691 + 10 * np.log10(uniform_filter1d(p, int(0.4 * SR)) * 1.45 + 1e-12)
    over = np.zeros(TOTAL)
    for a, b, lv, _ in lines:
        m = (t >= a) & (t < b)
        over[m] = np.minimum(0.0, lv - 13.0 - mom[m])
    over = uniform_filter1d(minimum_filter1d(over[::480], 30), 40)
    return g + np.interp(np.arange(TOTAL), np.arange(len(over)) * 480, over), lines


# where nobody speaks, the music and effects come up (short-term LUFS of the finished film: at the gap's start -> end)
GAPS = [  # (first frame, last frame, level there, level at, level then, ramp up s, ramp down s)
    (674, 821, -20.0, None, None, 0.7, 0.6),             # the four counts
    (986, 1067, -19.3, None, None, 0.6, 0.6),            # the ring shuts, cloud
    (1165, 1260, -19.5, 1250, -16.5, 0.7, 0.5),          # the riders set off, sabres drawn: growing, about -18
    (1260, 1392, -24.0, None, None, 0.5, 0.1),           # time stands: still the quietest before the climax
    (1710, 1860, -21.0, None, None, 0.7, 0.3),           # the quote: bare and lonely
    (1860, 2027, -21.0, 1996, -18.0, 0.3, 0.8),          # legend, then truth
]


def gap_window(t, a, b, up, down):
    """0 outside [a, b] (film frames), 1 inside, raised-cosine ramps of `up` and `down` seconds; never over a word."""
    a, b = a / 30.0, b / 30.0
    for v in TL['voice']:
        if v['a'] - 0.6 < a < v['b'] + 0.05:
            a = v['b'] + 0.05                            # begin after the last word
        if v['a'] - 0.05 < b < v['b']:
            b = v['a'] - 0.05                            # be back before the first one
    return sm(t, a, a + up) * (1 - sm(t, b - down, b)), a, b


def lift_curve(rest, master_db):
    """Gain (dB) for the music and effects in the gaps: a slow leveller (2 s window, gap content only) towards GAPS."""
    step = 480
    k = signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621],
                       signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], rest, axis=0), axis=0)
    p = (k ** 2).sum(axis=1)[:TOTAL // step * step].reshape(-1, step).mean(axis=1)
    t = (np.arange(len(p)) + 0.5) * step / SR
    total, weight = np.zeros(len(p)), np.zeros(len(p))
    for a, b, lv0, at, lv1, up, down in GAPS:
        w, t0, t1 = gap_window(t, a, b, up, down)
        inside = ((t >= t0) & (t < t1)).astype(float)
        n = int(2.0 * SR / step)
        local = np.convolve(p * inside, np.ones(n), 'same') / np.maximum(np.convolve(inside, np.ones(n), 'same'), 1.0)
        level = -0.691 + 10 * np.log10(local + 1e-12)
        want = np.full(len(p), lv0) if at is None else lv0 + (lv1 - lv0) * np.clip((t - t0) / (at / 30.0 - t0), 0, 1)
        g = np.clip(want - master_db - level, 0.0, 18.0)
        g = uniform_filter1d(np.where(inside > 0, g, g[inside > 0][0]) if at is None else np.where(t < t0, g[inside > 0][0], np.where(t >= t1, g[inside > 0][-1], g)), int(0.8 * SR / step))
        total += w * g
        weight += w
    g = total / np.maximum(weight, 1.0)
    return np.interp(np.arange(TOTAL), (np.arange(len(p)) + 0.5) * step, g)


def edges(x):
    n, m = int(0.001 * SR), int(0.003 * SR)
    x[:n] *= np.linspace(0, 1, n)[:, None]
    x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x


def write_wav(path, x):
    """24-bit PCM."""
    v = np.round(np.clip(x, -1, 1) * 8388607).astype('<i4')
    raw = v.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(raw)


def master(total):
    """Gain so that the limited mix sits at TARGET."""
    g = db(MIX - lufs(total))
    for _ in range(6):
        lim = limit_gain(total * g, -1.8)
        got = lufs(total * g * lim[:, None])
        if abs(got - MIX) < 0.05:
            break
        g *= db(MIX - got)
    return g, lim


def main():
    t0 = time.time()
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[sys.argv.index('--scene') + 1] if '--scene' in sys.argv else None
    bus = assemble([only] if only else list(SEG))
    voice = load_voice()
    a, b = silent_span()
    voice[a:b] = 0
    if only:
        meta = OUT / 'master.json'
        g = json.loads(meta.read_text())['gain'] if meta.is_file() else 1.0
        i, j = fs(SEG[only][0]), min(TOTAL, fs(SEG[only][1]))
        rest = sum(bus.values())
        for k, x in list(bus.items()) + [('voice', voice), ('mix', rest + voice)]:
            y = x[i:j] * g
            write_wav(OUT / f'{only}_{k}.wav', y * limit_gain(y)[:, None] if k == 'mix' else y)
        print(f'out/audio/{only}_*.wav in {time.time() - t0:.0f} s (not ducked)')
        return
    duck, lines = duck_curve(voice, sum(bus.values()))
    for k in bus:
        bus[k] *= db(duck)[:, None]
    base = {k: x.copy() for k, x in bus.items()}
    g = 1.0
    for _ in range(3):                               # the lift depends on the master gain and moves it a little
        lift = db(lift_curve(sum(base.values()), 20 * np.log10(g)))[:, None]
        stems = dict(voice=voice, **{k: x * lift for k, x in base.items()})
        for x in stems.values():
            edges(x)
        total = sum(stems.values())
        g, lim = master(total)
    for k, x in stems.items():
        write_wav(OUT / f'{k}.wav', x * g * lim[:, None])
    mix = total * g * lim[:, None]
    write_wav(OUT / 'mix.wav', mix)
    np.save(OUT / 'duck.npy', duck[::480].astype(np.float32))
    (OUT / 'master.json').write_text(json.dumps({'gain': float(g), 'duck_db': [round(x[3], 1) for x in lines]}))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(OUT / 'mix.wav'), '-c:a', 'aac', '-b:a', '256k', str(OUT / 'mix.m4a')], check=True)
    print(f'master {20 * np.log10(g):+.1f} dB, duck per line {[round(x[3], 1) for x in lines]}, {time.time() - t0:.0f} s')


if __name__ == '__main__':
    main()
