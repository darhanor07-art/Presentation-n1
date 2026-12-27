"""Dombyra: two gut strings over a dry, hollow wooden body; plucked and strummed with the hand, quick decay."""
from functools import lru_cache

import numpy as np
from dsp import SR, tn, lp, hp, bp, noise, rg, peak_eq, norm_pk, fade, mtof, env_ad, modes, mixp


@lru_cache(maxsize=512)
def pluck(midi, var=0, vel=2):
    """One string. vel 1..3: harder is brighter."""
    f0 = mtof(midi)
    r = rg('dombyra', midi, var, vel)
    dur = 1.3 * (220 / f0) ** 0.25
    t = tn(dur)
    y = np.zeros(len(t))
    pos = r.uniform(0.16, 0.22)                       # where the finger strikes
    bright = {1: 1.5, 2: 1.2, 3: 0.95}[vel]
    tau0 = 0.38 * (220 / f0) ** 0.35
    for k in range(1, 30):
        f = f0 * k * np.sqrt(1 + 1.2e-4 * k * k)
        if f > 7500:
            break
        a = (abs(np.sin(np.pi * k * pos)) + 0.08) / k ** bright
        tau = tau0 / (1 + 0.22 * (k - 1) ** 1.25)
        y += a * np.sin(2 * np.pi * f * t + r.uniform(0, 0.8)) * (0.7 * np.exp(-t / tau) + 0.3 * np.exp(-t / (tau * 0.35)))
    y *= np.minimum(1, t / 0.0012)
    nail = bp(noise(int(0.02 * SR), 'nail', midi, var), 1500, 5500) * env_ad(int(0.02 * SR), 0.0004, 0.0035)
    body = modes(0.25, [196, 392, 540], [1, .7, .25], [.055, .038, .022], attack=0.001, phase_key=('body', var))
    y = mixp(norm_pk(y), norm_pk(nail) * 0.12 * vel, body * 0.09 * vel)
    y = peak_eq(y, 200, 3.0, 6)
    y = peak_eq(y, 400, 3.5, 5)
    y = peak_eq(y, 1150, 2.0, 2)
    y = lp(hp(y, 110), 5200)
    y = fade(norm_pk(y), 0.0002, 0.08)
    y.setflags(write=False)
    return y


def strum(midi, drone, var=0, vel=2, up=False):
    """Hand across both strings: a few milliseconds between them."""
    a, b = pluck(midi, var, vel), pluck(drone, var + 1, vel) * 0.62
    d = 0.011
    return mixp((d if up else 0.0, a), (0.0 if up else d, b))


THEME = [(62, 1), (65, .5), (67, .5), (69, 1.5), (67, .5),
         (65, 1), (67, .5), (65, .5), (62, 2),
         (60, 1), (62, .5), (65, .5), (67, 1.5), (65, .5),
         (62, 3)]


def theme(notes=THEME, beat=1.0):
    """[(time s, midi, dur s)] of the film's theme."""
    out, t = [], 0.0
    for m, d in notes:
        out.append((t, m, d * beat))
        t += d * beat
    return out
