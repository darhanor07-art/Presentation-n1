"""s06-s11: the dawn ravine, the charge, the silence, the car, the seasons, today."""
import numpy as np
from dsp import SR, lp, hp, bp, noise, rg, sm, norm_pk, fade, mixp
import synth as S
import instruments as I
import hooves as H
import tank as T
import qobyz as Q
import dombyra as D
import foley as F
import ambience as A
from core import Film, cues, cue, span, nsamp
from scenes_a import gallop_horse, panned, sec, fr


def cut_after(film, f, ms=25):
    """Everything in the scene stops at frame f."""
    film.bake()
    i = film.at(f)
    n = int(ms / 1000 * SR)
    for x in film.bus.values():
        x[i:i + n] *= np.linspace(1, 0, n)[:, None][:len(x[i:i + n])]
        x[i + n:] = 0
    return film


# ------------------------------------------------------------------ s06
def s06():
    """Before sunrise: a trickle, one bird, hooves close by; the hand on the neck; seven sabres; the start."""
    m = Film(1040, 1290)
    r = rg('s06')
    m.bed(A.wind('air', 8, 's06', 0.9), 1046, 1262, fin=0.8, fout=0.05, gain=0.0055)
    for i in range(10):                                              # the trickle
        d = F.drops(1.0, 30, ('trickle', i), 700, 2300)
        x = bp(noise(len(d), 'trk', i), 900, 3800) * np.sin(np.pi * np.arange(len(d)) / len(d))
        g = 0.55 if 1108 < 1050 + i * 20 < 1180 else 1.0
        m.put('bed', d * 0.8 + x * 0.025, 1048 + i * 20, 0.045 * g, 0.55, 0.25)
    for i, (f, pan) in enumerate(((1064, -0.7), (1097, -0.6), (1184, -0.75))):
        m.put('fx', S.bird_call('high', ('dawn', i)), f, 0.050, pan, 0.45, wet=0.6)
    a, b = cue('legs_walk', 0)
    for h, (off, pan0) in enumerate(((0.0, -0.9), (0.23, -1.0))):
        t, k = sec(a) + off, 0
        while t < sec(b) + 0.2:
            u = (t - sec(a)) / sec(b - a)
            pan = float(np.clip(pan0 + 1.7 * u, -0.9, 0.9))
            g = 0.9 * (1 - 0.35 * h) * (1 - 0.5 * sm(u, 0.7, 1.15))
            m.put('fx', H.walk_step(k + 3 * h, k % 4), fr(t), 0.46 * g, pan, 0.05)
            if k % 2 == 0:
                m.put('fx', H.jingle((k + h) % 7), fr(t + 0.04), 0.055 * g, pan)
            if k % 4 == 1:
                m.put('fx', H.leather((k + h) % 6), fr(t + 0.02), 0.09 * g, pan)
            t += 0.27 * r.uniform(0.9, 1.1)
            k += 1
    for i, f in enumerate(cues('stroke', 1050, 1260)):
        m.put('fx', F.stroke(i), f, 0.20, -0.08 + 0.1 * i, 0.0, wet=0.04)
    m.put('fx', F.breath(1.0, 'horse'), cues('breath_horse', 1050, 1260)[0], 0.24, 0.18, 0.0, wet=0.05)
    m.put('fx', F.breath(0.8, 'man', True), cues('breath_man', 1050, 1260)[0], 0.085, -0.15, 0.0, wet=0.05)
    q = Q.phrase([(0.0, 0.8, 62, 0.5), (0.8, 0.6, 65, 0.48), (1.4, 1.3, 69, 0.55)], 's06', vib=0.015, breath=1.3)
    m.put('music', q, 1112, 0.16, -0.05, 0.15, wet=0.5, room='wide')
    for i, f in enumerate(cues('draw', 1190, 1244)):
        m.put('fx', F.draw(i), f, 0.40 - 0.03 * i, (-0.25, 0.3, -0.45, 0.5, -0.6, 0.65, -0.7)[i], 0.07 * i, wet=0.12 + 0.07 * i, room='open')
    # the start: the whole line moves
    a, b = cue('start_gallop', 0)
    for k in range(9):
        t = sec(a) + r.uniform(0, 0.09)
        gap = 0.19
        pan, far = r.uniform(-0.85, 0.85), r.uniform(0.05, 0.55)
        j = 0
        while t < sec(b):
            u = (t - sec(a)) / sec(b - a)
            m.put('fx', H.hoof(j % 4, (j + k) % 6), fr(t), (0.25 + 0.55 * u) * r.uniform(0.6, 1.0), pan, far)
            t += gap * r.uniform(0.7, 1.2)
            gap = max(0.07, gap * 0.88)
            j += 1
    x = F.grains(0.75, 900, 300, 3500, 0.004, 'dust', lambda u: u)
    m.put('fx', x, a, 0.20, 0.0, 0.1)
    m.put('fx', H.snort(6), a, 0.20, -0.2)
    return cut_after(m, b, 120)


