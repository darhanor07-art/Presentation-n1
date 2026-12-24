"""The one theme of the film: a lullaby of 8 bars, F major pentatonic, two beats a bar, 6/8 (three eighths a beat).
Yard: one beat = 23.5 frames, so two bars fill one swing of 94 frames and the whole theme is four swings (376 frames = s08).
Radio: one beat = 15 frames, the whole theme is 16 beats = 8 s."""
import numpy as np
from dsp import SR
from instruments import note
from synth import place

# (beat, length in beats, midi)
THEME = [(0, 1, 69), (1, 2 / 3, 72), (1 + 2 / 3, 1 / 3, 74),
         (2, 1, 72), (3, 1, 69),
         (4, 1, 67), (5, 2 / 3, 69), (5 + 2 / 3, 1 / 3, 72),
         (6, 2, 69),
         (8, 1, 74), (9, 2 / 3, 72), (9 + 2 / 3, 1 / 3, 74),
         (10, 1, 77), (11, 1, 72),
         (12, 2 / 3, 69), (12 + 2 / 3, 1 / 3, 72), (13, 1, 67),
         (14, 2, 65)]
# one chord a bar: (bass, upper tones)
CHORDS = [(41, (57, 60, 65)), (38, (57, 62, 65)), (36, (55, 60, 64)), (41, (57, 60, 65)),
          (46, (58, 62, 65)), (41, (57, 60, 65)), (36, (55, 58, 64)), (41, (57, 60, 65))]


def arrange(buf, at, beat, melody=('felt',), chords=None, bass=False, pad=False, b0=0, b1=16, g=1.0, wrap=False):
    """Beats b0..b1 of the theme into buf; beat b0 falls on sample `at`; `beat` = samples in one beat."""
    sec = beat / SR
    for b, d, m in THEME:
        if b0 <= b < b1:
            for inst in melody:
                mm = m + 12 if inst == 'celesta' else m
                gg = {'felt': 0.9, 'celesta': 0.34, 'pizz': 0.8, 'cello': 0.6, 'strings': 0.7}[inst]
                place(buf, note(inst, mm, round(float(d * sec * (1.15 if d >= 1 else 1.3)), 3)), at + int((b - b0) * beat), gg * g,
                      {'felt': -0.1, 'celesta': 0.35, 'pizz': 0.15, 'cello': -0.25, 'strings': 0.0}[inst], wrap=wrap)
    for bar, (root, tones) in enumerate(CHORDS):
        if not (b0 <= 2 * bar < b1):
            continue
        t0 = at + int((2 * bar - b0) * beat)
        if bass:
            place(buf, note('bass', root, round(float(sec * 0.9), 3)), t0, 0.6 * g, 0.0, wrap=wrap)
            place(buf, note('bass', root + 7, round(float(sec * 0.6), 3)), t0 + beat, 0.3 * g, 0.0, wrap=wrap)
        if chords:                                              # the rocking 6/8: eighths 2 and 3 of each beat
            for half in (0, 1):
                for k in (1, 2):
                    place(buf, note(chords, tones[k if half == 0 else 3 - k], round(float(sec * 0.3), 3)), t0 + int((half + k / 3) * beat),
                          (0.3 if k == 1 else 0.22) * g, (-0.4, 0.4)[k - 1], wrap=wrap)
        if pad:
            for i, m in enumerate(tones):
                place(buf, note('strings', m, round(float(2 * sec), 3), i), t0 - int(0.12 * SR), 0.32 * g, (-0.5, 0.0, 0.5)[i], wrap=wrap)
