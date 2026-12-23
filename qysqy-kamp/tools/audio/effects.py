"""One function per cue name of the timeline, plus the landing sounds of the `drops`.
Every effect is built from cause, travel and impact: filtered noise, resonant modes, and the room of the set.
Signature: fx(c, s, e) with c the Clip, s the Score (for tuning to the current chord), e the cue {f, name, f1?}.
`peak=` is the effect's loudest sample in dBFS before the master."""
import numpy as np
from dsp import (SR, db, tn, ex, sm, mtof, lp, hp, bp, peak_eq, noise, rg, mixp, fade, env_ad, modes, burst, tv_noise,
                 resample_curve)
from instruments import note, drum

FX = {}


def cue(*names):
    def reg(fn):
        for n in names:
            FX[n] = fn
        return fn
    return reg


BEDS = {'wind_bed', 'room_bed', 'bath_bed', 'hall_bed', 'fire_bed'}


def span(c, e, default_end=None):
    t0 = c.t(e['f'])
    t1 = c.t(e['f1']) if 'f1' in e else (c.dur if default_end is None else default_end)
    return t0, t1


def same_before(c, e):
    """Index of this cue among cues of the same name."""
    return sum(1 for x in c.sfx if x['name'] == e['name'] and x['f'] < e['f'])


def swish(dur, f0, f1, q, key, peak_at=0.5):
    """Something moving through air: band-passed noise whose pitch and level follow the movement."""
    y = tv_noise(dur, lambda t: f0 * (f1 / f0) ** (t / dur), q, key)
    t = tn(dur)[:len(y)] / dur
    env = np.where(t < peak_at, 0.12 * sm(t, 0, 0.03) + 0.88 * (t / peak_at) ** 2, ((1 - t) / (1 - peak_at)) ** 1.5)
    return y * env


def thud(f0, tau, key, noise_hi=700, noise_g=0.6):
    """Soft low impact: a falling low mode, its second harmonic, and a muffled slap."""
    t = tn(tau * 6)
    f = f0 * (1 + 0.5 * np.exp(-t / 0.012))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / tau) + 0.55 * np.sin(2 * ph + 0.3) * np.exp(-t / (tau * 0.6))
    y[:24] *= np.linspace(0, 1, 24)
    return mixp(y, burst(tau * 2, 120, noise_hi, tau * 0.35, ('thud', key)) * noise_g * 1.6)


# ------------------------------------------------------------------ beds (continuous air of a place)
def _air(c, e, peak, key, lo, hi, wob=0.25, t1=None, wet=0.0, rate=0.6):
    t0, end = span(c, e, t1)
    dur = end - t0 + (0.25 if 'f1' in e else 0)
    n = int(dur * SR)
    out = np.zeros((n, 2))
    t = np.arange(n) / SR
    for ch in range(2):
        x = bp(noise(n, key, ch), lo, hi, 1)
        r = rg(key, 'mod', ch)
        m = 1 + wob * (np.sin(2 * np.pi * rate * t + r.uniform(0, 6)) * 0.6 + np.sin(2 * np.pi * rate * 2.3 * t + r.uniform(0, 6)) * 0.4)
        out[:, ch] = x * m
    out = fade(out, 0.12, 0.3)
    c.add_stereo_fx(out, t0, peak, wet)


@cue('wind_bed')
def wind_bed(c, s, e):
    _air(c, e, -27, ('wind', c.id), 120, 900, wob=0.45, rate=0.23)
    t0, t1 = span(c, e)
    # two passing gusts that whistle softly
    for i, (at, f) in enumerate([(0.3, 520), (0.55 * (t1 - t0), 640)]):
        g = tv_noise(2.2, lambda t: f * (1 + 0.25 * np.sin(np.pi * t / 2.2)), 9, ('whistle', c.id, i))
        g *= np.sin(np.pi * tn(2.2)[:len(g)] / 2.2) ** 2
        c.add_fx(g, t0 + at, -30, (-0.5, 0.5)[i], 0.3)


@cue('room_bed')
def room_bed(c, s, e):
    _air(c, e, -40, ('room', c.id), 90, 1400, wob=0.08)


@cue('bath_bed')
def bath_bed(c, s, e):
    _air(c, e, -38, ('bath', c.id), 200, 3000, wob=0.12)
    t0, t1 = span(c, e)
    for i, at in enumerate((0.9, 2.05)):                       # a tap drips
        if t0 + at < t1:
            t = tn(0.12)
            f = 900 + 900 * sm(t, 0.0, 0.03)
            y = np.sin(2 * np.pi * np.cumsum(f) / SR) * ex(t, 0.022)
            c.add_fx(fade(y, 0.002, 0.02), t0 + at, -27, 0.4, 0.6)


@cue('hall_bed')
def hall_bed(c, s, e):
    _air(c, e, -36, ('hall', c.id), 80, 1100, wob=0.12, wet=0.3)


@cue('fire_bed')
def fire_bed(c, s, e):
    _air(c, e, -30, ('fire', c.id), 100, 600, wob=0.5, rate=3.1)
    t0, t1 = span(c, e)
    r = rg('crackle', c.id)
    t = t0 + 0.05
    while t < t1:
        big = r.random() < 0.18
        y = burst(0.02 if not big else 0.04, 900, 6500 if not big else 3500, 0.0015 if not big else 0.005, ('cr', int(t * 1000)))
        if big:
            y = mixp(y, modes(0.05, [430, 1180], [0.5, 0.3], [0.012, 0.008]))
        c.add_fx(y, t, -17 if big else -24 - r.uniform(0, 7), r.uniform(-0.75, -0.25), 0.2)
        t += r.exponential(0.085)


# ------------------------------------------------------------------ steps
def snow_step(key, heavy=1.0):
    """Boot in snow: heel thud, then the squeaky crunch of crystals packing under the sole."""
    r = rg('snowstep', key)
    n = int(0.19 * SR)
    t = np.arange(n) / SR
    grains = np.zeros(n)
    idx = (r.beta(1.6, 3.0, 260) * n * 0.9).astype(int)
    np.add.at(grains, idx, r.standard_normal(260))
    crunch = bp(grains, 700, 4800) * np.sin(np.pi * np.clip(t / 0.19, 0, 1)) ** 0.7
    crunch += bp(noise(n, 'sn', key), 900, 3000) * env_ad(n, 0.012, 0.045) * 0.25
    return mixp(crunch / (np.abs(crunch).max() + 1e-9), thud(95, 0.025, key, 500) * 0.45 * heavy)


