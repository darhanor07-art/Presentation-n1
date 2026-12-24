"""What every slide is made of: SCENES = the living beds (layers of one period with level curves), SHOTS = the one-off sounds
of the action. All frame numbers come from cues.py."""
import numpy as np
from dsp import SR, db, sm, lp, hp, bp, noise, rg, tn, ex, modes, burst, reverb, mixp, fade, peak_eq
from instruments import note
import synth as S
from synth import fs, place
import music
from cues import C

# ------------------------------------------------------------------ beds: (layer, dB in the mix, level curve over the action, in the tail?)
# A level curve is [(frame, linear gain), ...]; it must end at 1 for a tail layer and at 0 for an action-only layer (checked).


def L(name, g, env=None, tail=True):
    return dict(name=name, g=g, env=env, tail=tail)


def E(*pts):
    return list(pts)


def storm(k=0.0):
    return [L('wind_storm', 0 + k), L('rain', -3 + k), L('rain_water', -13 + k), L('river', -2 + k), L('drone', -7)]


def garden(leaf=0, crick=-11, bird=-13, creak_g=-11, air=-9, **env):
    return [L('leaves', leaf, env.get('leaves')), L('crickets', crick, env.get('crickets')), L('birds', bird, env.get('birds')),
            L('yard_creak', creak_g, env.get('creak')), L('wind_air', air, env.get('air'))]


def _off(a, b):
    return E((0, 1), (a, 1), (b, 0))


def _on(a, b, hi=1.0, settle=None):
    return E((0, 0), (a, 0), (b, hi), (settle, 1)) if settle else E((0, 0), (a, 0), (b, 1))


def _days():
    """s17: birds in the mornings (at the pushes), crickets in the nights between them."""
    b, c = [(0, 0.0), (55, 0.0), (95, 1.6)], [(0, 1.8), (60, 1.6), (100, 0.3)]
    for p in C['s17']['pushes']:
        b += [(p - 4, 1.8), (p + 47, 0.1)]
        c += [(p - 4, 0.2), (p + 47, 1.8)]
    return b + [(650, 1.0)], c + [(650, 1.0)]


_B17, _C17 = _days()
S2 = C['s02']

SCENES = {
    's01': dict(layers=[L('wind_storm', 0), L('rain', -3), L('rain_wood', -9), L('rain_water', -12), L('river', -2),
                        L('boots_far', -3), L('boots_planks', -10), L('bridge_creak', -8), L('drone', -7)]),
    # the storm and the column die in the collapse; lapping water, drops, thin rain and torn cables are what is left
    's02': dict(layers=[L('wind_storm', -1, E((0, 1), (262, 1.2), (270, 1.0), (382, .9), (394, 0)), False),
                        L('rain', -1, E((0, 1), (382, 1), (394, 0)), False),
                        L('river', 0, E((0, 1), (382, 1), (394, 0)), False),
                        L('boots_far', -1, E((0, 1), (S2['tramp_dies'][0], 1), (S2['tramp_dies'][1], 0)), False),
                        L('boots_planks', -4, E((0, 1), (S2['tramp_dies'][0], 1.4), (S2['tramp_dies'][1], 0)), False),
                        L('lapping', 0, _on(425, 540)), L('drips', -10, _on(445, 520)), L('rain', -8, _on(455, 560)),
                        L('cables_far', -9, _on(480, 570)), L('drone', -14, _on(400, 520))]),
    's03': dict(lp=480, layers=[L('lapping', 0), L('drips', -10), L('rain', -8), L('cables_far', -9), L('drone', -12)]),
    's04': dict(layers=[L('lapping', -10, _off(30, 240), False), L('wind_air', -12),
                        L('knock', 0, E((0, 0), (C['s04']['knock0'] - 2, 0), (C['s04']['knock0'] - 1, 1)))]),
    's05': dict(layers=garden()),
    's06': dict(layers=garden()),
    's07': dict(layers=garden(creak=E((0, .5), (94, .7), (470, 1.8), (515, .8), (556, 1)))),
    's08': dict(layers=garden(creak=E((0, 1.5), (320, 1.5), (360, 1)))),
    's09': dict(layers=garden()),
    's10': dict(layers=storm() + [L('field_drum', -9, _on(C['s10']['hit'] + 6, 232))]),
    's11': dict(layers=storm(-1) + [L('boots_loose', -4, _on(C['s11']['march'], 176, 1.9, 225)), L('bridge_creak', -9)]),
    's12': dict(layers=[L('wind_storm', -1), L('rain', -5), L('river', -6, E((0, 1.4), (90, 1.4), (340, 1))),
                        L('drone', -2), L('slow_creak', -7), L('boots_loose', -8, _off(10, 80), False)]),
    's13': dict(layers=[L('spruces', -2), L('crickets', -16, _on(70, 140)), L('wind_air', -14),
                        L('static', -3, _on(C['s13']['wake'], C['s13']['wake'] + 6, 2.0, 320))]),
    's14': dict(layers=[L('static', -2, E((0, 1), (70, 1), (90, 1.5), (195, 1.4), (258, 0)), False),
                        L('spruces', -2, E((0, 1), (195, 1), (262, 0)), False),
                        L('crickets', -16, E((0, 1), (195, 1), (240, 0)), False),
                        L('space_pad', 0, _on(262, 345, 1.5, 450)), L('pings', -5, _on(425, 465))]),
    's15': dict(layers=[L('space_pad', -8, E((0, 1), (110, 1), (190, .7), (270, .6), (335, 0)), False),
                        L('pings', -5, E((0, 1), (C['s15']['tones'], 1), (195, 0)), False),
                        L('spruces', -15, _on(330, 385)), L('crickets', -21, _on(340, 395)),
                        L('radio_small', 0, E((0, 0), (373, 0), (377, .75), (398, .7), (445, 0)), False),
                        L('radio', 0, _on(392, 452))]),
    's16': dict(layers=[L('night_city', 0), L('lamp_hum', -17, _on(20, 70, 2.0, 140)), L('murmur', -6, _on(300, 405))]),
    's17': dict(layers=garden(crick=-10, bird=-9, crickets=_C17, birds=_B17,
                              creak=E((0, 0), (110, 0), (141, .25), (329, .7), (517, 1.3), (611, 1.3), (650, 1)))),
    's18': dict(layers=garden(crick=-13, bird=-15, creak_g=-10, air=-8)),
}

