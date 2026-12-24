#!/usr/bin/env python3
"""Checks for the soundtrack, since a script cannot listen. Run mix.py first.

  python3 tools/audio/check.py [seg ...]          one row per slide (all 18 by default); '!' marks a failed requirement
  python3 tools/audio/check.py --pic s02 [...]    spectrogram with frame ruler: out/audio/pics/<seg>.png

Columns: len = samples against the contract; act / tail = BS.1770 LUFS of the two parts; TP = true peak dBTP;
A-/A+ = loudness of the 0.5 s before and after A (limit 1.5 dB apart; s04: 1 s, one knock on each side); last/first = dB RMS of the tail's last and first
100 ms; jump = sample step across the tail's seam / 99.9th percentile of the steps inside the tail;
end>next = loudness of the last 0.3 s of this tail against the first 0.3 s of the next slide (limit 2 dB; * = the two
windows hold a different number of knocks or drum taps, so the whole-beat windows of 1 s are compared instead);
mono = level lost when folded to mono; mid = share of the 1-4 kHz band in the slide's energy."""
import sys
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

from scipy import signal
from encode import tail_samples, timeline
from dsp import SR, lufs, true_peak_env, _KB1, _KA1, _KB2, _KA2
from cues import LEVELS

OUT = HERE.parent.parent / 'out' / 'audio'
BEATS = {'s04', 's10'}                       # tails with a knock or a drum tap: a 0.3 s window may or may not hold one


def read(sid):
    with wave.open(str(OUT / f'{sid}.wav')) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (SR, 2, 2)
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32767.0


def loud(y):
    k = signal.lfilter(_KB2, _KA2, signal.lfilter(_KB1, _KA1, y, axis=0), axis=0)
    return float(-0.691 + 10 * np.log10((k ** 2).sum(axis=1).mean() + 1e-12))


def rms(y):
    return float(10 * np.log10((y ** 2).mean() + 1e-12))


def row(sid, segs, order):
    seg = segs[sid]
    y = read(sid)
    na = seg['A'] * SR // 30
    want = na + tail_samples(seg['L'])
    a, t = y[:na], y[na:]
    bad = []
    if len(y) != want:
        bad.append('len')
    act, tl = lufs(a), lufs(t)
    want_a, want_t = LEVELS[sid]
    if abs(act - want_a) > 0.7:
        bad.append('act')
    if abs(tl - want_t) > 0.7:
        bad.append('tail')
    tp = 20 * np.log10(true_peak_env(y).max() + 1e-12)
    if tp > -1.5:
        bad.append('TP')
    half = SR if sid == 's04' else SR // 2          # s04: a knock every second, so a whole one on each side
    before, after = loud(y[na - half:na]), loud(y[na:na + half])
    if abs(before - after) > 1.5:
        bad.append('atA')
    m = SR // 10
    d = np.abs(np.diff(t, axis=0)).max(axis=1)
    typ = np.percentile(d, 99.9)
    jump = np.abs(t[0] - t[-1]).max()
    if jump > 1.5 * typ:
        bad.append('seam')
    nxt, star = '     -', ''
    k = order.index(sid)
    if k + 1 < len(order) and (OUT / f'{order[k + 1]}.wav').is_file():
        w = int(0.3 * SR)
        if sid in BEATS:
            w, star = SR, '*'
        e, s = loud(t[-w:]), loud(read(order[k + 1])[:w])
        nxt = f'{e:5.1f}>{s:5.1f}{star}'
        if abs(e - s) > 2:
            bad.append('join')
    mono = 10 * np.log10((y.mean(axis=1) ** 2).mean() / (y ** 2).mean())
    f, p = signal.welch(y.mean(axis=1), SR, nperseg=4096)
    mid = 10 * np.log10(p[(f >= 1000) & (f < 4000)].sum() / p.sum())
    return (f'{sid} {len(y):8d}{"" if len(y) == want else f"!={want}"} {act:6.1f} {tl:6.1f} {tp:6.2f} {before:6.1f}/{after:6.1f} '
            f'{rms(t[-m:]):6.1f}/{rms(t[:m]):6.1f} {jump / typ:5.2f}  {nxt:13s} {mono:5.1f} {mid:5.0f}  {"! " + ",".join(bad) if bad else "ok"}')