def slipper_step(key):
    """Rubber slide: the sole slaps the turf, then the heel claps back against the foot."""
    a = mixp(burst(0.07, 250, 2600, 0.012, ('slap', key)), thud(120, 0.02, key) * 0.5)
    b = mixp(modes(0.05, [340, 790], [1, .5], [.012, .008]), burst(0.04, 500, 3000, .006, ('slap2', key)))
    return mixp(a, (0.11, b * 0.45))


def wood_step(key):
    return mixp(thud(105, 0.03, key, 900), modes(0.12, [210, 395, 660], [.4, .3, .15], [.03, .022, .014]),
                burst(0.03, 1200, 4000, 0.004, ('heel', key)) * 0.25)


@cue('snow_steps')
def snow_steps(c, s, e):
    t0, t1 = span(c, e)
    k, t = 0, t0
    while t < t1 - 0.05:
        u = (t - t0) / (t1 - t0)                               # he comes from the far left toward the porch
        c.add_fx(snow_step((c.id, k)), t, -22 + 9 * u + (k % 2) * -1.5, -0.75 + 0.85 * u + 0.06 * (-1) ** k, 0.15)
        t += 0.265 if u < 0.85 else 0.36
        k += 1


@cue('steps_run')
def steps_run(c, s, e):
    t0, t1 = span(c, e)
    for k, t in enumerate(np.arange(t0, t1 - 0.02, 0.165)):
        c.add_fx(wood_step((c.id, 'run', k)), t, -11 + (k % 2) * -1.5, -0.55 + 0.45 * (t - t0) / (t1 - t0), 0.2)
        c.add_fx(burst(0.09, 1800, 5500, 0.022, ('cloth', k), attack=0.02), t + 0.05, -30, -0.3)


@cue('slipper_steps')
def slipper_steps(c, s, e):
    t0, t1 = span(c, e)
    for k, t in enumerate(np.arange(t0, t1 - 0.02, 0.2)):
        c.add_fx(slipper_step((c.id, k)), t, -13 + 2 * (t - t0) / (t1 - t0), -0.6 + 0.45 * (t - t0) / (t1 - t0), 0.25)


@cue('steps_walk')
def steps_walk(c, s, e):
    t0, t1 = span(c, e)
    for k, t in enumerate(np.arange(t0, t1 - 0.05, c.beat / c.fps)):
        u = (t - t0) / (t1 - t0)
        c.add_fx(wood_step((c.id, 'walk', k)), t, -17 + (k % 2) * -2, -0.55 + 0.7 * u, 0.2)


# ------------------------------------------------------------------ titles, type
@cue('title_hit')
def title_hit(c, s, e):
    """A soft, round hit under the title: air rising into it, a low drum with harmonics, a chord of chimes."""
    t = c.t(e['f'])
    ch = s.chord_at_time(t)
    low = ch['bass'] + 12
    c.add_fx(thud(mtof(low), 0.14, ('title', c.id), 500, 0.3), t, -9, 0, 0.3)
    c.add_fx(burst(0.5, 500, 5000, 0.09, ('titleair', c.id), attack=0.004), t, -21, 0, 0.5)
    for i, m in enumerate(ch['tones'][1:]):
        c.add_fx(note('bell', m + 24, 1.0, i), t + 0.012 * i, -19, (i - 1) * 0.5, 0.5)
    pre = min(0.2, t)
    if pre > 0.03:
        c.add_fx(swish(pre, 500, 2500, 1.5, ('titlein', c.id), 0.9), t - pre, -33, 0, 0.3)
    c.duck(t, 3.0, 0.45)


@cue('clap')
def clap(c, s, e):
    """He rubs his palms together, then one happy clap on the frame."""
    t = c.t(e['f'])
    for i, at in enumerate((-0.5, -0.36, -0.22)):
        y = burst(0.11, 900 + 250 * (i % 2), 3600, 0.035, ('rub', i), attack=0.045)
        c.add_fx(y, t + at, -30, (-0.15, -0.05)[i % 2], 0.15)
    c.add_fx(drum('clap', 1), t, -9, -0.1, 0.3)


@cue('pill')
def pill(c, s, e):
    t = c.t(e['f'])
    ch = s.chord_at_time(t)
    y = mixp(note('marimba', ch['tones'][2] + 12, 0.3), burst(0.02, 1500, 5000, 0.003, 'pill') * 0.3)
    c.add_fx(y, t, -13, -0.3, 0.25)


@cue('chip')
def chip(c, s, e):
    """A small wooden tag clicking into place, climbing the pentatonic with each one."""
    k = same_before(c, e)
    m = (79, 81, 83, 86, 88, 91)[k % 6]
    y = mixp(note('marimba', m, 0.25, 1), burst(0.018, 1800, 6000, 0.0025, ('chip', k)) * 0.45,
             modes(0.04, [520], [0.3], [0.01]))
    c.add_fx(y, c.t(e['f']), -13, -0.45, 0.22)


@cue('note')
def note_card(c, s, e):
    t = c.t(e['f'])
    c.add_fx(burst(0.06, 900, 4000, 0.016, 'notepaper'), t, -20, 0.35)
    c.add_fx(note('celesta', 83, 0.6), t, -15, 0.3, 0.35)
    c.add_fx(note('celesta', 86, 0.6), t + 0.085, -18, 0.4, 0.35)


@cue('whoosh')
def whoosh(c, s, e):
    k = same_before(c, e)
    y = swish(0.42, 250, 2600 if k % 2 == 0 else 2100, 1.2, ('whoosh', c.id, k), 0.62)
    pan = np.linspace(-0.6, 0.6, len(y)) * (1 if k % 2 == 0 else -1)
    c.add_fx(y, c.t(e['f']), -15, pan, 0.2)


@cue('window_on')
def window_on(c, s, e):
    """A wall switch, then the warm bloom of the lamp as a soft chord of chimes."""
    t = c.t(e['f'])
    k = same_before(c, e)
    c.add_fx(mixp(burst(0.015, 1400, 6000, 0.002, ('sw', k)), modes(0.05, [310, 1250], [.7, .4], [.012, .006])), t, -14,
             (-0.35, 0.25, 0.4)[k % 3], 0.2)
    for i, m in enumerate(((72, 76, 79), (74, 78, 81), (76, 79, 83))[k % 3]):
        c.add_fx(note('celesta', m, 0.8, i), t + 0.02 + 0.045 * i, -18, -0.4 + 0.4 * i, 0.45)
    c.duck(t, 1.5, 0.25)


