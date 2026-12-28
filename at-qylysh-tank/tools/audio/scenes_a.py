"""s01-s05: the gallop, the stopped moment, winter in the village, the station in spring, the ring."""
import numpy as np
from dsp import SR, lp, hp, bp, noise, rg, sm, norm_pk, fade, env_ad, mixp
import synth as S
from synth import fs, pan2
import instruments as I
import hooves as H
import tank as T
import qobyz as Q
import dombyra as D
import foley as F
import ambience as A
from core import Film, cues, cue, span, nsamp, TOTAL

sec = lambda f: f / 30.0
fr = lambda s: s * 30.0


def gallop_horse(film, key, t0, t1, gain, pan, far, bus='fx', jitter=0.006, offset=0.0, wet=None):
    """A horse galloping from t0 to t1 seconds (film time)."""
    i = -1
    while True:
        i += 1
        ev = H.stride_events(key, i, jitter)
        if t0 + offset + ev[0][0] >= t1:
            return
        for t, leg, var, w in ev:
            at = t0 + offset + t
            if at < t1:
                film.put(bus, H.hoof(leg, var), fr(at), gain * w, pan + 0.06 * (leg - 1.5) * (1 - far), far, wet=wet)


def panned(y, p):
    """Mono sound with a moving pan (array -1..1)."""
    return y[:, None] * pan2(p)


