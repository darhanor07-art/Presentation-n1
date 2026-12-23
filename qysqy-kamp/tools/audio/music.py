"""The score. One theme in G major pentatonic (8 bars of 4 beats), arranged differently for every segment.
Each segment picks bars of the theme so that its last bar is a cadence and resolves on a G chord that rings into the tail."""
import numpy as np
from dsp import SR, rg
from instruments import note, drum

# (beat inside the 32-beat theme, midi, length in beats)
THEME = [
    (0, 74, 1), (1, 71, .5), (1.5, 74, .5), (2, 76, 1), (3, 74, 1),                 # G
    (4, 71, 1), (5, 67, .5), (5.5, 69, .5), (6, 71, 2),                             # Em
    (8, 76, 1), (9, 74, .5), (9.5, 76, .5), (10, 79, 1), (11, 76, 1),               # C
    (12, 74, 1), (13, 71, .5), (13.5, 69, .5), (14, 69, 2),                         # D
    (16, 74, 1), (17, 71, .5), (17.5, 74, .5), (18, 76, 1), (19, 79, 1),            # G
    (20, 81, 1), (21, 79, .5), (21.5, 76, .5), (22, 71, 2),                         # Em
    (24, 76, 1), (25, 74, 1), (26, 71, 1), (27, 69, 1),                             # C  D
    (28, 67, 4),                                                                    # G
]
THEME_CHORDS = ['G'] * 4 + ['Em'] * 4 + ['C'] * 4 + ['D'] * 4 + ['G'] * 4 + ['Em'] * 4 + ['C', 'C', 'D', 'D'] + ['G'] * 4
CHORDS = {'G': {'bass': 43, 'fifth': 50, 'tones': [55, 62, 67, 71], 'pc': {7, 11, 2}},
          'Em': {'bass': 40, 'fifth': 47, 'tones': [52, 59, 64, 67], 'pc': {4, 7, 11}},
          'C': {'bass': 48, 'fifth': 43, 'tones': [55, 60, 64, 67], 'pc': {0, 4, 7}},
          'D': {'bass': 50, 'fifth': 45, 'tones': [57, 62, 66, 69], 'pc': {2, 6, 9}},
          'Am': {'bass': 45, 'fifth': 52, 'tones': [57, 60, 64, 69], 'pc': {9, 0, 4}}}
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def nname(m):
    return f'{NAMES[m % 12]}{m // 12 - 1}'