# how much the slide's own bed rises during the action (dB over frames; back to 0 well before A)
HUMP = {
    's01': E((0, 0), (10, 9), (230, 9), (262, 10), (342, 0)),
    's02': E((0, 0), (25, 0), (65, 3), (90, 0), (250, 0), (265, 4), (384, 2), (430, 0)),
    's03': E((0, 3), (40, 3), (100, 0)),
    's05': E((0, 3), (60, 4), (300, 4), (355, 0)),
    's06': E((0, 0), (40, 3), (320, 3), (355, 0)),
    's07': E((0, 0), (60, 3), (470, 4), (545, 0)),
    's08': E((0, 0), (40, 3), (320, 3), (355, 0)),
    's09': E((0, 0), (40, 2), (320, 2), (355, 0)),
    's10': E((0, 0), (60, 7), (190, 7), (225, 0)),
    's11': E((0, 2), (60, 6), (170, 6), (222, 0)),
    's12': E((0, 4), (90, 7), (320, 7), (348, 0)),
    's13': E((0, 3), (90, 5), (230, 2), (340, 0)),
    's17': E((0, 0), (100, 3), (600, 3), (645, 0)),
}


# ------------------------------------------------------------------ one-off sounds
class Shot:
    """Buses of a slide's action. add() places a mono sound at a FRAME."""

    def __init__(self, sid, n):
        self.sid, self.n = sid, n
        self.buses = {}

    def bus(self, room):
        if room not in self.buses:
            self.buses[room] = np.zeros((self.n, 2))
        return self.buses[room]

    def add(self, y, f, g, pan=0.0, room=None, wet=0.3):
        at = fs(f)
        place(self.bus(None), y, at, db(g), pan)
        if room and wet:
            place(self.bus(room), y, at, db(g) * wet, pan)

    def render(self):
        out = np.zeros((self.n, 2))
        for room, b in self.buses.items():
            out += b if room is None else reverb(b, room)
        return out


def tone(inst, m, dur, var=0):
    return note(inst, m, round(float(dur), 3), var)


def chord(s, f, notes, dur, g, inst='strings', room='music', wet=0.5, spread=0.7):
    for i, m in enumerate(notes):
        s.add(tone(inst, m, dur, i % 3), f + i * 0.4, g, spread * (2 * i / max(1, len(notes) - 1) - 1), room, wet)


def ting(s, f, g, pan=0.3, m=89):
    s.add(tone('celesta', m, 1.0), f, g, pan, 'music', 0.5)
    s.add(tone('bell', m - 12, 1.0), f, g - 9, pan, 'music', 0.5)


def mass_step(key, deep):
    """Hundreds of feet shifting together: one great dull step."""
    n = int(0.7 * SR)
    y = np.zeros(n)
    r = rg('mass', key)
    for i in range(90):
        S.place_mono(y, S.boot(('mass', int(r.integers(30)))) * r.uniform(0.2, 1.0), int(abs(r.normal(0, 0.03)) * SR))
    y = lp(y, 1100 - 500 * deep, 2)
    S.place_mono(y, S.thump(70 - 25 * deep, 0.16 + 0.1 * deep, ('massl', key), 500) * np.abs(y).max() * (0.6 + 0.6 * deep), 0)
    return S.unit(y)


def s01(s):
    c = C['s01']
    s.add(S.thunder(3.0, 0.1, 's01'), c['thunder'], -20, -0.3, 'far', 0.5)


