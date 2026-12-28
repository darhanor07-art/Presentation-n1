"""One-off things: shell, steel, winter, station, water, car, seasons. Mono arrays, peak about 1."""
from functools import lru_cache

import numpy as np
from dsp import SR, tn, ex, sm, lp, hp, bp, noise, rg, mixp, fade, env_ad, modes, burst, tv_noise, norm_pk, peak_eq
from synth import unit, thump, drum_low, wood_knock, creak, place_mono, bubble, osc, boom, IRON_RES, WOOD_RES, ROPE_RES
import hooves as H


def _n(dur):
    return int(dur * SR)


def grains(dur, rate, lo, hi, tau, key, shape=None):
    """Many tiny bits (grit, snow crystals, dry grass, soil): short band-passed ticks scattered over dur."""
    r = rg('grains', key)
    out = np.zeros(_n(dur + 0.08))
    protos = []
    for i in range(20):
        m = _n(tau * 7)
        protos.append(norm_pk(bp(noise(m, 'gr', lo, hi, i), lo, hi) * env_ad(m, 0.0003, tau * r.uniform(0.6, 1.5))))
    for i in range(int(dur * rate)):
        at = r.uniform(0, dur)
        g = r.uniform(0.1, 1.0) ** 2 * (shape(at / dur) if shape else 1.0)
        place_mono(out, protos[r.integers(20)] * g, _n(at))
    return unit(out)


def shell_crack(key=0):
    n = _n(0.12)
    y = hp(noise(n, 'crack', key), 900) * env_ad(n, 0.0003, 0.011) + bp(noise(n, 'crack2', key), 200, 3000) * env_ad(n, 0.0005, 0.03)
    return unit(np.tanh(1.5 * norm_pk(y)))


def shell_blast(key=0):
    """The chest blow and the rolling after it."""
    y = boom(('shell', key))
    n = len(y)
    roll = lp(noise(n, 'roll', key), 500) * env_ad(n, 0.02, 0.45) * (1 + 0.5 * lp(noise(n, 'rollm', key), 9) * 20)
    return unit(mixp(y, norm_pk(roll) * 0.45))


def deep_hit(key, f0=46.0, tau=0.55, iron=0.0):
    """A soft, very deep stroke; iron adds a long metal after-ring."""
    y = mixp(drum_low(f0, tau, ('deep', key)), thump(f0 * 1.9, 0.07, ('deep2', key), 500, 0.35) * 0.5)
    if iron:
        ring = modes(3.6, [146.8, 147.9, 293.9, 401, 622, 884, 1247], [1, .8, .7, .45, .35, .22, .12],
                     [1.5, 1.3, 1.0, .8, .6, .42, .3], attack=0.012, phase_key=('iron', key))
        y = mixp(y, norm_pk(ring) * iron)
    return unit(y)


def glint_ping(key=0, f=5200.0):
    return unit(modes(1.0, [f, f * 1.414, f * 1.997], [1, .5, .25], [.28, .16, .09], attack=0.004, phase_key=('gl', key)))


def sleigh_bell(key):
    """A harness bell shaken in a few uneven jerks."""
    r = rg('sleigh', key)
    out = np.zeros(_n(1.3))
    base = [2090, 2793, 3520]
    for j, at in enumerate((0.0, 0.09, 0.17, 0.33, 0.52, 0.61)):
        for f in base:
            y = modes(0.5, [f * r.uniform(.99, 1.01), f * 1.51, f * 2.23], [1, .4, .2], [r.uniform(.07, .16), .05, .025], attack=0.0005, phase_key=('sl', key, j, f))
            place_mono(out, y * r.uniform(0.2, 1.0) * (1 - 0.1 * j), _n(at + r.uniform(0, 0.012)))
    return unit(out)


def snow_step(key):
    r = rg('snow', key)
    g = grains(0.13, 650, 900, 5500, 0.0022, ('snowg', key), lambda u: np.sin(np.pi * min(u, 1)) ** 0.7)
    return unit(mixp(g * 0.8, thump(r.uniform(70, 95), 0.022, ('snowt', key), 500) * 0.45))


def soft_cloth(dur, key, lo=300, hi=2000, flutter=8.0):
    n = _n(dur)
    t = np.arange(n) / SR
    r = rg('softcloth', key)
    env = np.sin(np.pi * t / dur) ** 1.5 * (0.65 + 0.35 * np.sin(2 * np.pi * flutter * t + r.uniform(0, 6)))
    return unit(bp(noise(n, 'cl', key), lo, hi, 1) * env)


def pat(key=0):
    return unit(mixp(thump(130, 0.025, ('pat', key), 800, 0.7), soft_cloth(0.09, ('patc', key)) * 0.4))