# ------------------------------------------------------------------ breaths
def breath(dur, f_from, f_to, attack, tau, key, formants):
    """Breath through an open mouth: noise with broad resonances and a falling brightness. No voice (no pitch)."""
    n = int(dur * SR)
    x = noise(n, 'breath', key)
    y = np.zeros(n)
    for f, q, g in formants:
        y += bp(x, f * (1 - 0.5 / q), f * (1 + 0.5 / q), 1) * g
    cut = tv_noise(dur, lambda t: f_from * (f_to / f_from) ** (t / dur), 0.9, ('br2', key))
    y = y + cut[:n] * 0.5 * np.std(y) / (np.std(cut) + 1e-9)
    t = np.arange(n) / SR
    env = sm(t, 0, attack) * np.exp(-np.maximum(t - attack, 0) / tau)
    return fade(lp(y * env, 4000, 3), 0.004, 0.08)


@cue('pant')
def pant(c, s, e):
    t = c.t(e['f'])
    for i in range(3):
        out = breath(0.30, 1800, 900, 0.05, 0.085, ('pant', i), [(550, 1.6, 1), (1500, 2.2, .7), (2600, 3, .35)])
        c.add_fx(out, t + 0.5 * i, -15 - 2 * i, -0.15, 0.1)
        c.add_fx(breath(0.17, 1400, 2400, 0.09, 0.05, ('pin', i), [(1700, 2, 1), (3000, 3, .5)]), t + 0.5 * i + 0.3,
                 -24 - 2 * i, -0.15, 0.1)


@cue('sigh')
def sigh(c, s, e):
    t = c.t(e['f'])
    y = breath(1.25, 2200, 450, 0.13, 0.34, 'sigh', [(520, 2.4, 1.3), (1250, 3.2, .8), (2500, 3.6, .35)])
    c.add_fx(y, t, -11, -0.05, 0.22)
    c.add_fx(burst(0.25, 1500, 4500, 0.05, 'shoulders', attack=0.05), t + 0.16, -30, 0)     # clothes settle


@cue('yawn')
def yawn(c, s, e):
    """An airy glide up and down, like a slow breath through a wide mouth: whistle-free and voiceless."""
    t = c.t(e['f'])
    dur = 1.35
    a = tv_noise(dur, lambda u: 420 + 620 * np.sin(np.pi * min(u / dur, 1) ** 0.8) ** 1.2, 3.5, 'yawn1')
    b = tv_noise(dur, lambda u: 1100 + 900 * np.sin(np.pi * min(u / dur, 1) ** 0.8), 3.0, 'yawn2')
    u = tn(dur)[:len(a)] / dur
    env = (0.15 * sm(u, 0, 0.03) + 0.85 * sm(u, 0, 0.35)) * (1 - sm(u, 0.55, 1.0))
    c.add_fx((a + 0.45 * b) * env, t, -15, -0.1, 0.25)


# ------------------------------------------------------------------ door, weather, boots
@cue('door_bang')
def door_bang(c, s, e):
    """Latch, the heavy leaf swinging, then it hits the stop: wood modes, frame rattle, latch ringing."""
    t = c.t(e['f'])
    c.add_fx(mixp(modes(0.05, [1900, 3100], [1, .6], [.006, .004]), burst(0.02, 1500, 6000, .002, 'latch1')), t - 0.16, -27, -0.45)
    c.add_fx(swish(0.15, 200, 700, 1.0, 'swing', 0.85), t - 0.15, -30, -0.45)
    body = modes(0.7, [92, 148, 231, 318, 455, 690, 1040], [.8, 1.0, .8, .6, .4, .25, .12],
                 [.16, .13, .10, .08, .06, .04, .025])
    hit = mixp(body, burst(0.09, 150, 3500, 0.014, 'bang') * 1.6)
    c.add_fx(hit, t, -5, -0.4, 0.45)
    for k, d in enumerate((0.075, 0.13, 0.19)):                 # it bounces and rattles
        c.add_fx(mixp(modes(0.08, [231, 455, 2100], [.8, .5, .3], [.02, .015, .01]), burst(0.02, 1000, 4000, .003, ('rat', k))),
                 t + d, -17 - 4 * k, -0.4, 0.3)
    c.duck(t, 4.0, 0.5)


@cue('door_soft')
def door_soft(c, s, e):
    t = c.t(e['f'])
    c.add_fx(mixp(modes(0.06, [1700, 2900], [1, .5], [.007, .004]), burst(0.02, 1200, 5000, .002, 'softlatch')), t, -18, -0.5, 0.2)
    creak = bp(np.sign(np.sin(2 * np.pi * np.cumsum(90 + 60 * tn(0.3) / 0.3) / SR)), 500, 1800) * np.sin(np.pi * tn(0.3) / 0.3) ** 2
    c.add_fx(creak, t + 0.05, -33, -0.5, 0.2)
    c.add_fx(thud(110, 0.05, 'softclose', 700), t + 0.55, -16, -0.5, 0.3)


@cue('gust')
def gust(c, s, e):
    t0, t1 = span(c, e)
    dur = t1 - t0 + 0.5
    for ch, pan in enumerate((-0.75, -0.25)):
        y = tv_noise(dur, lambda u: 380 + 750 * np.sin(np.pi * min(u / dur, 1) ** 0.6) + 90 * np.sin(9 * u + ch), 1.6,
                     ('gust', ch))
        u = tn(dur)[:len(y)] / dur
        y *= sm(u, 0, 0.05) * (1 - u) ** 1.4
        c.add_fx(y, t0, -17, pan, 0.2)
    r = rg('flakes')
    for i in range(90):                                          # snow grains ticking across the floor
        at = t0 + r.beta(1.5, 3) * dur
        c.add_fx(burst(0.006, 3000, 7000, 0.001, ('fl', i)), at, -34 - r.uniform(0, 6), r.uniform(-0.8, 0))


@cue('boot_drop')
def boot_drop(c, s, e):
    """A heel pops out of a boot, then the boot lands and topples."""
    t = c.t(e['f'])
    k = same_before(c, e)
    pan = (-0.3, -0.12)[k % 2]
    c.add_fx(swish(0.13, 300, 900, 2.0, ('bootpull', c.id, k), 0.8), t - 0.13, -29, pan)
    body = mixp(thud(100, 0.055, ('boot', k), 1100, 0.9), modes(0.14, [235, 410], [.35, .2], [.035, .022]))
    c.add_fx(body, t, -8, pan, 0.3)
    c.add_fx(mixp(thud(135, 0.03, ('boot2', k), 900), burst(0.03, 900, 3500, .005, ('lace', k)) * 0.4), t + 0.11, -17, pan + 0.06, 0.3)