def s02(s):
    """Three buses in time: before the silence (cut at 385), and after it."""
    c = C['s02']
    s.add(S.swish(2.6, 180, 900, 0.8, 'gust', 0.6), c['gust'], -8, -0.4)
    s.add(S.air_rise(2.0, 'swoop', 300, 1500), c['swoop'], -12, 0.3)
    for i, f in enumerate(c['groans']):
        g = -9 + 3.0 * i
        s.add(S.creak(1.7, 34 - 3 * i, 58 + 4 * i, S.IRON_RES, ('groan', i), tone=0.35), f - 22, g, (-0.5, 0.5)[i % 2], 'open', 0.5)
        s.add(S.creak(1.4, 75, 30, S.WOOD_RES, ('timbergroan', i)), f - 4, g - 2, (0.4, -0.4)[i % 2], 'open', 0.4)
        s.add(S.thump(48, 0.22, ('roll', i), 300), f + 6, g - 5, 0.0)
    r = rg('s02scuffle')
    a, b = c['scuffle']
    for i in range(70):
        f = r.uniform(a, b)
        if i % 3 == 0:
            s.add(S.cloth(r.uniform(0.2, 0.45), ('sc', i)), f, -22 + 5 * (f - a) / (b - a), r.uniform(-0.8, 0.8))
        else:
            s.add(S.plank_step(('scu', i)), f, -19 + 6 * (f - a) / (b - a), r.uniform(-0.8, 0.8), 'open', 0.3)
    for i in range(9):
        f = r.uniform(*c['gasp'])
        s.add(S.cloth(0.3, ('gasp', i)), f, -18, r.uniform(-0.6, 0.6))
    for i, f in enumerate(c['grab']):
        s.add(S.thump(110, 0.04, ('grab', i), 1400, 1.0), f, -12, (-0.6, 0.7, -0.2, 0.4, 0.0)[i % 5], 'open', 0.3)
        s.add(S.creak(0.5, 80, 140, S.ROPE_RES, ('grabr', i)), f + 2, -14, (-0.6, 0.7, -0.2, 0.4, 0.0)[i % 5], 'open', 0.3)
    s.add(S.swish(0.7, 300, 2400, 1.0, 'precrack', 0.95), c['crack'] - 20, -17, 0.2)
    f = c['crack']
    s.add(S.whip_crack(), f, 3, 0.1, 'far', 0.5)
    s.add(S.singing_wire(0, 3.2), f + 1, -1, -0.2, 'far', 0.6)
    s.add(S.boom(), f + 2, -2, 0.0, 'far', 0.3)
    s.add(S.thunder(2.8, 1.0, 's02'), f, -6, 0.2, 'far', 0.4)
    for i, ff in enumerate((272, 283, 296, 309, 324, 343, 360)):
        s.add(S.timber_break(('tb', i)), ff, -6 - 0.5 * i, (-0.5, 0.4, 0.0, -0.3, 0.6, -0.6, 0.2)[i], 'open', 0.4)
    for i, ff in enumerate((276, 301, 331)):
        s.add(S.creak(1.5, 60, 24, S.IRON_RES, ('fallg', i), tone=0.4), ff, -10, (0.5, -0.5, 0.2)[i], 'open', 0.4)
    sizes = (0.5, 0.8, 1.0, 0.6, 0.9, 0.7, 1.0, 0.5, 0.7, 0.4)
    for i, ff in enumerate(c['splashes']):
        s.add(S.splash(sizes[i % 10], ('sp', i)), ff, -1 + 5 * (sizes[i % 10] - 0.7), r.uniform(-0.8, 0.8), 'open', 0.35)
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    roar = S.shaped(n, [(80, -14), (200, 0), (600, -3), (1500, -10), (3000, -22)], 'roar') * sm(t, 0, 1.6) * sm(2.6 - t, 0, 0.5)
    s.add(S.unit(roar), 312, -19, 0.0)

    # ---- cut: everything above goes under water
    a0, a1 = c['silence'], c['silence'] + 14
    u = sm(np.arange(s.n) / SR, a0 / 30, a1 / 30)[:, None]
    for room, b in list(s.buses.items()):
        dull = lp(b, 260, 2)
        s.buses[room] = b * (1 - u) + dull * u * (1 - 0.93 * sm(np.arange(s.n) / SR, a1 / 30, c['surface'] / 30 + 0.6))[:, None]
    post = Shot(s.sid, s.n)
    t = tn((c['ringing_end'] - c['silence']) / 30)
    ring = (np.sin(2 * np.pi * 5870 * t) + 0.6 * np.sin(2 * np.pi * 5912 * t)) * sm(t, 0, 0.35) * np.exp(-t / 2.2) * sm(t[-1] - t, 0, 1.5)
    post.add(S.unit(ring), c['silence'], -35, 0.0)
    m = int(3.0 * SR)
    deep = S.shaped(m, [(40, -8), (80, 0), (200, -10), (400, -30)], 'underwater')
    post.add(S.unit(fade(deep, 0.6, 1.2)), c['silence'] + 4, -22)
    f = c['surface']
    up = mixp(S.splash(0.35, 'surface') * 0.8, S.swish(0.5, 250, 1400, 0.8, 'rise', 0.3) * 0.7)
    post.add(up, f - 2, -10, -0.15, 'open', 0.3)
    r = rg('runoff')
    for i in range(110):
        d = r.exponential(0.65)
        if d < 3.2:
            post.add(S.bubble(r.uniform(500, 2200), ('ro', i)), f + 4 + d * 30, -17 - 7 * d + r.uniform(-5, 2), -0.15 + r.uniform(-0.25, 0.25), 'open', 0.3)
    post.add(S.cloth(0.9, 'wetcoat'), f + 6, -17, -0.1)
    step = 30 * 60 / c['bpm']
    k = 0
    while c['heart'] + k * step <= c['heart_end'] - 10:
        hf = c['heart'] + k * step
        post.add(S.heartbeat(k), hf, -9 - 2.0 * k, 0.0)
        k += 1
    for room, b in post.buses.items():
        s.bus(room)
        s.buses[room] = s.buses[room] + b


def s03(s):
    f = C['s03']['title']
    s.add(S.drum_low(58, 0.55, 's03'), f, -4, 0.0, 'far', 0.4)
    s.add(S.unit(modes(2.4, [147, 233.5, 371, 512], [1, .6, .3, .15], [.7, .5, .35, .2], attack=0.02, phase_key='shadow')), f + 1, -17, 0.1, 'far', 0.6)


