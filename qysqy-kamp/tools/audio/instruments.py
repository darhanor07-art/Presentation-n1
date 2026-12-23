"""Instruments. Every note is a mono array, cached by (instrument, midi, duration, variant). Partials are summed directly
(modal / additive), so tuning is exact."""
from functools import lru_cache

import numpy as np
from dsp import SR, tn, mtof, lp, hp, bp, peak_eq, noise, env_ad, fade, norm_pk, burst, modes, mixp, rg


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


def _dombra(m, dur, var):
    """Plucked nylon/gut string of a two-string lute: pluck-position comb, bright attack that darkens fast,
    pick noise, and a small wooden body (air mode 190 Hz, top modes 420 and 1100 Hz)."""
    f0 = mtof(m)
    t = tn(dur)
    k = np.arange(1, 29)
    beta = 0.17 + 0.02 * (var % 3)                       # pluck position
    amps = np.abs(np.sin(np.pi * k * beta)) / k ** 0.9 + 0.02 / k
    base = 0.55 * (220.0 / f0) ** 0.35                 # short, dry sustain
    taus = base / (1 + 0.42 * (k - 1) ** 1.3)            # the top goes first: a bright attack that darkens
    y = _partials(t, f0, amps, taus, inharm=1.2e-4, key=var)
    # pitch is a hair sharp at the pluck and settles (stretched string)
    y = np.interp(np.cumsum(1 + 0.004 * np.exp(-t / 0.025)) - 1, np.arange(len(y)), y)
    y = _attack(y, 0.0015)
    pick = burst(0.03, 900, 5000, 0.004, ('pick', var)) * 0.42
    knock = modes(0.08, [190, 410], [0.16, 0.09], [0.030, 0.018])
    y = mixp(y, pick, knock)
    y = peak_eq(y, 190, 2.5, 5.0)
    y = peak_eq(y, 420, 3.0, 4.0)
    y = peak_eq(y, 1100, 2.0, 3.0)
    y = peak_eq(y, 2800, 1.2, 2.0)
    return hp(y, 90)


def _pizz(m, dur, var):
    """Plucked bowed string: soft finger attack, fast decay, round tone."""
    f0 = mtof(m)
    t = tn(min(dur, 0.7))
    k = np.arange(1, 14)
    amps = 1.0 / k ** 1.5 * (1 + 0.6 * (k == 2))
    taus = 0.22 * (220 / f0) ** 0.3 / (1 + 0.45 * (k - 1))
    y = _partials(t, f0, amps, taus, inharm=3e-4, key=var)
    y = _attack(y, 0.004)
    y = mixp(y, burst(0.04, 300, 1800, 0.008, ('finger', var), attack=0.002) * 0.25)
    y = peak_eq(y, 290, 2.0, 4.0)
    return lp(y, 3800)


def _marimba(m, dur, var):
    f0 = mtof(m)
    tau = 0.55 * (330 / f0) ** 0.5
    y = modes(min(dur + 0.3, 1.4), [f0, f0 * 3.93, f0 * 9.2], [1.0, 0.28, 0.06], [tau, tau * 0.18, 0.02], attack=0.002,
              phase_key=('mar', m))
    return mixp(y, burst(0.03, 500, 2500, 0.004, ('mallet', var)) * 0.12)


def _felt(m, dur, var):
    """Felt piano: two slightly detuned strings, soft hammer."""
    f0 = mtof(m)
    t = tn(dur + 0.45)
    k = np.arange(1, 13)
    amps = 1.0 / k ** 1.9
    base = 1.5 * (262 / f0) ** 0.45
    taus = base / (1 + 0.38 * (k - 1))
    y = _partials(t, f0, amps, taus, inharm=4e-4, detune=-0.0007, key=var)
    y += _partials(t, f0, amps, taus, inharm=4e-4, detune=0.0009, key=var + 7)
    y = _attack(y, 0.009)
    damp = np.where(t > dur, np.exp(-(t - dur) / 0.14), 1.0)
    y = mixp(y * damp, burst(0.05, 150, 900, 0.012, ('hammer', var), attack=0.004) * 0.18)
    return lp(y, 3200)


def _celesta(m, dur, var):
    f0 = mtof(m)
    y = modes(min(dur + 0.9, 2.2), [f0, f0 * 2.002, f0 * 3.01, f0 * 4.0, f0 * 6.8], [1, .12, .05, .16, .03],
              [0.9, 0.35, 0.2, 0.12, 0.03], attack=0.003, phase_key=('cel', m))
    return lp(y, 7000)


def _bell(m, dur, var):
    f0 = mtof(m)
    y = modes(2.4, [f0, f0 * 1.003, f0 * 2.0, f0 * 2.76, f0 * 5.4], [1, .5, .25, .22, .07], [1.1, .9, .5, .35, .08],
              attack=0.003, phase_key=('bell', m))
    return lp(y, 7500)