# ------------------------------------------------------------------ bag, zip
def zipper(dur, key, v0=60, v1=250, stop=True):
    """A zip is a fast train of tooth clicks. Their rate (and pitch) follows the speed of the pull."""
    r = rg('zip', key)
    n = int((dur + 0.06) * SR)
    y = np.zeros(n)
    t = 0.0
    while t < dur:
        u = t / dur
        speed = np.sin(np.pi * np.clip(0.08 + 0.86 * u, 0, 1)) ** 0.8
        rate = v0 + (v1 - v0) * speed
        f = (2300 + 1500 * speed) * r.uniform(0.94, 1.06)
        tooth = modes(0.009, [f, f * 1.47, 820 + 500 * speed], [1, .45, .5], [.0016, .0011, .0022], attack=0.0001,
                      phase_key='tooth')
        i = int(t * SR)
        y[i:i + len(tooth)] += tooth[:n - i] * (0.55 + 0.45 * speed) * r.uniform(0.7, 1.0)
        t += r.uniform(0.93, 1.07) / rate
    rasp = tv_noise(dur, lambda x: 1500 + 2600 * np.sin(np.pi * np.clip(x / dur, 0.05, 0.95)), 2.2, ('rasp', key))
    env = sm(tn(dur)[:len(rasp)], 0, 0.02) * (1 - sm(tn(dur)[:len(rasp)], dur - 0.03, dur))
    rasp *= env
    y[:len(rasp)] += rasp * 0.35 / (np.abs(rasp).max() + 1e-9)
    if stop:                                                     # the slider hits the end stop
        end = modes(0.05, [640, 1700, 3300], [1.2, .8, .4], [.012, .007, .004])
        i = int(dur * SR)
        y[i:i + len(end)] += end[:n - i]
    return lp(y, 7000, 3)


@cue('zip')
def zip_(c, s, e):
    t0, t1 = span(c, e)
    k = same_before(c, e)
    last = k == sum(1 for x in c.sfx if x['name'] == 'zip') - 1
    y = zipper(t1 - t0, (c.id, k), v0=55 + 15 * k, v1=210 + 50 * k, stop=last)
    pan = np.linspace(-0.3, 0.25, len(y))
    c.add_fx(y, t0, -9, pan, 0.12)
    c.add_fx(burst(t1 - t0, 180, 900, (t1 - t0) * 0.6, ('canvas', k), attack=0.05), t0, -23, 0, 0.1)


@cue('bag_open')
def bag_open(c, s, e):
    t = c.t(e['f'])
    c.add_fx(zipper(0.24, (c.id, 'open'), v0=90, v1=260, stop=False), t, -14, -0.1, 0.2)
    r = rg('rustle', c.id)
    for i in range(7):                                           # canvas and clothes being pushed about
        at = t + 0.24 + i * 0.075 + r.uniform(0, 0.03)
        c.add_fx(burst(0.11, 400 + 300 * r.random(), 3200, 0.028, ('bag', i), attack=0.02), at, -21 - r.uniform(0, 6),
                 r.uniform(-0.3, 0.2), 0.2)


@cue('bag_thump')
def bag_thump(c, s, e):
    """A grown man drops onto a full duffel: heavy soft body, air pushed out through canvas, seams creak."""
    t = c.t(e['f'])
    c.add_fx(swish(0.2, 700, 250, 1.3, 'jumpfall', 0.85), t - 0.2, -28, 0)
    c.add_fx(mixp(thud(82, 0.11, 'bagthump', 900, 1.0), modes(0.3, [165, 247], [.45, .3], [.07, .05])), t, -5, 0, 0.2)
    c.add_fx(burst(0.45, 250, 2600, 0.11, 'bagair', attack=0.02), t + 0.015, -18, 0, 0.2)
    for i, d in enumerate((0.2, 0.34, 0.47)):
        cr = bp(np.sign(np.sin(2 * np.pi * np.cumsum(130 - 70 * tn(0.09) / 0.09) / SR)), 600, 2200) * np.sin(np.pi * tn(0.09) / 0.09)
        c.add_fx(cr, t + d, -30 - 2 * i, (-0.2, 0.2, 0)[i])
    c.duck(t, 4.0, 0.45)


@cue('chair')
def chair(c, s, e):
    t = c.t(e['f'])
    c.add_fx(mixp(thud(118, 0.045, 'sit', 700), modes(0.18, [260, 540, 930], [.6, .4, .2], [.05, .03, .018])), t, -13, 0.1, 0.3)
    creak = bp(np.sign(np.sin(2 * np.pi * np.cumsum(70 + 80 * tn(0.22) / 0.22) / SR)), 400, 1600) * np.sin(np.pi * tn(0.22) / 0.22) ** 2
    c.add_fx(creak, t + 0.07, -27, 0.1, 0.3)
    c.add_fx(burst(0.2, 900, 3500, 0.05, 'sitcloth', attack=0.04), t - 0.03, -29, 0.1)


@cue('pillow')
def pillow(c, s, e):
    t = c.t(e['f'])
    c.add_fx(mixp(thud(100, 0.07, 'pillow', 1400, 1.2), burst(0.35, 300, 3000, 0.09, 'feathers', attack=0.03) * 0.5), t, -12, -0.2, 0.15)
    c.add_fx(burst(0.3, 700, 3500, 0.08, 'squeeze', attack=0.1), t + 0.28, -26, -0.2, 0.1)


@cue('toe')
def toe(c, s, e):
    t = c.t(e['f'])
    k = same_before(c, e)
    for i in range(3):
        m = (79, 83, 86)[i] + 2 * k
        c.add_fx(note('pizz', m, 0.2, i), t + 0.085 * i, -18 - i, 0.05 * i, 0.25)


# ------------------------------------------------------------------ tape
@cue('rewind')
def rewind(c, s, e):
    """The audio itself is s03 played backwards (added by mix.py). Here: the machine around it."""
    t0, t1 = span(c, e)
    dur = t1 - t0
    t = tn(dur)
    u = t / dur
    speed = np.minimum(1, u / 0.15) * (1 - 0.6 * sm(u, 0.85, 1))
    f = 180 + 950 * speed
    whirr = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR) * 0.25
    whirr *= (0.7 + 0.3 * np.sin(2 * np.pi * np.cumsum(8 + 22 * speed) / SR)) * speed
    c.add_fx(fade(whirr, 0.01, 0.02), t0, -23, 0, 0.05)
    c.add_fx(fade(bp(noise(len(t), 'hiss'), 1500, 6500) * speed, 0.01, 0.02), t0, -27, 0, 0.0)
    c.add_fx(mixp(modes(0.06, [720, 1600], [1, .6], [.012, .006]), burst(0.02, 800, 5000, .003, 'rwbtn')), t0, -12, 0.2)


