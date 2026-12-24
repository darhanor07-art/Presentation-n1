"""«Әліппе»: a split-flap board runs through the alphabet and stops, row by row, on the name (BRIEF.md).

This module holds everything that is time: the list of falls (the picture and the sound are both made from it),
the places of the cards, the camera and the finishing. scene.py shows one instant of it in Blender.
"""
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

import film as first
import logo
from versions.board import rules

NAME = "MDSG_4_alippe"
SIZE = first.SIZE
FPS = 60
SECONDS = 6.4
STILL_FROM = 210  # from here on only the flat lockup
LIT = True
CHECKS = rules.CHECKS

OUT = Path(__file__).resolve().parents[1] / "out" / "board"
FRAMES = OUT / "frames"  # 0000.png ... and still.png, rendered by scene.py

SEQ = "ACDEGHILMNOPRSTUV"  # the seventeen letters of the logo, in the order of the cards
BLANK = " "
NAMES = [word.ljust(11) for word in logo.ROWS]
BIG = "MDSG"

LOCK = [1.30, 1.85, 2.30, 2.65]  # the rows begin to stop
SWEEP = 0.0162  # a row stops from left to right, one cell after the other
BIG_AFTER = 0.03  # the big card after its row begins
RATE, RATE_SPREAD, BIG_RATE = 13.0, 0.06, 8.5  # falls a second
FALL = 0.74  # of the time between two falls; the rest the card lies still
SHUTTER = 0.5  # of a frame
SEED = 5041  # of the rates and phases; chosen so that no row spells an unlucky word on the way

DISSOLVE = (3.05, 3.50)  # the view of the board becomes the flat lockup
FIRST_STILL = int(DISSOLVE[0] * FPS)  # frames before it are rendered one by one

# the cards, in logo units (x right, y down): a cell is (row, column) or one of the big letters
CH, BH = 20.2, 67.0  # heights of a small and a big card
BW = 43.0  # width of a big card
CARD_GAP = 0.9  # between two small cards
HALF_GAP = 0.1  # between a fixed half and the hinge
THICK = 0.35
CARD_Z = 0.0  # middle of the fixed halves
FLAP_Z = 0.5  # middle of the falling flap and its hinge
FRONT_Z = 0.9  # face of the plate and of the navy panel
HOLE = 0.45  # clearance of a window around its cards
COLUMNS = logo.TX + np.array(logo.cells(1))  # letter centres; the three rows with an L in them agree
_EDGES = np.concatenate([[COLUMNS[0] - logo.TA / 2], (COLUMNS[1:] + COLUMNS[:-1]) / 2, [COLUMNS[-1] + logo.TA / 2]])

CELLS = [(r, c) for r in range(4) for c in range(11)] + list(BIG)


def card(cell):
    """(letter centre x, centre y, left and right edge from the centre, height) of a cell."""
    if cell in logo.LX:
        return logo.LX[cell], logo.LB - logo.CAP / 2, -BW / 2, BW / 2, BH
    row, column = cell
    x = COLUMNS[column]
    y = logo.TB + row * logo.TP - logo.CAP * logo.SY / 2
    return x, y, _EDGES[column] + CARD_GAP / 2 - x, _EDGES[column + 1] - CARD_GAP / 2 - x, CH


def _letter(target, k, turn=0):
    """The letter k cards before the target, in the order of the alphabet.

    A cell passes over its own letter until it stops on it: the alphabet comes round every 1.3 s, and a row would
    otherwise flash its word long before it locks. The blank is outside the alphabet; turn says after which letter
    it comes, so that the empty cells of a row do not show the same letter side by side.
    """
    if k == 0:
        return target
    if target == BLANK:
        return SEQ[(turn - k) % len(SEQ)]
    return SEQ[(SEQ.index(target) - 1 - (k - 1) % (len(SEQ) - 1)) % len(SEQ)]


def _falls():
    """(cell, time the flap lets go, time it lands, old letter, new letter), cell by cell, in time order."""
    rng = np.random.default_rng(SEED)
    falls = []
    for cell in CELLS:
        if cell in logo.LX:
            target, rate, stop = cell, BIG_RATE, LOCK[BIG.index(cell)] + BIG_AFTER
        else:
            row, column = cell
            target, rate = NAMES[row][column], RATE * rng.uniform(1 - RATE_SPREAD, 1 + RATE_SPREAD)
            stop = LOCK[row] + column * SWEEP + rng.uniform(-0.004, 0.004)
        turn = int(rng.integers(len(SEQ)))
        count = int((stop + 0.15) * rate) + 1  # reaches back to before the first frame
        for k in range(count - 1, -1, -1):
            lands = stop - k / rate
            falls.append((cell, lands - FALL / rate, lands, _letter(target, k + 1, turn), _letter(target, k, turn)))
    return falls