def sabre_on_hands(key=0):
    """Steel laid on two palms: two soft touches, then the blade rings long and quietly (free-bar partials)."""
    f = 587.3
    fr = [f, f * 2.756, f * 5.404, f * 8.933, f * 2.763, f * 5.42, f * 1.004, f * 1.83, f * 4.07]
    y = modes(4.2, fr, [.5, 1.0, .6, .25, .7, .35, .4, .22, .2], [1.6, 1.9, 1.1, .5, 1.7, .9, 1.4, .7, .5], attack=0.004, phase_key=('blade', key))
    touch = mixp(pat(('sab', key)) * 0.55, burst(0.03, 1500, 6000, 0.004, ('tch', key)) * 0.3)
    return unit(mixp(norm_pk(y) * 0.75, touch, (0.07, pat(('sab2', key)) * 0.4)))


def draw(i):
    """A sabre leaving its scabbard: a rising steel scrape, then the free blade sings. i = 0..6, each its own pitch."""
    r = rg('draw', i)
    d = r.uniform(0.2, 0.27)
    n = _n(d)
    t = np.arange(n) / SR
    f0 = 1700 * 2 ** (i * 2.0 / 12) * r.uniform(0.98, 1.02)
    s = tv_noise(d, lambda s_: f0 * (1 + 1.6 * s_ / d), 7.0, ('draws', i))[:n]
    s += 0.5 * tv_noise(d, lambda s_: f0 * 2.3 * (1 + 0.9 * s_ / d), 9.0, ('draws2', i))[:n]
    s *= (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * r.uniform(45, 70) * t))) * sm(t, 0, 0.004) * (0.35 + 0.65 * (t / d))
    f = f0 * 0.78
    ring = modes(1.4, [f, f * 2.756, f * 2.768, f * 5.404], [.5, 1, .6, .4], [.18, .2, .17, .11], attack=0.001, phase_key=('dr', i))
    return unit(mixp(norm_pk(s) * 0.8, (d - 0.012, norm_pk(ring) * 0.45), burst(0.012, 2000, 7000, 0.003, ('drk', i)) * 1.3))


def rifle(key=0):
    """A rifle lifted out of a crate: wood, the sling's leather, two clicks of the bolt."""
    click = lambda k, f: unit(mixp(modes(0.07, [f, f * 1.93, f * 3.1], [1, .6, .35], [.012, .008, .005], attack=0.0003, phase_key=('bolt', k)), burst(0.012, 2000, 7000, 0.0016, ('boltn', k))))
    return unit(mixp(wood_knock(('rf', key), 290) * 0.8, (0.05, wood_knock(('rf2', key), 420) * 0.45), (0.14, H.leather(3, 0.22) * 0.5),
                     (0.3, H.jingle(5) * 0.25), (0.46, click(0, 1400) * 0.55), (0.55, click(1, 1900) * 0.75)))


def empty_crate(key=0):
    y = modes(0.7, [118, 187, 263, 410, 655], [1, .8, .6, .35, .15], [.16, .11, .085, .05, .025], attack=0.0012, phase_key=('crate', key))
    return unit(mixp(norm_pk(y), burst(0.03, 500, 2500, 0.004, ('crn', key)) * 0.35, (0.13, wood_knock(('crl', key), 240) * 0.3)))


def metal_tick(key, f=2600.0):
    """One dry metal tick."""
    return unit(mixp(modes(0.09, [f, f * 1.59, f * 2.83], [1, .55, .3], [.016, .01, .006], attack=0.0002, phase_key=('tick', key)),
                     burst(0.01, 1800, 8000, 0.0012, ('tickn', key)) * 0.8))


def ripple_pulse(key):
    """A blow far under the ground: deep, with overtones enough for a phone, and the water's skin trembling after it."""
    t = tn(0.9)
    f = 40 * (1 + 0.25 * np.exp(-t / 0.05))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + 0.7 * np.sin(2 * ph) * np.exp(-t / 0.25) + 0.45 * np.sin(3 * ph) * np.exp(-t / 0.18) + 0.3 * np.sin(5 * ph) * np.exp(-t / 0.1)
    y *= np.exp(-t / 0.24) * np.minimum(1, t / 0.006)
    water = np.sin(2 * np.pi * np.cumsum(900 + 60 * np.sin(2 * np.pi * 23 * t)) / SR) * np.exp(-t / 0.13) * sm(t, 0.02, 0.08) * (0.5 + 0.5 * np.sin(2 * np.pi * 17 * t))
    return unit(fade(y + water * 0.05, 0.001, 0.05))


def drops(dur, rate, key, lo=500, hi=1900):
    r = rg('drops', key)
    out = np.zeros(_n(dur + 0.3))
    for i in range(max(1, int(dur * rate))):
        place_mono(out, bubble(r.uniform(lo, hi), ('drp', key, i)) * r.uniform(0.15, 1.0), _n(r.uniform(0, dur)))
    return unit(out)


