"""The living beds. Every layer is ONE PERIOD (n samples, stereo) of a loop, periodic by construction: noise is made on whole
FFT bins, gains from whole cycles, single drops / chirps / steps are scattered over the period and wrap round its end, rooms
are circular. Layers come out at a common reference loudness (-30 LUFS), so a slide mixes them with plain dB."""
from functools import lru_cache

import numpy as np
from dsp import SR, db, sm, lp, hp, bp, noise, rg, reverb, cfilt, lufs, modes, burst, tn, compress, mixp
import synth as S
import music
from cues import C
from synth import place, shaped, life, fs

REF = -30.0


def stereo_noise(n, pts, key, width=0.6):
    """Partly correlated stereo noise (mono-safe) with a drawn spectrum."""
    mid = shaped(n, pts, (key, 'm'))
    l, r = shaped(n, pts, (key, 'l')), shaped(n, pts, (key, 'r'))
    a, b = np.sqrt(1 - width), np.sqrt(width)
    return np.stack([a * mid + b * l, a * mid + b * r], axis=1)


def room(x, name, wet):
    return x + reverb(x, name, circular=True) * wet


def scatter(n, rate, key):
    """Start samples of about `rate` events a second, spread evenly but irregularly over the period."""
    r = rg('scatter', key)
    k = max(1, int(round(rate * n / SR)))
    return ((np.arange(k) + r.uniform(-0.9, 0.9, k)) * n / k).astype(int) % n, r


# ------------------------------------------------------------------ weather and water
def rain(n):
    """Soft rain: a dark wash, never a hiss (almost nothing above 3 kHz)."""
    x = stereo_noise(n, [(90, -30), (180, -8), (400, 0), (1100, -1), (2200, -7), (3500, -18), (6000, -34), (9000, -48)], 'rain', 0.8)
    return x * life(n, 'rain', 0.25, 2.0)[:, None]


def rain_wood(n):
    out = np.zeros((n, 2))
    at, r = scatter(n, 42, 'rainwood')
    protos = [S.unit(modes(0.09, [f, f * 2.4], [1, .35], [.012, .006], phase_key=('rw', i)) + np.pad(burst(0.01, 600, 3000, .0015, ('rwb', i)) * .5, (0, int(.09 * SR) - int(.01 * SR))))
              for i, f in enumerate(rg('rwf').uniform(260, 1300, 28))]
    for k in at:
        place(out, protos[r.integers(len(protos))], k, r.pareto(2.5) * 0.25 + 0.08, r.uniform(-0.9, 0.9), wrap=True)
    return out


def rain_water(n, rate=38, key='rainwater'):
    out = np.zeros((n, 2))
    at, r = scatter(n, rate, key)
    for i, k in enumerate(at):
        place(out, S.bubble(r.uniform(600, 2100), (key, i % 90)), k, r.uniform(0.05, 1.0) ** 2, r.uniform(-0.95, 0.95), wrap=True)
    return out


def drips(n):
    """Few, close, clear drops: from a broken plank, from hair."""
    out = np.zeros((n, 2))
    at, r = scatter(n, 1.1, 'drips')
    for i, k in enumerate(at):
        place(out, S.bubble(r.uniform(500, 1400), ('drip', i)), k, r.uniform(0.3, 1.0), r.uniform(-0.6, 0.6), wrap=True)
    return room(out, 'open', 0.5)


