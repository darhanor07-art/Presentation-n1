"""One stroke: the MDSG logo sting as pure functions of time in seconds (BEATS.md)."""
import math

import cv2
import numpy as np
import skia

from cinetic import stage
from logo import (AX, AY, CAP, H, HW, K, LB, LW, LX, QX, ROWS, SX, SY, TB, TP, TX, W, bot, cells, glyph, plate_points,
                  top, word_width)

SECONDS, FPS, SIZE = 6.5, 60, (1920, 1080)
GROUND, INK = "#0F1C3F", "#FFFFFF"
SHUTTER = 0.42
STILL_FROM = 264  # from here nothing moves, so one exposure is exact
# skia snaps slanted and curved edges to quarter pixels vertically: raster taller, then average back
SUBROWS = 4
GAP = TX - W  # space between the line and the first cell of a word
CELLS = [cells(r) for r in range(4)]
WIDTHS = [word_width(r) for r in range(4)]
BOUNDS = {ch: glyph(ch).computeTightBounds() for ch in set("".join(ROWS))}


def _ph(t, a, b):
    return np.clip((t - a) / (b - a), 0.0, 1.0)


def _smooth(p):
    p = np.clip(p, 0.0, 1.0)
    return p * p * (3 - 2 * p)


def _go(p, a, b):
    return 1 - (1 - np.clip(p, 0.0, 1.0) ** a) ** b


def _expo(p):
    return float(1.0 if p >= 1 else (1 - 2 ** (-10 * p)) / (1 - 2 ** -10))


# ---- the line: one eased stroke, then a run integrated from a speed curve with three pushes
X_FIRST = 103.5
_RUN_T = np.linspace(1.62, 3.10, 5921)


def _bump(centre, width):
    return np.exp(-((_RUN_T - centre) / width) ** 2)


def _run_table():
    speed = (0.34 * _smooth((_RUN_T - 1.83) / 0.16) * _smooth((2.98 - _RUN_T) / 0.34)
             + 1.00 * _bump(2.03, 0.080) + 0.98 * _bump(2.28, 0.080) + 1.10 * _bump(2.545, 0.105))
    speed *= _smooth((_RUN_T - 1.82) / 0.09)
    travel = np.concatenate([[0], np.cumsum((speed[1:] + speed[:-1]) / 2)])
    windup = 1.7 * np.exp(-((_RUN_T - 1.84) / 0.075) ** 2) * _smooth((_RUN_T - 1.62) / 0.10)
    return X_FIRST + (W - X_FIRST) * travel / travel[-1] - windup


_RUN_X = _run_table()


def _x_at(t):
    first = LW + (X_FIRST - LW) * _go(_ph(t, 0.28, 1.12), 2.0, 3.2)
    return np.where(t < 1.62, first, np.interp(t, _RUN_T, _RUN_X))


def X(t):
    """Right edge of the line, in units."""
    return float(_x_at(t))


def _floor(t):
    """Lowest point the line has been struck down to."""
    return AY + (H - AY) * (1 - (1 - min((t + 0.05) / 0.26, 1.0)) ** 4) if t < 0.21 else H


def strike_y(t):
    """Lower end of the line, in units; it is still coming down on the first frames."""
    return float(min(bot(X(t)), _floor(t)))


# ---- when the line passes each x (the first time: the wind-up goes backwards)
_PASS_X = np.linspace(0, W, 1200)
_TIMES = np.linspace(0, 3.1, 12401)
_REACHED = np.maximum.accumulate(_x_at(_TIMES)) + np.arange(len(_TIMES)) * 1e-9
_PASS_T = np.interp(_PASS_X, _REACHED, _TIMES)


def _crossing(x):
    return float(np.interp(x, _PASS_X, _PASS_T))


# ---- big letters come out of the left side of the line
SLIDE = dict(M=20, D=17, S=16, G=16)
LETTER_START = {ch: _crossing(LX[ch] - 17.7 + SLIDE[ch] * 0.45) for ch in LX}


def letter_x(ch, t):
    return LX[ch] + SLIDE[ch] * (1 - _expo(float(_ph(t, LETTER_START[ch], LETTER_START[ch] + 0.52))))


# ---- words come out of the right side, each as one piece
WORD_START = [0.74, 1.985, 2.235, 2.49]
WORD_TIME = [0.60, 0.60, 0.60, 0.58]


def word_shift(r, t):
    """Offset of a row from its final place beside the line, in units."""
    return float(-(WIDTHS[r] + GAP) * (1 - _go(_ph(t, WORD_START[r], WORD_START[r] + WORD_TIME[r]), 1.35, 4.6)))