# ------------------------------------------------------------------ s07
def s07():
    """Time stands again under four short lines; on the last word it starts with a blow."""
    m = Film(1258, 1500)
    r = rg('s07')
    for k, f in enumerate(cues('heart', 1262, 1424)):
        m.put('fx', S.heartbeat(k % 3), f, 0.62, 0.0, wet=0.08)
    m.bed(A.ring(6.0, 's07'), 1262, 1423, fin=0.25, fout=0.06, gain=0.006, bus='fx')
    m.bed(A.wind('air', 6.0, 's07', 0.9), 1262, 1423, fin=0.3, fout=0.05, gain=0.013)
    # the drone climbs, a step at each title
    end = 1424
    for note, f, g, pan, inst in ((38, 1268, 0.45, 0.0, 'strings'), (38, 1290, 0.30, -0.15, 'cello'), (41, 1320, 0.34, 0.25, 'cello'),
                                  (45, 1350, 0.38, -0.3, 'cello'), (50, 1392, 0.42, 0.3, 'cello'), (57, 1392, 0.45, -0.25, 'strings'), (26 + 12, 1350, 0.4, 0.1, 'strings')):
        d = sec(end - f)
        y = I.note(inst, note, d, note % 3)[:int(d * SR)]
        t = np.arange(len(y)) / SR
        m.put('music', fade(y * (0.45 + 0.55 * (t / d)), 0.2, 0.02), f, g, pan, wet=0.3, room='wide')
    d = sec(end - 1380)
    q = Q.phrase([(0.0, d, 50, 0.8)], 'climb', vib=0.006, breath=1.6, bend=lambda t: 7.0 * np.clip(t / d, 0, 1) ** 2)[:int(d * SR)]
    t = np.arange(len(q)) / SR
    m.put('music', fade(q * sm(t, 0, d), 0.01, 0.02), 1380, 0.30, 0.0, wet=0.4, room='wide')
    # three faces, three cuts: a muffled beat and a held breath under each
    for i, f in enumerate(cues('face', 1262, 1424)):
        m.put('fx', S.drum_low((62, 58, 54)[i], 0.2, ('face', i)), f, 0.55, (-0.15, 0.15, 0.0)[i], wet=0.12)
        m.put('fx', F.breath(0.32, ('face', i), True), f + 1, 0.10, (0.2, -0.2, 0.0)[i], 0.05, wet=0.1)
    m.bake()

    # ---- time starts
    b = Film(1258, 1500)
    f0 = cues('time_starts', 1400, 1470)[0]
    t0 = sec(f0)
    stop = cues('silence', 1400, 1500)[0]
    t1 = sec(stop) + 0.02
    b.put('fx', F.deep_hit('blow', 52, 0.4), f0, 1.3, 0.0, wet=0.15)
    b.put('fx', F.shell_crack('blow'), f0, 0.55, 0.0, wet=0.3, room='open')
    for k in range(14):                                              # the line: everyone lands together, so the hooves drum
        own = k == 0
        gallop_horse(b, ('line', k), t0 + (0 if own else r.uniform(0, 0.022)), t1, 0.85 if own else r.uniform(0.34, 0.55),
                     0.0 if own else -0.95 + 1.9 * (k - 1) / 12, 0.0 if own else r.uniform(0.08, 0.5), jitter=0.008)
    for i in range(3):
        b.put('fx', S.drum_low(66, 0.16, ('d', i)), f0 + 15 * i, 0.75, 0.0, wet=0.2)
        b.put('fx', S.drum_low(90, 0.1, ('d2', i)), f0 + 15 * i + 6.3, 0.45, 0.1, wet=0.2)
        for j in range(3):
            b.put('fx', H.gallop_breath(j + i), f0 + 15 * i + 6.6 + j, 0.2, r.uniform(-0.6, 0.6), 0.2)
    # the kuy: down and up strokes in the rhythm of the hooves, on the theme's notes
    beat = (0.0, 0.07, 0.14, 0.21, 0.31, 0.405)
    line = (62, 62, 65, 67, 69, 67, 69, 69, 72, 74, 72, 69, 74, 74, 77, 74, 72, 74)
    for i, n in enumerate(line):
        t = t0 + (i // 6) * H.STRIDE + beat[i % 6]
        if t < sec(stop):
            y = D.strum(n, 50 if i % 6 < 4 else 57, i % 4, 3, up=bool(i % 2))
            b.put('music', y, fr(t), 0.60 if i % 6 == 0 else 0.45, -0.12, wet=0.12, room='warm')
    q = Q.phrase([(0.0, 0.42, 69, 0.9), (0.42, 0.5, 74, 1.0), (0.9, 0.35, 77, 1.0)], 'charge', vib=0.012, breath=1.0, glide=0.06)
    b.put('music', q, f0, 0.55, 0.22, wet=0.35, room='wide')
    for note, g, pan in ((38, 0.5, -0.3), (45, 0.45, 0.35), (50, 0.4, -0.1), (57, 0.35, 0.1)):
        b.put('music', I.note('strings', note, 0.8, 2), f0, g * 1.6, pan, wet=0.3, room='wide')
    x = A.wind('ears', 2.0, 'charge', 0.9)
    b.bed(x, f0, stop + 2, fin=0.04, fout=0.01, gain=0.10)
    d = span(f0, stop) + 0.1
    b.put('fx', T.engine(d, 's07', 36, 40) * 0.8 + T.tracks(d, 's07', 19) * 0.55, f0, 0.55, 0.5, 0.12, wet=0.2)
    b.put('fx', F.roar_far(d, 'cry'), f0 + 1, 0.08, 0.15, 0.45, wet=0.5)      # felt, not heard: a synthetic crowd must never come forward
    for i, f in enumerate(cues('flash_in_smoke', 1420, 1470)):
        y = lp(F.shell_blast(('flash', i)), 750)
        b.put('fx', mixp(y, S.thump(62, 0.09, ('fl', i), 500) * 0.9), f, 1.0, (0.45, -0.35)[i], 0.25, wet=0.3)
    b.bake()
    for k in m.bus:
        m.bus[k] += b.bus[k]
    return cut_after(m, stop, 15)


# ------------------------------------------------------------------ s08
def s08():
    """Silence; ringing ears; one horse walking; empty stirrups; single notes; many feet far away."""
    m = Film(1481, 1740)
    r = rg('s08')
    start = 1482.5
    y = A.ring(4.5, 'ears', (4180.0, 6270.0), (1.0, 0.18), 0.4)
    t = np.arange(len(y)) / SR
    m.bed(y * (np.exp(-t / 1.4))[:, None], start, 1612, fin=0.5, fout=0.6, gain=0.0075, bus='fx')
    m.bed(A.wind('steppe', 9, 's08', 0.9), start, 1735, fin=2.0, fout=0.8, gain=0.0095)
    a, b = cue('slow_steps', 0)
    t, k = sec(1485), 0
    while t < sec(b) + 1.5:
        u = (t - sec(a)) / sec(b - a)
        m.put('fx', H.walk_step(k, k % 4), fr(t), 0.42 * (1 - 0.45 * sm(u, 0.8, 1.3)), -0.45 + 0.6 * min(u, 1.0), 0.30 * (1 - sm(u, 0, 0.6)), wet=0.12)
        t += (0.46, 0.55)[k % 2] * r.uniform(0.95, 1.07)
        k += 1
    for h, (pan, far) in enumerate(((0.55, 0.55), (-0.6, 0.65))):
        t, k = sec(1540 + 18 * h), 0
        while t < sec(1700):
            m.put('fx', H.walk_step(k + 7 * h, (k + h) % 4), fr(t), 0.25, pan, far)
            t += 0.53 * r.uniform(0.9, 1.1)
            k += 1
    for i, f in enumerate(cues('stirrup', 1470, 1710)):
        clink = S.unit(F.metal_tick(('stir', i), 1450 + 90 * i) * 0.8 + 0)
        ringing = F.old_iron(('stirring', i), 1180 + 60 * i)
        m.put('fx', mixp(clink * 0.6, ringing * 0.5, (0.17, clink * 0.3), (0.02, H.leather(2 + i) * 0.35)), f, 0.22, -0.15 + 0.15 * i, 0.08, wet=0.15)
    m.put('fx', H.snort(7, True), cues('snort_soft', 1470, 1710)[0], 0.17, 0.05, 0.15)
    for i, (at, note, d, v) in enumerate(((50.2, 62, 1.0, 0.6), (52.3, 65, 0.8, 0.5), (54.2, 69, 1.3, 0.55), (56.4, 67, 0.5, 0.4))):
        q = Q.phrase([(0.0, d, note, v)], ('single', i), vib=0.017, breath=1.4)
        m.put('music', q, at * 30, 0.20, -0.1, 0.2, wet=0.7, room='wide')
    a, b = cue('column', 0)
    x = H.feet_shuffle(span(a, b) + 0.9, 'column', 110)
    t = np.arange(len(x)) / SR
    x = x * sm(t, 0, 2.2) * (1 - sm(t, span(a, b) - 0.1, span(a, b) + 0.9))
    y = H.feet_shuffle(span(a, b) + 0.9, 'column2', 110)[:len(x)] * sm(t, 0, 2.2) * (1 - sm(t, span(a, b) - 0.1, span(a, b) + 0.9))
    m.put('fx', x, a, 0.23, -0.5, 0.6, wet=0.6)
    m.put('fx', y, a, 0.23, 0.55, 0.65, wet=0.6)
    return m


# ------------------------------------------------------------------ s09
def s09():
    """An old open car comes over the field, brakes, idles, stops; the lamps click."""
    m = Film(1700, 1900)
    m.bed(A.wind('steppe', 7, 's09', 0.9), 1700, 1866, fin=0.5, fout=0.4, gain=0.0075)
    a, b = cue('car', 0)
    brake = cues('brake', 1700, 1860)[0]
    off = cues('lights_out', 1800, 1900)[0]
    d = sec(off - a) + 0.22
    T_ = sec(brake - a)
    T_off = sec(off - a)
    rate = lambda t: np.where(t < T_, 46 - 26 * sm(t, T_ * 0.45, T_ + 0.2), 20 - 6 * sm(t, T_, T_ + 0.4)) * (1 - 0.6 * sm(t, T_off, T_off + 0.2))
    y = A.motor(d, rate, 'car')
    t = np.arange(len(y)) / SR
    u = np.clip(t / T_, 0, 1)
    y = lp(y, 420) * (1 - u ** 2) + y * u ** 2
    env = sm(t, 0, 0.5) * (0.22 + 0.78 * u ** 2) * (1 - 0.38 * sm(t, T_, T_ + 0.6)) * (1 - sm(t, T_off + 0.02, T_off + 0.2))
    pan = -0.75 + 0.5 * sm(t, 0, T_)
    m.put('fx', panned(y * env, pan), a, 0.36, wet=0.16)
    roll = F.grains(sec(brake - a), 260, 300, 2600, 0.004, 'roll', lambda u_: u_ ** 2)
    m.put('fx', roll, a, 0.10, -0.4, 0.15)
    m.put('fx', F.brake(1), brake, 0.40, -0.25)
    m.put('fx', F.lamp_click(1), off, 0.36, -0.2)
    for i, f in enumerate((1776, 1821)):                             # the engine cools a little, metal ticks
        m.put('fx', F.old_iron(('cool', i), 2200), f, 0.025, -0.25)
    return m


# ------------------------------------------------------------------ s10
def s10():
    """The year goes round a sabre in the ground."""
    m = Film(1850, 2040)
    for i, (kind, a, b, g) in enumerate((('autumn', 1858, 1888, 0.030), ('winter', 1880, 1930, 0.046), ('spring', 1922, 1982, 0.028), ('frost', 1974, 2012, 0.030))):
        m.bed(A.wind(kind, span(a, b) + 1, ('s10', i), 0.55), a, b, fin=0.3, fout=0.3, gain=g)
    f = cues('snow1', 1850, 2010)[0]
    m.put('fx', S.swish(0.9, 300, 700, 1.2, 'gust', 0.4), f, 0.13, -0.3, 0.2)
    m.put('fx', F.grains(1.2, 220, 3500, 9000, 0.0018, 'snowfall', lambda u: np.sin(np.pi * min(u, 1))), f, 0.045, 0.2, 0.2)
    f = cues('thaw', 1850, 2010)[0]
    for i, (df, pan) in enumerate(((0, -0.35), (7, 0.4), (13, -0.1))):
        m.put('fx', F.ice_crack(i), f + df, 0.26 - 0.05 * i, pan, 0.05 * i)
    m.put('fx', F.drops(1.6, 9, 'thaw', 600, 1700), f + 2, 0.14, 0.15, 0.1, wet=0.4)
    f = cues('green', 1850, 2010)[0]
    m.put('fx', F.grains(1.1, 420, 2000, 7500, 0.004, 'leaves', lambda u: np.sin(np.pi * min(u, 1))), f, 0.12, -0.25, 0.1)
    m.put('fx', F.lark(0.7, 'green'), f + 5, 0.025, 0.5, 0.5)
    f = cues('snow2', 1850, 2010)[0]
    m.put('fx', F.grains(0.9, 160, 4000, 10000, 0.0012, 'frost', lambda u: 1 - u * 0.5), f, 0.085, 0.15, 0.1)
    for i, (f, pan) in enumerate(((1896, -0.15), (1944, 0.2), (1987, -0.05))):
        m.put('fx', S.creak(0.7 - 0.1 * i, 38 + 6 * i, 17, S.IRON_RES, ('rust', i)), f, 0.14, pan, 0.05)
    # one rising note
    d = sec(2004 - 1866)
    q = Q.phrase([(0.0, d, 50, 0.7)], 'rising', vib=0.012, breath=1.2, bend=lambda t: 7.0 * sm(t, 0.4, d))
    t = np.arange(len(q)) / SR
    m.put('music', q * sm(t, 0, 1.5) * (0.5 + 0.5 * sm(t, 0, d)) * (1 - sm(t, d - 0.25, d + 0.2)), 1866, 0.20, 0.0, 0.1, wet=0.55, room='wide')
    a, b = cue('grass_closes', 0)
    for i, pan in enumerate((-0.45, 0.45)):
        x = F.grains(span(a, b), 900, 1500, 7000, 0.005, ('close', i), lambda u: np.sin(np.pi * min(u, 1)) ** 1.5)
        m.put('fx', panned(x, np.linspace(pan, pan * 0.1, len(x))), a, 0.16)
    return m


# ------------------------------------------------------------------ s11
def s11():
    """Today: larks, warm wind, iron out of the earth, the theme, one hoof."""
    m = Film(2000, 2172)
    last = cues('last_hoof', 2000, 2172)[0]
    a, b = cue('today', 0)
    m.bed(A.wind('warm', 7, 's11', 0.85), 2006, last, fin=0.7, fout=0.012, gain=0.021)
    m.bed(A.wind('spring', 7, 's11b', 0.9), 2006, last, fin=0.9, fout=0.012, gain=0.006)
    for i, (f, pan, d) in enumerate(((2012, -0.55, 2.4), (2056, 0.65, 2.0), (2112, -0.25, 1.6))):
        m.put('fx', F.lark(d, ('today', i)), f, 0.042, pan, 0.4, wet=0.45)
    f = cues('horseshoe', 2000, 2172)[0]
    m.put('fx', F.soil(0.55, 'shoe'), f - 2, 0.24, -0.05)
    m.put('fx', F.old_iron('shoe', 760), f, 0.30, -0.05)
    f = cues('old_sabre', 2000, 2172)[0]
    m.put('fx', F.soil(0.45, 'sabre'), f - 3, 0.22, 0.1)
    m.put('fx', F.old_iron('sabre', 318), f, 0.34, 0.1)
    a, b = cue('rise_soft', 0)
    m.put('fx', S.swish(span(a, b) + 0.6, 200, 600, 0.6, 'softrise', 0.6), a, 0.065, 0.0, 0.2)
    # the theme's first phrase, unhurried, left open on G
    q = Q.phrase([(0.0, 1.0, 62, 0.75), (1.0, 0.5, 65, 0.7), (1.5, 0.5, 67, 0.72), (2.0, 1.5, 69, 0.85), (3.5, 1.15, 67, 0.65)], 'today', vib=0.017, breath=0.9)
    m.put('music', q, 2016, 0.30, -0.1, 0.05, wet=0.4, room='wide')
    for i, (t, n) in enumerate(((0.0, 50), (1.0, 57), (2.0, 53), (3.5, 55))):
        m.put('music', D.pluck(n, i, 1), fr(sec(2016) + t), 0.22, 0.3, wet=0.35, room='warm')
    cut_after(m, last - 0.5, 12)
    m.put('fx', H.hoof(2, 1), last, 0.62, 0.05, 0.0, wet=0.0)
    return m
