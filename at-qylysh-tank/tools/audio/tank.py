"""A diesel tank: firing pulses with an uneven order and jitter, exhaust rumble, clattering links and squealing tracks."""
from functools import lru_cache

import numpy as np
from dsp import SR, lp, hp, bp, noise, rg, modes, env_ad, norm_pk, peak_eq, fade, mixp
from synth import place_mono, creak, IRON_RES


@lru_cache(maxsize=64)
def _pulse(var):
    """One cylinder firing: a fat short knock."""
    r = rg('pulse', var)
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    f = r.uniform(62, 88)
    y = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.5 * np.exp(-t / 0.006))) / SR) * np.exp(-t / 0.009)
    y += 0.55 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t / 0.008)
    y += norm_pk(bp(noise(n, 'pul', var), 140, 900)) * env_ad(n, 0.0008, 0.006) * 0.8
    y += norm_pk(bp(noise(n, 'knk', var), 700, 2600)) * env_ad(n, 0.0003, 0.0022) * 0.55
    return fade(y, 0.0005, 0.01)


def engine(dur, key, rate=31.0, rate_end=None):
    """Firing comb around `rate` Hz; twelve cylinders of unequal strength (so it lopes), each a little early or late."""
    n = int(dur * SR)
    out = np.zeros(n + SR // 4)
    r = rg('engine', key)
    cyl = np.array([1.0, .55, .82, .5, .95, .6, .72, .45, .9, .5, .78, .62])
    lag = r.uniform(-0.09, 0.09, 12)
    at, i = 0.0, 0
    while at < dur:
        u = at / dur
        fr = rate + ((rate_end or rate) - rate) * u
        c = i % 12
        place_mono(out, _pulse((c + 3 * (i % 5)) % 24) * cyl[c] * r.uniform(0.75, 1.2), max(0, int((at + (lag[c] + r.normal(0, 0.035)) / fr) * SR)))
        at += 1 / fr
        i += 1
    out = out[:n]
    t = np.arange(n) / SR
    rumble = lp(noise(n, 'rumble', key), 150, 3)
    rumble *= 1 + 0.5 * np.sin(2 * np.pi * rate / 6 * t)
    exhaust = bp(noise(n, 'exh', key), 180, 1100) * (0.6 + 0.4 * np.abs(np.sin(np.pi * rate / 2 * t)))
    y = norm_pk(out) + 0.16 * norm_pk(rumble) + 0.10 * norm_pk(exhaust)
    y = peak_eq(y, 95, 1.4, 5)
    return norm_pk(np.tanh(1.3 * y))


@lru_cache(maxsize=24)
def _clank(var):
    r = rg('clank', var)
    f = r.uniform(380, 950)
    y = modes(0.09, [f, f * 1.73, f * 2.61, f * 4.2], [1, .7, .45, .25], [.018, .014, .009, .005], attack=0.0004, phase_key=('clk', var))
    y += norm_pk(bp(noise(len(y), 'clkn', var), 900, 4000)) * env_ad(len(y), 0.0004, 0.004) * 0.5
    return norm_pk(y)


def tracks(dur, key, links=17.0):
    """Links slapping onto the wheels and the pins squealing."""
    n = int(dur * SR)
    out = np.zeros(n + SR // 2)
    r = rg('tracks', key)
    at = 0.0
    while at < dur:
        place_mono(out, _clank(int(r.integers(24))) * r.uniform(0.25, 1.0), int(at * SR))
        at += (1 / links) * r.uniform(0.55, 1.45)
    sq = np.zeros_like(out)
    at = r.uniform(0.0, 0.2)
    i = 0
    while at < dur - 0.1:
        d = r.uniform(0.18, 0.55)
        y = creak(d, r.uniform(130, 420), r.uniform(180, 600), [(r.uniform(1400, 1900), .012, 1), (r.uniform(2100, 2700), .01, .8), (r.uniform(2900, 3500), .007, .45), (r.uniform(850, 1050), .014, .4)], ('sq', key, i), rough=0.45)
        place_mono(sq, y * r.uniform(0.3, 1.0), int(at * SR))
        at += d * r.uniform(0.55, 1.3)
        i += 1
    return (out * 0.75 + sq * 0.32)[:n]