# ------------------------------------------------------------------ s01
def s01():
    """First person at full gallop; the tank; the shell; time runs out at 92..102."""
    world = Film(0, 150)
    end = 3.55
    g0 = cue('gallop', 0)[0] / 30
    r = rg('s01')
    # own horse
    i = 0
    while i * H.STRIDE < end:
        for t, leg, var, w in H.stride_events('own', i, 0.004):
            f = fr(g0 + t)
            world.put('fx', H.hoof(leg, var), f, 0.80 * w, 0.10 * (leg - 1.5), 0.0)
            world.put('fx', H.jingle((i * 4 + leg) % 11), f + 0.2, 0.050 * w * r.uniform(0.6, 1.3), (-0.3, 0.25, -0.15, 0.35)[leg], 0.0)
        world.put('fx', H.leather(i % 6), fr(i * H.STRIDE + 0.245), 0.13, 0.18)
        world.put('fx', H.jingle(11 + i % 5), fr(i * H.STRIDE + 0.36), 0.045, -0.25)
        world.put('fx', H.gallop_breath(i % 7), fr(i * H.STRIDE + 0.22), 0.34, 0.04, 0.0, wet=0.05)
        world.put('fx', F.grains(0.2, 90, 500, 5000, 0.002, ('clod', i)), fr(i * H.STRIDE + 0.1 + r.uniform(0, .2)), 0.10, r.uniform(-0.8, 0.8), 0.1)
        i += 1
    # the others: two riders ahead left and right, four farther out
    for k, (pan, far, gain) in enumerate(((-0.75, 0.30, 0.55), (0.8, 0.36, 0.5), (-0.95, 0.55, 0.45), (0.55, 0.58, 0.4), (-0.45, 0.65, 0.4), (0.95, 0.62, 0.4))):
        gallop_horse(world, ('mate', k), g0, end, gain, pan, far, offset=r.uniform(0.02, 0.48), jitter=0.012)
    # the friend beside us on the left: his horse close by, one shout with the wind in it (no words)
    a, b = cue('friend', 0)
    gallop_horse(world, ('friend', 0), g0, sec(b + 26), 0.62, -0.8, 0.10, offset=0.21, jitter=0.01)
    world.put('fx', F.roar_far(span(a, b), 'friend', 3), a, 0.17, -0.62, 0.12, wet=0.1)
    # wind in the ears, breathing with the stride
    w = A.wind('ears', end + 1, 's01', 0.8)
    t = np.arange(len(w)) / SR
    w *= (1 + 0.30 * np.cos(2 * np.pi * (t / H.STRIDE - 0.55)))[:, None]
    world.bed(w, 0, fr(end + 0.5), fin=0.004, fout=0.3, gain=0.085)
    hiss = A.wind('air', end + 1, 's01h', 0.8)
    world.bed(hiss * (1 + 0.45 * np.cos(2 * np.pi * (t[:len(hiss)] / H.STRIDE - 0.5)))[:, None], 0, fr(end + 0.5), fin=0.004, fout=0.3, gain=0.020)
    # the blade's glint and the horse's ears
    world.put('fx', F.glint_ping(1, 5600), 48, 0.085, 0.55, 0.0, wet=0.35)
    world.put('fx', F.ear_flick(1), cues('ears', 0, 120)[0], 0.16, 0.05)
    # the tank: growing out of the smoke, coming to the centre
    a, b = cue('tank', 0)
    dur = span(a, b) + 0.4
    y = T.engine(dur, 's01', 29, 37) * 0.8 + T.tracks(dur, 's01') * 0.62
    t = np.arange(len(y)) / SR
    u = np.clip(t / span(a, b), 0, 1)
    y = lp(y, 550) * (1 - u ** 1.5) + lp(y, 7000) * u ** 1.5
    y *= (0.10 + 0.90 * u ** 1.6) * sm(t, 0, 0.12)
    world.put('fx', panned(y, -0.35 * (1 - u)), a, 1.25, wet=0.12)
    world.bake()
    # the shell, close on the left
    shell = Film(0, 150)
    f = cues('shell', 0, 120)[0]
    shell.put('fx', F.shell_crack(1), f, 0.89, -0.55, 0.0, wet=0.25, room='open')
    shell.put('fx', F.shell_blast(1), f, 1.16, -0.35, 0.0, wet=0.3, room='open')
    shell.put('fx', F.grains(1.0, 260, 700, 6000, 0.0022, 'grit', lambda u: np.sin(np.pi * min(1, u * 1.4) ) if u < 0.7 else 0.2), f + 6, 0.28, -0.6, 0.0)
    shell.put('fx', F.glint_ping(9, 4300), f + 1, 0.05, -0.2)
    shell.bake()
    # deafness: for half a second everything but the blast is behind a wall
    n = world.n
    t = np.arange(n) / SR
    t0 = sec(f)
    # (it half lifts as time begins to slow, so that the slowing is heard)
    deaf = sm(t, t0 + 0.004, t0 + 0.03) * (1 - 0.55 * sm(t, t0 + 0.2, t0 + 0.3) - 0.45 * sm(t, t0 + 0.4, t0 + 0.55))
    for b_ in world.bus:
        x = world.bus[b_]
        world.bus[b_] = x * (1 - deaf)[:, None] + lp(x, 420, 3) * (deaf * 0.75)[:, None] + shell.bus[b_]
    # time runs out: rate 1 -> 0 like a tape stopped by hand
    a, b = cue('slowdown', 0)
    T0, D_ = sec(a), sec(b - a)
    u = np.clip((t - T0) / D_, 0, 1)
    pos = np.where(t < T0, t, T0 + D_ * (u - u * u / 2) / 1.0)
    gain = np.where(t < T0, 1.0, np.sqrt(np.clip(1 - u, 0, 1))) * (1 - sm(t, sec(b) - 0.035, sec(b)))
    out = Film(0, 150)
    for b_ in out.bus:
        x = world.bus[b_]
        for ch in range(2):
            out.bus[b_][:, ch] = np.interp(pos * SR, np.arange(n), x[:, ch]) * gain
    # the shell's moment sits 1 dB under the second word of the charge, which is the biggest of the film
    f = cues('shell', 0, 120)[0]
    dip = sm(t, sec(f) - 0.05, sec(f)) * (1 - sm(t, sec(f) + 0.3, sec(f) + 0.45))
    for x in out.bus.values():
        x *= (1 - (1 - 10 ** (-2.1 / 20)) * dip)[:, None]
    # the tank fires at us as time runs out: its own tape stop, so it starts whole, sinks in pitch and is swallowed
    f = cues('tankshot', 0, 150)[0]
    d = sec(b - f)
    k = int(round(d * SR))
    v = np.arange(k) / k
    y = np.interp(d * (v - 0.43 * v * v) * SR, np.arange(len(F.tank_shot())), F.tank_shot())
    y *= 1 - sm(v * d, d - 0.012, d)
    out.put('fx', y, f, 1.25, 0.0, 0.0, wet=0.0)
    return out