def s04(s):
    c = C['s04']
    f = c['fob']
    s.add(S.unit(mixp(burst(0.012, 900, 3500, 0.002, 'clack'), modes(0.08, [640, 1530], [1, .5], [.014, .008], phase_key='clack'))), f, -12, -0.45, 'warm', 0.3)
    t = tn(0.9)
    tw = S.osc(233 * (1 + 0.06 * np.exp(-t / 0.08) + 0.012 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / 0.3)))
    s.add(S.unit(fade((tw + 0.4 * S.osc(466 * np.ones(len(t))) * np.exp(-t / 0.1)) * np.exp(-t / 0.22), 0.002, 0.1)), f + 12, -16, -0.45, 'warm', 0.3)
    s.add(S.tick_dry('fob2', 1500), f + 16, -18, -0.45)
    for i, ff in enumerate(c['ticks']):
        s.add(S.tick_dry(('k', i), 1900 + 90 * i), ff + 64, -15, 0.0, 'warm', 0.2)
    for i, row in enumerate(c['rows']):
        for j in range(4 + i):
            s.add(S.tick_dry(('row', i, j), 1700 + 120 * j), row + j * 4.5, -13, 0.1 + 0.08 * j, 'warm', 0.2)
    chord(s, c['result'], (53, 60, 69), 1.6, -10, 'bell', spread=0.4)
    s.add(tone('felt', 53, 1.8), c['result'], -8, 0.0, 'music', 0.4)


def s05(s):
    c = C['s05']
    for i, f in enumerate(c['bird']):
        s.add(S.bird_call('high', ('s05', i)), f, -20, (0.6, -0.5, 0.3)[i % 3], 'far', 0.6)
    for i, f in enumerate(c['pushes']):
        m = (60, 64, 62, 57)[i % 4]
        s.add(tone('pizz', m, 0.4), f, -8, -0.3, 'warm', 0.3)
        s.add(tone('pizz', m + (7, -5, 6, -6)[i % 4], 0.4), f + 5, -10, -0.2, 'warm', 0.3)
        s.add(S.thump(95, 0.06, ('push', i), 800), f, -11, -0.25, 'open', 0.3)
    s.add(S.thump(72, 0.12, 'bump', 700, 0.9), c['bump'], -5, -0.2, 'open', 0.3)
    s.add(S.wood_knock('bump', 210), c['bump'] + 2, -12, -0.2, 'open', 0.3)
    for i, f in enumerate(c['stamps']):
        s.add(S.thump(88, 0.05, ('stamp', i), 1500, 1.2), f, -6, -0.45, 'open', 0.3)
        s.add(S.cloth(0.25, ('grass', i)), f, -17, -0.45)
    for i, m in enumerate((64, 63, 62, 61, 60)):
        s.add(tone('pizz', m - 5, 0.4 if i < 4 else 0.7), c['sulk'] + i * 4, -9 - 0.6 * i, -0.35, 'warm', 0.3)


def s06(s):
    c = C['s06']
    pool = (77, 79, 81, 84, 86, 89, 91)
    for i, row in enumerate(c['rows']):
        r = rg('grains', i)
        for j in range(16):
            s.add(tone('celesta', pool[int(r.integers(7))], 0.25), row + j * 1.8 + r.uniform(0, 1), -19 + r.uniform(-4, 2), 0.25 + 0.5 * j / 16, 'music', 0.6)
    chord(s, c['result'], (65, 69, 72, 79), 1.8, -12, 'celesta', spread=0.5)
    chord(s, c['result'], (53, 60, 65), 2.0, -12)
    a, b = c['run']
    for i, m in enumerate((60, 62, 65, 67, 69, 72, 74, 77)):
        s.add(tone('pizz', m, 0.35), a + i * (b - a) / 9, -12 + 0.6 * i, -0.4 + 0.06 * i, 'warm', 0.3)
    s.add(tone('pizz', 77, 0.6), b, -7, 0.1, 'warm', 0.3)


def s07(s):
    c = C['s07']
    beat = fs(23.5)
    for i, f in enumerate(c['pushes']):
        ting(s, f, -15 + 1.0 * i, 0.3, (84, 86, 89, 91, 93)[i])
        s.add(tone('pizz', (41, 41, 46, 36, 41)[i], 0.7), f, -11 + 0.6 * i, -0.2, 'warm', 0.3)
        s.add(S.thump(90, 0.05, ('p7', i), 600), f, -20 + i, -0.2)
        s.add(S.swish(1.7 + 0.1 * i, 220, 500 + 130 * i, 1.0, ('air7', i), 0.5), f + 4, -22 + 3.0 * i, 0.2 * (-1) ** i)
        if i:
            s.add(S.swish(1.4, 500 + 100 * i, 220, 1.0, ('air7b', i), 0.5), f - 44, -25 + 3.0 * i, -0.2)
    m = s.bus('music')
    mm = np.zeros_like(m)
    f0 = c['pushes'][0]
    at = lambda b: fs(f0) + int(b * beat)
    place(mm, tone('felt', 69, 1.6), at(0), 0.8)                                     # one note
    place(mm, tone('felt', 72, 1.4), at(2), 0.6)
    music.arrange(mm, at(4), beat, b0=4, b1=8, g=0.9)                                # a phrase
    music.arrange(mm, at(8), beat, b0=8, b1=12, chords='pizz', g=1.0)
    music.arrange(mm, at(12), beat, melody=('felt', 'celesta'), chords='pizz', bass=True, pad=True, b0=12, b1=16, g=1.1)
    d = s.bus(None)
    d += mm * db(-7)
    m += mm * db(-12)
    for i, mi in enumerate((72, 74, 77, 79, 81, 84)):                                # climbing to the top
        s.add(tone('celesta', mi, 0.5), c['pushes'][4] + i * 7.6, -16 + i, -0.3 + 0.1 * i, 'music', 0.5)
    apex, gone = c['apex'], c['gone']
    chord(s, apex, (65, 72, 77, 79, 81), 0.7, -8, 'strings', wet=0.3)
    ting(s, apex, -8, 0.0, 89)
    r = rg('shimmer')
    for j in range(22):
        s.add(tone('celesta', (84, 89, 91, 93)[int(r.integers(4))], 0.2), apex + j * 1.2, -17 - 0.3 * j, r.uniform(-0.8, 0.8), 'music', 0.4)
    s.die = (gone - 14, gone)


