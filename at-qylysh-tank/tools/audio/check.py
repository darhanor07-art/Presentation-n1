#!/usr/bin/env python3
"""Checks of the soundtrack by numbers and pictures. Run build.py first.

  python3 tools/audio/check.py            all numbers, and out/audio/check.png
  python3 tools/audio/check.py --singles  pictures of single instruments and sounds: out/audio/single/*.png
"""
import subprocess
import sys
import wave

import numpy as np
from scipy import signal

from dsp import SR, lufs, true_peak_env, lp, hp, bp, _KB1, _KA1, _KB2, _KA2
from synth import fs
from core import ROOT, TL, TOTAL, SEG, cues
from pics import picture

OUT = ROOT / 'out' / 'audio'
STEMS = ('voice', 'music', 'fx', 'bed')

# main hits: cue, frames (None = every one), stem, detection band
HITS = [('shell', None, 'fx', ('lp', 200)), ('number', [444], 'fx', ('lp', 300)), ('rifle', None, 'fx', ('lp', 900)),
        ('emptycrate', None, 'fx', ('lp', 500)), ('sabre_on_hands', None, 'fx', ('bp', 80, 6000)), ('count', None, 'fx', ('hp', 1500)),
        ('ripple', None, 'fx', ('lp', 300)), ('snort', None, 'fx', ('hp', 1500)), ('ring_shut', None, 'fx', ('lp', 400)),
        ('stroke', None, 'fx', ('bp', 500, 4000)), ('draw', None, 'fx', ('hp', 7000)), ('heart', None, 'fx', ('lp', 250)),
        ('time_starts', None, 'fx', ('lp', 300)), ('flash_in_smoke', None, 'fx', ('lp', 200)), ('stirrup', None, 'fx', ('hp', 900)),
        ('brake', None, 'fx', ('lp', 500)), ('tankshot', None, 'fx', ('hp', 2500)), ('glass', None, 'fx', ('hp', 1500)), ('lights_out', None, 'fx', ('hp', 1500)), ('horseshoe', None, 'fx', ('bp', 600, 3000)),
        ('last_hoof', None, 'mix', ('lp', 3000))]


def read(name):
    with wave.open(str(OUT / f'{name}.wav')) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (SR, 2, 3)
        b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3)
    v = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16))
    return v.reshape(-1, 2) / 8388607.0


def kpow(y):
    k = signal.lfilter(_KB2, _KA2, signal.lfilter(_KB1, _KA1, y, axis=0), axis=0)
    return (k ** 2).sum(axis=1)


def lv(p):
    return float(-0.691 + 10 * np.log10(np.mean(p) + 1e-12))