# ------------------------------------------------------------------ s02
def s02():
    """Time stands: heart, a thin glassy ring, air; one long low note of the qobyz; the white rush."""
    m = Film(102, 300)
    for k, f in enumerate(cues('heart', 102, 270)):
        m.put('fx', S.heartbeat(k % 3), f, 0.62, 0.0, wet=0.08)
    m.put('fx', F.shot_swell(), cue('freeze', 0, 200)[0], 0.55, 0.0, wet=0.12, room='wide')
    m.bed(A.ring(6.2, 's02'), 102, 275, fin=0.7, fout=0.8, gain=0.0065, bus='fx')
    m.bed(A.wind('air', 6.2, 's02', 0.9), 102, 272, fin=0.5, fout=0.4, gain=0.016)
    # hanging clods: now and then one grain ticks
    r = rg('s02')
    for i in range(7):
        m.put('fx', F.grains(0.12, 40, 2000, 7000, 0.0015, ('hang', i)), 112 + i * 17 + r.uniform(0, 8), 0.045, r.uniform(-0.8, 0.8), 0.1, wet=0.7, room='wide')
    # the lens swings round past the ear
    a, b = cue('whip', 0)
    sw = S.swish(span(a, b) + 0.1, 160, 750, 0.8, 'whip', 0.55)
    m.put('fx', panned(sw, np.linspace(0.7, -0.5, len(sw))), a, 0.12, wet=0.3)
    # qobyz: one low D with a bow change
    t0 = 3.75
    q = Q.phrase([(0.0, 2.75, 50, 0.72), (2.72, 2.9, 50, 0.95)], 's02', vib=0.015, breath=1.25)
    m.put('music', q, fr(t0), 0.42, -0.08, 0.0, wet=0.55, room='wide')
    # the white rush into the scarf
    a, b = cue('push', 0)
    d = span(a, b) + 0.5
    x = A.wind('air', d, 'rush', 0.9)[:int(d * SR)]
    t = np.arange(len(x)) / SR
    env = sm(t, 0, span(a, b)) ** 2 * (1 - sm(t, span(a, b) - 0.02, d))
    x = hp(x, 500) * env[:, None]
    m.put('fx', x, a, 0.11, wet=0.2)
    return m