def s08(s):
    c = C['s08']
    beat = fs(23.5)
    mm = np.zeros((s.n, 2))
    music.arrange(mm, fs(c['theme']), beat, melody=('felt',), chords='pizz', bass=True, pad=True, b0=0, b1=8)
    music.arrange(mm, fs(c['theme']) + 8 * beat, beat, melody=('felt', 'celesta'), chords='pizz', bass=True, pad=True, b0=8, b1=16, g=1.05)
    mm *= (0.04 + 0.96 * sm(np.arange(s.n) / SR, 0.25, 1.3))[:, None]                # it enters softly, over the last slide's garden
    mm[:, 0] *= 0.85                                                                  # the right swing's side
    d, m = s.bus(None), s.bus('music')
    d += mm * db(-5)
    m += mm * db(-10)
    r = rg('s08thud')
    for i, f in enumerate(c['thuds']):
        s.add(S.thump(r.uniform(60, 95), 0.07, ('dull', i), 350, 0.8), f, -13 + r.uniform(-3, 2), -0.8 + r.uniform(-0.1, 0.1))
        s.add(S.creak(0.4, 40, 30, S.WOOD_RES, ('dullc', i)), f + 3, -23, -0.8)
    for f in c['pushes'][1:]:
        ting(s, f, -19, 0.55, 89)
    w = c['word']
    chord(s, w, (41, 48, 57, 60, 65, 69, 72, 79), 2.0, -8, 'strings', spread=0.9)
    chord(s, w, (65, 77), 2.0, -10, 'bell', spread=0.3)
    s.add(S.drum_low(65, 0.35, 'word'), w, -12, 0.0, 'music', 0.4)
    s.die = (336, 364)


def s09(s):
    c = C['s09']
    for i, f in enumerate(c['tings']):
        ting(s, f, -29 if f == 0 else -12, 0.45, (84, 86, 89, 91)[i])
        if f:
            s.add(tone('pizz', 53, 0.5), f, -12, 0.4, 'warm', 0.3)
    chord(s, c['bell'], (65, 72), 2.0, -8, 'bell', spread=0.2)
    pent = (65, 67, 69, 72, 74, 77, 79, 81, 84, 86)
    for i in range(c['rise_n']):
        f = c['rise'] + i * c['rise_step']
        s.add(tone('pizz', pent[i], 0.4), f, -13 + 0.8 * i, -0.5 + 0.1 * i, 'warm', 0.3)
        s.add(tone('celesta', pent[i] + 12, 0.4), f, -20 + 0.9 * i, -0.5 + 0.1 * i, 'music', 0.4)
    h = c['hit']
    chord(s, h, (53, 60, 65, 69, 72, 77), 2.4, -7)
    chord(s, h, (65, 69, 72, 89), 1.5, -12, 'celesta', spread=0.8)
    chord(s, h, (53, 65), 2.0, -9, 'bell', spread=0.2)
    s.add(S.drum_low(62, 0.45, 'x100'), h, -6, 0.0, 'music', 0.4)


def s10(s):
    c = C['s10']
    s.add(S.air_rise(3.2, 'up', 200, 2200), c['rush'], -10, -0.2)
    s.add(S.swish(2.4, 1800, 260, 0.8, 'down', 0.35), c['rush'] + 66, -13, 0.25)
    for i, f in enumerate(c['thunder']):
        s.add(S.thunder(2.8, 0.25, ('s10', i)), f, -7 - 2 * i, (-0.5, 0.5)[i], 'far', 0.4)
    for i, f in enumerate(c['drums']):
        s.add(S.drum_low(68 - 6 * i, 0.3, ('d10', i)), f, -5, (-0.3, 0.3)[i], 'far', 0.4)
    f, k = float(c['roll']), 0
    while f < c['hit'] - 1:
        u = (f - c['roll']) / (c['hit'] - c['roll'])
        s.add(S.unit(burst(0.12, 180, 2400, 0.022, ('rl', k % 6)) + modes(0.12, [190, 318], [.8, .4], [.04, .02], phase_key='rl')), f, -20 + 11 * u, 0.0, 'far', 0.3)
        f += 1.9
        k += 1
    s.add(S.drum_low(54, 0.6, 'ask'), c['hit'], -3, 0.0, 'far', 0.4)
    chord(s, c['hit'], (38, 45, 50), 0.9, -10)


def s11(s):
    c = C['s11']
    for i, f in enumerate(c['ticks']):
        s.add(S.tick_dry(('t11', i), 1800 + 60 * i), f, -11, (-0.1, 0.1)[i % 2], 'warm', 0.2)
    for i, det in enumerate((0.0, 0.2)):
        s.add(S.drum_low(60, 0.35, ('two', i)), c['two'] + det, -7, (-0.4, 0.4)[i], 'far', 0.3)
    f = c['sabre']
    sw = S.swish(0.35, 900, 3800, 1.6, 'sabre', 0.7)
    s.add(sw, f - 8, -15, 0.0)
    s.add(S.unit(modes(1.2, [1480, 2730, 4120, 5890], [1, .7, .4, .25], [.35, .24, .16, .09], attack=0.012, phase_key='sabre')), f, -19, -0.25, 'far', 0.4)
    s.add(S.drum_low(56, 0.55, 'order'), c['word'], -3, 0.0, 'far', 0.4)
    chord(s, c['word'], (38, 45, 50, 57), 1.2, -11)
    r = rg('off')
    for i in range(70):
        d = r.uniform(0, 1.8)
        s.add(S.plank_step(('m11', i % 30)), c['march'] + d * 30, -17 + r.uniform(-5, 1) - 2 * d, r.uniform(-0.7, 0.7), 'open', 0.4)