class Score:
    """Chord and melody plan of one segment on its beat grid."""

    def __init__(self, c, resolve, phrases, chords=None, origin=None):
        if origin is None:           # put the grid where the most item drops fall on a beat
            off = [d['f'] % c.beat for d in c.drops]
            origin = max(sorted(set(off)), key=off.count) if off else 0
        c.score = self
        self.c = c
        self.origin = origin
        self.R = resolve
        self.phrases = phrases                     # (local beat, theme beat from, theme beat to)
        self.over = chords or []                   # (b0, b1, chord)

    def t(self, b):
        return (self.origin + b * self.c.beat) / self.c.fps

    def beat_of(self, frame):
        return (frame - self.origin) / self.c.beat

    def theme_beat(self, b):
        for start, a, z in self.phrases:
            if start <= b < start + (z - a):
                return a + (b - start)
        return (b + 28 - self.R) % 32

    def chord(self, b):
        if b >= self.R:
            return 'G'
        for b0, b1, ch in self.over:
            if b0 <= b < b1:
                return ch
        return THEME_CHORDS[int(self.theme_beat(b)) % 32]

    def chord_at_time(self, t):
        return CHORDS[self.chord((t * self.c.fps - self.origin) / self.c.beat)]

    def bar_pos(self, b):
        return self.theme_beat(b) % 4

    def melody(self, b0=0, b1=None):
        """(local beat, midi, length in beats) of the theme between two local beats."""
        b1 = self.R if b1 is None else b1
        out = []
        for start, a, z in self.phrases:
            for tb, m, ln in THEME:
                if a <= tb < z:
                    b = start + tb - a
                    if b0 <= b < b1:
                        out.append((b, m, min(ln, z - tb, b1 - b)))
        return out

    # ------------------------------------------------------------ layers
    def steps(self, b0, b1, step):
        b = b0
        while b < b1 - 1e-6:
            yield b
            b += step

    def human(self, key, amt=0.004):
        return float(rg(self.c.id, key).uniform(-amt, amt))

    def lead(self, inst, b0=0, b1=None, gain=1.0, pan=0.0, send=0.22, octave=0, notes=None, detach=1.0):
        for i, (b, m, ln) in enumerate(self.melody(b0, b1) if notes is None else notes):
            m += 12 * octave
            self.c.notes.append((b, m, self.chord(b), inst))
            dur = ln * self.c.beat / self.c.fps * detach
            acc = 1.0 if b % 1 == 0 else 0.8
            self.c.add_music(note(inst, m, round(dur + 0.1, 2), i % 3), self.t(b) + self.human(('ld', inst, b)), gain * acc,
                             pan, send)
            if inst == 'dombra' and ln >= 1.5:                # long notes are re-struck, as a dombra player would
                for k in np.arange(0.5, ln, 0.5):
                    self.c.add_music(note(inst, m, 0.35, 1), self.t(b + k), gain * 0.42, pan, send)

    def strum(self, t, tones, gain=1.0, pan=0.0, up=False, inst='dombra', dur=0.4, send=0.18, spread=0.011):
        seq = tones[::-1] if up else tones
        for i, m in enumerate(seq):
            self.c.add_music(note(inst, m, dur, i % 3), t + i * spread, gain * (1 - 0.08 * i), pan, send)

    def dombra_comp(self, b0, b1, gain=0.4, pan=-0.3, drive=False):
        """Two-string strumming in open fourths and fifths, down-up."""
        pat = [(0, 1, False), (1, .8, False), (1.5, .55, True), (2.5, .6, True), (3, .85, False), (3.5, .55, True)]
        if drive:
            pat = [(k / 2, (1 if k in (0, 3, 6) else .6), k % 2 == 1) for k in range(8)] + [(.75, .4, True), (2.75, .4, True)]
        bar_offsets = {}
        for b in self.steps(b0, b1, 0.25):
            bp_ = self.bar_pos(b)
            for p, v, up in pat:
                if abs(bp_ - p) < 0.01:
                    ch = CHORDS[self.chord(b)]
                    low = ch['bass'] + (12 if ch['bass'] < 48 else 0)
                    pair = [low, low + 7] if len(bar_offsets) % 7 != 3 else [low + 7, low + 12]
                    bar_offsets[b] = 1
                    self.strum(self.t(b) + self.human(('st', b)), pair, gain * v, pan, up, dur=0.3)

    def bass(self, b0, b1, gain=0.8, walk=False):
        for b in self.steps(b0, b1, 0.5):
            p = self.bar_pos(b)
            ch = CHORDS[self.chord(b)]
            m = None
            if walk and p % 1 == 0:
                m = [ch['bass'], ch['bass'] + 4 if ch['bass'] % 12 in (7, 0, 2) else ch['bass'] + 3, ch['bass'] + 7,
                     ch['bass'] + (9 if ch['bass'] % 12 in (7, 0, 2) else 10)][int(p)]
                ln = 0.9
            elif not walk and p == 0:
                m, ln = ch['bass'], 1.4
            elif not walk and p == 2:
                m, ln = ch['fifth'], 1.0
            elif not walk and p == 3.5:
                m, ln = ch['fifth'], 0.4
            if m is not None:
                self.c.add_music(note('bass', m, round(ln * 0.5, 2)), self.t(b), gain * (1 if p != 3.5 else .6), 0.0, 0.05)

    def shaker(self, b0, b1, gain=0.35, step=0.5, pan=0.35):
        for i, b in enumerate(self.steps(b0, b1, step)):
            acc = 1.0 if b % 1 == 0.5 else (0.65 if b % 1 == 0 else 0.4)
            # the brush swells: its accent falls 18 ms after the start
            self.c.add_music(drum('shaker', i % 4), self.t(b) - 0.014 + self.human(('sh', b), 0.003), gain * acc, pan, 0.08)

    def backbeat(self, b0, b1, kind='snap', gain=0.6, pan=0.15):
        for i, b in enumerate(self.steps(b0, b1, 1)):
            if int(self.bar_pos(b)) in (1, 3):
                self.c.add_music(drum(kind, i % 3), self.t(b), gain, pan if i % 2 else -pan, 0.18)

    def frame_drum(self, b0, b1, gain=0.6):
        for b in self.steps(b0, b1, 0.5):
            p = self.bar_pos(b)
            v = {0: 1.0, 1.5: 0.55, 2: 0.8, 3.5: 0.45}.get(p)
            if v:
                self.c.add_music(drum('frame', int(p)), self.t(b), gain * v, -0.1, 0.15)

    def pizz_off(self, b0, b1, gain=0.4, pan=0.4):
        for b in self.steps(b0, b1, 0.5):
            if b % 1 == 0.5:
                ch = CHORDS[self.chord(b)]
                for k, m in enumerate(ch['tones'][1:3]):
                    self.c.add_music(note('pizz', m, 0.3, k), self.t(b) + 0.006 * k, gain, pan, 0.2)

    def arp(self, b0, b1, inst='marimba', gain=0.35, step=0.5, pan=-0.4, octave=0, order=(0, 2, 1, 3)):
        for i, b in enumerate(self.steps(b0, b1, step)):
            tones = CHORDS[self.chord(b)]['tones']
            m = tones[order[i % len(order)]] + 12 * octave
            self.c.add_music(note(inst, m, 0.4, i % 3), self.t(b), gain * (1 if b % 1 == 0 else .75), pan, 0.25)

    def pad(self, b0, b1, gain=0.6, octave=0):
        b = b0
        while b < b1 - 1e-6:
            ch, e = self.chord(b), b + 0.5
            while e < b1 - 1e-6 and self.chord(e) == ch:
                e += 0.5
            dur = round(self.t(e) - self.t(b), 2)
            for i, m in enumerate(CHORDS[ch]['tones'][:3]):
                self.c.add_music(note('pad', m + 12 * octave, dur, i), self.t(b), gain, (i - 1) * 0.55, 0.3)
            b = e

    def comp_felt(self, b0, b1, gain=0.4, pan=0.2):
        for b in self.steps(b0, b1, 1):
            if int(self.bar_pos(b)) in (0, 2):
                self.strum(self.t(b), CHORDS[self.chord(b)]['tones'][1:], gain, pan, inst='felt', dur=0.9, spread=0.018)

    def final(self, t, gain=1.0, colour=('dombra', 'felt', 'bell'), top=79):
        """The warm closing G chord: bass, rolled chord, one high colour, pad. It rings into the tail."""
        c = self.c
        c.add_music(note('bass', 43, 1.6), t, 0.8 * gain, 0, 0.1)
        if 'dombra' in colour:
            self.strum(t, [55, 62, 67], 0.55 * gain, -0.3, dur=1.8, spread=0.016)
        if 'felt' in colour:
            self.strum(t + 0.006, [59, 62, 67, 71], 0.5 * gain, 0.25, inst='felt', dur=2.0, spread=0.028)
        for k, extra in enumerate(x for x in colour if x not in ('dombra', 'felt')):
            c.add_music(note(extra, top, 1.5), t + 0.07 * (k + 1), 0.45 * gain, 0.4 - 0.8 * (k % 2), 0.35)
        for i, m in enumerate((55, 62, 71)):
            c.add_music(note('pad', m, 1.2, i), t, 0.55 * gain, (i - 1) * 0.6, 0.3)
        c.notes.append((self.beat_of(t * c.fps), top, 'G', 'final'))