# ------------------------------------------------------------------ s03
def s03():
    """Winter, the mother, the horse; the square; only a few stay lit."""
    m = Film(262, 560)
    r = rg('s03')
    a, b = cue('winter', 0)
    m.bed(A.wind('winter', span(a, b) + 1, 's03'), a - 6, b + 26, fin=0.5, fout=1.4, gain=0.030)
    for i, f in enumerate(cues('sleighbell', 270, 540)):
        m.put('fx', F.sleigh_bell(i), f, 0.11 - 0.03 * i, (0.45, -0.35)[i % 2], 0.25)
    m.put('fx', F.soft_cloth(0.5, 'scarf', 500, 3000, 5), 271, 0.09, -0.05)
    m.put('fx', F.soft_cloth(0.35, 'scarf2', 500, 3000, 9), 283, 0.07, 0.08)
    m.put('fx', F.pat(1), cues('pat', 270, 540)[0], 0.32, 0.0)
    for i, f in enumerate((279, 303, 310, 318, 323)):
        m.put('fx', F.snow_step(i), f, 0.20, -0.25 + 0.12 * i, 0.12)
    m.put('fx', H.snort(1, True), 289, 0.10, 0.35, 0.2)
    f = cues('wipe', 270, 540)[0]
    sw = S.swish(0.45, 110, 480, 1.0, 'post', 0.5)
    m.put('fx', panned(sw, np.linspace(-0.9, 0.9, len(sw))), f - 6, 0.14)
    f = cues('saddle', 270, 540)[0]
    m.put('fx', H.leather(7, 0.3), f, 0.22, -0.1)
    m.put('fx', S.wood_knock('saddle', 210), f + 1, 0.10, -0.1)
    f = cues('mount', 270, 540)[0]
    m.put('fx', F.soft_cloth(0.3, 'mount', 300, 2400, 6), f, 0.17, -0.05)
    m.put('fx', H.leather(9, 0.34), f + 4, 0.26, 0.0)
    m.put('fx', S.thump(85, 0.05, 'seat', 500), f + 8, 0.32, 0.0)
    m.put('fx', H.jingle(3), f + 9, 0.10, 0.1)
    m.put('fx', H.snort(2, True), f + 14, 0.09, 0.15, 0.1)
    # the square opens: many quiet horses
    a, b = cue('crane', 0)
    for i in range(64):
        f = r.uniform(a - 4, 500)
        far, pan = r.uniform(0.45, 0.85), r.uniform(-0.95, 0.95)
        k = i % 8
        g = sm(f, a - 4, a + 40) * (1 - sm(f, 440, 500))
        if k == 0:
            m.put('fx', H.snort(i % 4 + 3, True), f, 0.13 * g, pan, far)
        elif k < 4:
            m.put('fx', H.walk_step(i, i % 4), f, 0.22 * g, pan, far)
        elif k < 6:
            m.put('fx', H.jingle(i % 13), f, 0.06 * g, pan, far)
        else:
            m.put('fx', H.leather(i % 7), f, 0.08 * g, pan, far)
    # theme on dombyra, a slow cradle song
    t0 = sec(281)
    for i, (t, note, d) in enumerate(D.theme(D.THEME[:9], 1.0)):
        soft = 1.0 if t0 + t < sec(440) else 0.6
        m.put('music', D.pluck(note, i % 3, 2), fr(t0 + t), 0.34 * soft, 0.12, 0.0, wet=0.22, room='warm')
        if d >= 1:                                                   # a quiet brush of the second string under long notes
            m.put('music', D.strum(50 if i % 2 == 0 else 57, 45, i % 3, 1), fr(t0 + t + 0.5), 0.10 * soft, 0.05, 0.0, wet=0.2, room='warm')
    m.put('music', D.strum(50, 45, 2, 2), cues('number', 340, 400)[0], 0.20, 0.05, wet=0.3, room='warm')
    # low strings under it as the square opens, gone when the light leaves
    for note, s, d, g, pan in ((38, 352, 2.0, 0.55, -0.2), (45, 352, 2.0, 0.45, 0.25), (53, 360, 1.8, 0.28, -0.4),
                               (46, 405, 1.0, 0.55, -0.2), (53, 405, 1.0, 0.40, 0.3), (57, 412, 0.8, 0.22, 0.45)):
        y = I.note('strings', note, d, note % 3)
        t = np.arange(len(y)) / SR
        m.put('music', y * (1 - sm(t, sec(468 - s) - 0.9, sec(468 - s))), s, g, pan, 0.0, wet=0.4, room='wide')
    y = I.note('cello', 38, 2.4, 1)
    m.put('music', y * (1 - sm(np.arange(len(y)) / SR, 1.6, 2.7)), 385, 0.22, 0.0, wet=0.35, room='wide')
    # one high cold note
    a, b = cue('lightout', 0)
    d = sec(545 - a)
    y = A.ring(d, 'cold', (1174.66, 2349.3, 3523.0), (1.0, 0.18, 0.05))
    t = np.arange(len(y)) / SR
    m.put('music', y * (sm(t, 0, sec(b - a)) * (1 - sm(t, d - 1.3, d)))[:, None], a, 0.034, wet=0.6, room='wide')
    m.put('fx', F.deep_hit('light', 44, 0.45), cues('number', 420, 480)[0], 0.55, 0.0, wet=0.25, room='far')
    a, b = cue('flake', 0)
    for i in range(5):
        m.put('fx', F.glint_ping(20 + i, (4186, 4699, 5274, 6272, 7040)[i]), a + 4 + 6 * i, 0.018, -0.3 + 0.15 * i, wet=0.7, room='wide')
    return m