def lark(dur, key):
    """A skylark: an unbroken run of little sliding notes and trills, high up."""
    r = rg('lark', key)
    out = np.zeros(_n(dur + 0.2))
    at = 0.0
    while at < dur:
        base = r.uniform(2700, 4600)
        slide = r.uniform(-0.25, 0.3)
        d = r.uniform(0.025, 0.07)
        for rep in range(int(r.integers(2, 7))):
            t = tn(d)
            f = base * (1 + slide * t / d + 0.04 * np.sin(2 * np.pi * r.uniform(50, 90) * t))
            place_mono(out, osc(f) * np.sin(np.pi * t / d) ** 1.5 * r.uniform(0.5, 1.0), _n(at))
            at += d * r.uniform(1.05, 1.5)
        if r.random() < 0.18:
            at += r.uniform(0.1, 0.35)
    return unit(out * (1 + 0.25 * np.sin(2 * np.pi * 0.7 * np.arange(len(out)) / SR)))


def ear_flick(key=0):
    return unit(mixp(soft_cloth(0.07, ('ear', key), 500, 2600, 20), (0.09, soft_cloth(0.06, ('ear2', key), 500, 2600, 20) * 0.7), (0.12, H.jingle(2) * 0.25)))


def slurp(dur, key):
    """A horse drinking: swallowed gulps about twice a second, water moving at the muzzle."""
    out = np.zeros(_n(dur + 0.3))
    r = rg('slurp', key)
    at = 0.0
    i = 0
    while at < dur:
        m = _n(0.22)
        s = bp(noise(m, 'sl', key, i), 250, 2200) * np.sin(np.pi * np.arange(m) / m) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * np.arange(m) / SR))
        place_mono(out, norm_pk(s) * 0.55, _n(at))
        place_mono(out, thump(110, 0.035, ('gulp', key, i), 300) * 0.35, _n(at + 0.14))
        place_mono(out, bubble(r.uniform(350, 900), ('slb', key, i)) * 0.3, _n(at + 0.05))
        at += r.uniform(0.34, 0.46)
        i += 1
    return unit(out)


def stroke(key):
    """A palm drawn slowly down a horse's neck: hair under the hand."""
    d = 0.75
    n = _n(d)
    t = np.arange(n) / SR
    env = sm(t, 0, 0.018) * (1 - sm(t, 0.25, d)) * (0.85 + 0.15 * lp(noise(n, 'stv', key), 30) * 8)
    x = bp(noise(n, 'stroke', key), 500, 4200, 1) * env
    x = lp(x, 3600, 1)
    return unit(mixp(x, pat(('stp', key)) * 0.5 * np.abs(x).max()))


def breath(dur, key, man=False):
    n = _n(dur)
    t = np.arange(n) / SR
    x = bp(noise(n, 'breath', key), 250 if man else 130, 3200 if man else 1700)
    x = peak_eq(peak_eq(x, 1100 if man else 420, 2.0, 7), 2500 if man else 1000, 2.5, 5)
    env = sm(t, 0, dur * 0.3) * (1 - sm(t, dur * 0.35, dur))
    return unit(x * env)


def brake(key=0):
    """A light drum brake of an old car: a short falling squeal, then the tyres crunch to rest and the body nods."""
    d = 0.5
    t = tn(d)
    f = 1900 - 500 * t / d
    s = (osc(f) + 0.5 * osc(f * 1.52) + 0.25 * osc(f * 2.31)) * sm(t, 0, 0.012) * np.exp(-t / 0.16) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * t))
    crunch = grains(0.4, 500, 600, 4000, 0.003, ('brk', key), lambda u: (1 - u) ** 1.5)
    return unit(mixp(s * 0.45, crunch * 0.6, thump(80, 0.05, ('brk2', key), 600) * 0.8, (0.32, creak(0.3, 45, 30, IRON_RES, ('brsp', key)) * 0.25)))


def lamp_click(key=0):
    a = unit(mixp(modes(0.06, [1900, 3300, 5100], [1, .6, .3], [.009, .006, .004], attack=0.0002, phase_key=('lamp', key)), burst(0.01, 1500, 6000, 0.0015, ('lampn', key))))
    return unit(mixp(a, (0.09, a * 0.55)))


def ice_crack(key):
    r = rg('ice', key)
    out = np.zeros(_n(0.5))
    at = 0.0
    for i in range(int(r.integers(4, 8))):
        c = mixp(burst(0.02, 1500, 8000, 0.0018, ('icec', key, i)), modes(0.06, [r.uniform(1200, 3800)], [.6], [.009], attack=0.0002, phase_key=('icem', key, i)))
        place_mono(out, c * r.uniform(0.3, 1.0), _n(at))
        at += r.exponential(0.045)
    return unit(out)


