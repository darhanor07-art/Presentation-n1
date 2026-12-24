"""The MDSG logo as vector outlines and the geometry of the lockup (BEATS.md). Units: 1 = 1 px of the supplied PNG."""
from functools import lru_cache
from math import cos, sin
from pathlib import Path

import numpy as np
import skia

K = 3.6  # screen pixels per unit in the finished lockup
W, H = 866 / K, 386 / K  # plate bounds
AX, AY = 41.0, 238 / K  # top-left cut: (0, AY) to (AX, 0)
QX, QY = 107.6, 296 / K  # bottom-right cut: (QX, H) to (W, QY)
LX = dict(M=70.892, D=116.776, S=161.353, G=206.994)  # centres of the big letters
LB = 257 / K  # their baseline
TX, TB, TP = 259.132, 60 / K, 78 / K  # words: centre of the first cell, first baseline, line pitch
TA, TL = 13.108, 11.458  # advance of a cell; advance after an L
SX, SY = 0.283, 57 / (56.4 * K)  # scale of the outlines in the words
LW = 1.17  # thickness of the line
ROWS = ["MUGALIM", "DEVELOPMENT", "SCHOLARSHIP", "GROUP"]
CAP = 56.4


def top(x):
    """Upper end of the line when it is at x."""
    return np.maximum(0.0, AY * (1 - x / AX))


def bot(x):
    """Lower end of the line when it is at x."""
    return H - np.maximum(x - QX, 0.0) * (H - QY) / (W - QX)


def plate_points(x=W, floor=H):
    """Outline of the plate while the line is at x; floor limits the lower end while the line is being struck."""
    points = [(0, AY), (x, top(x))] if x <= AX else [(0, AY), (AX, 0), (x, 0)]
    points.append((x, min(bot(x), floor)))
    if x > QX:
        points.append((QX, H))
    points.append((0, floor))
    return [(float(a), float(b)) for a, b in points]


# Outlines in "big" units: cell centre x = 0, baseline y = 0, up is negative, cap height CAP.
HW, STEM, STEM_R, BAR, OVER = 17.7, 10.4, 10.9, 9.9, 0.95
R_HW = 18.6
R_IN = R_HW - STEM_R
RY, RI, KO, KI = 17.1, 7.6, 0.59, 0.6
TOP, BOT = -CAP - OVER, OVER
IT, IB = TOP + BAR, BOT - BAR
CUT = -38.6


def _shift(commands, dx, dy):
    return [(c[0], *(round(v + (dx if j % 2 == 0 else dy), 4) for j, v in enumerate(c[1:]))) for c in commands]


def _poly(points):
    return [("M", *points[0])] + [("L", *q) for q in points[1:]] + [("Z",)]


def _rr(x0, y0, x1, y1, rx, ry, k):
    """Rectangle with a straight left side and rounded right corners."""
    return [("M", x0, y0), ("L", x1 - rx, y0), ("C", x1 - rx + rx * k, y0, x1, y0 + ry - ry * k, x1, y0 + ry),
            ("L", x1, y1 - ry), ("C", x1, y1 - ry + ry * k, x1 - rx + rx * k, y1, x1 - rx, y1),
            ("L", x0, y1), ("Z",)]


def _m():
    hw, w, n, ny, fw, fy, iy = HW, 10.2, 7.2, -36.4, 2.3, -21, -36.2
    return _poly([(-hw, -CAP), (-n, -CAP), (0, ny), (n, -CAP), (hw, -CAP), (hw, 0), (hw - w, 0), (hw - w, iy),
                  (fw, fy), (-fw, fy), (-hw + w, iy), (-hw + w, 0), (-hw, 0)])


def _d():
    return _rr(-HW, -CAP, HW, 0, 15.8, 16.3, 0.55) + _rr(-HW + STEM, -CAP + BAR, HW - STEM_R, -BAR, 7.7, 7.5, 0.58)


def _o():
    def ring(hw, t, b, ry, k):
        return [("M", -hw, t + ry), ("C", -hw, t + ry - ry * k, -hw * k, t, 0, t),
                ("C", hw * k, t, hw, t + ry - ry * k, hw, t + ry), ("L", hw, b - ry),
                ("C", hw, b - ry + ry * k, hw * k, b, 0, b), ("C", -hw * k, b, -hw, b - ry + ry * k, -hw, b - ry),
                ("Z",)]

    return ring(R_HW, TOP, BOT, RY, KO) + ring(R_IN, IT, IB, RI, KI)


def _bowl():
    """Outer round of G and C, from the upper terminal anticlockwise to the lower right."""
    x = R_HW
    return [("M", x, CUT), ("L", x, TOP + RY), ("C", x, TOP + RY - RY * KO, x * KO, TOP, 0, TOP),
            ("C", -x * KO, TOP, -x, TOP + RY - RY * KO, -x, TOP + RY), ("L", -x, BOT - RY),
            ("C", -x, BOT - RY + RY * KO, -x * KO, BOT, 0, BOT), ("C", x * KO, BOT, x, BOT - RY + RY * KO, x, BOT - RY)]