def s12(s):
    c = C['s12']
    s.add(S.air_rise(2.6, 'fly', 260, 1500), c['whoosh'], -12, 0.0)
    turns = c['turns']
    roots = (38, 38, 41, 43, 45, 46, 48, 50)
    for i, f in enumerate(turns):
        u = i / (len(turns) - 1)
        side = (-0.55, 0.55)[i % 2]
        s.add(S.creak(1.0 + 0.5 * u, 52 - 24 * u, 26 - 6 * u, S.IRON_RES, ('deck', i), tone=0.3), f - 20, -15 + 9 * u, side, 'open', 0.5)
        s.add(S.creak(0.9, 70 - 30 * u, 34, S.WOOD_RES, ('deckw', i)), f - 10, -18 + 8 * u, -side, 'open', 0.3)
        s.add(mass_step(i, u), f - 1, -7 + 10 * u, side * 0.5, 'far', 0.35)
        dur = (turns[i + 1] - f) / 30 if i + 1 < len(turns) else 0.9
        for j, iv in enumerate((0, 7) if i < 4 else (0, 7, 12, 15)):
            s.add(tone('strings', roots[i] + iv, dur, j), f - 2, -14 + 11 * u - 2 * j, (-0.3, 0.3, -0.6, 0.6)[j], 'music', 0.4)
    chord(s, turns[-1], (69, 74, 81), 0.7, -13)
    s.die = (330, 353)


def radio_scrap(kind, dur, key):
    """A second of some other station."""
    n = int(dur * SR)
    y = np.zeros(n + SR)
    if kind == 'drum':
        for i in range(int(dur / 0.17)):
            S.place_mono(y, S.drum_low(120, 0.07, i % 2) * (1 if i % 4 == 0 else 0.6), int(i * 0.17 * SR))
    elif kind == 'piano':
        for i, m in enumerate((72, 67, 64, 69, 65, 62, 67)):
            if i * 0.16 < dur:
                S.place_mono(y, tone('felt', m, 0.2), int(i * 0.16 * SR))
    elif kind == 'beep':
        at = 0.0
        for i, d in enumerate((1, 1, 3, 1, 3, 3, 1, 1)):
            if at < dur:
                t = tn(0.055 * d)
                S.place_mono(y, fade(np.sin(2 * np.pi * 940 * t), 0.004, 0.004), int(at * SR))
                at += 0.055 * (d + 1)
    elif kind == 'fiddle':
        for i, m in enumerate((74, 76, 79, 76, 81, 79)):
            if i * 0.18 < dur:
                S.place_mono(y, mixp(tone('strings', m, 0.2, 1) * 2, tone('cello', m, 0.2)), int(i * 0.18 * SR))
    elif kind == 'march':
        for i, m in enumerate((60, 60, 64, 67, 67, 64, 60)):
            if i * 0.19 < dur:
                S.place_mono(y, tone('cello', m, 0.13) + tone('cello', m + 7, 0.13, 1), int(i * 0.19 * SR))
                S.place_mono(y, burst(0.08, 300, 2000, 0.015, ('md', i)) * 0.8, int(i * 0.19 * SR))
    y = S.radio_filter(y[:n])
    return S.unit(fade(y + S.static_burst(dur, key)[:n] * np.abs(y).max() * 0.18, 0.06, 0.1))


def s13(s):
    c = C['s13']
    s.add(S.swish(3.0, 1500, 240, 0.8, 'fall13', 0.3), 14, -11, 0.0)
    s.add(S.owl(), c['owl'], -15, 0.55, 'far', 0.7)
    w = c['wake']
    s.add(S.unit(mixp(burst(0.02, 700, 3500, 0.003, 'click'), modes(0.08, [420, 1100], [1, .5], [.015, .01], phase_key='sw'))), w, -9, 0.15, 'warm', 0.3)
    t = tn(2.4)
    hum = sum(a * np.sin(2 * np.pi * f * t) for f, a in ((100, 1), (200, .5), (300, .2))) * sm(t, 0, 0.5) * sm(2.4 - t, 0, 1.2)
    s.add(S.unit(hum), w + 2, -20, 0.15)
    s.add(S.static_burst(0.8, 'wake'), w + 5, -12, 0.15, 'warm', 0.3)
    s.add(S.whistle_slide(1.1, 2600, 520, 'w1'), w + 12, -19, 0.1, 'warm', 0.3)
    for i, f in enumerate(c['scraps']):
        t = tn(0.22)
        sc = S.radio_filter(S.osc((520, 660, 440)[i] * (1 + 0.02 * np.sin(2 * np.pi * 7 * t))) + 0.4 * noise(len(t), 'sc', i) * 0.3)
        s.add(S.unit(fade(sc, 0.02, 0.05)), f, -18, 0.15, 'warm', 0.3)
        s.add(S.static_burst(0.45, ('sc', i)), f + 3, -17, 0.15, 'warm', 0.3)
    s.add(S.whistle_slide(0.8, 700, 1900, 'w2'), 308, -22, 0.2, 'warm', 0.3)


