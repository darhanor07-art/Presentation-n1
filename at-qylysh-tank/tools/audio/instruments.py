"""Low strings, cello and bass under the melodies (copied from rezonans/instruments.py)."""
from functools import lru_cache

import numpy as np
from dsp import SR, tn, mtof, lp, hp, peak_eq, bp, noise, fade, norm_pk, burst, mixp, rg


def _partials(t, f0, amps, taus, inharm=0.0, detune=0.0, key=0):
    y = np.zeros(len(t))
    ph = rg('ph', key, round(f0, 2)).uniform(0, 1.2, len(amps))
    for k, (a, tau) in enumerate(zip(amps, taus), 1):
        f = f0 * k * np.sqrt(1 + inharm * k * k) * (1 + detune)
        if f > 9500:
            break
        y += a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + ph[k - 1])
    return y


def _attack(y, sec):
    n = min(len(y), int(sec * SR))
    y[:n] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(n) / max(n, 1))
    return y


def _bass(m, dur, var):
    """Upright bass with strong 2nd to 4th harmonics, so a laptop speaker still carries the note."""
    f0 = mtof(m)
    t = tn(dur + 0.12)
    amps = [0.8, 0.85, 0.55, 0.35, 0.2, 0.12, 0.07, 0.04]
    taus = [0.9, 0.55, 0.38, 0.26, 0.18, 0.12, 0.09, 0.07]
    y = _partials(t, f0, amps, taus, inharm=2e-4, key=var)
    y = _attack(y, 0.008)
    damp = np.where(t > dur, np.exp(-(t - dur) / 0.04), 1.0)
    y = mixp(y * damp, burst(0.05, 180, 700, 0.012, ('thump', var), attack=0.003) * 0.22)
    return lp(hp(y, 60), 1800)


def _strings(m, dur, var):
    """Soft string section: several slightly detuned bowed voices with a slow swell and release."""
    f0 = mtof(m)
    t = tn(dur + 1.0)
    y = np.zeros(len(t))
    r = rg('str', m, var)
    for det in (-0.004, -0.0012, 0.0016, 0.0043):
        vib = 1 + 0.0025 * np.sin(2 * np.pi * r.uniform(4.6, 5.6) * t + r.uniform(0, 6))
        ph = 2 * np.pi * f0 * (1 + det) * np.cumsum(vib) / SR
        for k in range(1, 9):
            if f0 * k > 3200:
                break
            y += np.sin(k * ph + r.uniform(0, 6)) / k ** 1.5
    env = np.minimum(1, t / min(0.6, dur * 0.6)) ** 1.6
    env *= np.where(t > dur, np.exp(-(t - dur) / 0.3), 1.0)
    return fade(lp(y * env, 2400), 0.005, 0.15)


def _cello(m, dur, var):
    """One bowed cello note: bow noise at the start, rich low harmonics, gentle vibrato."""
    f0 = mtof(m)
    t = tn(dur + 0.5)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.5)
    ph = 2 * np.pi * f0 * np.cumsum(vib) / SR
    y = np.zeros(len(t))
    for k in range(1, 20):
        if f0 * k > 4000:
            break
        y += np.sin(k * ph + 0.7 * k) / k ** 1.15
    env = np.minimum(1, t / 0.09) ** 1.4 * np.where(t > dur, np.exp(-(t - dur) / 0.16), 1.0)
    bow = bp(noise(len(t), 'bow', m, var), 500, 2500) * 0.12 * np.exp(-t / 0.12)
    y = (y + bow) * env
    y = peak_eq(y, 250, 2.0, 4.0)
    y = peak_eq(y, 600, 2.0, 3.0)
    return fade(lp(y, 3000), 0.004, 0.1)


_FUN = {'bass': _bass, 'strings': _strings, 'cello': _cello}
_PEAK = {'bass': 0.8, 'strings': 0.25, 'cello': 0.5}


@lru_cache(maxsize=512)
def note(inst, midi, dur=0.5, var=0):
    y = fade(norm_pk(_FUN[inst](midi, dur, var)) * _PEAK[inst], 0.0004, 0.012)
    y.setflags(write=False)
    return y