def _counter():
    """Inner round of G and C, from the lower right back to the upper terminal."""
    i = R_IN
    return [("L", i, IB - RI), ("C", i, IB - RI + RI * KI, i * KI, IB, 0, IB),
            ("C", -i * KI, IB, -i, IB - RI + RI * KI, -i, IB - RI), ("L", -i, IT + RI),
            ("C", -i, IT + RI - RI * KI, -i * KI, IT, 0, IT), ("C", i * KI, IT, i, IT + RI - RI * KI, i, IT + RI),
            ("L", i, CUT), ("Z",)]


def _g():
    b0, b1, bx = 88.78 - 58.24, 88.78 - 66.79, 0.7
    return _bowl() + [("L", R_HW, -b0), ("L", bx, -b0), ("L", bx, -b1), ("L", R_IN, -b1)] + _counter()


def _c():
    c2 = 2 * (-CAP / 2) - CUT
    return _bowl() + [("L", R_HW, c2), ("L", R_IN, c2)] + _counter()


def _u():
    x, i = 18.1, 18.1 - 10.7
    return [("M", -x, -CAP), ("L", -x, BOT - RY), ("C", -x, BOT - RY + RY * KO, -x * KO, BOT, 0, BOT),
            ("C", x * KO, BOT, x, BOT - RY + RY * KO, x, BOT - RY), ("L", x, -CAP), ("L", i, -CAP), ("L", i, IB - RI),
            ("C", i, IB - RI + RI * KI, i * KI, IB, 0, IB), ("C", -i * KI, IB, -i, IB - RI + RI * KI, -i, IB - RI),
            ("L", -i, -CAP), ("Z",)]


def _s():
    # fitted to the source: anchor points and handle lengths of the upper half; the lower half is its rotation
    cx, cy = 0, -28.2
    x0, y0, x1, y1, x2, y2 = 18.0, -39.4, -0.2, TOP, -18.1, -41.0
    x3, y3, ang, x4, y4, x5, y5, x6 = -7.95, -25.3, 0.43, 7.35, -16.4, -0.1, IB, -7.15
    a0, b1, c1, d2, e2, f3, g3 = 11.1, 10.9, 10.4, 9.6, 9.0, 7.9, 7.4
    h4, i4, j5, k5, l6 = 5.6, 4.5, 4.6, 4.2, 4.4
    ca, sa = cos(ang), sin(ang)
    y6 = 2 * cy - y0
    half = [("C", x0, y0 - a0, x1 + b1, y1, x1, y1), ("C", x1 - c1, y1, x2, y2 - d2, x2, y2),
            ("C", x2, y2 + e2, x3 - f3 * ca, y3 - f3 * sa, x3, y3), 
            ("C", x3 + g3 * ca, y3 + g3 * sa, x4, y4 - h4, x4, y4),
            ("C", x4, y4 + i4, x5 + j5, y5, x5, y5), ("C", x5 - k5, y5, x6, y6 + l6, x6, y6), ("L", 2 * cx - x0, y6)]
    turned = [(c[0], *((2 * cx - v) if j % 2 == 0 else (2 * cy - v) for j, v in enumerate(c[1:]))) for c in half]
    return [("M", x0, y0)] + half + turned + [("Z",)]


def _i():
    hw, w = 16.8, 10.6
    return _poly([(-hw, -CAP), (hw, -CAP), (hw, -CAP + BAR), (w / 2, -CAP + BAR), (w / 2, -BAR), (hw, -BAR), (hw, 0),
                  (-hw, 0), (-hw, -BAR), (-w / 2, -BAR), (-w / 2, -CAP + BAR), (-hw, -CAP + BAR)])


def _l():
    return _poly([(-HW, -CAP), (-HW + STEM, -CAP), (-HW + STEM, -BAR), (13.1, -BAR), (13.1, 0), (-HW, 0)])


def _t():
    hw, w = 17.7, 10.6
    return _poly([(-hw, -CAP), (hw, -CAP), (hw, -CAP + BAR), (w / 2, -CAP + BAR), (w / 2, 0), (-w / 2, 0),
                  (-w / 2, -CAP + BAR), (-hw, -CAP + BAR)])


def _e():
    a, m, h = -HW, -28.0, 9.4
    return _poly([(a, -CAP), (17.5, -CAP), (17.5, -CAP + BAR), (a + STEM, -CAP + BAR), (a + STEM, m - h / 2),
                  (12.6, m - h / 2), (12.6, m + h / 2), (a + STEM, m + h / 2), (a + STEM, -BAR), (17.5, -BAR),
                  (17.5, 0), (a, 0)])