def wind_storm(n):
    """Three bands of moving air that swell one after another, so the pitch of the wind wanders; two thin whistles far off."""
    out = np.zeros((n, 2))
    bands = [([(50, -20), (110, 0), (220, -3), (450, -20), (900, -34)], 0.16, 4.0),
             ([(150, -30), (300, -7), (480, -2), (800, -15), (1600, -32)], 0.23, 6.0),
             ([(300, -40), (600, -16), (900, -10), (1300, -20), (2400, -36)], 0.31, 8.0)]
    for i, (pts, rate, depth) in enumerate(bands):
        x = stereo_noise(n, pts, ('wstorm', i), 0.7)
        for ch in range(2):
            out[:, ch] += x[:, ch] * life(n, ('wsl', i, ch // 2), rate, depth) * life(n, ('wsl2', i, ch), rate * 2, 1.5)
    for i, f in enumerate((520, 690)):
        w = shaped(n, [(f * 0.96, -30), (f, 0), (f * 1.04, -30)], ('whistle', i))
        g = life(n, ('wg', i), 0.2, 12) ** 1.3
        w *= g / g.mean() * 0.09
        out += w[:, None] * S.pan2((-0.6, 0.6)[i])
    return out


def wind_air(n):
    """A gentle breath of air."""
    x = stereo_noise(n, [(60, -14), (130, -2), (260, 0), (600, -10), (1300, -24), (3000, -42)], 'air', 0.7)
    return x * life(n, 'air', 0.18, 2.5)[:, None]


def river(n):
    """A wide river in flood: deep turning water, a middle wash, and many low gurgles."""
    low = stereo_noise(n, [(60, -12), (120, 0), (300, -5), (700, -12), (1500, -22), (3000, -36)], 'river', 0.8)
    mid = stereo_noise(n, [(250, -24), (500, -5), (900, -6), (1800, -20), (3200, -34)], 'river2', 0.8)
    for ch in range(2):
        mid[:, ch] *= life(n, ('riv', ch), 2.6, 5.0)
    out = (low * life(n, 'rivl', 0.4, 2.0)[:, None] + mid * 0.6) * 0.8
    at, r = scatter(n, 16, 'gurgle')
    for i, k in enumerate(at):
        place(out, S.bubble(r.uniform(220, 750), ('gur', i % 70)), k, r.uniform(0.2, 1.0) ** 1.5 * 1.7, r.uniform(-0.9, 0.9), wrap=True)
    return out


def lapping(n):
    """Small waves against stone: each one swells, slaps, and chuckles away."""
    out = np.zeros((n, 2))
    at, r = scatter(n, 1.4, 'lap')
    for i, k in enumerate(at):
        d = r.uniform(0.7, 1.3)
        m = int(d * SR)
        t = np.arange(m) / SR
        w = bp(noise(m, 'lapn', i), 160, r.uniform(900, 1600)) * sm(t, 0, d * 0.35) * np.exp(-np.maximum(t - d * 0.35, 0) / (d * 0.18))
        w = S.norm_pk(w) * sm(d - t, 0, 0.1)
        pan = r.uniform(-0.7, 0.7)
        place(out, w, k, r.uniform(0.5, 1.0), pan, wrap=True)
        for j in range(int(r.integers(4, 11))):
            place(out, S.bubble(r.uniform(300, 1100), ('lapb', i, j)), k + int((d * 0.3 + r.gamma(2, 0.09)) * SR), r.uniform(0.08, 0.35), pan + r.uniform(-.2, .2), wrap=True)
    bed = stereo_noise(n, [(90, -18), (180, -4), (420, -8), (1000, -20), (2500, -36)], 'lapbed', 0.7) * (0.22 * life(n, 'lapl', 0.5, 2))[:, None]
    return room(out + bed, 'open', 0.3)


# ------------------------------------------------------------------ the bridge
def boots_far(n):
    """A battalion far away, in step: every 15 frames (two a second) many boots land almost together."""
    out = np.zeros((n, 2))
    protos = [S.boot(('far', i)) for i in range(14)]
    r = rg('bootsfar')
    for s in range(n // fs(15)):
        for j in range(34):
            place(out, protos[r.integers(14)], s * fs(15) + int(r.normal(0, 0.016) * SR), r.uniform(0.3, 1.0) * (1.0 if s % 2 == 0 else 0.82), r.uniform(-0.55, 0.55), wrap=True)
    return room(cfilt(lambda x: lp(x, 1100, 2), out), 'far', 0.45)


def boots_planks(n, rate=34, key='planks', top=2200):
    """Out of step on timber: a patter of single soles."""
    out = np.zeros((n, 2))
    at, r = scatter(n, rate, key)
    protos = [S.plank_step((key, i)) for i in range(24)]
    for k in at:
        place(out, protos[r.integers(24)], k, r.uniform(0.25, 1.0), r.uniform(-0.6, 0.6), wrap=True)
    return room(cfilt(lambda x: lp(x, top, 2), out), 'open', 0.5)


def bridge_creak(n, key='bcreak', rate=0.3):
    """Ropes and iron working: now and then, never the same."""
    out = np.zeros((n, 2))
    at, r = scatter(n, rate, key)
    for i, k in enumerate(at):
        if i % 2:
            y = S.creak(r.uniform(0.5, 1.1), r.uniform(55, 110), r.uniform(70, 160), S.ROPE_RES, (key, i))
        else:
            y = S.creak(r.uniform(0.9, 1.6), r.uniform(28, 48), r.uniform(20, 60), S.IRON_RES, (key, i), tone=0.25)
        place(out, y, k, r.uniform(0.5, 1.0), r.uniform(-0.7, 0.7), wrap=True)
    return room(out, 'open', 0.5)


def cables_far(n):
    """Torn cables swinging over an empty river: rare soft creaks and a faint clink, far off."""
    out = bridge_creak(n, 'torn', 0.2)
    for i, k in enumerate(scatter(n, 0.12, 'clink')[0]):
        place(out, modes(1.4, [311, 857, 1391], [1, .4, .2], [.35, .22, .12], phase_key=('clink', i)), k, 0.5, (-0.5, 0.5)[i % 2], wrap=True)
    return room(cfilt(lambda x: lp(x, 1500, 2), out), 'far', 0.8)


def drone(n, freqs=(55.0, 82.5, 110.0, 165.0), amps=(1.0, 0.55, 0.45, 0.14), key='drone'):
    """A very low held tone: whole numbers of cycles, pairs that beat slowly."""
    t = np.arange(n) / n
    dur = n / SR
    out = np.zeros((n, 2))
    r = rg(key)
    for f, a in zip(freqs, amps):
        for ch in range(2):
            c = int(round(f * dur))
            y = np.sin(2 * np.pi * c * t + r.uniform(0, 6)) + 0.7 * np.sin(2 * np.pi * (c + 2 + ch) * t + r.uniform(0, 6))
            out[:, ch] += a * y * life(n, (key, f), 0.12, 3.0)
    return out


def field_drum(n):
    """A side drum very far off: two taps a second."""
    out = np.zeros((n, 2))
    for s in range(n // fs(15)):
        y = S.unit(burst(0.16, 180, 2200, 0.028, ('fd', s % 4)) + modes(0.16, [196, 327], [.8, .4], [.045, .025], phase_key='fd'))
        place(out, y, s * fs(15), 1.0 if s % 2 == 0 else 0.65, 0.25, wrap=True)
        if s % 8 == 7:
            place(out, y, s * fs(15) - fs(3), 0.3, 0.25, wrap=True)
    return room(cfilt(lambda x: lp(x, 1500, 2), out), 'far', 0.7)


# ------------------------------------------------------------------ the summer garden and the forest
def leaves(n):
    """A great crown in a light wind: a soft rustle that comes and goes, with single leaves ticking."""
    x = stereo_noise(n, [(350, -30), (800, -10), (1600, -4), (3000, -5), (5000, -12), (8000, -28)], 'leaves', 0.9)
    for ch in range(2):
        g = life(n, 'leafgust', 0.22, 4.0) * life(n, ('leafg2', ch), 0.9, 2.0)
        x[:, ch] *= g
    at, r = scatter(n, 22, 'leaftick')
    protos = [S.unit(burst(0.014, 1500, 5000, 0.003, ('lt', i))) for i in range(10)]
    for k in at:
        place(x, protos[r.integers(10)], k, r.uniform(0.2, 1.0) ** 2 * 2.5, r.uniform(-0.9, 0.9), wrap=True)
    return cfilt(lambda v: lp(v, 4500, 1), x)


def crickets(n):
    """Four crickets at different distances, each chirping in its own time (above 4 kHz, out of the voice's way)."""
    out = np.zeros((n, 2))
    r = rg('crickets')
    for i, (f, per, g, pan) in enumerate(((4350, 0.62, 1.0, -0.7), (4620, 0.81, 0.55, 0.6), (4180, 1.07, 0.35, 0.15), (4900, 0.53, 0.2, -0.25))):
        pulses = int(r.integers(3, 5))
        t = tn(0.016)
        p = S.osc(np.full(len(t), f)) * np.sin(np.pi * t / 0.016) ** 2
        chirp = np.zeros(int(0.15 * SR))
        for j in range(pulses):
            S.place_mono(chirp, p * (0.7 + 0.1 * j), int(j * 0.031 * SR))
        count = int(round(n / SR / per))
        for k in range(count):
            if (k + 3 * i) % 11 < 8:                                     # they pause now and then
                place(out, chirp, int(k * n / count + r.normal(0, 0.012) * SR), g, pan, wrap=True)
    return room(out, 'open', 0.3)


def birds(n, rate=0.22, key='birds'):
    out = np.zeros((n, 2))
    at, r = scatter(n, rate, key)
    for i, k in enumerate(at):
        place(out, S.bird_call('high' if i % 3 else 'low', (key, i)), k, r.uniform(0.25, 1.0), r.uniform(-0.8, 0.8), wrap=True)
    return room(out, 'far', 0.6)


def yard_creak(n):
    """The swing: rope on the branch at each turning point, one swing = 94 frames. The turn at frame 0 of the loop is the deeper one."""
    out = np.zeros((n, 2))
    for k in range(n // fs(47)):
        back = k % 2 == 0
        y = S.creak(0.55 if back else 0.4, 62 if back else 95, 105 if back else 70, S.ROPE_RES, ('yard', k % 4))
        w = S.creak(0.4, 38, 30, S.WOOD_RES, ('yardw', k % 4))
        place(out, y, k * fs(47) - fs(7), 1.0 if back else 0.6, 0.1, wrap=True)
        place(out, w, k * fs(47) - fs(4), 0.55 if back else 0.25, 0.05, wrap=True)
        place(out, S.swish(0.9, 250, 600, 0.9, ('yswish', k % 4)), k * fs(47) + fs(10), 0.3, 0.3 if back else -0.1, wrap=True)
    return room(out, 'open', 0.35)


def spruces(n):
    """Wind through a whole forest of needles, seen from above: broad, slow, soft."""
    x = stereo_noise(n, [(100, -16), (240, -2), (500, 0), (900, -6), (1800, -15), (3500, -30)], 'spruce', 0.85)
    for ch in range(2):
        x[:, ch] *= life(n, 'sprg', 0.14, 4.0) * life(n, ('spr2', ch), 0.4, 2.0)
    return x


# ------------------------------------------------------------------ radio, space, city
def static(n):
    """A weak, restless radio: band noise that stumbles, crackle, two whistles that wander."""
    x = stereo_noise(n, [(350, -26), (600, -6), (1200, -5), (2500, -10), (3800, -30)], 'static', 0.25)
    x *= (life(n, 'st1', 1.7, 2.3) * life(n, 'st2', 7.0, 2))[:, None]
    at, r = scatter(n, 9, 'crackle')
    for i, k in enumerate(at):
        place(x, burst(0.008, 700, 3500, 0.0015, ('ck', i % 16)), k, r.pareto(2.0) * 1.2 + 0.3, r.uniform(-0.3, 0.3), wrap=True)
    t = np.arange(n) / n
    dur = n / SR
    for i, f in enumerate((730, 1160)):
        cyc = int(round(f * dur))
        ph = 2 * np.pi * cyc * t + 9 * np.sin(2 * np.pi * (5 + i * 3) * t) + 2.5 * np.sin(2 * np.pi * (29 + i * 8) * t)
        g = life(n, ('stw', i), 0.3, 10)
        x += (np.sin(ph) * g / g.max() * 0.45)[:, None]
    return cfilt(lambda v: lp(v, 3200, 2), x)


def static_drop(n):
    """The radio in the cabin: twice in every 4 s it loses the station altogether (the dial goes dark with it)."""
    f = (np.arange(n) * 30 / SR) % 120
    gate = 1 - 0.92 * (sm(f, 35.5, 36.5) * (1 - sm(f, 42, 43.5)) + sm(f, 87, 88) * (1 - sm(f, 92, 93)))
    return static(n) * gate[:, None]


def grey_thuds(n):
    """The grey girl's wrong shoves, going on in the loop: 33, 68 and 139 frames into every 188."""
    out = np.zeros((n, 2))
    for k in range(n // fs(188)):
        for i, f in enumerate(C['s08']['loop_thuds']):
            place(out, grey_thud(i), k * fs(188) + fs(f), (1.0, 0.8, 0.9)[i], -0.8, wrap=True)
    return out


@lru_cache(maxsize=16)
def grey_thud(i):
    """A shove that goes nowhere: a dull blow with a little wooden slap."""
    return S.unit(mixp(S.thump(70 + 9 * (i % 3), 0.07, ('dull', i), 700, 1.0), burst(0.06, 180, 800, 0.012, ('dulls', i)) * 0.6))


def space_pad(n):
    """Deep still space: open fifths of whole cycles that breathe."""
    a = drone(n, (87.31, 130.81, 196.0, 261.63, 392.0), (0.9, 0.7, 0.45, 0.3, 0.1), 'space')
    air = stereo_noise(n, [(100, -20), (250, -8), (600, -22), (1500, -40)], 'spaceair', 0.9) * life(n, 'spl', 0.15, 3)[:, None]
    return room(a + air * 0.25, 'wide', 0.6)


PING_NOTES = (77, 72, 81, 74, 79, 69, 84, 76, 70, 82, 73, 86, 71, 80, 65)


def one_ping(i):
    t = tn(0.9)
    f = S.lru_mtof(PING_NOTES[i % 15])
    return S.unit((np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2.01 * f * t) * np.exp(-t / 0.08)) * np.exp(-t / 0.22) * sm(t, 0, 0.006))


def pings(n):
    """Fifteen stations, each in its own time."""
    out = np.zeros((n, 2))
    r = rg('pings')
    for i in range(15):
        count = 5 + i % 7                                  # whole number per period: unordered but periodic
        off = r.uniform(0, 1)
        for k in range(count):
            place(out, one_ping(i), int((k + off) * n / count), r.uniform(0.4, 0.8), -0.85 + 1.7 * ((i * 7) % 15) / 14, wrap=True)
    return room(out, 'wide', 0.7)


def night_city(n):
    """A sleeping town: far rumble, a warm hush."""
    x = stereo_noise(n, [(45, -12), (90, 0), (200, -7), (500, -16), (1200, -28), (3000, -44)], 'city', 0.85)
    for ch in range(2):
        x[:, ch] *= life(n, ('cty', ch), 0.13, 3.0)
    return x


def lamp_hum(n):
    t = np.arange(n) / n
    dur = n / SR
    y = sum(a * np.sin(2 * np.pi * int(round(f * dur)) * t + i) for i, (f, a) in enumerate(((100, 1.0), (200, .5), (300, .22), (500, .08), (700, .04))))
    fz = shaped(n, [(900, -10), (1500, 0), (2600, -12)], 'lampfz') * 0.03 * np.maximum(0, np.sin(2 * np.pi * int(round(100 * dur)) * t)) ** 4
    return np.repeat(((y + fz) * life(n, 'lamp', 0.3, 1.0))[:, None], 2, axis=1)


def murmur(n):
    """What is left of the city's answer: its chord (F add 9), very soft, voices that swell one after another."""
    t = np.arange(n) / n
    dur = n / SR
    out = np.zeros((n, 2))
    r = rg('murmur')
    for i, m in enumerate((53, 60, 65, 67, 69, 72, 77)):
        f = S.lru_mtof(m)
        for ch in range(2):
            c = int(round(f * dur))
            y = np.sin(2 * np.pi * c * t + r.uniform(0, 6)) + 0.6 * np.sin(2 * np.pi * (c + 3) * t + r.uniform(0, 6)) + 0.2 * np.sin(4 * np.pi * c * t + r.uniform(0, 6))
            out[:, ch] += y * life(n, ('mur', i, ch // 2), 0.18, 6.0) * (0.8 if m < 66 else 0.45)
    return room(out, 'wide', 0.5)


# ------------------------------------------------------------------ rhythm and breath for the talk
def knock(n):
    """One soft wooden knock every 30 frames."""
    out = np.zeros((n, 2))
    y = S.wood_knock('talk', 390.0)
    for k in range(n // fs(30)):
        place(out, y, k * fs(30), 1.0, 0.0, wrap=True)
    return room(out, 'warm', 0.25)


# ------------------------------------------------------------------ the radio's music
def radio_tap():
    return S.unit(mixp(burst(0.03, 1200, 3200, 0.006, 'rtap'), modes(0.05, [820, 1350], [.6, .4], [.012, .008], phase_key='rtap')))


def radio_theme(n, lo=190, hi=3600, key='full'):
    """The theme on the old radio, two rounds of 16 beats (15 frames a beat) to 16 s. Round 1: piano and bass; round 2: celesta joins.
    Placed so that a round begins on frame 390 of s15 (150 frames into the loop), just after the set clicks on at 375."""
    out = np.zeros((n, 2))
    start = fs(150)
    for rnd in range(n // fs(240)):
        at = start + rnd * fs(240)
        music.arrange(out, at, fs(15), melody=('felt',) if rnd % 2 == 0 else ('felt', 'celesta'),
                      chords='pizz', bass=True, pad=True, wrap=True)
    for k in range(n // fs(15)):
        place(out, radio_tap(), fs(150 % 15) + k * fs(15), 0.32 if k % 2 == 0 else 0.24, 0.0, wrap=True)
    y = cfilt(lambda v: hp(lp(v, hi, 2), lo, 2), out)
    peak = np.abs(y).max()
    y = np.tanh(1.3 * y / peak) * peak
    level = 10 * np.log10(np.mean(y ** 2) + 1e-12)
    y = cfilt(lambda v: compress(v, level - 9, 4.5, 0.015, 0.6), y)              # the radio evens everything out
    t = np.arange(n) / SR
    wow = 0.0016 * np.sin(2 * np.pi * 9 * t / (n / SR)) * SR * 0.6              # a tired motor, whole cycles
    idx = (np.arange(n) + wow) % n
    y = np.stack([np.interp(idx, np.arange(n + 1), np.append(y[:, c], y[0, c])) for c in (0, 1)], axis=1)
    mid = y.mean(axis=1, keepdims=True)
    y = 0.75 * mid + 0.25 * y                                                    # one loudspeaker in a room
    hiss = stereo_noise(n, [(500, -12), (1200, -6), (2500, -14), (4000, -30)], 'radiohiss', 0.2)
    y = y + hiss * (np.sqrt(np.mean(y ** 2)) * (0.035 if key == 'full' else 0.09))
    return room(y, 'warm', 0.3)


MAKERS = {
    'rain': rain, 'rain_wood': rain_wood, 'rain_water': rain_water, 'drips': drips, 'wind_storm': wind_storm, 'wind_air': wind_air,
    'river': river, 'lapping': lapping, 'boots_far': boots_far, 'boots_planks': boots_planks,
    'boots_loose': lambda n: boots_planks(n, 22, 'loose'), 'bridge_creak': bridge_creak,
    'slow_creak': lambda n: bridge_creak(n, 'slow', 0.13), 'cables_far': cables_far, 'drone': drone, 'field_drum': field_drum,
    'leaves': leaves, 'crickets': crickets, 'birds': birds, 'yard_creak': yard_creak, 'spruces': spruces, 'static': static, 'static_drop': static_drop, 'grey_thuds': grey_thuds,
    'space_pad': space_pad, 'pings': pings, 'night_city': night_city, 'lamp_hum': lamp_hum, 'murmur': murmur, 'knock': knock,
    'radio': radio_theme, 'radio_small': lambda n: radio_theme(n, 550, 2200, 'small'),
}


@lru_cache(maxsize=128)
def layer(name, n):
    """One period of a layer at the reference loudness."""
    y = MAKERS[name](n)
    y = y * db(REF - lufs(y))
    y = y.astype(np.float32)
    y.setflags(write=False)
    return y