# ------------------------------------------------------------------ s04
def s04():
    """Spring at the station; the rifle goes, the sabre comes; the weapons laid out."""
    m = Film(530, 850)
    r = rg('s04')
    a, b = cue('spring', 0)
    m.bed(A.wind('spring', span(a, b) + 1.5, 's04'), a - 6, b + 16, fin=0.8, fout=0.8, gain=0.018)
    for i, (f, pan, d) in enumerate(((543, -0.6, 2.6), (600, 0.7, 1.9), (648, -0.3, 2.2), (690, 0.5, 2.8), (760, -0.7, 1.4))):
        m.put('fx', F.lark(d, i), f, 0.040, pan, 0.45, wet=0.5)
    for i in range(9):                                               # blossom stirring
        m.put('bed', F.grains(1.1, 70, 2500, 8000, 0.004, ('leaf', i), lambda u: np.sin(np.pi * min(u, 1))), 545 + 29 * i + r.uniform(-8, 8), 0.035, r.uniform(-0.8, 0.8), 0.25)
    for i, f in enumerate((553, 578, 628, 655)):                     # steaming breath
        m.put('fx', F.breath(0.75, ('st', i)), f, 0.075, (-0.3, -0.25, 0.3, 0.25)[i], 0.1)
    # dombyra walking lightly
    walk = (50, 57, 62, 57, 53, 60, 57, 55, 50, 57, 62, 65, 64, 60, 57, 55)
    for i in range(24):
        t = sec(546) + i * 0.375 * (1 + (i % 2) * 0.0) + (0.035 if i % 2 else 0)
        if t > sec(668):
            break
        m.put('music', D.pluck(walk[i % 16], i % 3, 1), fr(t), 0.20 if i % 4 == 0 else 0.13, -0.18, 0.05, wet=0.2, room='warm')
    f = cues('rifle', 540, 810)[0]
    m.put('fx', F.rifle(1), f, 0.48, -0.15)
    m.put('fx', F.empty_crate(1), cues('emptycrate', 540, 810)[0], 0.55, -0.05)
    m.put('fx', F.sabre_on_hands(1), cues('sabre_on_hands', 540, 810)[0], 0.34, 0.08, 0.0, wet=0.25, room='open')
    m.put('fx', F.glint_ping(2, 5900), cues('glint', 600, 700)[0], 0.060, 0.4, wet=0.4)
    m.put('fx', F.soft_cloth(0.5, 'turn', 300, 2000, 4), 648, 0.08, -0.1)
    # the flight over the tarpaulin
    a, b = cue('flight', 0)
    x = A.wind('steppe', span(a, b) + 1, 'flight', 0.8)
    m.bed(x, a, b, fin=1.2, fout=0.5, gain=0.016)
    for i, f in enumerate(cues('count', 670, 800)):
        m.put('fx', F.metal_tick(i, (2350, 2350, 2350, 2900)[i]), f, 0.42, (-0.25, 0.0, 0.25, 0.1)[i], 0.0, wet=0.25, room='open')
    for i, (note, f) in enumerate(zip((50, 53, 55, 57), cues('count', 670, 800))):
        m.put('music', D.pluck(note, i, 1), f, 0.20, -0.1, wet=0.3, room='warm')
    a, b = cue('sabres', 0)
    t, gap, i = sec(a) + 0.17, 0.165, 0
    while t < sec(b):
        u = (t - sec(a)) / sec(b - a)
        m.put('fx', F.metal_tick(('blade', i % 17), 3200 + 2600 * u + r.uniform(-300, 300)), fr(t), 0.085 + 0.08 * u * r.uniform(0.5, 1), r.uniform(-0.2, 0.2) - 0.6 * np.cos(i * 1.7) * u, 0.05 + 0.2 * r.random())
        t += gap * r.uniform(0.85, 1.15)
        gap = max(0.014, gap * 0.91)
        i += 1
    a, b = cue('blade_to_water', 0)
    m.put('fx', F.water_tremble(span(a, b) + 0.5, 'b2w'), a, 0.13, 0.0, wet=0.4)
    return m