def _h():
    hw, w, m, h = HW, STEM + 0.2, -28.2, 9.2
    i = hw - w
    return _poly([(-hw, -CAP), (-i, -CAP), (-i, m - h / 2), (i, m - h / 2), (i, -CAP), (hw, -CAP), (hw, 0), (i, 0),
                  (i, m + h / 2), (-i, m + h / 2), (-i, 0), (-hw, 0)])


def _v():
    hw, wt, yi, fb = 19.9, 11.3, -14.2, 6.0
    return _poly([(-hw, -CAP), (-hw + wt, -CAP), (0, yi), (hw - wt, -CAP), (hw, -CAP), (fb, 0), (-fb, 0)])


def _a():
    ft, hw, yb, w = 6.4, 17.7, -24.2, 10.3
    i = hw - w
    outer = [(-ft, -CAP), (ft, -CAP), (hw, yb), (hw, 0), (i, 0), (i, -14.4), (-i, -14.4), (-i, 0), (-hw, 0), (-hw, yb)]
    return _poly(outer) + _poly([(0, -45.2), (7.4, -24.0), (-7.4, -24.0)])


def _p():
    yb = -20.4
    outer = _rr(-HW, -CAP, HW + 0.2, yb, 15.8, 16.0, 0.55)[:5]
    outer += [("L", -HW + STEM, yb), ("L", -HW + STEM, 0), ("L", -HW, 0), ("Z",)]
    return outer + _rr(-HW + STEM, -CAP + BAR, HW - STEM_R + 0.2, yb - BAR + 0.3, 7.6, 7.3, 0.58)


def _r():
    yb, x1, ry = -21.0, HW + 0.2, 15.7
    outer = _rr(-HW, -CAP, x1, yb, 15.8, 15.7, 0.55)[:4]
    outer += [("C", x1, yb - ry + 8.6, 13.6, yb - 3.2, 8.9, yb - 1.1), ("L", 19.2, 0), ("L", 7.6, 0), ("L", -2.2, yb),
              ("L", -HW + STEM, yb), ("L", -HW + STEM, 0), ("L", -HW, 0), ("Z",)]
    return outer + _rr(-HW + STEM, -CAP + BAR, HW - STEM_R + 0.2, yb - BAR + 0.5, 7.5, 7.1, 0.58)


def _n():
    hw, w = HW, 10.2
    i = hw - w
    return _poly([(-hw, -CAP), (-7.9, -CAP), (i, -37.4), (i, -CAP), (hw, -CAP), (hw, 0), (i, 0), (i, -22.2),
                  (-i, -39.6), (-i, 0), (-hw, 0)])


OUTLINES = {"M": _m(), "D": _d(), "S": _shift(_s(), 0, -0.22), "G": _g(), "U": _u(), "A": _a(), "L": _l(), "I": _i(),
            "E": _e(), "V": _v(), "O": _o(), "P": _p(), "N": _n(), "T": _t(), "C": _c(), "H": _h(), "R": _r()}


@lru_cache(maxsize=None)
def glyph(ch):
    path = skia.Path()
    verbs = dict(M=path.moveTo, L=path.lineTo, C=path.cubicTo, Z=path.close)
    for command, *values in OUTLINES[ch]:
        verbs[command](*map(float, values))
    path.setFillType(skia.PathFillType.kEvenOdd)
    return path


def cells(row):
    """x offsets of the letters of a row, from the centre of its first cell."""
    x, offsets = 0.0, []
    for ch in ROWS[row]:
        offsets.append(x)
        x += TL if ch == "L" else TA
    return offsets


def word_width(row):
    return cells(row)[-1] + 2 * 17.8 * SX  # 17.8: mean half-width of the outlines


def _svg_path(ch, sx, sy, dx, dy):
    def number(v):
        return f"{round(float(v), 3):g}"

    parts = []
    for command, *values in OUTLINES[ch]:
        moved = (number(v * sy + dy if j % 2 else v * sx + dx) for j, v in enumerate(values))
        parts.append(command + " ".join(moved))
    return "".join(parts)


def write_svg(filename, fill="#FFFFFF"):
    """The whole logo: the plate with the big letters as even-odd holes, and the words as a second path."""
    plate = "".join(f"{'L' if j else 'M'}{round(x, 3):g} {round(y, 3):g}" for j, (x, y) in enumerate(plate_points()))
    plate += "Z" + "".join(_svg_path(ch, 1, 1, LX[ch], LB) for ch in LX)
    words, right, bottom = "", W, H
    for row, text in enumerate(ROWS):
        for ch, offset in zip(text, cells(row)):
            x, y = TX + offset, TB + row * TP
            words += _svg_path(ch, SX, SY, x, y)
            bounds = glyph(ch).computeTightBounds()
            right, bottom = max(right, x + bounds.right() * SX), max(bottom, y + bounds.bottom() * SY)
    width, height = f"{round(float(right), 3):g}", f"{round(float(bottom), 3):g}"
    Path(filename).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" fill="{fill}" fill-rule="evenodd">\n'
        f'<path d="{plate}"/>\n<path d="{words}"/>\n</svg>\n', encoding="utf8")