def windows(p, a, b, sec):
    """Loudest window of `sec` seconds whose centre lies in [a, b) samples."""
    n = int(sec * SR)
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(max(0, a - n // 2), min(len(p) - n, b - n // 2), SR // 20)
    return float(-0.691 + 10 * np.log10((c[i + n] - c[i]).max() / n + 1e-12))


def onset(x, f, band):
    """Seconds between the cue frame and the first clear rise around it (envelope of the band over 1 ms)."""
    at = fs(f)
    lo, hi = at - fs(9), at + fs(8)
    s = x[max(lo, 0):hi].mean(axis=1) if x.ndim == 2 else x[max(lo, 0):hi]
    kind, args = band[0], band[1:]
    s = {'lp': lp, 'hp': hp, 'bp': bp}[kind](s, *args)
    n = int(0.001 * SR)
    env = np.array([np.abs(s[max(0, i - n):i + 1]).max() for i in range(0, len(s), 8)])
    k = lambda smp: max(0, (smp - max(lo, 0)) // 8)
    w0, w1 = k(at - fs(3)), k(at + fs(5))
    base = np.percentile(env[k(at - fs(6)):w0 + 1], 90) if w0 > k(at - fs(6)) else 0.0
    peak = env[w0:w1].max()
    if peak < base * 1.3:
        return None
    first = w0 + int(np.argmax(env[w0:w1] > base + 0.45 * (peak - base)))
    return (first * 8 + max(lo, 0) - at) / SR


def matched(x, f, template):
    """Lag (s) of the best match of the sound's own first 40 ms: for hits that ring over one another."""
    at = fs(f)
    t = template[:int(0.04 * SR)]
    s = x[at - fs(3):at + fs(3) + len(t)].mean(axis=1)
    c = np.abs(signal.correlate(s, t, mode='valid'))
    return (int(np.argmax(c)) - fs(3)) / SR


def clicks(x):
    """Samples whose second difference stands far out of the 20 ms around them AND is large."""
    out = []
    for ch in range(2):
        d = np.diff(x[:, ch], 2)
        n = int(0.02 * SR)
        c = np.concatenate([[0], np.cumsum(d ** 2)])
        rms = np.sqrt((c[n:] - c[:-n]) / n)
        rms = np.pad(rms, (n // 2, len(d) - len(rms) - n // 2), mode='edge')
        out += list(np.flatnonzero((np.abs(d) > 14 * rms) & (np.abs(d) > 0.08)))
    out.sort()
    merged = []
    for i in out:
        if not merged or i - merged[-1] > SR // 100:
            merged.append(i)
    return merged


def main():
    mix = read('mix')
    st = {k: read(k) for k in STEMS}
    rest = st['music'] + st['fx'] + st['bed']
    print(f'length {len(mix)} samples = {len(mix) / SR:.3f} s (film {TOTAL / SR:.3f} s)')
    for name in ('mix.wav', 'mix.m4a'):
        e = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / name), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        e = e[e.rindex('Summary'):].split()
        print(f"{name}: integrated {e[e.index('I:') + 1]} LUFS, true peak {e[e.index('Peak:') + 1]} dBTP (ffmpeg ebur128)")
    print(f'own meter: {lufs(mix):.2f} LUFS, TP {20 * np.log10(true_peak_env(mix).max()):.2f} dBTP')

    pm, pr = kpow(mix), kpow(rest)
    print('\nscene  F            loudness with voice | without | loudest 3 s with/without | loudest 0.4 s without | mono corr | mono loss dB')
    for sid, (a, b) in SEG.items():
        i, j = fs(a), min(fs(b), TOTAL)
        m = mix[i:j]
        corr = float(np.sum(m[:, 0] * m[:, 1]) / np.sqrt(np.sum(m[:, 0] ** 2) * np.sum(m[:, 1] ** 2) + 1e-20))
        mono = m.mean(axis=1)
        loss = 10 * np.log10((mono ** 2).mean() / ((m ** 2).mean() + 1e-20))
        print(f'{sid}  {a:4d}-{b:4d}  {lv(pm[i:j]):8.1f} {lv(pr[i:j]):10.1f} {windows(pm, i, j, 3.0):10.1f} {windows(pr, i, j, 3.0):7.1f} {windows(pr, i, j, 0.4):10.1f} {corr:14.2f} {loss:9.1f}')

    print('\nvoice line: narrator LUFS, everything else LUFS, distance LU (wanted 15-19)')
    for v in TL['voice']:
        i, j = int(v['a'] * SR), min(int(v['b'] * SR), TOTAL)
        a, b = lufs(st['voice'][i:j]), lufs(rest[i:j])
        print(f"  {v['id']}  {a:6.1f} {b:6.1f}  {a - b:5.1f}{'  !' if not 15 <= a - b <= 19 else ''}")

    print('\ntiming of main hits (onset in the stem minus cue, ms; one frame = 33.3 ms)')
    worst, bad = 0.0, []
    for name, only, stem, band in HITS:
        x = mix if stem == 'mix' else st[stem]
        res = []
        for f in (only or cues(name)):
            d = onset(x, f, band)
            res.append(f'{f}:' + ('??' if d is None else f'{d * 1000:+.0f}'))
            if d is None or abs(d) >= 1 / 30:
                bad.append(f'{name}@{f}')
            if d is not None:
                worst = max(worst, abs(d))
        print(f'  {name:15s} ' + '  '.join(res))
    print(f'  worst {worst * 1000:.0f} ms; outside one frame or not found: {bad or "none"}')

    pr_all = kpow(mix)
    t0 = cues('time_starts', 1300, 1500)[0]
    print('  loudest 0.4 s of the mix around: ' + '  '.join(f'{n} {windows(pr_all, fs(f), fs(f) + fs(6), 0.4):.1f}' for n, f in
          (('shell', cues('shell')[0]), ('time starts', t0), ('word 1', t0 + 6), ('word 2', t0 + 12), ('pass', cues('pass')[0]), ('ring shut', cues('ring_shut')[0]))))
    import foley as F
    lags = [(f, matched(st['fx'], f, F.draw(i))) for i, f in enumerate(cues('draw', 1190, 1244))]
    print('  draws again, by matched filter (their blades ring into the next one): ' + '  '.join(f'{f}:{d * 1000:+.1f}' for f, d in lags))

    a, b = fs(cues('silence', 1400, 1500)[0]) + int(0.016 * SR), fs(1482)
    pk = np.abs(mix[a:b]).max()
    print(f'\nsilence F {a * 30 / SR:.1f}-1482: peak {20 * np.log10(pk + 1e-12):.0f} dBFS ({(b - a) / SR:.3f} s)')
    tail = mix[fs(2166) + int(0.16 * SR):]
    print(f'after the last hoof (+160 ms to the end): peak {20 * np.log10(np.abs(tail).max() + 1e-12):.0f} dBFS; first sample {np.abs(mix[0]).max():.4f}, last {np.abs(mix[-1]).max():.4f}; first 20 ms peak {20 * np.log10(np.abs(mix[:960]).max()):.1f} dBFS')
    print('DC offset: ' + ', '.join(f'{k} {np.abs(x.mean(axis=0)).max():.1e}' for k, x in list(st.items()) + [('mix', mix)]))
    c = clicks(mix)
    print(f'click suspects in mix: {len(c)}' + (' at s ' + ', '.join(f'{i / SR:.3f}' for i in c[:25]) if c else ''))

    marks = [(c_['f'] / 30, c_['cue'][:9]) for c_ in TL['cues'] if c_['cue'] != 'heart']
    marks += [(a_ / 30, '|' + s) for s, (a_, _) in SEG.items()]
    picture(OUT / 'check.png', mix.mean(axis=1), 'mix (mono sum)', sorted(marks), width=2400, height=640, nfft=4096)
    half = TOTAL // 2
    for i, (p, q) in enumerate(((0, half), (half, TOTAL))):
        picture(OUT / f'check_rest{i + 1}.png', rest[p:q].mean(axis=1), 'without the narrator', sorted(marks), width=1900, height=560, nfft=4096, t0=p / SR)
    print('\nout/audio/check.png, check_rest1.png, check_rest2.png')


def singles():
    import hooves as H
    import tank as T
    import qobyz as Q
    import dombyra as D
    import foley as F
    import synth as S
    import ambience as A
    d = OUT / 'single'
    d.mkdir(parents=True, exist_ok=True)
    gallop = np.zeros(int(1.6 * SR))
    for i in range(3):
        for t, leg, var, w in H.stride_events('own', i, 0.004):
            y = H.hoof(leg, var) * w
            k = int(t * SR)
            gallop[k:k + len(y)] += y[:len(gallop) - k]
    q = Q.phrase([(0.0, 2.0, 50, 0.8), (2.0, 2.0, 50, 0.95)], 's02', vib=0.008, breath=1.25)
    qh = Q.phrase([(0.0, 2.5, 69, 0.85)], 'today', vib=0.010, breath=0.9)
    items = {
        'hoof': (np.pad(H.hoof(2, 1), (480, 960)), 256), 'gallop': (gallop, 1024), 'engine': (T.engine(2.0, 's01', 31), 4096),
        'engine_wave': (T.engine(0.5, 's01', 31), 512), 'tracks': (T.tracks(2.0, 's01'), 1024), 'qobyz_low': (q, 4096), 'qobyz_high': (qh, 4096),
        'dombyra_note': (D.pluck(62, 0, 2), 2048), 'dombyra_strum': (D.strum(69, 50, 1, 3), 2048),
        'shell': (np.concatenate([np.zeros(2400), F.shell_crack(1) * 0.8]), 512), 'blast': (F.shell_blast(1), 2048),
        'heart': (S.heartbeat(0), 2048), 'sabre_hands': (F.sabre_on_hands(1), 4096), 'draw': (F.draw(2), 1024),
        'rifle': (F.rifle(1), 1024), 'snort': (H.snort(5), 1024), 'breath': (H.gallop_breath(1), 1024), 'jingle': (H.jingle(3), 512),
        'sleigh': (F.sleigh_bell(0), 1024), 'snow': (F.snow_step(1), 512), 'stroke': (F.stroke(0), 1024), 'lark': (F.lark(2.0, 1), 1024),
        'ripple': (F.ripple_pulse(0), 2048), 'brake': (F.brake(1), 1024), 'motor': (A.motor(1.0, lambda t: 20 + 0 * t, 'car'), 2048),
        'ice': (F.ice_crack(1), 512), 'old_iron': (F.old_iron('shoe', 760), 1024), 'roar': (F.roar_far(1.3, 'cry'), 2048),
        'feet': (H.feet_shuffle(2.0, 'column', 110), 1024), 'walk': (H.walk_step(1, 1), 512), 'slurp': (F.slurp(0.6, 0), 1024),
    }
    for name, (y, nfft) in items.items():
        picture(d / f'{name}.png', np.asarray(y, float), name, width=900, height=380, nfft=nfft, floor=-80)
    print(f'{len(items)} pictures in {d}')


if __name__ == '__main__':
    singles() if '--singles' in sys.argv else main()