FALLS = _falls()
BY_CELL = {cell: [f for f in FALLS if f[0] == cell] for cell in CELLS}


def state(cell, t):
    """(letter of the upper half, letter of the lower half, the fall under way or None) at time t."""
    falls = BY_CELL[cell]
    letter = falls[0][3]
    for fall in falls:
        _, lets_go, lands, old, new = fall
        if t <= lets_go:
            break
        if t < lands:
            return new, old, fall
        letter = new
    return letter, letter, None


def angle(fall, t):
    """Angle of a falling flap, 0 (up) to pi (down): it falls faster and faster."""
    _, lets_go, lands, _, _ = fall
    q = min(max((t - lets_go) / (lands - lets_go), 0.0), 1.0)
    return np.pi * q * q * (1.55 - 0.55 * q)


# --- camera (Blender units: 1 = 100 logo units, y up) ----------------------------------------------------------------

U = 0.01
SENSOR = 36.0
REF_Z = 0.7 * U  # the plane that lands exactly on the lockup: between the plate's face and the cards
_CENTRE = (np.array(SIZE) / 2 - first.ORIGIN_END) / logo.K * U  # the middle of the screen, on the lockup
END = np.array([_CENTRE[0], -_CENTRE[1], REF_Z])
DIST = 9.0
LENS = DIST * SENSOR / (SIZE[0] / logo.K * U)
START, START_AIM, START_LENS = np.array([2.15, -1.35, 1.25]), np.array([3.05, -0.36, 0.0]), 50.0
ARRIVE, SOFT = 3.25, 3.2  # the move ends here; the higher the power, the longer it lands
F_OPEN, F_CLOSED = 0.56, 8.0


def smooth(p):
    p = min(max(p, 0.0), 1.0)
    return p * p * (3 - 2 * p)


def camera(t):
    """dict(loc, aim, lens, fstop, focus) at time t: one move, under way at the first frame, soft at the end."""
    u = min(max(t / ARRIVE, 0.0), 1.0)
    e = 1 - (1 - u) ** SOFT
    if u < 0.55:
        e *= smooth((u + 0.35) / 0.9)  # leaves softly
    d0 = np.linalg.norm(START - START_AIM)
    d = d0 * (DIST / d0) ** e  # exponential distance: the pull back feels even
    towards = (START - START_AIM) / d0 * (1 - e) + np.array([0.0, 0.0, 1.0]) * e
    aim = START_AIM + (END - START_AIM) * ((d - d0) / (DIST - d0) * 0.35 + 0.65 * e)
    loc = aim + towards / np.linalg.norm(towards) * d
    fstop = F_OPEN * (F_CLOSED / F_OPEN) ** smooth(t / DISSOLVE[0])
    return dict(loc=loc, aim=aim, lens=START_LENS + (LENS - START_LENS) * e, fstop=fstop, focus=float(d))


def project(points, pose):
    """Screen positions (px) of points (n, 3) seen by a camera pose."""
    forward = pose["aim"] - pose["loc"]
    forward = forward / np.linalg.norm(forward)
    right = np.cross(forward, [0.0, 1.0, 0.0])
    right /= np.linalg.norm(right)
    rel = np.asarray(points) - pose["loc"]
    scale = pose["lens"] / SENSOR * SIZE[0] / (rel @ forward)
    return np.stack([SIZE[0] / 2 + rel @ right * scale, SIZE[1] / 2 - rel @ np.cross(right, forward) * scale], 1)


# --- finishing -------------------------------------------------------------------------------------------------------


@lru_cache(maxsize=None)
def flat(scale=1.0):
    """The exact finished logo, as the first film paints it."""
    return first.paint(first.mask(6.4, scale).astype(np.float32) / 255)


def _linear(picture):
    x = picture.astype(np.float32) / 255
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def _srgb(x):
    y = np.where(x <= 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)
    return (y * 255 + 0.5).astype(np.uint8)


def read(path):
    picture = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if picture is None:
        raise FileNotFoundError(f"{path} is not rendered yet (python -m versions.make board render)")
    return picture[..., ::-1].copy()


def frame(i, folder=FRAMES, scale=1.0):
    """uint8 RGB of frame i; folder and scale serve the previews."""
    if i >= STILL_FROM:
        return flat(scale).copy()
    if i < FIRST_STILL:
        return read(Path(folder) / f"{i:04d}.png")
    still = read(Path(folder) / "still.png")
    w = smooth((i / FPS - DISSOLVE[0]) / (DISSOLVE[1] - DISSOLVE[0]))
    return _srgb(_linear(still) * (1 - w) + _linear(flat(scale)) * w)


def render(first_frame=0, last_frame=FIRST_STILL):
    """Cycles frames first..last that are not there yet; the index FIRST_STILL stands for the still."""
    from versions.board import scene  # Blender is only needed here

    scene.render(range(first_frame, last_frame + 1), FRAMES)