@cue('tape_stop')
def tape_stop(c, s, e):
    t = c.t(e['f'])
    # the motor winds down just before; the button clunks on the frame
    d = 0.2
    u = tn(d) / d
    f = 700 * (1 - u) ** 1.6 + 45
    w = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(2 * f) / SR)) * (0.3 + 0.7 * (1 - u))
    c.add_fx(fade(w, 0.02, 0.01), t - d, -22, 0, 0.05)
    clunk = mixp(modes(0.14, [180, 430, 1250, 2600], [1, .8, .5, .25], [.035, .022, .012, .006]),
                 burst(0.03, 600, 5000, .004, 'clunk'))
    c.add_fx(clunk, t, -7, 0.1, 0.25)


@cue('hope_chord')
def hope_chord(c, s, e):
    """A rising chord: C, D, then an open G with the ninth, each a little brighter."""
    t = c.t(e['f'])
    for j, (at, ms) in enumerate(((0.0, (55, 60, 64, 67)), (0.45, (57, 62, 66, 69)), (0.9, (59, 62, 67, 71, 74)))):
        for i, m in enumerate(ms):
            c.add_fx(note('felt', m + (12 if j == 2 and i > 2 else 0), 1.0, i), t + at + 0.04 * i, -23 + j, -0.4 + 0.2 * i, 0.4)
            if j == 2:
                c.add_fx(note('dombra', m, 1.2, i), t + at + 0.03 * i, -25, 0.3, 0.3)
        c.add_fx(note('bass', ms[0] - 12, 0.5), t + at, -21, 0, 0.1)
        c.add_fx(note('celesta', ms[-1] + 12, 0.7), t + at + 0.14, -29 + 2 * j, 0.35, 0.5)


@cue('final_chord')
def final_chord(c, s, e):
    t = c.t(e['f'])
    for y, at, pk, pan in [(note('bass', 43, 2.0), 0, -9, 0)] + \
            [(note('dombra', m, 2.2, i), 0.022 * i, -11, -0.3) for i, m in enumerate((55, 62, 67, 71))] + \
            [(note('felt', m, 2.2, i), 0.05 + 0.05 * i, -14, 0.25) for i, m in enumerate((59, 62, 67, 74))] + \
            [(note('celesta', m, 1.4, i), 0.3 + 0.13 * i, -20, 0.4 - 0.4 * i) for i, m in enumerate((79, 83, 86))] + \
            [(note('pad', m, 2.0, i), 0, -19, (i - 1) * 0.6) for i, m in enumerate((55, 62, 71))]:
        c.add_fx(y, t + at, pk - 6, pan, 0.4)


# ------------------------------------------------------------------ bathroom
@cue('dryer_hum')
def dryer_hum(c, s, e):
    """Hair dryer: universal motor whine with blade harmonics, a wide rush of air, spin-up and spin-down."""
    t0, t1 = span(c, e)
    dur = t1 - t0 + 0.45
    t = tn(dur)
    on = t1 - t0
    spin = sm(t, -0.02, 0.16) * np.where(t > on, np.exp(-(t - on) / 0.17), 1.0)
    move = 1 + 0.16 * np.sin(2 * np.pi * 1.25 * t)                  # he waves it about
    motor = np.zeros(len(t))
    ph = np.cumsum(115 + 130 * spin) / SR
    for k, a in ((1, .55), (2, .8), (3, .35), (4, .3), (7, .22), (14, .07)):
        motor += a * np.sin(2 * np.pi * k * ph + k)
    air = noise(len(t), 'dryer')
    air = lp(bp(air, 220, 3800, 1), 5200, 3)
    air = peak_eq(peak_eq(air, 1100, 1.0, 6), 2700, 2.0, 3)
    y = (air / np.std(air) * 0.85 * move + motor * 0.5) * spin ** 1.3
    c.add_fx(fade(y, 0.004, 0.05), t0, -12.5, 0.12 * np.sin(2 * np.pi * 0.6 * t), 0.18)
    c.add_fx(mixp(modes(0.04, [950, 2200], [1, .5], [.008, .004]), burst(0.012, 1500, 6000, .002, 'dsw')), t0, -16, 0.1)
    c.add_fx(modes(0.04, [800, 1900], [1, .5], [.008, .004]), t1, -19, 0.1)


@cue('hair_sweep')
def hair_sweep(c, s, e):
    """Fingers through thick hair: soft grainy brushing, front to back."""
    t = c.t(e['f'])
    r = rg('hair')
    n = int(0.6 * SR)
    g = np.zeros(n)
    np.add.at(g, r.integers(0, n, 2600), r.standard_normal(2600))
    u = np.arange(n) / n
    y = (bp(g, 1800, 6000) * 1.5 + tv_noise(0.6, lambda x: 1800 + 2000 * x, 1.2, 'hairn')[:n] * 0.12) * np.sin(np.pi * u ** 0.7) ** 1.5
    c.add_fx(y, t, -17, np.linspace(-0.2, 0.3, n), 0.3)
    c.add_fx(note('celesta', 86, 0.7), t + 0.42, -23, 0.3, 0.5)


@cue('marker')
def marker(c, s, e):
    """Felt-tip pen drawing a circle: a squeaky, papery hiss that bends with the stroke."""
    t = c.t(e['f'])
    k = same_before(c, e)
    d = 0.3
    u = tn(d) / d
    hiss = tv_noise(d, lambda x: 2400 + 900 * np.sin(2 * np.pi * x / d), 2.5, ('mk', k))
    squeak = np.sin(2 * np.pi * np.cumsum(1350 + 260 * np.sin(2 * np.pi * u)) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 47 * u * d))
    n = min(len(u), len(hiss))
    y = (hiss[:n] / (np.abs(hiss).max() + 1e-9) + 0.14 * squeak[:n]) * sm(u[:n], 0, 0.04) * (1 - sm(u[:n], 0.85, 1))
    c.add_fx(y, t, -14, np.linspace(-0.35, 0.35, n) * (1 if k % 2 else -1), 0.12)


