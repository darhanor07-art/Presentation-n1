"""«Кітап»: a navy pop-up book is opened; the plate rises on paper tabs and four strips unfold into the words.

Times, poses and the finishing of a picture. Blender is not needed here: scene.py draws what this module says and
rules.py proves that nothing in it passes through anything.

The world (1 unit = 100 logo units): the lockup stands in the XY plane at z = 0, facing +Z, as the upright page of
the book. The lid turns about the X axis through (y = HINGE, z = 0); "lid coordinates" are those of the upright lid,
measured from the hinge: y up the page, z out of it.
"""
from math import cos, pi, radians, sin
from pathlib import Path

import numpy as np
from PIL import Image

import logo

NAME = "MDSG_5_kitap"
SIZE = (1920, 1080)
FPS = 60
SECONDS = 6.6
STILL_FROM = 195  # from 3.25 s on nothing moves
LIT = True
OUT = Path(__file__).resolve().parents[1] / "out" / "book"
FRAMES = OUT / "frames"  # 0000.png ... 0194.png and still.png, rendered by scene.py

# ------------------------------------------------------------------ times, s
LID_OPEN = (0.30, 1.55)  # the cover starts and stands upright
SWAY_END = 1.80  # its one small sway past upright is over
SWAY = radians(0.7)
TREMBLE = (1.76, 1.95)  # the plate shivers like card
TREMBLE_ANGLE = radians(0.42)
STRIP_START = (1.75, 2.05, 2.35, 2.65)
UNFOLD = 0.55  # a strip's panels are all but flat after this long ...
SPRING = (0.50, 0.60)  # ... the folds give one last tiny spring and lie
FLAT = STRIP_START[-1] + SPRING[1]  # the last panel lies flat: 3.25 s
CAMERA_MOVE = (-0.45, 2.90)  # already under way at the first frame
REST_FROM = round(CAMERA_MOVE[1] * FPS)  # from here on only the last strips still move

# ------------------------------------------------------------------ the camera
CORNER = (252, 347)  # the plate's upper left corner on the finished screen, pixels
AXIS = (708 / 3.6 / 100, -193 / 3.6 / 100)  # the point of the page the last camera looks straight at
DISTANCE, LENS = 9.0, 60.75  # there 1 logo unit is exactly logo.K pixels
_FROM, _TO = np.array([6.1, 7.5, 15.6]), np.array([*AXIS, DISTANCE])  # at first the whole book, with desk around it
_AIM_FROM, _AIM_TO = np.array([1.95, -2.4, 2.0]), np.array([*AXIS, 0.0])

# ------------------------------------------------------------------ the book
HINGE = -2.45
LEFT, RIGHT, HEIGHT = -1.75, 5.68, 3.95  # the boards
BOARD, LEAF = 0.14, 0.03  # thickness of the lid; of its page within that
GAP = 0.035  # between the two pages of the closed book, where the folded pop-up lies
BASE_PAGE = HINGE - GAP
DESK = BASE_PAGE - 0.43

# ------------------------------------------------------------------ the plate and its tabs
DEPTH = 0.34  # length of a tab: how far the plate stands before the page
FOOT = 0.004  # thickness of the glued end of a tab
PLATE_BODY, PLATE_EDGE = 0.012, 0.002  # extrusion and rounding of the card
PLATE_THICK = PLATE_BODY + 2 * PLATE_EDGE
PLATE_BACK = 2 * FOOT  # in lid coordinates, before the tabs' DEPTH
PLATE_SCALE = (DISTANCE - DEPTH - PLATE_BACK - PLATE_THICK) / DISTANCE  # so that it looks exactly its size
TAB_WIDTH, TAB_THICK = 0.30, 0.003
TABS = [(x, y) for x in (0.62, 1.62) for y in (-0.07, -0.89)]  # outside the holes of the letters and the strips

# ------------------------------------------------------------------ the strips
CARD_THICK, INK_THICK = 0.003, 0.002
STRIP_FLOOR = 0.012  # height of the lowest hinge above the page
STRIP_SCALE = (DISTANCE - STRIP_FLOOR - INK_THICK) / DISTANCE
STRIP_HALF = 0.082  # half the height of a strip: just over its letters
PACK_DROP = (-0.095, 0.0, 0.0, 0.02)  # the outer packs wait this much nearer the plate's middle and slide into line
FOLDED = radians(87.3)  # angle of a panel against the page in the folded pack
PACK_X = 2.262  # left end of a folded pack: between the hole of the G and the plate's right edge
TAPE_FROM, TAPE_HALF = 2.256, 0.012  # the navy pull tape that draws a strip out from behind the plate
TAPE_Z = (0.0025, 0.0035)


def on_page(x, y, scale):
    """Where a point (x, y) of the lockup's plane lies if it is drawn scale times about the camera's axis."""
    return AXIS[0] + (x - AXIS[0]) * scale, AXIS[1] + (y - AXIS[1]) * scale


def plate_outline():
    """Corners of the plate, lid coordinates."""
    points = [on_page(x / 100, -y / 100, PLATE_SCALE) for x, y in logo.plate_points()]
    return [(x, y - HINGE) for x, y in points]


def _clip(p):
    return min(max(p, 0.0), 1.0)


def _smoother(p):
    p = _clip(p)
    return p * p * p * (10 - 15 * p + 6 * p * p)


