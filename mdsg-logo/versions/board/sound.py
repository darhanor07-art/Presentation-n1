"""The sound of «Әліппе»: every card of film.FALLS lands with a tick, the rows stop with a clack and a note.

The ticks are index cards, a plastic ratchet and small wooden hits, the clack a card on wood; the music is plucked
cellos (D4, F#4, A4, D5) and a bowed D major chord. How a tick sounds follows the camera: close cards are loud
and bright.
"""
from functools import lru_cache

import numpy as np

import logo
from sound import SR, db, lp, smooth01
from versions.board import film
from versions.kit import tone

WOOD = [f"board_wood_{n}" for n in range(1, 5)]
TAKES = WOOD * 2 + [f"board_tick_{n:02d}" for n in (10, 11, 12, 13, 1, 2, 3)]  # wood twice as often
# A board of forty-eight cards all equally loud is rain: a few lead the rattle, at least one to a row
LEADERS = [(0, 2), (1, 1), (1, 6), (2, 3), (3, 8)]
CHORD_AT = film.DISSOLVE[0]
STOPS = [lock + film.BIG_AFTER for lock in film.LOCK]  # the big card lands with its row
NOTES = [62, 66, 69, 74]
CHORD = [("celli", 50, 0.8), ("violas", 57, 0.55), ("violas", 62, 0.55), ("violas", 66, 0.5)]
EVENTS = [(t, word, "stop") for t, word in zip(STOPS, logo.ROWS)] + [(CHORD_AT, "chord", "chord")]

# gains in dB before mastering
TICK_DB, SOFT_DB, BIG_DB, CLACK_DB, PIZZ_DB, CHORD_DB = -6.0, -31.0, -5.0, -3.0, -5.0, -17.0
CHORD_FADE = 9.0  # the bows ease off over the hold, dB
BOW, LIFT = 2.9, 1.5  # the chord lasts as long as the shortest recording; the bows leave the strings over the end
NEAR, FAR = 1.6, 9.0  # camera distance at the first frame and at the front view


def _where(cell, t):
    """(pan, distance) of a cell for the camera at time t."""
    x, y = film.card(cell)[:2]
    point = np.array([x * film.U, -y * film.U, 0.0])
    view = film.camera(t)
    screen = film.project(point[None], view)[0, 0]
    return float(np.clip((screen / film.SIZE[0] - 0.5) * 1.4, -0.75, 0.75)), float(np.linalg.norm(view["loc"] - point))


def _moving(t):
    """Share of the cards that still run at time t."""
    return sum(film.BY_CELL[cell][-1][2] > t for cell in film.CELLS) / len(film.CELLS)


def _ticks(mix):
    rng = np.random.default_rng(1915)
    landings = sorted((fall for fall in film.FALLS if fall[2] >= 0.0), key=lambda f: f[2])
    take = 0
    for cell, _, lands, _, _ in landings:
        pan, distance = _where(cell, lands)
        big = cell in logo.LX
        take = (take + int(rng.integers(1, 5))) % len(TAKES)  # never the same take twice running
        pitch = float(rng.integers(-4, 5)) / 4 - (4 if big else 1)
        # louder near the lens; the fewer cards still run, the quieter the board gets
        gain = BIG_DB if big else TICK_DB if cell in LEADERS else SOFT_DB
        gain += rng.uniform(-3, 3) - 14 * np.log10(distance / NEAR)
        gain += 10 * np.log10(_moving(lands - 0.02) + 0.08)
        mix.add(lands, tone.asset(TAKES[take], pitch), gain, pan, stem="rattle")


def _darken(y):
    """Far cards lose their top: cross-fade to a low-passed copy by the camera's distance."""
    t = np.arange(len(y)) / SR
    knots = np.linspace(0, t[-1], 100)
    far = np.interp(t, knots, [(film.camera(k)["focus"] - NEAR) / (FAR - NEAR) for k in knots])
    w = np.clip(far, 0, 1)[:, None]
    return y * (1 - w) + lp(y, 5500) * w


def _stops(mix):
    for r, t in enumerate(STOPS):
        pan = _where(film.BIG[r], t)[0]
        mix.add(t, tone.asset(f"board_wood_{r + 1}"), CLACK_DB, pan, stem="stop")
        mix.add(t, tone.asset("board_tick_04", -4), CLACK_DB - 2, pan, stem="stop")
        mix.add(t, tone.note("celliPizz", NOTES[r], 0.9), PIZZ_DB, 0.3 * (r / 1.5 - 1), stem="stop")
    for n, (instrument, midi, velocity) in enumerate(CHORD):
        y = tone.note(instrument, midi, velocity)[:round(BOW * SR)]
        t_note = np.arange(len(y)) / SR
        y = y * db(-CHORD_FADE * np.clip((t_note - 0.3) / 2.8, 0, 1)) * smooth01((BOW - t_note) / LIFT)
        mix.add(CHORD_AT, y, CHORD_DB, (-0.35, -0.1, 0.15, 0.4)[n], stem="chord")


@lru_cache(maxsize=1)
def _mix():
    mix = tone.Mix(film.SECONDS)
    _ticks(mix)
    _stops(mix)
    mix.stems["rattle"] = _darken(mix.stems["rattle"])
    return mix


def stems():
    """Stems before mastering, for the onset checks."""
    return _mix().stems


def build():
    """The mastered mix, float32 (round(6.4 * 48000), 2)."""
    return tone.master(_mix(), room_db=-30)
