"""Basic one-off sound makers (subset of rezonans/synth.py). Mono arrays; place() puts them into stereo buffers."""
from functools import lru_cache

import numpy as np
from dsp import (SR, tn, ex, sm, lp, hp, bp, noise, rg, mixp, fade, env_ad, modes, burst, tv_noise, norm_pk)

FPS = 30


def fs(f):
    """frame -> sample"""
    return int(round(f * SR / FPS))


def pan2(pan):
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.stack([np.cos(a), np.sin(a)], axis=-1) * np.sqrt(2)


def place(buf, y, at, gain=1.0, pan=0.0, wrap=False):
    """Add a mono (or stereo) sound into a stereo buffer at sample `at`. wrap: the buffer is one period of a loop."""
    st = y * gain if y.ndim == 2 else y[:, None] * pan2(pan) * gain
    n = len(buf)
    if wrap:
        at %= n
        i = 0
        while i < len(st):
            k = min(len(st) - i, n - at)
            buf[at:at + k] += st[i:i + k]
            i += k
            at = 0
    else:
        if at < 0:
            st, at = st[-at:], 0
        k = min(len(st), n - at)
        if k > 0:
            buf[at:at + k] += st[:k]


def unit(y):
    y = norm_pk(y)
    y.setflags(write=False)
    return y


def osc(freq):
    """Sine whose frequency follows the array `freq` (Hz)."""
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def shaped(n, pts, key):
    """Noise with a drawn spectrum: pts = [(Hz, dB), ...], straight lines on a log frequency axis. Exactly periodic with n."""
    f = np.fft.rfftfreq(n, 1 / SR)
    fp, dp = zip(*pts)
    mag = 10 ** (np.interp(np.log(np.maximum(f, 1)), np.log(fp), dp) / 20)
    mag[f < fp[0]] = 0
    mag[f > fp[-1]] = 0
    ph = rg('shaped', *(key if isinstance(key, tuple) else (key,))).uniform(0, 2 * np.pi, len(f))
    y = np.fft.irfft(mag * np.exp(1j * ph), n)
    return y / (np.sqrt(np.mean(y ** 2)) + 1e-12)


def life(n, key, rate=0.3, depth_db=4.0):
    """Slow irregular gain (in linear units) that is periodic with n: a handful of whole cycles around `rate` Hz."""
    r = rg('life', *(key if isinstance(key, tuple) else (key,)))
    dur = n / SR
    t = np.arange(n) / n
    base = max(1, int(round(rate * dur)))
    y = np.zeros(n)
    for k, a in ((max(1, base // 3), 0.6), (base, 1.0), (int(base * 1.7) + 1, 0.6), (int(base * 3.1) + 2, 0.35)):
        y += a * np.sin(2 * np.pi * k * t + r.uniform(0, 2 * np.pi))
    return 10 ** (y / 2.55 * depth_db / 20)


def thump(f0, tau, key, hi=600, ng=0.5):
    """Soft low impact: falling low mode with harmonics (so a small speaker still carries it) and a muffled slap."""
    t = tn(tau * 6)
    f = f0 * (1 + 0.6 * np.exp(-t / 0.015))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / tau) + 0.6 * np.sin(2 * ph) * np.exp(-t / (tau * 0.6)) + 0.3 * np.sin(3 * ph) * np.exp(-t / (tau * 0.35))
    y[:48] *= np.linspace(0, 1, 48)
    return unit(mixp(y, burst(tau * 2.5, 100, hi, tau * 0.4, ('thump', key)) * ng))


def drum_low(f0=62.0, tau=0.5, key=0):
    """A big deep drum: skin modes with a pitch drop."""
    t = tn(tau * 5)
    ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.3 * np.exp(-t / 0.05))) / SR
    y = sum(a * np.sin(m * ph + m) * np.exp(-t / (tau * d)) for m, a, d in ((1, 1, 1), (1.59, .6, .6), (2.14, .45, .45), (2.65, .3, .3), (3.6, .15, .2)))
    y[:96] *= np.linspace(0, 1, 96)
    return unit(mixp(y, burst(0.25, 90, 900, 0.035, ('skin', key)) * 0.5))


def wood_knock(key=0, f=330.0):
    return unit(mixp(modes(0.22, [f, f * 2.31, f * 3.9], [1, .45, .18], [.045, .024, .012], attack=0.0015, phase_key=('knock', key)),
                     thump(f / 2.6, 0.035, ('kn', key), 900) * 0.5, burst(0.02, 900, 2600, 0.003, ('knk', key)) * 0.15))