def lid_angle(t):
    """The lid against upright, radians: pi/2 closed, 0 upright, a little below 0 in the sway."""
    if t < LID_OPEN[1]:
        p = _clip((t - LID_OPEN[0]) / (LID_OPEN[1] - LID_OPEN[0]))
        return pi / 2 * (1 - p * p * (3 - 2 * p))  # soft at both ends, but seen to move with its first creak
    q = _clip((t - LID_OPEN[1]) / (SWAY_END - LID_OPEN[1]))
    return -SWAY * sin(pi * q) ** 2 * (1 - 0.4 * q) / 0.82


def tremble(t):
    """Pitch of the plate against the page, radians: once forwards, once back, less."""
    q = (t - TREMBLE[0]) / (TREMBLE[1] - TREMBLE[0])
    return TREMBLE_ANGLE * sin(2 * pi * q) * (1 - q) / 0.6 if 0 < q < 1 else 0.0


def camera(t):
    """(location, aim) of the camera."""
    u = _smoother(_clip((t - CAMERA_MOVE[0]) / (CAMERA_MOVE[1] - CAMERA_MOVE[0])) ** 1.3)  # stays out a while
    if u >= 1:
        return _TO.copy(), _AIM_TO.copy()
    return _FROM + (_TO - _FROM) * u, _AIM_FROM + (_AIM_TO - _AIM_FROM) * u


def opened(r, t):
    """How far strip r is unfolded, 0..1: quick at first, slow at the end."""
    return 1 - (1 - _clip((t - STRIP_START[r]) / UNFOLD)) ** 3.2


def appears(r):
    """The first instant strip r is there: one frame before it starts, still out of sight behind the plate."""
    return STRIP_START[r] - 1 / FPS


def strip(r, t):
    """(left end, angle of the panels) of strip r, or None before it is there."""
    if t < appears(r):
        return None
    age = t - STRIP_START[r]
    e = opened(r, t) if age < SPRING[0] else 1 - (1 - opened(r, STRIP_START[r] + SPRING[0])) * (
        1 - _smoother((age - SPRING[0]) / (SPRING[1] - SPRING[0])))
    q = _clip((age - SPRING[0]) / (SPRING[1] - SPRING[0]))
    spring = radians(4) * sin(pi * q) ** 2
    end = on_page((logo.TX - logo.TA / 2) / 100, 0, STRIP_SCALE)[0]
    return PACK_X + (end - PACK_X) * e, FOLDED * (1 - e) + spring


def widths(r):
    """Width of each panel of strip r: one per letter, as far as the next letter's cell."""
    return [(logo.TL if ch == "L" else logo.TA) / 100 * STRIP_SCALE for ch in logo.ROWS[r]]


def row_y(r, t=SECONDS):
    """Middle of strip r at time t, lid coordinates."""
    middle = logo.TB + r * logo.TP - logo.CAP * logo.SY / 2
    return on_page(0, -middle / 100, STRIP_SCALE)[1] - HINGE + PACK_DROP[r] * (1 - opened(r, t))


def panels(r, left, angle):
    """(x, z, turn, width) of each panel of the zigzag: its left hinge and its turn about the Y axis."""
    x, z, found = left, 0.0, []
    for i, w in enumerate(widths(r)):
        sign = 1 if i % 2 == 0 else -1  # the hinges alternate between the page and the height of the fold
        found.append([x, z, -sign * angle, w])
        x, z = x + w * cos(angle), z + sign * w * sin(angle)
    low = min(min(p[1] for p in found), z)
    for p in found:
        p[1] += STRIP_FLOOR - low
    return found


def unsettled(i):
    """(x0, y0, x1, y1) on the 1920x1080 screen of the strips frame i still moves, or None: anything may move.

    From REST_FROM on the camera, the page and the plate stand as in the still.
    """
    if i < REST_FROM:
        return None
    moving = [r for r in range(len(logo.ROWS)) if i / FPS < STRIP_START[r] + SPRING[1]]
    top = CORNER[1] + logo.K * (logo.TB + moving[0] * logo.TP - logo.CAP * logo.SY)
    bottom = CORNER[1] + logo.K * (logo.TB + moving[-1] * logo.TP)
    return CORNER[0] + logo.K * logo.W, top - 12, 1720, bottom + 26  # with the shadows, which fall down and right


def _only_unsettled(i, picture, still):
    """The clean still, with the strips that still move taken from the frame: standing edges must not shimmer."""
    height, width = still.shape[:2]
    x0, y0, x1, y1 = np.array(unsettled(i)) * width / SIZE[0]
    soft = 10 * width / SIZE[0]
    x, y = np.arange(width) + 0.5, np.arange(height) + 0.5
    # the plate's edge is hard: the strips come out from behind it
    across = np.clip((x1 - x) / soft, 0, 1) * (x >= x0)
    mask = np.outer(np.clip(np.minimum(y - y0, y1 - y) / soft, 0, 1), across)[..., None]
    return np.round(still + (picture.astype(np.float64) - still) * mask).astype(np.uint8)


def read(path):
    if not path.exists():
        raise FileNotFoundError(f"{path} is not rendered yet: python -m versions.make book render")
    return np.asarray(Image.open(path).convert("RGB")).copy()


def frame(i, folder=FRAMES):
    """uint8 RGB of frame i; folder serves the previews."""
    folder = Path(folder)
    if i >= STILL_FROM:
        return read(folder / "still.png")
    picture = read(folder / f"{i:04d}.png")
    return picture if i < REST_FROM else _only_unsettled(i, picture, read(folder / "still.png"))


def render(first=0, last=STILL_FROM):
    """Cycles frames first..last that are not there yet; the index STILL_FROM stands for the still."""
    from versions.book import scene  # Blender is only needed here

    scene.render(range(first, last + 1), FRAMES)


def _checks():
    from versions.book import rules

    return rules.run()


CHECKS = [_checks]