# ---- camera: screen = (ox, oy) + k * unit; smooth, a little ahead of the line, never copying its pushes
K_NEAR, K_MID = 17.0, 7.5
ORIGIN_NEAR = (560.0 - K_NEAR * LW, 540 - K_NEAR * (AY + (H - AY) / 2))
ORIGIN_MID, ORIGIN_RUN, ORIGIN_END = (195.0, 138.0), (-1136.0, 231.0), (252.0, 347.0)
_Z = K / K_MID
FIXED = tuple((end - _Z * run) / (1 - _Z) for end, run in zip(ORIGIN_END, ORIGIN_RUN))  # pinned during the pull-back


def _progress_table():
    times = np.linspace(0, 7.5, 15001)
    raw = np.clip((_x_at(times) - X_FIRST) / (W - X_FIRST), 0, 1)
    raw[times < 1.7] = 0
    half = 800
    kernel = np.exp(-0.5 * (np.arange(-half, half + 1) * 0.0005 / 0.095) ** 2)
    return times, np.convolve(np.pad(raw, half, mode="edge"), kernel / kernel.sum(), "valid")


_CAM_T, _CAM_P = _progress_table()


def camera(t):
    """(ox, oy, k), unrounded: the slow drift is visible only if sub-pixel positions survive."""
    if t >= 4.36:
        return ORIGIN_END[0], ORIGIN_END[1], K  # exact, so the plate's edges fall on whole pixels
    a = float(_go(_ph(t, 0.20, 1.02), 1.9, 3.0))
    k = K_NEAR * (K_MID / K_NEAR) ** a
    run = float(np.interp(t + 0.045, _CAM_T, _CAM_P))
    ox, oy = (near + (mid - near) * a + (far - mid) * run
              for near, mid, far in zip(ORIGIN_NEAR, ORIGIN_MID, ORIGIN_RUN))
    drift = float(_smooth(_ph(t, 0.98, 1.98)) * (1 - _smooth(_ph(t, 1.90, 2.60))))
    ox -= 14 * drift
    k *= 1 + 0.012 * drift
    breath = 1 + 0.014 * math.sin(math.pi * float(_ph(t, 2.90, 3.66))) ** 2
    z = breath * _Z ** float(_go(_ph(t, 3.40, 4.36), 2.3, 3.6))
    return float(FIXED[0] + (ox - FIXED[0]) * z), float(FIXED[1] + (oy - FIXED[1]) * z), float(k * z)


def line_screen_x(t):
    ox, _, k = camera(t)
    return ox + k * X(t)


def anchors(t):
    """Screen points of everything visible, for stage.sample_count. Hidden ends rest on the line."""
    ox, oy, k = camera(t)
    x, floor = X(t), _floor(t)
    points = [(0, AY), (min(AX, x), float(top(min(AX, x)))), (x, float(top(x))), (x, strike_y(t)), (min(QX, x), floor),
              (0, floor)]
    hole_end = x - LW
    for ch in LX:
        for edge in (BOUNDS[ch].left(), BOUNDS[ch].right()):
            u = min(letter_x(ch, t) + edge, hole_end)
            points += [(u, LB - CAP), (u, LB)]
    for r, text in enumerate(ROWS):
        start = x + GAP + word_shift(r, t)
        for u in (start + BOUNDS[text[0]].left() * SX, start + CELLS[r][-1] + BOUNDS[text[-1]].right() * SX):
            points.append((max(u, x), TB + r * TP))
    # clamped just outside the frame: what cannot be seen must not ask for more exposures
    return [(min(max(ox + k * u, -40.0), SIZE[0] + 40.0), min(max(oy + k * v, -40.0), SIZE[1] + 40.0))
            for u, v in points]


# ---- chalk: thin dropouts that close after the line has passed
_rng = np.random.default_rng(7)
_LONG, _SHORT = 520, 1500
_N = _LONG + _SHORT
_SLIT_X = _rng.uniform(-6, W - 3, _N)
_SLIT_LEN = np.concatenate([np.clip(_rng.lognormal(2.45, 0.6, _LONG), 5, 58),
                            np.clip(_rng.lognormal(1.5, 0.55, _SHORT), 1.5, 16)])
_SLIT_Y = _rng.uniform(0, 1, _N)
_SLIT_THICK = np.concatenate([np.clip(_rng.lognormal(-1.75, 0.55, _LONG), 0.05, 0.60),
                              np.clip(_rng.lognormal(-1.9, 0.5, _SHORT), 0.05, 0.42)])
_SLIT_LIFE = np.concatenate([_rng.uniform(0.10, 0.26, _LONG), _rng.uniform(0.035, 0.10, _SHORT)])