# ------------------------------------------------------------------ football
def net_sound(key, size=1.0):
    """Ball into netting: the cords take the hit with a swishing 'shff', knots rattle, the frame hums faintly."""
    d = 0.75 * size
    y = tv_noise(d, lambda x: 3000 * np.exp(-x / 0.16) + 800, 1.4, ('net', key))
    t = tn(d)[:len(y)]
    y *= sm(t, 0, 0.012) * np.exp(-t / (0.11 * size))
    y /= np.abs(y).max() + 1e-9
    r = rg('knots', key)
    n = len(y)
    g = np.zeros(n)
    idx = (r.exponential(0.13 * size, 300) * SR).astype(int)
    idx = idx[idx < n]
    np.add.at(g, idx, r.standard_normal(len(idx)) * np.exp(-idx / SR / 0.2))
    g = bp(g, 900, 4500)
    wobble = 1 + 0.5 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / 0.3)          # the net swings
    smack = burst(0.05, 600, 3500, 0.008, ('smack', key), attack=0.0005) * 0.9
    return mixp(smack, lp((y * 0.7 + g / (np.abs(g).max() + 1e-9) * 0.75) * wobble, 6000, 3),
                modes(0.7, [196, 523, 844], [.16, .07, .04], [.16, .2, .12]))


@cue('net')
def net(c, s, e):
    t = c.t(e['f'])
    c.add_fx(mixp(net_sound('small', 0.8), thud(150, 0.025, 'netslip', 1200) * 0.55), t, -10, 0.45, 0.4)
    c.duck(t, 2.0, 0.35)


@cue('net_big')
def net_big(c, s, e):
    t = c.t(e['f'])
    c.add_fx(net_sound('big', 1.25), t, -7, 0.1, 0.4)
    c.add_fx(thud(96, 0.09, 'netbig', 900), t, -7, 0.1, 0.4)
    c.duck(t, 3.5, 0.5)


@cue('swing_miss')
def swing_miss(c, s, e):
    t = c.t(e['f'])
    c.add_fx(swish(0.3, 260, 1500, 1.8, 'miss', 0.3), t, -12, -0.2, 0.2)
    c.add_fx(slipper_step('flick'), t, -19, -0.2, 0.2)


@cue('slipper_fly')
def slipper_fly(c, s, e):
    """A spinning rubber slide in the air: flutter of swishes, 'fwup fwup', rising and going away."""
    t0, t1 = span(c, e)
    d = t1 - t0
    y = tv_noise(d, lambda x: 500 + 700 * np.sin(np.pi * x / d), 2.0, 'spin')
    t = tn(d)[:len(y)]
    spin = (0.5 - 0.5 * np.cos(2 * np.pi * np.cumsum(11 - 3 * t / d) / SR)) ** 2
    y *= spin * sm(t, 0, 0.05) * (1 - sm(t, d - 0.04, d)) * (1 - 0.4 * t / d)
    c.add_fx(y, t0, -13, np.linspace(-0.3, 0.45, len(y)), 0.3)


@cue('ball_kick')
def ball_kick(c, s, e):
    """Boot on a leather ball: a sharp contact and the hollow 'poom' of the air inside."""
    t = c.t(e['f'])
    c.add_fx(swish(0.14, 300, 1100, 1.5, 'leg', 0.9), t - 0.14, -28, -0.15)
    ball = mixp(thud(145, 0.055, 'kick', 2500, 0.8), modes(0.2, [392, 610, 905], [.55, .3, .15], [.035, .025, .016]),
                burst(0.025, 1200, 5000, .004, 'contact') * 1.3)
    c.add_fx(ball, t, -5, -0.15, 0.4)
    c.add_fx(swish(0.3, 1400, 600, 1.5, 'flight', 0.25), t + 0.02, -21, np.linspace(-0.15, 0.1, int(0.3 * SR)), 0.3)
    c.duck(t, 3.0, 0.4)


@cue('yay')
def yay(c, s, e):
    """A small musical flourish: a quick run up the pentatonic, then two bright chord stabs and a shaker roll."""
    t = c.t(e['f'])
    ch = s.chord_at_time(t)
    for i, m in enumerate((67, 69, 71, 74, 76, 79)):
        c.add_fx(note('marimba', m + 12, 0.2, i % 3), t + 0.055 * i, -16 + i * 0.6, -0.4 + 0.16 * i, 0.35)
    for j, at in enumerate((0.36, 0.56)):
        for i, m in enumerate(ch['tones'][1:]):
            c.add_fx(note('dombra', m + 12, 0.3 + 0.5 * j, i), t + at + 0.008 * i, -15, 0.2, 0.3)
        c.add_fx(drum('clap', j), t + at, -15, -0.2, 0.3)
    for i in range(8):
        c.add_fx(drum('shaker', i % 4), t + 0.04 * i, -27 + i, 0.4)


# ------------------------------------------------------------------ study, technology
@cue('sparkle')
def sparkle(c, s, e):
    t = c.t(e['f'])
    for i, m in enumerate((86, 91, 95, 93, 98)):
        c.add_fx(note('celesta', m, 0.5, i), t + 0.055 * i, -17 - i, -0.3 + 0.18 * i, 0.55)


@cue('low_batt')
def low_batt(c, s, e):
    t = c.t(e['f'])
    for i, m in enumerate((83, 78)):
        y = np.sin(2 * np.pi * mtof(m) * tn(0.11)) + 0.2 * np.sin(2 * np.pi * 3 * mtof(m) * tn(0.11))
        c.add_fx(fade(y, 0.004, 0.03), t + 0.15 * i, -17, 0.2, 0.15)


@cue('power_down')
def power_down(c, s, e):
    t = c.t(e['f'])
    d = 0.5
    u = tn(d) / d
    f = 620 * (1 - u) ** 2 + 80
    y = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(3 * f) / SR) * (1 - u)) * (1 - u) ** 1.2
    c.add_fx(fade(y, 0.004, 0.05), t, -12, 0.2, 0.2)


@cue('plug_click')
def plug_click(c, s, e):
    t = c.t(e['f'])
    c.add_fx(swish(0.07, 1500, 3500, 2, 'slide', 0.8), t - 0.07, -32, 0.25)
    c.add_fx(mixp(modes(0.05, [1450, 3200, 420], [1, .5, .7], [.007, .004, .012]), burst(0.012, 2000, 6500, .0015, 'plugc')),
             t, -10, 0.25, 0.15)


@cue('charge_chime')
def charge_chime(c, s, e):
    t = c.t(e['f'])
    for i, m in enumerate((79, 86, 91)):
        c.add_fx(note('celesta', m, 0.6, i), t + 0.09 * i, -13 - i, 0.2, 0.35)