def creak(dur, r0, r1, res, key, rough=0.25, tone=0.0):
    """Stick and slip: a train of little jerks whose rate slides from r0 to r1 per second, ringing in the body's resonances.
    res = [(Hz, ring s, gain)]. The sliding pulse rate is what the ear hears as the creak's pitch."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    r = rg('creak', key)
    bend = np.sin(np.pi * u) * r.uniform(-0.12, 0.2)
    rate = (r0 * (r1 / r0) ** u) * (1 + bend)
    ph = np.cumsum(rate) / SR
    idx = np.flatnonzero(np.diff(np.floor(ph)) > 0)
    exc = np.zeros(n)
    idx = np.clip(idx + (r.standard_normal(len(idx)) * rough * 0.12 * SR / rate[idx]).astype(int), 0, n - 1)
    exc[idx] = r.uniform(1 - rough, 1.0, len(idx))
    env = np.sin(np.pi * np.clip(u, 0, 1)) ** 0.8
    exc *= env
    y = np.zeros(n)
    for f, ring, g in res:
        h = modes(ring * 5, [f], [1.0], [ring], phase_key=('cr', key, f))
        y += g * _conv(exc, h, n)
    if tone:
        y = y / (np.abs(y).max() + 1e-9) + tone * (osc(rate * 4) + 0.5 * osc(rate * 6)) * env * 0.5
    return unit(fade(y, 0.02, 0.06))


def _conv(x, h, n):
    from scipy.signal import fftconvolve
    return fftconvolve(x, h)[:n]


def place_mono(buf, y, at):
    k = min(len(y), len(buf) - at)
    if k > 0:
        buf[at:at + k] += y[:k]


@lru_cache(maxsize=600)
def _bubble(f, up, tau):
    t = tn(tau * 6)
    y = osc(f * (1 + up * sm(t, 0, tau * 4))) * ex(t, tau)
    return unit(fade(y, 0.0015, 0.004))


def bubble(f, key):
    """One drop or bubble in water: a short sine that chirps upward (Minnaert)."""
    r = rg('bubble', key)
    return _bubble(round(float(f), -1), round(float(r.uniform(0.15, 0.6)), 1), round(float(r.uniform(0.008, 0.028)), 3))


def swish(dur, f0, f1, q, key, peak_at=0.5):
    y = tv_noise(dur, lambda s: f0 * (f1 / f0) ** (s / dur), q, key)
    t = tn(dur)[:len(y)] / dur
    env = np.where(t < peak_at, (t / peak_at) ** 2, ((1 - t) / (1 - peak_at)) ** 1.6)
    return unit(y * env)


def air_rise(dur, key, f0=300, f1=1800):
    """Two layers of rushing air for flights."""
    return unit(mixp(swish(dur, f0, f1, 0.8, ('ar', key), 0.6), swish(dur, f0 * 0.5, f1 * 0.4, 1.4, ('ar2', key), 0.45) * 0.8))


def heartbeat(key=0):
    """Lub-dub: two soft low blows with enough second and third harmonic to be heard on small speakers."""
    a = thump(56, 0.085, ('hb', key), 220, 0.35)
    b = thump(68, 0.06, ('hb2', key), 260, 0.35)
    return unit(mixp(a, (0.27, b * 0.7)))


def boom(key=0):
    t = tn(2.6)
    ph = 2 * np.pi * np.cumsum(40 + 45 * np.exp(-t / 0.09)) / SR
    y = np.sin(ph) * np.exp(-t / 0.7) + 0.6 * np.sin(2 * ph) * np.exp(-t / 0.45) + 0.3 * np.sin(3.03 * ph) * np.exp(-t / 0.3)
    y[:96] *= np.linspace(0, 1, 96)
    y = np.tanh(1.6 * y)
    return unit(fade(mixp(y, lp(noise(len(t), 'boom', key), 220) * np.exp(-t / 0.5) * 1.4), 0.002, 0.3))


ROPE_RES = [(430, .006, 1.0), (880, .004, .7), (1500, .003, .35), (210, .012, .6)]
WOOD_RES = [(260, .018, 1.0), (610, .010, .7), (1180, .005, .3), (130, .03, .7)]
IRON_RES = [(187, .12, 1.0), (311, .16, .7), (523, .10, .55), (877, .07, .35), (1409, .05, .18), (96, .2, .8)]


def bird_call(kind, key):
    """A small bird: a few quick sliding whistles. No two alike."""
    r = rg('bird', key)
    out = np.zeros(int(1.1 * SR))
    base = r.uniform(2500, 3900) if kind != 'low' else r.uniform(1500, 2100)
    at = 0.0
    for i in range(int(r.integers(3, 7))):
        d = r.uniform(0.045, 0.11)
        t = tn(d)
        f = base * (1 + r.uniform(-0.18, 0.25) * t / d + 0.06 * np.sin(2 * np.pi * r.uniform(20, 45) * t))
        place_mono(out, osc(f) * np.sin(np.pi * t / d) ** 2 * r.uniform(0.5, 1.0), int(at * SR))
        at += d + r.uniform(0.02, 0.09)
    return unit(out)
