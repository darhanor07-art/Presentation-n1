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
from core import TL, Film, cues, cue, span, nsamp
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
def closing(film, a, b, lo=350.0):
    """The smoke swallows everything from frame a to frame b: the top closes down to `lo` Hz."""
    film.bake()
    i, j = film.at(a), film.at(b)
    steps = [16000.0, 7000.0, 3000.0, 1400.0, 800.0, lo]
    u = np.clip((np.arange(film.n) - i) / (j - i), 0, 1) ** 0.55 * (len(steps) - 1)
    for key, x in film.bus.items():
        y = x.copy()
        prev = x
        for k in range(1, len(steps)):
            cur = lp(x, steps[k], 4)
            w = np.clip(u - (k - 1), 0, 1)[:, None]
            y += (cur - prev) * w
            prev = cur
        film.bus[key] = y
    return film


def s07():
    """Time stands again under the short lines; on the word it starts: the shot is finished and the line rides into it."""
    m = Film(1258, 1500)
    r = rg('s07')
    f0 = cues('time_starts', 1300, 1500)[0]
    z0 = cue('freeze', 1200, f0)[0]
    stop = cues('silence', f0, 1520)[0]
    passing = cues('pass', f0, stop)[0]
    faces = cues('face', z0, f0)
    titles = [x['a'] for x in TL['titles'] if x['seg'] == 's07' and z0 < x['a'] < faces[0]]
    for k, f in enumerate(cues('heart', z0, f0)):
        m.put('fx', S.heartbeat(k % 3), f, 0.62, 0.0, wet=0.08)
        m.put('fx', F.heart_knock(k % 3), f, 0.5, 0.0, wet=0.05)
    m.bed(A.ring(6.0, 's07'), z0, f0 - 1, fin=0.25, fout=0.06, gain=0.006, bus='fx')
    m.bed(A.wind('air', 6.0, 's07', 0.9), z0, f0 - 1, fin=0.3, fout=0.05, gain=0.013)
    # the drone climbs, a step at each title, the last push under the three faces
    steps = [(38, z0 + 6, 0.45, 0.0, 'strings'), (38, titles[0], 0.30, -0.15, 'cello'), (41, titles[1], 0.34, 0.25, 'cello'),
             (45, titles[2], 0.38, -0.3, 'cello'), (38, titles[2], 0.4, 0.1, 'strings'),
             (50, faces[0], 0.46, 0.3, 'cello'), (57, faces[0], 0.50, -0.25, 'strings'),
             (62, z0 + 6, 0.55, 0.2, 'strings'), (69, titles[1], 0.45, -0.35, 'strings'), (74, faces[0], 0.40, 0.35, 'strings')]
    for note, f, g, pan, inst in steps:
        d = sec(f0 - f)
        y = I.note(inst, note, d, note % 3)[:int(d * SR)]
        t = np.arange(len(y)) / SR
        m.put('music', fade(y * (0.45 + 0.55 * (t / d)), min(0.2, d / 3), 0.02), f, g, pan, wet=0.3, room='wide')
    d = sec(f0 - faces[0])
    q = Q.phrase([(0.0, d, 50, 0.85)], 'climb', vib=0.006, breath=1.6, bend=lambda t: 7.0 * np.clip(t / d, 0, 1) ** 2)[:int(d * SR)]
    t = np.arange(len(q)) / SR
    m.put('music', fade(q * sm(t, 0, d), 0.01, 0.02), faces[0], 0.34, 0.0, wet=0.4, room='wide')
    # three faces, three cuts: a muffled beat and a held breath under each
    for i, f in enumerate(faces):
        m.put('fx', S.drum_low((62, 58, 54)[i], 0.2, ('face', i)), f, 0.55, (-0.15, 0.15, 0.0)[i], wet=0.12)
        m.put('fx', F.breath(0.32, ('face', i), True), f + 1, 0.10, (0.2, -0.2, 0.0)[i], 0.05, wet=0.1)
    m.bake()

    # ---- time starts
    b = Film(1258, 1500)
    t0, t1 = sec(f0), sec(stop) + 0.02
    run = sec(stop - f0)
    build = lambda t: 0.55 + 0.45 * float(sm(t, t0, sec(passing)))      # it grows until he is beside us
    # the shot is finished: the rest of its blast comes out, rolls past on both sides, with the deep blow
    gun = F.tank_shot()
    b.put('fx', gun, f0, 1.05, 0.0, wet=0.25, room='open')
    roll = lp(gun, 420) * (1 - sm(np.arange(len(gun)) / SR, 0.5, 1.1))
    for side, late in ((-1, 2.0), (1, 2.8)):
        b.put('fx', panned(roll, side * sm(np.arange(len(gun)) / SR, 0.0, 0.3)), f0 + late, 0.40, wet=0.2)
    b.put('fx', F.deep_hit('blow', 52, 0.4), f0, 1.0, 0.0, wet=0.15)
    run_, core = Film(1258, 1500), Film(1258, 1500)     # the full run; what is left of it while it is held back
    # the line: everyone lands together, so the hooves drum
    for k in range(14):
        own = k == 0
        i = 0
        offset = 0 if own else r.uniform(0, 0.022)
        g = 0.85 if own else r.uniform(0.34, 0.55)
        pan = 0.0 if own else -0.95 + 1.9 * (k - 1) / 12
        far = 0.0 if own else r.uniform(0.08, 0.5)
        while t0 + i * H.STRIDE < t1:
            for t, leg, var, w in H.stride_events(('line', k), i, 0.008):
                at = t0 + offset + t
                if at < t1:
                    (core if k < 4 else run_).put('fx', H.hoof(leg, var), fr(at), g * w * build(at), pan + 0.06 * (leg - 1.5) * (1 - far), far)
            i += 1
    stride = 0
    while t0 + stride * H.STRIDE < t1 - 0.1:
        f = f0 + 15 * stride
        t = sec(f)
        core.put('fx', S.drum_low(66, 0.16, ('d', stride)), f, 0.75 * build(t), 0.0, wet=0.2)
        if f + 6.3 < stop:
            run_.put('fx', S.drum_low(90, 0.1, ('d2', stride)), f + 6.3, 0.45 * build(t), 0.1, wet=0.2)
        for j in range(3):
            if f + 6.6 + j < stop:
                core.put('fx', H.gallop_breath(j + stride), f + 6.6 + j, 0.2 * build(t), r.uniform(-0.6, 0.6), 0.2)
        stride += 1
    # the two words: a stroke under each, the second the biggest of the film
    words = Film(1258, 1500)
    for i, (f, g) in enumerate(((f0 + 6, 0.55), (f0 + 12, 1.9))):
        words.put('fx', S.drum_low((58, 50)[i], (0.3, 0.55)[i], ('word', i)), f, 1.3 * g, 0.0, wet=0.25, room='open')
        words.put('fx', F.deep_hit(('word', i), (50, 43)[i], (0.3, 0.6)[i]), f, 0.9 * g, 0.0, wet=0.2)
        words.put('fx', F.shell_crack(('word', i)), f, (0.16, 0.34)[i] * g, 0.0, wet=0.4, room='open')
        for note, pan in ((50, -0.4), (57, 0.4), (62, 0.0)):
            words.put('music', D.pluck(note + 12 * i, i, 3), f, (0.4, 0.66)[i] * g, pan, wet=0.2, room='warm')
    for note, pan in ((62, -0.3), (69, 0.3), (74, 0.0)):              # the strings answer the second word
        y = I.note('strings', note, 0.3, 1)[:int(0.42 * SR)]
        words.put('music', fade(y, 0.0, 0.12), f0 + 12, 1.5, pan, wet=0.2, room='wide')
    # the kuy: down and up strokes in the rhythm of the hooves, climbing the theme's notes to the top as he passes
    beat = (0.0, 0.07, 0.14, 0.21, 0.31, 0.405)
    line = (62, 62, 65, 67, 69, 67,  69, 69, 72, 74, 72, 74,  77, 77, 79, 81, 79, 81,
            81, 79, 81, 81, 77, 81,  81, 79, 81, 79, 77, 74)
    for i, n in enumerate(line):
        t = t0 + (i // 6) * H.STRIDE + beat[i % 6]
        if t < sec(stop):
            y = D.strum(n, 50 if i % 6 < 4 else 57, i % 4, 3, up=bool(i % 2))
            run_.put('music', y, fr(t), (0.66 if i % 6 == 0 else 0.5) * build(t), -0.12, wet=0.12, room='warm')
    top = sec(passing - f0)
    hold = sec(passing - 6 - f0)                       # alone while the rest holds back, one note
    q = Q.phrase([(0.0, 0.4, 69, 0.75), (0.4, hold - 0.4, 74, 0.9), (hold, top - hold, 77, 0.95), (top, run - top, 81, 1.0)], 'charge', vib=0.013, breath=1.0, glide=0.06)
    b.put('music', q, f0, 0.60, 0.22, wet=0.35, room='wide')
    for chord, f, end, g in (((38, 45, 50, 57), f0, passing, 1.25), ((38, 50, 57, 65), passing, stop, 1.7)):
        d = sec(end - f)
        for note, pan in zip(chord, (-0.3, 0.35, -0.1, 0.1)):
            y = I.note('strings', note, d, 2)[:int((d + 0.12) * SR)]
            run_.put('music', fade(y, 0.0, 0.12), f, g * 0.45, pan, wet=0.3, room='wide')
    x = A.wind('ears', run + 0.4, 'charge', 0.9)
    run_.bed(x, f0, stop + 2, fin=0.04, fout=0.01, gain=0.10)
    d = run + 0.1
    run_.put('fx', T.engine(d, 's07', 36, 40) * 0.8 + T.tracks(d, 's07', 19) * 0.55, f0, 0.50, 0.5, 0.12, wet=0.2)
    run_.put('fx', F.roar_far(d, 'cry'), f0 + 1, 0.08, 0.15, 0.45, wet=0.5)      # felt, not heard: a synthetic crowd must never come forward
    # clods of earth hit the lens
    for i, f in enumerate(cues('glass', f0, stop)):
        side = (0.3, -0.25)[i % 2]
        b.put('fx', S.thump(140, 0.03, ('clodhit', i), 1200, 0.9), f, 1.2, side, wet=0.02)
        b.put('fx', F.grains(0.22, 380, 900, 7000, 0.0022, ('clodfall', i), lambda u: (1 - u) ** 2), f, 0.65, side, wet=0.02)
        b.put('fx', F.metal_tick(('pane', i), 3400 + 500 * i), f, 0.13, side, wet=0.02)
    # he passes the lens very close on the left: horse, snort, breath, scarf, the air from the centre to the left ear
    sweep = lambda y, a, c: panned(y, -0.95 * sm(np.arange(len(y)) / len(y), a, c))
    b.put('fx', sweep(S.swish(0.75, 220, 1800, 0.7, 'pass', 0.45), 0.2, 0.8), passing - 8, 1.0, wet=0.1)
    b.put('fx', sweep(H.snort_like(0.55, 'passsnort', flutter=26, depth=0.7, lo=200, hi=3600), 0.05, 0.75), passing - 1, 1.05, wet=0.05)
    for i, df in enumerate((-4.0, -1.9, 0.0, 2.1, 4.2, 6.3, 10.2)):
        away = float(sm(df, 2, 10))
        b.put('fx', H.hoof(i % 4, (i + 2) % 6), passing + df, 1.5 - 0.9 * away, -0.15 - 0.8 * sm(df, -4, 5), 0.4 * away)
    b.put('fx', S.thump(70, 0.08, 'passby', 700), passing, 0.9, -0.5, wet=0.05)
    b.put('fx', H.gallop_breath(5), passing - 2, 0.8, -0.6, wet=0.05)
    b.put('fx', F.soft_cloth(0.45, 'scarfpass', 400, 4500, 17), passing - 3, 0.75, -0.65, wet=0.05)
    b.put('fx', H.leather(4, 0.25), passing, 0.4, -0.65)
    b.bake()
    # held back after the second word (thinner, lower), then everything rises in 8 frames into the pass
    t = np.arange(b.n) / SR
    at = lambda f: sec(f - b.f0)
    held = sm(t, at(f0 + 13), at(f0 + 14.5)) * (1 - sm(t, at(passing - 8), at(passing)))
    after = 1 - 0.25 * sm(t, at(passing + 4), at(passing + 12))                        # the group runs on behind him
    ring = 1 - 0.65 * sm(t, at(f0 + 15), at(f0 + 19))                                # the second stroke's ring is drawn in
    for layer, env in ((run_, (1 - 0.94 * held) * after), (core, (1 - 0.52 * held) * after), (words, ring)):
        layer.bake()
        for k, x in layer.bus.items():
            b.bus[k] += x * env[:, None]
    closing(b, passing + 14, stop - 6)
    smoke = Film(1258, 1500)                                                           # the flashes are inside the smoke
    for i, f in enumerate(cues('flash_in_smoke', f0, stop)):
        y = lp(F.shell_blast(('flash', i)), 750)
        smoke.put('fx', mixp(y, S.thump(62, 0.09, ('fl', i), 500) * 0.9), f, 0.9, (0.45, -0.35)[i], 0.25, wet=0.3)
    smoke.bake()
    for k in b.bus:
        b.bus[k] += smoke.bus[k]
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
    # the find is weighed on two palms: crumbs run off, the same iron answers softly
    f = cues('shoe_weighed', 2000, 2172)[0]
    m.put('fx', F.soil(0.45, 'weighed'), f - 3, 0.2, 0.1)
    m.put('fx', F.old_iron('shoe', 748), f, 0.14, 0.05)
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