@cue('page')
def page(c, s, e):
    """A page turned: it peels up with a rising swish, then flops over with a small slap."""
    t = c.t(e['f'])
    r = rg('page')
    d = 0.34
    y = tv_noise(d, lambda x: 1800 + 2600 * x / d, 1.1, 'peel')
    u = tn(d)[:len(y)] / d
    y *= sm(u, 0, 0.1) * (1 - sm(u, 0.7, 1)) * (0.6 + 0.4 * np.abs(np.interp(u, np.linspace(0, 1, 26), r.standard_normal(26))))
    y = lp(y, 6500, 3)
    c.add_fx(y, t, -16, np.linspace(0.3, -0.15, len(y)), 0.25)
    c.add_fx(mixp(burst(0.07, 500, 4500, .012, 'flop'), thud(170, .018, 'flop2') * 0.35), t + 0.31, -18, -0.15, 0.25)


@cue('pencil')
def pencil(c, s, e):
    """Writing: separate short strokes. Graphite scratches over paper grain; the desk answers softly underneath."""
    t0, t1 = span(c, e)
    r = rg('pencil')
    t = t0
    k = 0
    while t < t1 - 0.05:
        d = r.uniform(0.055, 0.15)
        n = int(d * SR)
        g = np.zeros(n)
        cnt = int(d * 3200)
        np.add.at(g, r.integers(0, n, cnt), r.standard_normal(cnt))     # paper tooth
        u = np.arange(n) / n
        body = bp(g + 0.25 * noise(n, 'pc', k), 1500, 6200)
        body = lp(peak_eq(body, r.uniform(2600, 3800), 1.5, 6), 6800, 4)
        y = body * np.sin(np.pi * u) ** 0.6 * (1 + 0.35 * np.sin(2 * np.pi * r.uniform(12, 24) * u * d))
        y = y / (np.abs(y).max() + 1e-9)
        y = mixp(y, modes(0.04, [260, 540], [.08, .05], [.012, .008]))
        c.add_fx(y, t, -17 - r.uniform(0, 3), 0.1 + 0.25 * (t - t0) / (t1 - t0), 0.12)
        t += d + (r.uniform(0.02, 0.06) if k % 4 != 3 else r.uniform(0.12, 0.2))
        k += 1


# ------------------------------------------------------------------ night, list
@cue('lamp_click')
def lamp_click(c, s, e):
    t = c.t(e['f'])
    a = mixp(modes(0.05, [620, 1850, 3400], [1, .6, .3], [.010, .005, .003]), burst(0.012, 2000, 6000, .0015, 'lamp'))
    c.add_fx(a, t, -11, -0.45, 0.2)


@cue('tick')
def tick(c, s, e):
    k = same_before(c, e)
    m = (79, 81, 83, 86, 88)[k % 5]
    y = mixp(note('marimba', m, 0.2, 2), burst(0.012, 2500, 6000, 0.0018, ('tk', k)) * 0.5)
    c.add_fx(y, c.t(e['f']), -15, 0.4, 0.25)


@cue('ticks')
def ticks(c, s, e):
    """The checklist filling: one small wooden tick per line, a chime when a section is done."""
    t0, t1 = span(c, e)
    sections, step = [9, 4, 2, 5, 5], 4
    cl = next((x for x in c.seg.get('caps', []) if x.get('kind') == 'checklist'), None)
    if cl:
        sections = [len(sec['items']) for sec in cl['sections']]
        step = cl.get('step', 4)
    total = sum(sections)
    step_s = min(step / c.fps, (t1 - t0) / total)
    k = 0
    scale = (79, 81, 83, 86, 88, 91)
    for i, num in enumerate(sections):
        for j in range(num):
            t = t0 + k * step_s
            y = mixp(modes(0.04, [mtof(scale[j % 6]), mtof(scale[j % 6]) * 2.4], [1, .3], [.012, .005]),
                     burst(0.008, 2500, 6500, .0012, ('lt', k)) * 0.5)
            c.add_fx(y, t, -18, -0.3 + 0.15 * i, 0.2)
            k += 1
        c.add_fx(note('celesta', (83, 86, 88, 91, 95)[i % 5], 0.5), t0 + k * step_s, -19, -0.3 + 0.15 * i, 0.4)


# ------------------------------------------------------------------ packing: every item has its own landing
MATERIAL = {'toothbrush': 'plastic', 'toothpaste': 'tube', 'towel': 'cloth', 'shampoo': 'bottle', 'gel': 'bottle2',
            'razor': 'plastic', 'clipper': 'metal', 'comb': 'comb', 'dryer': 'device', 'turfShoes': 'shoes', 'thermal': 'cloth',
            'jerseyShorts': 'cloth', 'footballSocks': 'soft', 'whiteShirt': 'shirt', 'checkShirt': 'shirt', 'laptop': 'laptop',
            'tablet': 'slab', 'phone': 'phone', 'charger': 'charger', 'notebook': 'paper', 'pen': 'pen', 'tshirt': 'cloth',
            'trousers': 'cloth', 'underwear': 'soft', 'socks': 'soft'}


