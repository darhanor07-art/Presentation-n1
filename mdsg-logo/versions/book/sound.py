"""«Кітап» sound: the board and pages of the book, a card knock, four strips of paper, harp and soft strings.

Every time comes from film.py. The paper follows the movement it belongs to: the pages the speed of the cover,
each strip the speed with which it unfolds, and it ticks once when its folds spring flat.
"""
from functools import lru_cache

import numpy as np

from versions.book import film
from versions.kit import tone

SR = tone.SR
ROOM_DB = -17  # the small room against the dry sound
STAND = film.LID_OPEN[1]  # the page stands and knocks
CHORD = film.FLAT  # the last panel lies flat
WORDS = (62, 66, 69, 74)  # D4 F#4 A4 D5
STRINGS = (("celli", 50, -7, -0.35), ("celli", 57, -9, -0.2), ("violas", 66, -10, 0.15), ("violins", 69, -12, 0.35),
           ("violins", 74, -14, 0.45))  # instrument, midi, dB, pan
PAPER_DB = -4  # the strips against the harp
# (time, label, stem) of every sound that has to start on its picture
EVENTS = ([(film.LID_OPEN[0], "cover creak", "creak"), (film.LID_OPEN[0], "low harp D", "note0"),
           (STAND, "card knock", "knock"), (STAND, "soft harp D4", "note1")]
          + [(t, f"strip of {word}", f"strip{r}") for r, (t, word) in
             enumerate(zip(film.STRIP_START, ("MUGALIM", "DEVELOPMENT", "SCHOLARSHIP", "GROUP")))]
          + [(t, f"harp of word {r + 1}", f"note{r + 2}") for r, t in enumerate(film.STRIP_START)]
          + [(CHORD, "chord", "chord")])


def _level(y):
    """y with its loudest sample at 1."""
    return y / np.abs(y).max()


def _fade(y, seconds):
    y = y.copy()
    n = min(round(seconds * SR), len(y))
    y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return y


def _pages():
    """The rustle of the pages while the cover swings, as loud as the cover is fast."""
    y = _level(tone.asset("book_pages"))
    t = 0.5 + np.arange(len(y)) / SR
    speed = np.abs(np.gradient([film.lid_angle(x) for x in t[::480]]))
    return y * np.interp(np.arange(len(y)), np.arange(len(speed)) * 480, speed / speed.max()) ** 0.7


def _strip(r):
    """One unfolding: its own recording, driven by the speed of the unfolding, with the last spring of the folds."""
    source = tone.asset(f"book_strip_{r + 1}").astype(np.float64)
    age = np.arange(len(source)) / SR
    # even out the recording's own swells, so that the picture's movement shapes it
    size = int(0.03 * SR)
    swell = np.sqrt(np.convolve(source ** 2, np.ones(size) / size, "same"))
    source = source / (swell / np.median(swell) + 0.25) ** 0.6
    speed = np.clip(1 - age / film.UNFOLD, 0, 1) ** 2.2  # the derivative of film.opened
    y = _level(source * (0.08 + 0.92 * speed ** 0.7))
    y[:96] *= np.linspace(0.3, 1, 96)
    tick = _level(tone.asset("book_knock"))[:round(0.08 * SR)]
    tick = _fade(tick, 0.06) * 0.3
    end = round(film.SPRING[1] * SR)
    y = np.pad(y, (0, max(end + len(tick) - len(y), 0)))
    y[end - round(0.012 * SR):end - round(0.012 * SR) + len(tick)] += tick
    return _fade(y[:end + len(tick)], 0.08)


@lru_cache(maxsize=1)
def _mix():
    mix = tone.Mix(film.SECONDS)
    mix.add(film.LID_OPEN[0], _level(tone.asset("book_creak", -5)), -9, -0.25, "creak")
    mix.add(0.55, _pages(), -3, 0.1, "pages")
    mix.add(STAND, _level(tone.asset("book_knock", -2)), -6, 0.0, "knock")
    mix.add(film.LID_OPEN[0], tone.note("harp", 38, 0.8, 1.9), -4, -0.1, "note0")
    mix.add(STAND, tone.note("harp", 62, 0.35, 0.5), -6, 0.0, "note1")
    for r, (t, midi) in enumerate(zip(film.STRIP_START, WORDS)):
        mix.add(t, _strip(r), PAPER_DB, 0.1 + 0.08 * r, f"strip{r}")
        mix.add(t, tone.note("harp", midi, 0.75, 2.0), -3, -0.15 + 0.1 * r, f"note{r + 2}")
    for i, midi in enumerate((50, 57, 62, 66, 69, 74)):  # a rolled chord, its lowest string on the event
        mix.add(CHORD + 0.012 * i, _fade(tone.note("harp", midi, 0.6, 3.1), 0.6), -5, -0.3 + 0.12 * i, "chord")
    for instrument, midi, gain, pan in STRINGS:
        y = _fade(tone.note(instrument, midi, 0.7), 1.0)
        rise = np.clip(np.arange(len(y)) / (0.35 * SR), 0, 1)  # the bows come in under the harp
        mix.add(CHORD + 0.05, y * rise, gain - 4, pan, "strings")
    return mix


def stems():
    """Dry stems before mastering; the checks measure each event's onset in its own."""
    return _mix().stems


def build():
    """The mastered sound, float32 (316800, 2) at 48 kHz."""
    return tone.master(_mix(), ROOM_DB)
