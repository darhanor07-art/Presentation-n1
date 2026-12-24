"""Sound of «Ырғақ»: plucked cellos and marimba, claps and a soft bass drum, a paper swipe, two snips of scissors.

One mix for both formats; every time comes from film.py. Recordings and licences: ../CREDITS.md.
"""
from functools import lru_cache

import numpy as np

from versions.kit import tone

from .film import BAND, CUTS, NOTES, SECONDS, beat

ROOM_DB = -17  # the small room under everything

# ---- the four words: (beat, marimba note, velocity): D4, F#4, A4, D5
WORDS = ((0, 62, .74), (1, 66, .66), (2, 69, .72), (3, 74, .82))
# ---- under them: plucked cellos (beat, note, velocity), the drum on even beats, claps on the odd ones
BASS = ((0, 38, .80), (2, 45, .68), (4, 38, .50))
DRUM = ((0, .78), (2, .66), (4, .84))
CLAPS = ((1, "clap_a", .60), (3, "clap_b", .50))
# ---- the swing: four sixteenths up into the chord
RUN = ((66, .42), (69, .49), (71, .55), (73, .66))
# ---- the chord on the finished mark: marimba, plucked cellos, one bowed cello note under them
CHORD = ((62, .58), (66, .50), (69, .54), (74, .68))
CHORD_BASS = ((38, .80), (50, .52))
BOW_SECONDS = 1.8  # the bowed note dies away until the silence at the end


def _peak(name, velocity):
    y = tone.asset(name)
    return y * (velocity / np.abs(y).max())


def _swipe():
    """The paper under the band: in with it at once, and dying as the band slows down."""
    y = _peak("paper_swipe", .5)
    t = np.arange(len(y)) / tone.SR
    return y * np.clip(t / .006, 0, 1) * np.exp(-t / .12)


def _bow():
    """The bowed D3, held and let go slowly."""
    y = tone.note("celli", 50, .5, seconds=BOW_SECONDS)
    t = np.arange(len(y)) / tone.SR
    return y * np.clip(1 - t / (BOW_SECONDS + .15), 0, 1) ** 0.7


@lru_cache(maxsize=1)
def _mix():
    mix = tone.Mix(SECONDS)
    for n, midi, velocity in WORDS:
        mix.add(beat(n), tone.note("marimba", midi, velocity), -3, pan=-.15 + .1 * n, stem="marimba")
    for n, midi, velocity in BASS:
        mix.add(beat(n), tone.note("celliPizz", midi, velocity, seconds=.55), -1, stem="bass")
    for n, velocity in DRUM:
        mix.add(beat(n), _peak("drum_soft", velocity), -3, stem="drum")
    for n, name, velocity in CLAPS:
        mix.add(beat(n), _peak(name, velocity), -6, pan=.12, stem="clap")
        mix.add(beat(n) + .006, _peak("snap", velocity), -13, pan=-.3, stem="snap")
    mix.add(BAND, _swipe(), -7, pan=-.4, stem="swipe")
    for k, (t, (midi, velocity)) in enumerate(zip(NOTES, RUN)):
        mix.add(t, tone.note("marimba", midi, velocity, seconds=.6), -5, pan=-.3 + .18 * k, stem="marimba")
    mix.add(CUTS[0], _peak("scissors_a", .8), -3, pan=-.45, stem="scissors")
    mix.add(CUTS[1], _peak("scissors_b", .9), -1, pan=.1, stem="scissors")
    for k, (midi, velocity) in enumerate(CHORD):
        mix.add(CUTS[1] + .004 * k, tone.note("marimba", midi, velocity), -5, pan=-.24 + .16 * k, stem="marimba")
    for midi, velocity in CHORD_BASS:
        mix.add(CUTS[1], tone.note("celliPizz", midi, velocity), -3, stem="bass")
    mix.add(CUTS[1], _peak("drum_soft", .55), -7, stem="drum")
    mix.add(CUTS[1] + .02, _bow(), -8, stem="bow")
    return mix


# the sounds that must be heard at their picture: (time, what, stem)
EVENTS = ([(beat(n), f"marimba {midi}", "marimba") for n, midi, _ in WORDS]
          + [(beat(n), "bass", "bass") for n, *_ in BASS]
          + [(beat(n), "drum", "drum") for n, _ in DRUM]
          + [(beat(n), "clap", "clap") for n, *_ in CLAPS]
          + [(BAND, "swipe", "swipe")]
          + [(t, f"run {k + 1}", "marimba") for k, t in enumerate(NOTES)]
          + [(CUTS[0], "scissors 1", "scissors"), (CUTS[1], "scissors 2", "scissors")]
          + [(CUTS[1], "chord", "marimba")])


def stems():
    return _mix().stems


@lru_cache(maxsize=1)
def _master():
    y = tone.master(_mix(), ROOM_DB)
    y.setflags(write=False)
    return y


def build():
    """The mastered mix, float32 (259200, 2) at 48 kHz."""
    return _master()