def s14(s):
    c = C['s14']
    a, b = c['tune']
    for i, (f, f0, f1, d) in enumerate(((a, 2800, 600, 1.0), (96, 500, 2300, 0.9), (121, 2100, 800, 0.8), (146, 900, 2600, 0.8), (171, 2400, 450, 1.0), (194, 600, 1500, 0.7))):
        s.add(S.whistle_slide(d, f0, f1, ('t', i)), f - 8, -21, 0.2 * (-1) ** i, 'warm', 0.3)
    for i, (kind, f) in enumerate(zip(('drum', 'piano', 'beep', 'fiddle', 'march'), c['stations'])):
        s.add(radio_scrap(kind, 0.72, ('st', i)), f, -9 if kind != 'beep' else -15, (-0.2, 0.2, -0.1, 0.15, -0.15)[i], 'warm', 0.3)
    a, b = c['away']
    s.add(S.swish((b - a) / 30 + 0.3, 300, 1700, 0.8, 'away', 0.65), a, -12, 0.0)
    a, b = c['clouds']
    s.add(S.air_rise((b - a) / 30, 'clouds14', 250, 2000), a, -13, 0.0)
    sp = c['space']
    chord(s, sp, (29, 41, 48, 55), 3.6, -11, 'strings', 'wide')
    s.add(S.boom('space'), sp, -17, 0.0, 'far', 0.4)
    a, b = c['pings']
    order = (0, 6, 11, 3, 14, 8, 1, 12, 5, 9, 2, 13, 7, 10, 4)
    import beds
    for k in range(c['n_pings']):
        i = order[k]
        f = a + k * (b - a) / c['n_pings'] + 1.7 * np.sin(k * 2.4)
        s.add(beds.one_ping(i), f, -12, -0.85 + 1.7 * ((i * 7) % 15) / 14, 'wide', 0.6)


def gold_tone(freq, amp):
    """A warm pure tone: fundamental, octave and twelfth."""
    ph = 2 * np.pi * np.cumsum(freq) / SR
    return (np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)) * amp


def s15(s):
    """Two tones of one pitch. Left pulses every 20 frames; right starts half a beat late and 3.5 Hz sharp; both errors shrink to
    nothing between lock[0] and lock[1] (beating slows, pulses meet), then the chord opens."""
    c = C['s15']
    t0, (l0, l1), ch = c['tones'], c['lock'], c['chord']
    f0 = 349.23
    n = fs(c['down'][1] - t0)
    fr = t0 + np.arange(n) / SR * 30                                             # frame of each sample
    u = sm(fr, l0, l1 - 6)
    beats = [t0 + 2 + 20 * k for k in range(10) if t0 + 2 + 20 * k <= ch - 6]
    offs = [10.0 if b < l0 else 10.0 * (1 - sm(b, l0 - 12, l1 - 14)) for b in beats]

    def pulses(frames, grow):
        env = np.zeros(n)
        for i, b in enumerate(frames):
            tt = (fr - b) / 30
            env += np.where(tt >= 0, (1 - np.exp(-np.maximum(tt, 0) / 0.012)) * np.exp(-np.maximum(tt, 0) / (0.2 + 0.25 * grow[i])), 0) * (0.75 + 0.45 * grow[i])
        return env

    grow = [sm(b, l0, l1) for b in beats]
    hold = sm(fr, t0, t0 + 30) * (0.17 + 0.33 * u ** 1.5) * sm(c['down'][1] - fr, 0, 45) * (1 - 0.45 * sm(fr, ch + 10, ch + 50))
    detune = 3.5 * (1 - sm(fr, l0, l1 - 8))
    stop = sm(ch + 12 - fr, 0, 14)
    left = gold_tone(np.full(n, f0), pulses(beats, grow) * stop + hold)
    right = gold_tone(f0 + detune, pulses([b + o for b, o in zip(beats, offs)], grow) * stop + hold)
    st = np.stack([0.8 * left + 0.5 * right, 0.5 * left + 0.8 * right], axis=1)
    st = st / np.abs(st).max() * db(-9)
    s.bus(None)[fs(t0):fs(t0) + n] += st
    s.bus('music')
    s.buses['music'][fs(t0):fs(t0) + n] += st * 0.35
    for i, (b, o) in enumerate(zip(beats, offs)):                                 # a soft wooden attack marks each pulse
        g = -22 + 5 * grow[i]
        s.add(tone('felt', 65, 0.25), b, g, -0.6, 'music', 0.3)
        s.add(tone('felt', 65, 0.25, 3), b + o, g, 0.6, 'music', 0.3)
    # the chord opens: one voice after another, then the whole wide thing
    for k, (m, at) in enumerate(((53, 232), (60, 248), (41, 262), (72, 272), (69, 281), (77, 288))):
        at = at - 270 + ch - 30
        s.add(tone('strings', m, (ch + 36 - at) / 30, k % 3), at, -15 + 1.0 * k, (-0.3, 0.4, 0.0, -0.6, 0.6, 0.2)[k], 'wide', 0.5)
    chord(s, ch - 2, (29, 41, 48, 53, 57, 60, 65, 67, 69, 72, 77, 81), 1.6, -5, 'strings', 'wide', 0.6, 0.95)
    chord(s, ch - 2, (53, 60, 65, 69), 1.5, -12, 'pad', 'wide', 0.6, 0.6)
    chord(s, ch, (65, 77, 84), 2.0, -10, 'bell', 'wide', 0.5, 0.5)
    s.add(S.drum_low(55, 0.6, 'lock'), ch, -9, 0.0, 'wide', 0.3)
    for j, m in enumerate((72, 77, 79, 81, 84, 89, 91, 93)):
        s.add(tone('celesta', m, 1.0), ch + 1 + j * 2.6, -14 - 0.5 * j, -0.8 + 0.23 * j, 'wide', 0.6)
    a, b = c['down']
    s.add(S.swish((b - a) / 30, 1100, 220, 0.8, 'down15', 0.65), a + 26, -19, 0.0)
    s.add(S.unit(mixp(burst(0.02, 700, 3000, 0.003, 'on'), modes(0.08, [380, 940], [1, .5], [.015, .01], phase_key='on'))), c['radio'] - 3, -20, 0.1, 'warm', 0.4)
    s.die = (ch + 45, c['radio'] + 30)