HEAD = 'seg  samples    act   tail     TP     A-/A+ LUFS     last/first dB  jump  end>next       mono   mid'


def picture(sid, segs):
    """Log-frequency spectrogram (40 Hz - 12 kHz) over the action plus 4 s of the tail, loudness curve below, ruler in FRAMES."""
    from PIL import Image, ImageDraw
    seg = segs[sid]
    y = read(sid).mean(axis=1)
    na = seg['A'] * SR // 30
    y = y[:na + 4 * SR]
    W, H, left, top = 1500, 520, 46, 18
    nper = 4096
    hop = max(64, len(y) // W)
    f, t, S = signal.spectrogram(y, SR, window='hann', nperseg=nper, noverlap=nper - hop, mode='magnitude')
    S = 20 * np.log10(S + 1e-9)
    fl = 40 * (12000 / 40) ** np.linspace(1, 0, H)
    img = np.stack([np.interp(fl, f, S[:, i]) for i in range(S.shape[1])], axis=1)
    img = np.clip((img - (img.max() - 75)) / 75, 0, 1)
    stops = np.array([[0, 0, 0], [60, 15, 110], [190, 50, 90], [250, 150, 30], [255, 250, 200]], float)
    rgb = np.stack([np.interp(img, np.linspace(0, 1, 5), stops[:, c]) for c in range(3)], axis=2).astype(np.uint8)
    im = Image.new('RGB', (left + W + 10, top + H + 130), (25, 25, 30))
    x0, x1 = left + int(W * t[0] * SR / len(y)), left + int(W * t[-1] * SR / len(y))
    im.paste(Image.fromarray(rgb).resize((x1 - x0, H), Image.BILINEAR), (x0, top))
    d = ImageDraw.Draw(im)
    d.text((left, 3), f'{sid}: action {seg["A"]} frames, then 4 s of tail; ruler in frames; white line = A; lower: loudness (100 ms), 40 dB range', fill=(255, 255, 255))
    for hz in (60, 100, 250, 500, 1000, 2000, 4000, 8000):
        yy = top + H * (1 - np.log(hz / 40) / np.log(300))
        d.text((6, yy - 5), f'{hz}', fill=(200, 200, 200))
        d.line((left - 5, yy, left, yy), fill=(200, 200, 200))
    frames = len(y) / SR * 30
    for fr in range(0, int(frames), 30 if frames < 400 else 50):
        x = left + W * fr / frames
        d.line((x, top + H, x, top + H + 6), fill=(220, 220, 220))
        d.text((x - 8, top + H + 8), str(fr), fill=(220, 220, 220))
    xa = left + W * na / len(y)
    d.line((xa, top, xa, top + H + 130), fill=(255, 255, 255))
    step = SR // 10
    lv = np.array([rms(y[i:i + step]) for i in range(0, len(y) - step, step // 2)])
    top2 = top + H + 24
    ref = lv.max()
    pts = [(left + W * (i * step // 2 + step // 2) / len(y), top2 + 100 * min(1, (ref - v) / 40)) for i, v in enumerate(lv)]
    d.line(pts, fill=(120, 210, 190), width=2)
    (OUT / 'pics').mkdir(exist_ok=True)
    path = OUT / 'pics' / f'{sid}.png'
    im.save(path)
    return path


def main():
    args = sys.argv[1:]
    tl = timeline()
    segs = {s['id']: s for s in tl['segments']}
    order = list(segs)
    if '--pic' in args:
        for sid in [a for a in args if a != '--pic']:
            print(picture(sid, segs))
        return
    print(HEAD)
    for sid in args or order:
        if (OUT / f'{sid}.wav').is_file():
            print(row(sid, segs, order), flush=True)
        else:
            print(f'{sid}  missing')


if __name__ == '__main__':
    main()
