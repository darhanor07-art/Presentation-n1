"""Horses: a hoof on dry steppe, the four-beat gallop with its gap, tack, breath, snorts, walking feet."""
from functools import lru_cache

import numpy as np
from dsp import SR, tn, lp, hp, bp, noise, rg, mixp, fade, env_ad, modes, burst, norm_pk, peak_eq
from synth import unit, thump, creak, place_mono, ROPE_RES, WOOD_RES

STRIDE = 0.5                                   # seconds: 15 frames
CONTACT = (0.0, 0.07, 0.14, 0.21)              # four beats and a gap
WEIGHT = (0.74, 0.88, 1.0, 0.86)


@lru_cache(maxsize=256)
def hoof(leg, var, soft=False):
    """One hoof on earth: the horn's click, the ground's thud (60-110 Hz), torn grass, a few small stones. Under 120 ms."""
    r = rg('hoof', leg, var)
    f0 = (92, 78, 66, 104)[leg] * r.uniform(0.93, 1.08)
    body = thump(f0, 0.019, ('hoofb', leg, var), 420, 0.55)[:int(0.11 * SR)]
    click = bp(noise(int(0.022 * SR), 'click', leg, var), r.uniform(700, 1100), r.uniform(3800, 6000)) * env_ad(int(0.022 * SR), 0.0004, 0.0035)
    horn = modes(0.03, [r.uniform(850, 1250), r.uniform(1800, 2500)], [1, .5], [.0045, .003], attack=0.0003, phase_key=('horn', leg, var))
    grass = bp(noise(int(0.08 * SR), 'grass', leg, var), 2200, 8000) * env_ad(int(0.08 * SR), 0.006, 0.018)
    out = np.zeros(int(0.12 * SR))
    place_mono(out, body * 0.72, 0)
    place_mono(out, modes(0.05, [r.uniform(230, 290), r.uniform(390, 520)], [1, .6], [.011, .007], attack=0.0006, phase_key=('clop', leg, var)) * 0.34, 0)
    place_mono(out, norm_pk(click) * (0.32 if soft else 1.05), 0)
    place_mono(out, horn * (0.06 if soft else 0.22), 0)
    place_mono(out, norm_pk(grass) * 0.17, 48)
    for i in range(int(r.integers(2, 6))):
        tick = modes(0.008, [r.uniform(2500, 7000)], [1], [.0012], attack=0.0002, phase_key=('peb', leg, var, i))
        place_mono(out, tick * r.uniform(0.03, 0.13), int(r.uniform(0.012, 0.085) * SR))
    return unit(fade(out, 0.0002, 0.02))


@lru_cache(maxsize=64)
def jingle(var):
    """Bit rings, buckles, stirrup iron: a few tiny inharmonic clinks."""
    r = rg('jingle', var)
    out = np.zeros(int(0.16 * SR))
    for i in range(int(r.integers(2, 5))):
        f = r.uniform(2600, 4800)
        c = modes(0.11, [f, f * 1.47, f * 2.09], [1, .6, .3], [r.uniform(.008, .025), .01, .006], attack=0.0003, phase_key=('jg', var, i))
        place_mono(out, c * r.uniform(0.3, 1.0), int(r.uniform(0, 0.035) * SR))
    return unit(out)


@lru_cache(maxsize=32)
def leather(var, dur=0.2):
    """Saddle leather working: a slow stick-slip squeak and a soft rub."""
    r = rg('leather', var)
    y = creak(dur, r.uniform(55, 90), r.uniform(90, 140), [(620, .003, 1), (1150, .0025, .7), (310, .006, .8)], ('lea', var), rough=0.6)
    n = len(y)
    rub = bp(noise(n, 'rub', var), 350, 1800) * np.sin(np.pi * np.arange(n) / n) ** 2
    return unit(y * 0.55 + norm_pk(rub) * 0.5)


def snort_like(dur, key, flutter=22.0, depth=0.8, lo=180, hi=1900):
    """Air out of a big nose: noise with nostril resonances, fluttering lips."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = rg('snort', key)
    x = bp(noise(n, 'snort', key), lo, hi)
    x = peak_eq(peak_eq(x, 420, 2.5, 8), 1100, 3.0, 5)
    ph = 2 * np.pi * np.cumsum(flutter * (1 - 0.35 * t / dur) * (1 + 0.1 * np.sin(2 * np.pi * 3 * t + r.uniform(0, 6)))) / SR
    am = 1 - depth * (0.5 - 0.5 * np.cos(ph)) ** 2
    env = np.minimum(1, t / (0.05 * dur)) * np.clip((dur - t) / (0.6 * dur), 0, 1) ** 1.3
    return unit(x * am * env)


@lru_cache(maxsize=24)
def gallop_breath(var):
    """One breath per stride at speed: a hard, rough blow as the forelegs land."""
    r = rg('gbreath', var)
    y = snort_like(r.uniform(0.21, 0.25), ('gb', var), flutter=34, depth=0.3, lo=150, hi=2400)
    return y


@lru_cache(maxsize=8)
def snort(var, soft=False):
    y = snort_like(0.55 if soft else 0.75, ('sn', var), flutter=17 if soft else 24, depth=0.85, hi=1400 if soft else 3200)
    return y


def stride_events(rng_key, i, jitter=0.006):
    """(time, leg, variant, weight) of the four contacts of stride i."""
    r = rg('stride', rng_key, i)
    return [(i * STRIDE + c + (r.uniform(-jitter, jitter) if k else 0.0), k, int(r.integers(6)), WEIGHT[k] * r.uniform(0.85, 1.12)) for k, c in enumerate(CONTACT)]


def walk_step(var, leg=0, dry=True):
    """A walking hoof on dry ground: slower, rounder, a little scuff."""
    y = hoof(leg % 4, var % 6, soft=not dry)
    n = int(0.09 * SR)
    scuff = bp(noise(n, 'scuff', var, leg), 900, 4200) * np.sin(np.pi * np.arange(n) / n) ** 3
    return unit(mixp(y, (0.015, norm_pk(scuff) * 0.12)))


def feet_shuffle(dur, key, rate=90):
    """Very many tired feet far off: overlapping dull scrapes, no common step."""
    r = rg('shuffle', key)
    out = np.zeros(int((dur + 0.3) * SR))
    protos = []
    for i in range(16):
        n = int(r.uniform(0.09, 0.22) * SR)
        s = bp(noise(n, 'shf', key, i), 120, r.uniform(700, 1500)) * np.sin(np.pi * np.arange(n) / n) ** 2
        protos.append(norm_pk(mixp(s, thump(r.uniform(70, 110), 0.02, ('shft', key, i), 300) * 0.35)))
    for k in range(int(dur * rate)):
        place_mono(out, protos[r.integers(16)] * r.uniform(0.2, 1.0), int((k / rate + r.uniform(-0.02, 0.02) + 0.02) * SR))
    return unit(out)