def s16(s):
    c = C['s16']
    for i, f in enumerate(c['calls']):
        for j, (m, d, at) in enumerate(((57, 0.3, 0), (60, 0.3, 8), (62, 0.75, 16))):
            s.add(tone('cello', m, d), f + at, -8 + i, -0.05, 'far', 0.5)
    f = c['answer']
    s.add(S.unit(mixp(burst(0.015, 800, 3000, 0.002, 'latch'), modes(0.1, [520, 1380], [1, .5], [.016, .01], phase_key='latch'),
                      (0.09, burst(0.02, 500, 2000, 0.004, 'latch2')))), f - 4, -13, 0.55, 'far', 0.3)
    for j, m in enumerate((81, 84, 86)):
        s.add(tone('celesta', m, 0.7), f + j * 7, -11, 0.55, 'far', 0.5)
    r = rg('ten')
    for i in range(10):
        f = c['ten'] + i * 1.8 + r.uniform(0, 1.5)
        o = (0, -12, 0, -12, 0, 0, -12, 0, -12, 0)[i]
        pan = r.uniform(-0.9, 0.9)
        for j, m in enumerate((81, 84, 86)):
            s.add(tone('celesta' if i % 3 else 'pizz', m + o if i % 3 else m + o - 12, 0.5), f + j * 6, -15 + r.uniform(-2, 2), pan, 'far', 0.5)
    a, b = c['city']
    pent = (53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89)
    r = rg('city')
    for i in range(420):
        u = r.random() ** 0.55                                                   # more and more of them
        f = a + u * (b - a + 8)
        hi = int(4 + 12 * u)
        m = pent[int(r.integers(0, hi))]
        inst = ('pizz', 'celesta', 'pizz', 'bell', 'felt')[int(r.integers(5))]
        if inst == 'bell' and r.random() < 0.6:
            inst = 'celesta'
        s.add(tone(inst, m, 0.4, int(r.integers(2))), f, -24 + 7 * u + r.uniform(-5, 2), r.uniform(-0.95, 0.95), 'wide', 0.5)
    for k, (at, notes) in enumerate(((248, (41, 53)), (272, (60, 65)), (294, (67, 69)), (316, (72, 77)), (332, (79, 81)))):
        at = at - 235 + a
        chord(s, at, notes, (b + 30 - at) / 30, -13 + k, 'strings', 'wide', 0.6, 0.85)
    chord(s, b, (41, 48, 53, 57, 60, 65, 67, 72), 1.2, -8, 'strings', 'wide', 0.6, 0.95)
    chord(s, b, (65, 77), 2.0, -13, 'bell', 'wide', 0.5, 0.4)
    chord(s, c['title'], (65, 72, 77), 1.8, -12, 'bell', 'wide', 0.5, 0.4)                # the title lands
    s.add(S.drum_low(60, 0.45, 'public'), c['title'], -15, 0.0, 'wide', 0.3)
    s.die = (b + 30, c['city'][1] + 76)


def s17(s):
    c = C['s17']
    p = c['pushes']
    beat = fs(23.5)
    r = rg('dawn')
    for i in range(14):
        f = c['birds0'] + r.uniform(0, 60)
        s.add(S.bird_call('high' if i % 3 else 'low', ('dawn', i)), f, -22 + 6 * (f - c['birds0']) / 60, r.uniform(-0.8, 0.8), 'far', 0.6)
    for i, f in enumerate(p):
        s.add(S.thump(90, 0.05, ('p17', i), 600), f, -18 + 0.8 * i, -0.2, 'open', 0.3)
        if i:
            s.add(S.swish(2.2, 350, 900, 0.8, ('day', i), 0.55), f - 62, -23, -0.6 + 0.24 * i)
    s.add(tone('pizz', 65, 0.8), p[0], -6, -0.1, 'music', 0.5)                        # day 1: one pluck
    s.add(tone('pizz', 69, 0.8), p[1], -6, -0.1, 'music', 0.5)                        # day 2: a second voice
    s.add(tone('pizz', 53, 0.8), p[1] + 11.75, -9, 0.3, 'music', 0.5)
    mm = np.zeros((s.n, 2))
    music.arrange(mm, fs(p[2]), beat, b0=0, b1=4, g=1.0)
    music.arrange(mm, fs(p[3]), beat, chords='pizz', b0=4, b1=8, g=1.05)
    music.arrange(mm, fs(p[4]), beat, melody=('felt', 'celesta'), chords='pizz', bass=True, b0=8, b1=12, g=1.1)
    music.arrange(mm, fs(p[5]), fs(14.5), melody=('felt', 'celesta', 'strings'), chords='pizz', bass=True, pad=True, b0=12, b1=14, g=1.15)
    d, m = s.bus(None), s.bus('music')
    d += mm * db(-5)
    m += mm * db(-10)
    f = c['last_chord']
    chord(s, f, (41, 53, 60, 65, 69, 72, 77), 0.35, -9, 'strings', wet=0.25, spread=0.8)
    chord(s, f, (65, 77), 1.0, -12, 'bell', wet=0.25, spread=0.3)
    s.die = (f + 3, f + 14)


def s18(s):
    f = C['s18']['bell']
    s.add(tone('bell', 65, 2.4), f, -6, 0.1, 'wide', 0.5)
    s.add(tone('bell', 53, 2.4), f, -11, -0.1, 'wide', 0.5)
    s.add(tone('strings', 41, 2.3), f, -9, -0.3, 'wide', 0.5)
    s.add(tone('strings', 48, 2.3, 1), f + 4, -12, 0.3, 'wide', 0.5)


SHOTS = {k: v for k, v in globals().items() if k in SCENES and callable(v)}