def landing(material, ch, key):
    """(sound, peak dBFS). Resonances sit on tones of the current chord."""
    tones = ch['tones']
    f = [mtof(m) for m in tones]                               # about 150-400 Hz
    hi = [x * 4 for x in f]
    low = mtof(ch['bass'] + 12)
    if material in ('cloth', 'soft', 'shirt'):
        g = 1.0 if material != 'soft' else 0.6
        y = mixp(thud(low, 0.05 * g, key, 800, 0.8), modes(0.16, f[:3], [.22, .18, .12], [.05, .04, .03]),
                 burst(0.2, 700, 3800, 0.04, ('fold', key), attack=0.012) * 0.3)
        if material == 'shirt':                                 # crisp starched cloth and a button
            y = mixp(y, (0.012, burst(0.09, 1800, 5500, 0.018, ('crisp', key)) * 0.4),
                     (0.06, modes(0.03, [hi[2] * 2], [.25], [.006])))
        return y, -9 if material != 'soft' else -11
    if material == 'plastic':
        return mixp(modes(0.14, [f[0] * 2, hi[1], hi[2] * 1.5], [.9, .7, .3], [.035, .018, .008]),
                    burst(0.015, 1500, 5500, .0025, ('pl', key)) * 0.8, thud(low, .025, key) * 0.45,
                    (0.075, modes(0.06, [f[0] * 2, hi[1]], [.3, .2], [.015, .01]))), -9
    if material == 'comb':                                      # light, and its teeth chatter
        parts = [modes(0.08, [hi[0], hi[2]], [.9, .5], [.018, .01]), thud(low * 1.5, .018, key) * 0.4]
        parts += [(0.012 + 0.009 * i, modes(0.012, [2900 + 130 * i], [.35 * 0.85 ** i], [.0025])) for i in range(8)]
        return mixp(*parts), -10
    if material == 'tube':                                      # soft tube: a plump pat and a crinkle
        cr = mixp(*[(0.02 + 0.017 * i, burst(0.008, 2200, 6000, .0015, ('cr', key, i)) * (0.35 - 0.04 * i)) for i in range(6)])
        return mixp(thud(low * 1.2, .035, key, 1500, 1.0), modes(0.12, [f[1] * 2, f[2] * 2], [.4, .25], [.03, .02]), cr), -9
    if material in ('bottle', 'bottle2'):                       # full bottle: a clear knock that rings, liquid slosh
        a, b = (hi[0], hi[2]) if material == 'bottle' else (hi[1], hi[3])
        glug = np.sin(2 * np.pi * np.cumsum(f[0] * (1.5 + 0.5 * sm(tn(0.14), 0, 0.12))) / SR) * np.sin(np.pi * tn(0.14) / 0.14) ** 2
        return mixp(modes(0.45, [a, a * 1.006, b * 1.5], [.7, .4, .2], [.11, .09, .035]), thud(low, .035, key) * 0.7,
                    burst(.01, 2000, 6000, .0018, ('gl', key)) * 0.45, (0.05, glug * 0.22)), -9
    if material == 'metal':                                     # small steel clink, two bounces
        fr = [hi[0] * 2, hi[2] * 2, hi[1] * 4.02]
        y = modes(0.35, fr, [.8, .55, .25], [.08, .06, .03])
        return mixp(y, burst(.008, 3000, 7000, .0012, ('mt', key)) * 0.5, thud(low * 1.5, .016, key) * 0.35,
                    (0.065, y[:int(0.2 * SR)] * 0.4), (0.105, y[:int(0.15 * SR)] * 0.18)), -11
    if material == 'device':                                    # hair dryer: heavy hollow plastic, then its cord and plug
        return mixp(thud(low, .055, key, 1800, 0.7), modes(0.2, [f[0] * 2, f[2] * 2, hi[1]], [.6, .4, .2], [.05, .03, .015]),
                    burst(.02, 900, 4500, .004, ('dv', key)) * 0.6,
                    (0.09, modes(0.05, [hi[0] * 1.5, hi[2] * 1.5], [.3, .2], [.01, .006]))), -8
    if material == 'shoes':                                     # two rubber soles, one after the other, studs tick
        one = mixp(thud(low, .045, key, 1100, 0.9), modes(0.1, f[:2], [.3, .2], [.03, .02]))
        studs = mixp(*[(0.008 * i, burst(.006, 1800, 5000, .001, ('st', key, i)) * 0.22) for i in range(5)])
        return mixp(one, studs, (0.09, one * 0.6), (0.092, studs * 0.6)), -7
    if material == 'laptop':                                    # heavy flat slab: low thump and a dull metal shell
        return mixp(thud(low * 0.9, .085, key, 1600, 0.8), modes(0.3, [f[1] * 2, f[3] * 2, hi[2]], [.5, .35, .18], [.07, .045, .025]),
                    burst(.03, 500, 4000, .006, ('lap', key)) * 0.7), -6.5
    if material in ('slab', 'phone'):                           # glass-and-metal slab, lighter and higher for the phone
        k = 1.0 if material == 'slab' else 1.5
        y = mixp(thud(low * k, .04 / k, key, 2000, 0.6), modes(0.18, [f[2] * 2 * k, hi[1] * k, hi[3] * k], [.55, .4, .15],
                                                              [.04, .025, .012]), burst(.012, 1800, 6000, .002, ('sl', key)) * 0.7)
        return y, -9 if material == 'slab' else -10
    if material == 'charger':                                   # brick knocks, coiled cable follows
        return mixp(thud(low * 1.2, .03, key, 1200), modes(0.12, [hi[0], hi[2]], [.6, .35], [.028, .014]),
                    burst(.012, 1500, 5000, .002, ('cg', key)) * 0.6,
                    *[(0.07 + 0.04 * i, burst(.04, 600, 2800, .008, ('cbl', key, i)) * (0.35 - 0.08 * i)) for i in range(3)],
                    (0.11, modes(.04, [hi[1] * 2], [.25], [.007]))), -9
    if material == 'paper':                                     # flat slap of a notebook
        return mixp(burst(.09, 300, 5000, .013, ('pa', key)), thud(low, .03, key) * 0.6,
                    modes(.08, [f[2] * 2], [.3], [.022]), (0.045, burst(.05, 1500, 5000, .012, ('pa2', key)) * 0.3)), -8
    if material == 'pen':                                       # a light stick that lands and rolls once
        tick_ = modes(.09, [hi[0] * 2, hi[2] * 2], [.8, .5], [.014, .008])
        return mixp(tick_, burst(.006, 2500, 6500, .001, ('pen', key)) * 0.5, (0.055, tick_ * 0.45), (0.092, tick_ * 0.22)), -13
    raise ValueError(material)


def fwip():
    """Tape label pulled and pressed on: a tiny rising rip and a tap."""
    y = tv_noise(0.075, lambda x: 1400 + 4200 * x / 0.075, 2.0, 'fwip', block=64)
    u = tn(0.075)[:len(y)] / 0.075
    y *= sm(u, 0, 0.2) * (1 - sm(u, 0.75, 1))
    return mixp(y / (np.abs(y).max() + 1e-9), (0.072, burst(0.012, 900, 4000, 0.002, 'fwtap') * 0.55))


def drop(c, s, d, k):
    """The landing of a drop on its frame (with the little fall before it)."""
    t = c.t(d['f'])
    pan = (-0.35, 0.05, 0.38, -0.2, 0.22)[k % 5]
    y, peak = landing(MATERIAL.get(d['item'], 'plastic'), s.chord_at_time(t), d['item'])
    c.add_fx(swish(0.11, 1100, 450, 1.5, ('fall', k), 0.85), t - 0.11, peak - 27, pan)
    c.add_fx(y, t, peak, pan, 0.16)
    c.duck(t, 1.5, 0.22)


def label(c, d, k):
    pan = (-0.35, 0.05, 0.38, -0.2, 0.22)[k % 5]
    c.add_fx(fwip(), c.t(d['f'] + 5), -19, pan, 0.1)