def old_iron(key, f=420.0):
    """Rusty iron: a dead, short, dull clank."""
    y = modes(0.6, [f, f * 1.47, f * 2.09, f * 2.56], [1, .7, .45, .25], [.085, .06, .035, .022], attack=0.001, phase_key=('old', key))
    return unit(lp(mixp(y, burst(0.03, 300, 2500, 0.005, ('oldn', key)) * 0.5), 2600))


def soil(dur, key):
    return unit(mixp(grains(dur, 420, 300, 3500, 0.003, ('soil', key), lambda u: np.sin(np.pi * min(u, 1))), thump(90, 0.03, ('soilt', key), 500) * 0.4))


def water_tremble(dur, key):
    """A held ringing that begins to shiver and turns into water."""
    t = tn(dur)
    u = t / dur
    trem = 1 - 0.7 * u * (0.5 - 0.5 * np.cos(2 * np.pi * np.cumsum(9 + 8 * u) / SR))
    y = sum(a * osc(f * (1 + 0.02 * u * np.sin(2 * np.pi * (7 + i) * t))) for i, (f, a) in enumerate(((1618, 1), (3175, .4), (1180, .5))))
    y = y * trem * sm(t, 0, 0.08) * (1 - sm(t, dur * 0.7, dur))
    d = drops(dur, 26, ('wt', key), 450, 1500)[:len(y)]
    return unit(y * (1 - u * 0.7) * 0.6 + d * sm(u, 0.15, 0.8))


def roar_far(dur, key, voices=14):
    """Many men's throats far off on one open vowel, under the hooves (no words)."""
    r = rg('roar', key)
    n = _n(dur)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for i in range(voices):
        f0 = r.uniform(170, 290)
        start = r.uniform(0, 0.18)
        f = f0 * (1 + 0.12 * sm(t, start, start + 0.25)) * (1 + 0.012 * np.sin(2 * np.pi * r.uniform(5, 7) * t) + 0.01 * lp(noise(n, 'rj', key, i), 12) * 10)
        ph = 2 * np.pi * np.cumsum(f) / SR
        v = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 16))
        y += v * sm(t, start, start + 0.09)
    y += norm_pk(noise(n, 'roarn', key)) * voices * 0.09 * sm(t, 0, 0.2)
    y = bp(y, 350, 3000)
    y = peak_eq(peak_eq(y, 750, 3.0, 10), 1150, 3.5, 8)
    return unit(fade(y, 0.02, 0.03))


@lru_cache(maxsize=1)
def tank_shot():
    """A tank gun fired straight at us: a dry crack, then a deep blast with body enough (60-600 Hz) to stay heard when slowed."""
    n = _n(1.6)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(48 + 110 * np.exp(-t / 0.07)) / SR
    body = np.tanh(1.8 * (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph))) * np.exp(-t / 0.34)
    wall = lp(noise(n, 'gunwall'), 650) * np.exp(-t / 0.22)
    crack = bp(noise(n, 'guncrack'), 700, 9000) * env_ad(n, 0.0004, 0.013)
    y = body * np.minimum(1, t / 0.003) + norm_pk(wall) * 0.6 + norm_pk(crack) * 0.95
    y = unit(fade(y, 0.0003, 0.2))
    y.setflags(write=False)
    return y


def shot_swell():
    """What stays of that shot in the standing time: only its lowest part, one long soft swell with a little iron."""
    t = tn(2.4)
    low = np.sin(2 * np.pi * 47 * t) + 0.6 * np.sin(2 * np.pi * 43.2 * t + 1.0) + 0.22 * np.sin(2 * np.pi * 94.3 * t)
    iron = sum(a * np.sin(2 * np.pi * f * t + i) for i, (f, a) in enumerate(((146.8, 1.0), (148.1, .7), (401.0, .35), (622.0, .18))))
    env = sm(t, 0.0, 0.22) * np.exp(-np.maximum(t - 0.22, 0) / 0.5) * (1 - sm(t, 1.9, 2.4))
    return unit((low + iron * 0.055 * np.exp(-t / 0.6)) * env)


def heart_knock(key=0):
    """The upper layer of the heartbeat for small speakers: two soft knocks at 120-250 Hz, lub and dub."""
    def one(f, i):
        y = modes(0.14, [f, f * 1.47, f * 2.02], [1.0, 0.5, 0.18], [0.028, 0.019, 0.012], attack=0.003, phase_key=('hk', key, i))
        return unit(mixp(y, burst(0.04, 120, 420, 0.008, ('hkn', key, i), attack=0.002) * 0.3))
    return unit(mixp(one(148.0, 0), (0.27, one(176.0, 1) * 0.7)))