# ---------------------------------------------------------------------------------------------------------------- segments
def _cue_frame(c, name, default):
    return next((e['f'] for e in c.sfx if e['name'] == name), default)


def _resolve_beat(c, origin=0, lead=20):
    return int((c.frames - lead - origin) // c.beat)


def s01(c):
    R = _resolve_beat(c)
    s = Score(c, R, [(1, 0, 4), (5, 4, 8)], chords=[(R - 1, R, 'D')])
    # slow open fifth that widens
    c.add_music(note('pad', 43 + 12, round(s.t(R) - 0.1, 2)), 0.0, 1.3, -0.4, 0.4)
    c.add_music(note('pad', 50 + 12, round(s.t(R) - 0.5, 2)), 0.45, 1.1, 0.4, 0.4)
    c.add_music(note('pad', 62 + 12, round(s.t(R) - 2.3, 2)), s.t(4), 0.5, 0.0, 0.4)
    for i, (f, m) in enumerate([(2, 86), (9, 91), (40, 93), (72, 88), (104, 91), (136, 86)]):
        if f < s.t(R) * c.fps:
            c.add_music(note('bell', m, 1.0, i % 2), c.t(f), 0.28, (-0.6, 0.6)[i % 2], 0.6)
    s.lead('felt', 1, 5, gain=0.95, pan=0.1, send=0.4)
    s.lead('dombra', 5, R, gain=0.42, pan=-0.45, send=0.7)                       # far away: quiet and wet
    s.bass(5, R, gain=0.45)
    s.final(s.t(R), 0.95, ('felt', 'bell', 'dombra'), top=79)


def s02(c):
    R = _resolve_beat(c)
    wins = [e['f'] for e in c.sfx if e['name'] == 'window_on']
    wb = [int(round(f / c.beat)) for f in wins] + [R] * 3
    s = Score(c, R, [(R - 2, 26, 28)], chords=[(0, wb[0], 'G'), (wb[0], wb[1], 'C'), (wb[1], wb[2], 'D'), (wb[2], R - 2, 'Em')])
    # pizzicato pulse in eighths from the first frame
    for i, b in enumerate(s.steps(0, R, 0.5)):
        t = CHORDS[s.chord(b)]['tones']
        m = t[(0, 2, 1, 2)[i % 4]]
        c.add_music(note('pizz', m, 0.3, i % 3), s.t(b), 0.75 if b % 1 == 0 else 0.5, -0.25, 0.2)
    s.bass(0, R, gain=0.55)
    # window 1 (books): felt piano; window 2 (speakers): marimba; window 3 (football): claps, shaker, dombra
    s.comp_felt(wb[0], R, gain=0.45)
    s.strum(c.t(wins[0]) if wins else 0, [64, 67, 72], 0.5, 0.3, inst='felt', dur=0.8, spread=0.05)
    s.arp(wb[1], R, 'marimba', gain=0.42, step=0.5, pan=0.35, octave=1)
    s.shaker(wb[2], R, gain=0.4)
    s.backbeat(wb[2], R, 'clap', gain=0.55)
    s.dombra_comp(wb[2], R, gain=0.4)
    s.lead('dombra', wb[2], R, gain=0.8, pan=0.05)
    s.final(s.t(R), 1.0, ('dombra', 'felt', 'bell'))


def s03(c):
    R = _resolve_beat(c, lead=26)
    sigh = c.marks.get('sigh', 112)
    hope = _cue_frame(c, 'hope_chord', c.marks.get('hope', 158) + 2)
    s = Score(c, R, [], chords=[(0, 4, 'G'), (4, 6, 'Em'), (6, 8, 'D')], origin=0)
    stop = c.t(sigh)
    # rushed staccato pizzicato in sixteenths with a running shaker
    shape = [0, 1, 2, 1, 0, 2, 3, 2]                          # indices into the chord's tones
    i, b = 0, 0.0
    while s.t(b) < stop - 0.06:
        c.add_music(note('pizz', CHORDS[s.chord(b)]['tones'][shape[i % 8]] + 12, 0.14, i % 3), s.t(b), 0.65 if i % 4 == 0 else 0.42, -0.2 + 0.1 * (i % 3), 0.12)
        c.add_music(drum('shaker', i % 4), s.t(b) - 0.014, 0.42 if i % 2 == 0 else 0.25, 0.35, 0.05)
        if i % 4 == 0:
            c.add_music(note('bass', CHORDS[s.chord(b)]['bass'] if i % 8 == 0 else CHORDS[s.chord(b)]['fifth'], 0.2),
                        s.t(b), 0.7, 0, 0.03)
        i += 1
        b += 0.25
    c.gates.append((stop, stop + 0.42))
    # one low lonely dombra note, then the rising hope chord is the effect `hope_chord`
    c.add_music(note('dombra', 52, 1.6, 2), c.t(sigh + 15), 0.75, -0.1, 0.45)
    s.final(s.t(R), 0.85, ('dombra', 'felt', 'celesta'))


def s04(c):
    start = int(np.ceil((_cue_frame(c, 'tape_stop', 36) + 8) / c.beat))      # the groove begins after the tape stop
    R = _resolve_beat(c, lead=14)
    s = Score(c, R, [(start, 0, R - start)], chords=[(R - 2, R, 'D')], origin=0)
    mel = s.melody(start, R - 2) + [(R - 2, 74, .5), (R - 1.5, 71, .5), (R - 1, 69, 1)]
    s.lead('dombra', gain=0.95, notes=mel)
    s.dombra_comp(start, R, gain=0.38)
    s.bass(start, R, gain=0.8)
    s.shaker(start, R, gain=0.4)
    s.backbeat(start, R, 'snap', gain=0.55)
    s.frame_drum(start, R, gain=0.45)
    s.pizz_off(start + 2, R, gain=0.35)
    s.final(s.t(R), 1.0, ('dombra', 'felt', 'bell'))


def s05(c):
    R = _resolve_beat(c)
    s = Score(c, R, [(1, 0, 8), (9, 16, 20), (13, 24, 28)])
    lay = int(round(s.beat_of(c.drops[0]['f']))) - 1 if c.drops else 5
    # bathroom: pad, bass and drops of water
    s.pad(0, lay, gain=0.65)
    s.arp(0, lay, 'water', gain=0.4, step=0.5, octave=2, order=(1, 3, 2, 3, 0, 2))
    s.bass(1, R, gain=0.65)
    s.lead('marimba', 1, R, gain=1.0, pan=0.05)
    s.shaker(lay, R, gain=0.33)
    s.backbeat(lay, R, 'rim', gain=0.45)
    s.arp(lay, R, 'marimba', gain=0.25, step=0.5, pan=-0.45)
    s.arp(lay, R, 'water', gain=0.22, step=1.5, pan=0.5, octave=2)
    s.pad(lay, R, gain=0.3)
    s.final(s.t(R), 1.0, ('felt', 'water', 'bell'))


def s06(c):
    R = _resolve_beat(c)
    s = Score(c, R, [(1, 16, 24), (9, 0, 4), (13, 24, 28)])
    fly = s.beat_of(c.marks.get('kick', 46))
    hit = s.beat_of(c.marks.get('slipperHit', 72))
    a, z = np.floor(fly * 2) / 2 + 0.5, np.ceil(hit * 2) / 2      # the band holds its breath while the slipper is in the air
    for b0, b1 in ((0, a), (z, R)):
        s.dombra_comp(b0, b1, gain=0.46, drive=True)
        s.frame_drum(b0, b1, gain=0.65)
        s.backbeat(b0, b1, 'clap', gain=0.55)
        s.bass(b0, b1, gain=0.8)
        s.shaker(b0, b1, gain=0.3, step=0.25)
    s.lead('dombra', 1, a, gain=1.0, pan=0.1)
    s.lead('dombra', z, R, gain=1.0, pan=0.1)
    s.lead('pizz', 13, R, gain=0.55, pan=-0.3, octave=1)
    s.final(s.t(R), 1.0, ('dombra', 'felt', 'celesta'))


def s07(c):
    R = _resolve_beat(c)
    s = Score(c, R, [(2, 0, 8), (10, 24, 28)])
    s.lead('felt', 0, R, gain=1.0, pan=0.12, send=0.3)
    s.comp_felt(0, R, gain=0.3, pan=-0.3)
    s.bass(0, R, gain=0.75, walk=True)
    for i, b in enumerate(s.steps(0, R, 0.5)):
        if b % 1 == 0.5 or int(s.bar_pos(b)) in (1, 3):
            v = 0.8 if b % 1 == 0 else 0.4
            c.add_music(drum('brush', i % 4), s.t(b) - 0.02, v * 0.6, 0.3, 0.2)
    s.backbeat(8, R, 'snap', gain=0.3)
    s.pad(0, R, gain=0.28)
    s.final(s.t(R), 1.0, ('felt', 'celesta'))


def s08(c):
    origin = None
    off = [d['f'] % c.beat for d in c.drops]
    origin = max(sorted(set(off)), key=off.count) if off else 0
    R = _resolve_beat(c, origin, lead=18)
    s = Score(c, R, [(4, 0, 8), (12, 16, 20), (16, 26, 28)], origin=origin)
    dead, plug = c.marks.get('dead', 30), c.marks.get('plug', 52)
    # before the phone dies: clean plucks and blips
    for i, f in enumerate(range(0, dead - 3, c.beat // 2)):
        c.add_music(note('pizz', (67, 74, 71, 76, 74, 79)[i % 6], 0.3, i % 3), c.t(f), 0.7, -0.25, 0.2)
        c.add_music(note('blip', (86, 91, 88, 93)[i % 4]), c.t(f + 4), 0.7, 0.45, 0.25)
    c.add_music(note('bass', 43, 0.4), 0.0, 0.7, 0, 0.05)
    # phone dead: one hollow pad note, almost nothing
    c.add_music(note('pad', 52, round((plug - dead) / c.fps, 2)), c.t(dead + 3), 0.45, 0, 0.4)
    c.gates.append((c.t(dead), c.t(dead) + 0.09))
    # charged: brightens
    first = s.beat_of(plug + 8)
    b0 = np.ceil(first * 2) / 2
    s.strum(c.t(plug + 8), [67, 71, 74, 79], 0.45, 0.1, inst='marimba', dur=0.5, spread=0.055)
    s.lead('dombra', 4, R, gain=0.85, pan=0.05)
    s.arp(b0, R, 'blip', gain=0.6, step=0.5, pan=0.45, octave=2, order=(0, 2, 3, 1))
    s.arp(b0, R, 'pizz', gain=0.38, step=0.5, pan=-0.35)
    s.bass(4, R, gain=0.7)
    s.shaker(8, R, gain=0.28)
    s.backbeat(12, R, 'snap', gain=0.45)
    s.pad(b0, R, gain=0.3)
    s.final(s.t(R), 1.0, ('dombra', 'felt', 'celesta'))


def s09(c):
    R = _resolve_beat(c, lead=26)
    night = c.marks.get('night', 144)
    nb = int(round(night / c.beat))
    s = Score(c, R, [(1, 0, 8), (nb, 16, 20), (nb + 4, 26, 28)], origin=0)
    # groove first
    s.lead('dombra', 1, nb, gain=0.85)
    s.dombra_comp(0, nb, gain=0.34)
    s.bass(0, nb, gain=0.75)
    s.shaker(0, nb, gain=0.34)
    s.backbeat(0, nb, 'snap', gain=0.5)
    s.pizz_off(4, nb, gain=0.3)
    # then the lullaby: celesta and pad
    s.lead('celesta', nb, R, gain=0.95, pan=0.1, send=0.45)
    s.pad(nb, R, gain=0.6)
    s.arp(nb, R, 'felt', gain=0.25, step=1, pan=-0.3, order=(0, 1, 2, 3))
    for b in s.steps(nb, R, 2):
        c.add_music(note('bass', CHORDS[s.chord(b)]['bass'], 0.9), s.t(b), 0.5, 0, 0.1)
    s.final(s.t(R), 0.8, ('felt', 'celesta'), top=79)


def s10(c):
    R = _resolve_beat(c, lead=26)
    closed = c.marks.get('closed', 86)
    land = c.marks.get('land', 22)
    lst = c.marks.get('list', 112)
    lb = int(round(lst / c.beat))
    s = Score(c, R, [(lb, 0, 4), (lb + 4, 25, 25 + R - lb - 4)], chords=[(0, closed / c.beat, 'D'), (closed / c.beat, lb, 'G')], origin=0)
    s.pizz_off(0, int(land / c.beat), gain=0.4)
    # rising trills over a D pedal while he fights the zip
    t, i = c.t(land + 6), 0
    end = c.t(closed - 3)
    ladder = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83]
    while t < end:
        u = (t - c.t(land)) / (end - c.t(land))
        k = min(int(u * (len(ladder) - 1)), len(ladder) - 2)
        c.add_music(note('pizz', ladder[k + i % 2], 0.14, i % 3), t, 0.3 + 0.5 * u, (-0.3, 0.3)[i % 2], 0.15)
        t += 0.133 - 0.055 * u
        i += 1
    for k, f in enumerate(range(land, closed - 8, c.beat)):
        c.add_music(note('bass', 50, 0.3), c.t(f), 0.45 + 0.1 * k, 0, 0.05)
    c.add_music(note('pad', 57, round((closed - land) / c.fps - 0.3, 2)), c.t(land), 0.8, 0.0, 0.3)
    c.gates.append((end + 0.03, c.t(closed) - 0.004))
    # release
    s.final(c.t(closed), 0.85, ('dombra', 'felt', 'bell'))
    # proud full version under the checklist
    b0 = closed / c.beat + 1
    s.bass(lb, R, gain=0.8)
    s.lead('dombra', lb, R, gain=1.0, pan=0.0)
    s.lead('marimba', lb, R, gain=0.45, pan=0.35, octave=0)
    s.dombra_comp(lb, R, gain=0.42, drive=True)
    s.frame_drum(lb, R, gain=0.55)
    s.backbeat(lb, R, 'clap', gain=0.55)
    s.shaker(np.ceil(b0), R, gain=0.32)
    s.pad(lb, R, gain=0.3)
    s.final(s.t(R), 1.0, ('dombra', 'felt', 'bell'))


def s11(c):
    f_end = _cue_frame(c, 'final_chord', 88)
    rb = f_end / c.beat
    s = Score(c, rb, [], chords=[(0, 2, 'G'), (2, 3, 'Em'), (3, 4, 'C'), (4, rb, 'D')], origin=0)
    # the theme in brief: its first bar, then its cadence
    mel = [(0, 74, 1), (1, 71, .5), (1.5, 74, .5), (2, 76, 1), (3, 76, .5), (3.5, 74, .5), (4, 71, .5), (4.5, 69, rb - 4.5)]
    s.lead('felt', notes=mel, gain=1.0, pan=0.08, send=0.35)
    s.lead('dombra', notes=mel, gain=0.45, pan=-0.3)
    s.pad(0, rb, gain=0.55)
    s.bass(0, rb, gain=0.55)
    s.arp(0, int(rb), 'pizz', gain=0.3, step=1, pan=0.4)
    for b in range(1, int(rb), 2):
        c.add_music(drum('snap', b % 3), s.t(b), 0.3, 0.2, 0.25)
    # the closing chord itself is the timeline's `final_chord` cue


SEGMENTS = {'s01': s01, 's02': s02, 's03': s03, 's04': s04, 's05': s05, 's06': s06, 's07': s07, 's08': s08, 's09': s09,
            's10': s10, 's11': s11}


def compose(c):
    """Run the arrangement; returns the Score (for chord lookup by the effects)."""
    SEGMENTS.get(c.id, s07)(c)
    return c.score


def check_notes(c):
    """Melody against harmony: chord tone, colour tone (6th/9th/7th) or a semitone clash."""
    rows, bad = [], []
    for b, m, ch, inst in c.notes:
        pc, chord = m % 12, CHORDS[ch]['pc']
        if pc in chord:
            kind = 'chord'
        elif any((pc - p) % 12 in (1, 11) for p in chord) and pc not in (7, 9, 11, 2, 4):
            kind = 'CLASH'
        elif any((pc - p) % 12 in (1, 11) for p in chord):
            kind = 'semitone'
        else:
            kind = 'colour'
        strong = abs(b - round(b)) < 0.01
        rows.append(f'{b:5.2f} {nname(m):>3}/{ch:<2} {kind:8s} {inst}')
        if kind == 'CLASH' or (kind == 'semitone' and strong):
            bad.append(rows[-1])
    return rows, bad
