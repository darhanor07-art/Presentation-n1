"""Small DSP toolbox (copied from the sister film rezonans, limiter split into gain curve and apply): filters, envelopes, noise, reverbs, loudness meter, compressor, limiter. numpy/scipy only."""
import zlib
from functools import lru_cache

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 48000


def rg(*key):
    """Deterministic generator per component."""
    return np.random.default_rng(zlib.crc32('|'.join(str(k) for k in key).encode()))


def db(x):
    return 10.0 ** (x / 20.0)


def tn(dur):
    return np.arange(int(round(dur * SR))) / SR


def ex(t, tau):
    return np.exp(-t / tau)


def sm(x, a, b):
    u = np.clip((x - a) / (b - a), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def mtof(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


@lru_cache(maxsize=256)
def _butter(order, fc, kind):
    return signal.butter(order, fc, kind, fs=SR, output='sos')


def lp(x, fc, order=2):
    return signal.sosfilt(_butter(order, float(fc), 'lowpass'), x, axis=0)


def hp(x, fc, order=2):
    return signal.sosfilt(_butter(order, float(fc), 'highpass'), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_butter(order, (float(lo), float(hi)), 'bandpass'), x, axis=0)


def peak_eq(x, f0, q, gain_db):
    """RBJ peaking filter."""
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * f0 / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    den = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return signal.lfilter(b, den, x, axis=0)


def noise(n, *key):
    return rg(*key).standard_normal(int(n))


def norm_pk(x):
    return x / (np.max(np.abs(x)) + 1e-20)


def mixp(*parts):
    """Sum mono arrays of different length. A part may be (offset_seconds, array)."""
    items = [(int(round(p[0] * SR)), p[1]) if isinstance(p, tuple) else (0, p) for p in parts]
    out = np.zeros(max(o + len(a) for o, a in items))
    for o, a in items:
        out[o:o + len(a)] += a
    return out


def fade(y, a=0.002, b=0.008):
    y = np.array(y, np.float64)
    na, nb = min(int(a * SR), len(y)), min(int(b * SR), len(y))
    if na:
        y[:na] *= np.linspace(0, 1, na) if y.ndim == 1 else np.linspace(0, 1, na)[:, None]
    if nb:
        y[-nb:] *= np.linspace(1, 0, nb) if y.ndim == 1 else np.linspace(1, 0, nb)[:, None]
    return y


def env_ad(n, attack, tau):
    """Attack ramp (raised cosine) then exponential decay."""
    t = np.arange(n) / SR
    e = np.exp(-np.maximum(t - attack, 0) / tau)
    na = min(n, int(attack * SR))
    if na:
        e[:na] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    return e


def modes(dur, freqs, amps, taus, attack=0.0008, phase_key=None):
    """Modal synthesis: sum of exponentially decaying sines."""
    t = tn(dur)
    y = np.zeros(len(t))
    ph = rg('mode', phase_key or freqs[0]).uniform(0, 0.6, len(freqs))
    for f, a, tau, p in zip(freqs, amps, taus, ph):
        if f < SR * 0.45:
            y += a * np.sin(2 * np.pi * f * t + p) * np.exp(-t / tau)
    na = int(attack * SR)
    if na:
        y[:na] *= np.linspace(0, 1, na)
    return fade(y, 0, min(0.01, dur / 4))


def burst(dur, lo, hi, tau, key, attack=0.0008, order=2):
    """Filtered noise burst."""
    n = int(dur * SR)
    y = bp(noise(n, 'burst', key, lo, hi), lo, hi, order) * env_ad(n, attack, tau)
    return fade(y, 0, min(0.006, dur / 4))


def tv_noise(dur, fc_of_t, q, key, block=256):
    """Noise through a time-varying band-pass (state carried between blocks)."""
    n = int(dur * SR)
    x = noise(n, 'tv', key)
    out = np.zeros(n)
    z = np.zeros(2)
    for i in range(0, n, block):
        f = float(np.clip(fc_of_t(i / SR), 40, 16000))
        w = 2 * np.pi * f / SR
        al = np.sin(w) / (2 * q)
        b = np.array([al, 0, -al]) / (1 + al)
        a = np.array([1, -2 * np.cos(w) / (1 + al), (1 - al) / (1 + al)])
        out[i:i + block], z = signal.lfilter(b, a, x[i:i + block], zi=z)
    return out * np.sqrt(q)


def resample_curve(y, pos):
    """Read y at fractional sample positions (linear interpolation)."""
    return np.interp(pos, np.arange(len(y)), y)


# ------------------------------------------------------------------ rooms
ROOMS = {
    #        rt60  predelay  lowpass  highpass  early reflections (ms, gain)          wet gain
    'dry':   (0.28, 0.004, 5000, 200, [(7, .5), (13, .35), (19, .25)], 0.5),
    'open':  (0.90, 0.030, 2600, 180, [(63, .3), (117, .18), (190, .1)], 0.5),
    'warm':  (0.80, 0.010, 3600, 150, [(11, .55), (17, .45), (29, .3)], 0.7),
    'far':   (2.20, 0.040, 2000, 120, [(90, .4), (170, .3), (260, .2)], 0.9),
    'music': (1.60, 0.018, 4200, 180, [(17, .4), (31, .3), (43, .2)], 1.0),
    'wide':  (2.80, 0.030, 4500, 150, [(37, .4), (71, .3), (113, .2)], 1.0),
}


@lru_cache(maxsize=16)
def room_ir(name):
    rt, pre, flp, fhp, early, _ = ROOMS[name]
    n = int((rt + pre) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch in range(2):
        tail = noise(n, 'ir', name, ch) * np.exp(-6.9 * t / rt) * sm(t, pre, pre + 0.012)
        tail = lp(hp(tail, fhp), flp, 1)
        tail /= np.sqrt(np.sum(tail ** 2)) + 1e-12
        for i, (ms, g) in enumerate(early):
            k = int((ms + ch * 1.3 * (i % 3)) / 1000 * SR)
            if k < n:
                tail[k] += g * 0.35 * (-1) ** (i + ch * (i % 2))
        out[:, ch] = tail
    return out


def reverb(stereo, name, circular=False):
    """Wet signal of a stereo send, same length. circular: the send is one period of a loop, so the room rings round the seam."""
    if not np.any(stereo):
        return np.zeros_like(stereo)
    ir = room_ir(name)
    mono = stereo.mean(axis=1)
    n = len(mono)
    out = np.zeros_like(stereo)
    for ch in range(2):
        src = 0.7 * mono + 0.3 * stereo[:, ch]
        if circular:
            h = np.zeros(n)
            np.add.at(h, np.arange(len(ir)) % n, ir[:, ch])
            out[:, ch] = np.fft.irfft(np.fft.rfft(src) * np.fft.rfft(h), n)
        else:
            out[:, ch] = signal.fftconvolve(src, ir[:, ch])[:n]
    return out * ROOMS[name][5]


def cfilt(fn, x):
    """Run a causal filter over a periodic signal: two rounds, keep the second."""
    return fn(np.concatenate([x, x]))[len(x):]


# ------------------------------------------------------------------ loudness (BS.1770) and dynamics
_KB1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
_KA1 = [1.0, -1.69065929318241, 0.73248077421585]
_KB2 = [1.0, -2.0, 1.0]
_KA2 = [1.0, -1.99004745483398, 0.99007225036621]


def lufs(y):
    """Gated integrated loudness of a stereo array."""
    k = signal.lfilter(_KB2, _KA2, signal.lfilter(_KB1, _KA1, y, axis=0), axis=0)
    p = (k ** 2).sum(axis=1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    win, hop = int(0.4 * SR), int(0.1 * SR)
    idx = np.arange(0, len(p) - win + 1, hop)
    ms = (c[idx + win] - c[idx]) / win
    lv = -0.691 + 10 * np.log10(np.maximum(ms, 1e-12))
    g = lv > -70
    if not g.any():
        return -99.0
    rel = -0.691 + 10 * np.log10(ms[g].mean()) - 10
    g &= lv > rel
    return float(-0.691 + 10 * np.log10(ms[g].mean()))


def true_peak_env(y):
    """Per-sample true-peak magnitude (4x oversampled), max over channels."""
    up = signal.resample_poly(y, 4, 1, axis=0)
    a = np.abs(up).max(axis=1)
    return a[:len(y) * 4].reshape(-1, 4).max(axis=1)


def compress(y, thresh_db=-20.0, ratio=2.2, attack=0.010, release=0.180):
    """Bus compressor: RMS detector in 1 ms blocks, linked stereo."""
    b = SR // 1000
    n = len(y)
    pad = (-n) % b
    p = np.pad((y ** 2).mean(axis=1), (0, pad)).reshape(-1, b).mean(axis=1)
    p = uniform_filter1d(p, 8)
    lv = 10 * np.log10(p + 1e-12)
    want = np.minimum(0.0, (thresh_db - lv) * (1 - 1 / ratio))
    ka, kr = np.exp(-1e-3 / attack), np.exp(-1e-3 / release)
    g = np.empty_like(want)
    cur = 0.0
    for i, w in enumerate(want):
        k = ka if w < cur else kr
        cur = w + (cur - w) * k
        g[i] = cur
    gs = np.interp(np.arange(n), np.arange(len(g)) * b + b / 2, g)
    return y * db(gs)[:, None]


def limit_gain(y, ceiling_db=-1.8, look=0.004, release=0.080):
    """Gain curve of a look-ahead true-peak limiter."""
    c = db(ceiling_db)
    pk = true_peak_env(y)
    need = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    w = int(look * SR)
    held = -maximum_filter1d(-need, size=2 * w + 1)          # minimum over the look-ahead window
    k = np.exp(-1.0 / (release * SR))
    g = np.empty_like(held)
    cur = 1.0
    for i, h in enumerate(held.tolist()):
        cur = h if h < cur else h + (cur - h) * k
        g[i] = cur
    g = uniform_filter1d(g, w)
    return np.minimum(g, need)


def limit(y, ceiling_db=-1.8):
    return y * limit_gain(y, ceiling_db)[:, None]