def _waterbell(m, dur, var):
    """Sine bell whose pitch blips upward at the start, like a drop into a basin."""
    f0 = mtof(m)
    t = tn(0.9)
    f = f0 * (1 - 0.12 * np.exp(-t / 0.018))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / 0.28) + 0.12 * np.sin(2.7 * ph) * np.exp(-t / 0.07)
    return fade(_attack(y, 0.004), 0, 0.05)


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


def _pad(m, dur, var):
    """Soft warm pad: detuned pairs, slow swell."""
    f0 = mtof(m)
    t = tn(dur + 0.9)
    y = np.zeros(len(t))
    for i, det in enumerate((-0.0035, 0.0028)):
        for k in range(1, 8):
            if f0 * k > 3500:
                break
            y += np.sin(2 * np.pi * f0 * k * (1 + det) * t + 1.7 * k + 2.3 * i + var) / k ** 1.7
    env = np.minimum(1, t / min(0.45, dur * 0.5)) ** 1.5
    env *= np.where(t > dur, np.exp(-(t - dur) / 0.28), 1.0)
    return fade(lp(y * env, 2200), 0.005, 0.1)


def _blip(m, dur, var):
    """Soft electronic blip."""
    f0 = mtof(m)
    t = tn(0.16)
    y = np.sin(2 * np.pi * f0 * t + 0.9 * np.sin(2 * np.pi * f0 * 2 * t) * np.exp(-t / 0.03))
    return fade(_attack(y * np.exp(-t / 0.05), 0.003), 0, 0.02)


_FUN = {'dombra': _dombra, 'pizz': _pizz, 'marimba': _marimba, 'felt': _felt, 'celesta': _celesta, 'bell': _bell,
        'water': _waterbell, 'bass': _bass, 'pad': _pad, 'blip': _blip}
_PEAK = {'dombra': 0.9, 'pizz': 0.75, 'marimba': 0.7, 'felt': 0.7, 'celesta': 0.5, 'bell': 0.45, 'water': 0.4,
         'bass': 0.85, 'pad': 0.22, 'blip': 0.3}


@lru_cache(maxsize=4096)
def note(inst, midi, dur=0.5, var=0):
    y = norm_pk(_FUN[inst](midi, dur, var)) * _PEAK[inst]
    y = fade(y, 0.0004, 0.012)
    y.setflags(write=False)
    return y


@lru_cache(maxsize=64)
def drum(name, var=0):
    if name == 'shaker':                 # brushed shaker: the beads arrive with a soft swell
        n = int(0.09 * SR)
        t = np.arange(n) / SR
        y = bp(noise(n, 'shk', var), 3500, 7500) * (t / 0.018) * np.exp(1 - t / 0.018)
        y = fade(y, 0.002, 0.02)
        g = 0.30
    elif name == 'snap':                 # finger snap: a tiny click then the palm cavity
        y = mixp(burst(0.012, 2000, 6500, 0.002, ('snapc', var)),
                 burst(0.09, 1400, 2800, 0.016, ('snap', var)) * 0.8,
                 modes(0.06, [2100, 1150], [0.3, 0.2], [0.012, 0.014]))
        g = 0.45
    elif name == 'clap':                 # several hands, a few ms apart
        parts = [(off, burst(0.03, 800, 3200, 0.006, ('clap', var, i)) * a)
                 for i, (off, a) in enumerate([(0, .8), (0.009, .7), (0.019, 1.0)])]
        parts.append((0.022, burst(0.14, 700, 2600, 0.035, ('claptail', var)) * 0.45))
        y = mixp(*parts)
        g = 0.55
    elif name == 'frame':                # frame drum: skin modes with a small pitch drop and finger slap
        t = tn(0.55)
        f = 128 * (1 + 0.22 * np.exp(-t / 0.03))
        ph = 2 * np.pi * np.cumsum(f) / SR
        y = np.sin(ph) * np.exp(-t / 0.14) + 0.55 * np.sin(1.59 * ph) * np.exp(-t / 0.09) \
            + 0.35 * np.sin(2.14 * ph) * np.exp(-t / 0.06) + 0.2 * np.sin(2.65 * ph) * np.exp(-t / 0.04)
        y = mixp(_attack(y, 0.002), burst(0.08, 300, 2200, 0.018, ('skin', var)) * 0.5)
        g = 0.85
    elif name == 'rim':
        y = mixp(modes(0.07, [430, 970, 1720], [1, .6, .3], [.018, .012, .008]), burst(0.02, 1500, 5000, .003, ('rim', var)) * 0.4)
        g = 0.4
    elif name == 'brush':                # brushed snare swish
        n = int(0.22 * SR)
        t = np.arange(n) / SR
        y = bp(noise(n, 'brush', var), 1200, 6000) * np.minimum(t / 0.03, 1) * np.exp(-t / 0.07)
        y = fade(y, 0.002, 0.04)
        g = 0.3
    else:
        raise ValueError(name)
    y = norm_pk(y) * g
    y.setflags(write=False)
    return y