def _slits(t, x):
    """One path holding every slit still open behind a line at x, or None."""
    edge = x - LW
    end = np.minimum(_SLIT_X + _SLIT_LEN, edge)
    start = np.maximum(_SLIT_X, 0)
    open_now = (end > start) & (t - np.interp(end, _PASS_X, _PASS_T) < _SLIT_LIFE)
    if not open_now.any():
        return None
    u = start[open_now, None] + (end - start)[open_now, None] * np.linspace(0, 1, 6)
    age = t - np.interp(u, _PASS_X, _PASS_T)
    fresh = np.clip(1 - age / _SLIT_LIFE[open_now, None], 0, 1) ** 0.8
    along = np.clip((u - _SLIT_X[open_now, None]) / _SLIT_LEN[open_now, None], 0, 1)
    lens = np.clip(np.sin(np.pi * along), 0, 1) ** 0.6
    half = _SLIT_THICK[open_now, None] * fresh * lens / 2
    middle = top(u) + (bot(u) - top(u)) * _SLIT_Y[open_now, None]  # a slit follows the line's own flow
    seen = fresh.max(axis=1) > 0
    u, middle, half = u[seen], middle[seen], half[seen]
    us = np.concatenate([u, u[:, ::-1]], axis=1).tolist()
    vs = np.concatenate([middle - half, (middle + half)[:, ::-1]], axis=1).tolist()
    path = skia.Path()
    for px, py in zip(us, vs):
        path.moveTo(px[0], py[0])
        for a, b in zip(px[1:], py[1:]):
            path.lineTo(a, b)
        path.close()
    return path


def mask(t, scale=1.0):
    """uint8 coverage of ink at one instant."""
    width, height = int(SIZE[0] * scale), int(SIZE[1] * scale)
    pixels = np.zeros((height * SUBROWS, width), np.uint8)
    info = skia.ImageInfo.Make(width, height * SUBROWS, skia.kGray_8_ColorType, skia.kOpaque_AlphaType)
    surface = skia.Surface.MakeRasterDirect(info, pixels)  # must stay alive while its canvas is used
    canvas = surface.getCanvas()
    canvas.clear(0xFF000000)
    ink = skia.Paint(AntiAlias=True, Color=0xFFFFFFFF)
    ground = skia.Paint(AntiAlias=True, Color=0xFF000000)
    ox, oy, k = camera(t)
    canvas.scale(scale, scale * SUBROWS)
    canvas.translate(ox, oy)
    canvas.scale(k, k)
    x = X(t)

    canvas.save()
    canvas.clipRect(skia.Rect.MakeLTRB(x, -50, 900, 400), True)
    for r, text in enumerate(ROWS):
        if t <= WORD_START[r]:
            continue
        start = x + GAP + word_shift(r, t)
        for ch, offset in zip(text, CELLS[r]):
            canvas.save()
            canvas.translate(start + offset, TB + r * TP)
            canvas.scale(SX, SY)
            canvas.drawPath(glyph(ch), ink)
            canvas.restore()
    canvas.restore()

    # the line is simply the plate's right edge, so there is no seam between them
    plate = skia.Path()
    first, *rest = plate_points(x, _floor(t))
    plate.moveTo(*first)
    for point in rest:
        plate.lineTo(*point)
    plate.close()
    canvas.drawPath(plate, ink)

    slits = _slits(t, x)
    if slits:
        canvas.drawPath(slits, ground)

    canvas.save()
    canvas.clipRect(skia.Rect.MakeLTRB(0, -1, max(x - LW, 0), H + 1), True)
    for ch in LX:
        canvas.save()
        canvas.translate(letter_x(ch, t), LB)
        canvas.drawPath(glyph(ch), ground)
        canvas.restore()
    canvas.restore()
    return cv2.resize(pixels, (width, height), interpolation=cv2.INTER_AREA)


def samples(i):
    """Exposures for frame i: enough that neighbouring copies are at most 1.5 px apart."""
    if i >= STILL_FROM:
        return 1
    return min(max(stage.sample_count(anchors, i / FPS, FPS, SHUTTER, spacing=1.5), 1), 40)


def coverage(i, scale=1.0):
    """Frame i's coverage, averaged over the open shutter."""
    n = samples(i)
    total = sum(mask(t, scale).astype(np.uint16) for t in stage.shutter_times(i, FPS, n, SHUTTER))
    return total.astype(np.float32) / (255 * n)


_LEVELS = 8192


def _rgb(colour):
    return np.array([int(colour[j:j + 2], 16) for j in (1, 3, 5)]) / 255


def _table(ground, ink):
    """sRGB values for coverage 0..1, mixed in linear light."""
    ends = np.stack([_rgb(ground), _rgb(ink)])
    low, high = np.where(ends <= 0.04045, ends / 12.92, ((ends + 0.055) / 1.055) ** 2.4)
    mixed = low + (high - low) * np.linspace(0, 1, _LEVELS)[:, None]
    srgb = np.where(mixed <= 0.0031308, mixed * 12.92, 1.055 * np.maximum(mixed, 1e-9) ** (1 / 2.4) - 0.055)
    return (srgb * 255 + 0.5).astype(np.uint8)


_TABLES = {}


def paint(cov, ground=GROUND, ink=INK):
    """uint8 RGB from coverage."""
    if (ground, ink) not in _TABLES:
        _TABLES[ground, ink] = _table(ground, ink)
    return _TABLES[ground, ink].take((cov * (_LEVELS - 1) + 0.5).astype(np.int32), axis=0)