# ------------------------------------------------------------------ s05
def s05():
    """The water shivers; tanks behind the horizon; the lens goes up; the ring shuts."""
    m = Film(800, 1100)
    m.bed(A.wind('steppe', 6, 's05a'), 806, 930, fin=0.6, fout=0.8, gain=0.014)
    rip = cues('ripple', 800, 900)
    for i, f in enumerate(rip):
        g = 0.34 + 0.09 * i
        m.put('fx', F.ripple_pulse(i % 3), f, g, 0.0, 0.0, wet=0.2, room='far')
        m.put('fx', F.drops(0.25, 24, ('rip', i), 700, 2200), f + 1.5, 0.028 + 0.006 * i, -0.15)
    for i, f in enumerate((814, 829, 842)):
        m.put('fx', F.slurp(0.45 if i < 2 else 0.25, i), f, 0.14, -0.2)
    m.put('fx', F.ear_flick(5), cues('ears', 800, 900)[0], 0.22, -0.15)
    f = cues('snort', 800, 900)[0]
    m.put('fx', H.snort(5), f - 0.45, 0.34, -0.2, 0.0)
    m.put('fx', H.jingle(8), f + 5, 0.08, -0.2)
    # tanks behind the horizon
    a, b = cue('tanks_far', 0)
    b = cues('ring_shut', 800, 1100)[0]
    d = span(a, b) + 0.3
    y = T.engine(d, 's05a', 27, 31) * 0.8 + T.tracks(d, 's05a', 13) * 0.45
    z = T.engine(d, 's05b', 33, 34) * 0.8 + T.tracks(d, 's05b', 15) * 0.4
    t = np.arange(len(y)) / SR
    env = sm(t, 0, 1.6) * (0.35 + 0.65 * sm(t, 0, sec(908 - a))) * (1 - 0.45 * sm(t, sec(912 - a), sec(940 - a))) * (1 - sm(t, sec(b - a) - 0.45, sec(b - a)))
    m.put('fx', y * env, a, 0.33, -0.55, 0.55, wet=0.45)
    m.put('fx', z * env, a, 0.27, 0.6, 0.65, wet=0.5)
    # the lens shoots up
    a, b = cue('rise', 0)
    m.put('fx', S.air_rise(span(a, b) + 0.5, 'rise', 180, 900), a, 0.22, 0.0, wet=0.3)
    m.bed(A.wind('high', 6, 's05h', 0.9), 914, 1046, fin=0.8, fout=0.5, gain=0.040)
    # two lines creep toward each other in semitones and shut
    shut = cues('ring_shut', 800, 1100)[0]
    d = sec(shut - 908)
    step = d / 6
    up = Q.phrase([(i * step, step + 0.02, n, 0.35 + 0.1 * i) for i, n in enumerate((56, 55, 54, 53, 52, 51))] + [(d, 0.3, 50, 1.0)], 'creep', vib=0.004, glide=0.07)
    t = np.arange(len(up)) / SR
    m.put('music', up * (1 - sm(t, d + 0.05, d + 0.3)), 908, 0.34, 0.45, wet=0.45, room='wide')
    for i, n in enumerate((44, 45, 46, 47, 48, 49, 50)):
        ln = step if i < 6 else 0.1
        y = I.note('cello', n, ln, i % 2) * 0.8 + I.note('strings', n - 12, ln, i % 2)[:len(I.note('cello', n, ln, i % 2))] * 0.7
        tail = np.arange(len(y)) / SR
        y = y * (1 - sm(tail, ln + 0.02, ln + 0.22))
        m.put('music', y, fr(sec(908) + i * step), 0.28 + 0.05 * i, -0.45, wet=0.4, room='wide')
    m.put('fx', F.deep_hit('ring', 49, 0.6, 0.0), shut, 1.0, 0.0, wet=0.3, room='far')
    y = F.deep_hit('ringiron', 73.4, 0.3, 0.9)
    m.put('fx', y, shut, 0.45, 0.0, wet=0.45, room='wide')
    # then only wind
    m.bed(A.wind('steppe', 4, 's05c', 0.9), shut + 6, 1062, fin=1.0, fout=0.6, gain=0.020)
    a, b = cue('cloud', 0)
    x = lp(A.wind('high', 2, 'cloud', 0.9), 420)
    m.bed(x, a, b + 4, fin=0.45, fout=0.5, gain=0.045)
    return m
