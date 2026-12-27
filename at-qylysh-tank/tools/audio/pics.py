"""Pictures of sound, since a script cannot listen: waveform over a log-frequency spectrogram, with a frame ruler (PIL only)."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import signal

from dsp import SR

_STOPS = np.array([(0, 0, 0), (40, 10, 80), (140, 30, 100), (230, 90, 30), (255, 200, 40), (255, 255, 220)], float)


def _colour(v):
    u = np.clip(v, 0, 1) * (len(_STOPS) - 1)
    i = np.minimum(u.astype(int), len(_STOPS) - 2)
    f = (u - i)[..., None]
    return (_STOPS[i] * (1 - f) + _STOPS[i + 1] * f).astype(np.uint8)


def spectro(x, width, height, fmin=30.0, fmax=16000.0, nfft=2048, floor=-85.0):
    """Image (H, W, 3) of a mono signal; 0 dB = full-scale sine."""
    hop = max(1, len(x) // width)
    pad = np.pad(x, (nfft // 2, nfft))
    win = np.hanning(nfft)
    cols = np.clip((np.arange(width) * len(x) / width).astype(int), 0, len(x) - 1)
    sub = max(1, min(8, hop // (nfft // 2)))
    S = np.zeros((width, nfft // 2 + 1))
    for k in range(sub):
        fr = np.stack([pad[c + k * hop // sub:c + k * hop // sub + nfft] for c in cols]) * win
        S = np.maximum(S, np.abs(np.fft.rfft(fr, axis=1)) / (win.sum() / 2))
    freqs = np.geomspace(fmax, fmin, height)
    idx = freqs * nfft / SR
    lo = np.clip(idx.astype(int), 0, nfft // 2 - 1)
    f = idx - lo
    img = S[:, lo] * (1 - f) + S[:, lo + 1] * f
    db = 20 * np.log10(img.T + 1e-9)
    return _colour((db - floor) / (-floor - 8))


def picture(path, x, title, marks=(), width=1600, height=520, nfft=2048, t0=0.0, floor=-85.0):
    """x mono. marks = [(seconds, label)]."""
    wave_h, ruler = 130, 46
    img = Image.new('RGB', (width, wave_h + height + ruler), (16, 16, 20))
    d = ImageDraw.Draw(img)
    pk = np.abs(x).max() + 1e-12
    edges = (np.arange(width + 1) * len(x) / width).astype(int)
    for i in range(width):
        s = x[edges[i]:max(edges[i + 1], edges[i] + 1)]
        d.line([(i, wave_h / 2 - s.max() / pk * wave_h * 0.48), (i, wave_h / 2 - s.min() / pk * wave_h * 0.48)], fill=(150, 210, 255))
    img.paste(Image.fromarray(spectro(x, width, height, nfft=nfft, floor=floor)), (0, wave_h))
    d = ImageDraw.Draw(img)
    for f in (60, 100, 200, 400, 1000, 2000, 4000, 10000):
        y = wave_h + height * np.log(16000 / f) / np.log(16000 / 30)
        d.line([(0, y), (7, y)], fill=(255, 255, 255))
        d.text((10, y - 6), f'{f}', fill=(255, 255, 255))
    dur = len(x) / SR
    for k, (s, label) in enumerate(marks):
        px = (s - t0) / dur * width
        if 0 <= px < width:
            for y in range(wave_h, wave_h + height, 8):
                d.line([(px, y), (px, y + 3)], fill=(90, 255, 200))
            d.text((px + 1, wave_h + height + 2 + 11 * (k % 3)), label, fill=(180, 255, 220))
    step = 10 ** np.floor(np.log10(dur / 4))
    step *= 5 if dur / step > 30 else 2 if dur / step > 12 else 1
    for s in np.arange(np.ceil(t0 / step) * step, t0 + dur, step):
        px = (s - t0) / dur * width
        d.text((px, wave_h + height + 34), f'{s:g}s', fill=(200, 200, 200))
    d.text((60, 4), f'{title}   peak {20 * np.log10(pk):.1f} dBFS', fill=(255, 255, 255))
    img.save(path)
