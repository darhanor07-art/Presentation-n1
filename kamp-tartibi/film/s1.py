"""Slide 1: a loose thread with the letters of the title on it is pulled tight; a navy and the amber bead become the dots of the two «і»."""
import math

import numpy as np
import skia
from scipy.interpolate import PchipInterpolator

from film import timeline as T
from kit import ease, stage, type as ty
from kit.bead import TURNS, roll

BOX = (-500, 150, 2300, 950)
CORD = T.BASE + 4
SUB = ty.line('Бес ереже', 'sub', 68)
SUBX = T.X0 + T.TITLE.ink().left() - SUB.ink().left()
KNOT = 1140.0                                                 # arc position of the right end; 0 is the middle of the picture
_s = np.arange(-2000.0, KNOT + 1, 4)
# the loose thread: its angle (degrees) along its own length, drawn by hand, and each letter's own turn on it
_loose = PchipInterpolator(*zip((-2000, 22), (-1300, -7), (-1020, 41), (-840, 16), (-660, -58), (-450, -21), (-270, 43), (-100, 52),
                                (60, -2), (230, -14), (370, -48), (520, -4), (660, 41), (820, 9), (960, -36), (1070, 8), (KNOT, 69)))(_s)
_TWIST = (-25, 21, -10, 28, -12, -21, 4, -27, -24, 8, 30)

def _pieces():
    out = []
    for char, x, p in T.TITLE.glyphs:
        b = p.computeTightBounds()
        if char == 'і':                                       # the stem only; the dot is a bead
            cut = skia.Path()
            cut.addRect(skia.Rect.MakeLTRB(b.left() - 5, -T.TITLE.x_height - 4, b.right() + 5, 5))
            p = skia.Op(p, cut, skia.kIntersect_PathOp)
        mid, q = b.centerX(), skia.Path(p)
        q.offset(-mid, -4)
        out.append((q, T.X0 + x + mid - 960))                 # outline round its foot on the thread, its place along the thread
    return out


PIECES = _pieces()


def _amp(f, u):
    """How loose the thread still is at u = -1 .. 1: it is drawn tight from both ends inwards."""
    x = 1.678 * np.maximum(f - (-2 + 9 * (1 - np.abs(u))), 0) / 8
    return (1 + x) * np.exp(-x) * (1 - ease.smooth(f, 26, 35))


def _cord(f):
    """The thread as points at the arc positions _s."""
    u = np.clip(_s / 700, -1, 1)
    th = np.radians(_loose * _amp(f, u))
    x, y = np.cumsum(np.cos(th)) * 4, np.cumsum(np.sin(th)) * 4
    mid = slice(np.searchsorted(_s, -900), np.searchsorted(_s, 900))
    at0 = np.searchsorted(_s, 0)
    x += 960 - x[at0]
    x += (960 - (x[mid.start] + x[mid.stop]) / 2) * _amp(f, 0.3)
    y += CORD - y[mid].mean()
    wave = 0.0
    if 34 < f < 54:                                           # it snaps straight and hums for a moment
        wave = 7 * math.cos(2 * math.pi * (f - 34) / 6) * (1 - (f - 34) / 20) ** 2 * ease.smooth(f, 34, 35.5)
    d = f - (T.START['s7'] + 114)
    if 0 < d < 14:                                            # slide 7: the bead comes home
        wave += 2 * math.sin(2 * math.pi * d / 4.5) * (1 - d / 14) ** 2
    if wave:
        y += wave * np.sin(math.pi * (_s + 690) / 345)
    return np.stack([x, y], 1)


def pieces(f, cord=None):
    """The letters at frame f: skia paths in world px."""
    c = _cord(f) if cord is None else cord
    out = []
    for i, (p, s) in enumerate(PIECES):
        u = s / 700
        s *= 1 + .3 * (1 - ease.settle(f, 28 + 8 * abs(u), 5.5))
        a, b = [(np.interp(s + d, _s, c[:, 0]), np.interp(s + d, _s, c[:, 1])) for d in (-24, 24)]
        m = skia.Matrix()
        m.setRotate(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) + _TWIST[i] * float(_amp(f, u)))
        m.postTranslate(float(np.interp(s, _s, c[:, 0])), float(np.interp(s, _s, c[:, 1])))
        q = skia.Path()
        p.transform(m, q)
        out.append(q)
    return out


def _knot(c):
    """The thread's right end: a small knot and a short loose curl."""
    end, t = c[-1], c[-1] - c[-3]
    a = math.atan2(t[1], t[0])
    ang = a - math.pi / 2 + np.linspace(0, 2.6 * math.pi, 60)
    centre = end + 9 * np.array([math.cos(a + math.pi / 2), math.sin(a + math.pi / 2)])
    r = np.linspace(9, 7, 60)[:, None]
    loop = centre + r * np.stack([np.cos(ang), np.sin(ang)], 1)
    b = ang[-1] + math.pi / 2
    turn = b + np.linspace(0, 1.7, 16) ** 2 * .75
    tail = loop[-1] + np.cumsum(np.stack([np.cos(turn), np.sin(turn)], 1) * 3.6, 0)
    return np.vstack([c, loop, tail])


_way = T.Route((2040, 300)).bez((1440, 290), T.DOT1).done()


def navy(f):
    return _way.at(_way.L * ease.approach(f, 56, 5))


def _rolled():
    R, last, out = TURNS[0], navy(56), []
    for i in range(4 * 100 + 1):
        p = navy(56 + i / 4)
        R = roll(R, p[0] - last[0], p[1] - last[1])
        out.append(R)
        last = p
    C = out[-1].T @ TURNS[0]                                  # so that it comes to rest without its hole showing
    return [R @ C for R in out]


_R = _rolled()


def draw(fr, f, live, hold):
    t = ease.approach(f, 112, 5)
    if t > 0:
        fr.text(SUB, SUBX, 750 - 193 * (1 - t), (52, 68, 104), clip=(-100, CORD + 3.5, 2100, 900))
    cord = _cord(f)
    fr.thread(_knot(cord))
    for p in pieces(f, cord):
        fr.slab(p, ty.INK, (66, 88, 142), (8, 16, 42))
    if f > 56:
        fr.bead(*navy(f), 60, 'navy', _R[min(int((f - 56) * 4), len(_R) - 1)])


def movers(f):
    if f < 62:
        c = _cord(f)
        pts = [(p.getBounds().centerX(), p.getBounds().top()) for p in pieces(f, c)]
        return pts + [tuple(c[i]) for i in range(0, len(c), 60)] + [navy(max(f, 56.01))]
    return [navy(f)] if f < 100 else []


def solids(f):
    out = [('rect', b.left(), b.top(), b.right(), b.bottom()) for b in (p.getBounds() for p in pieces(f))]
    return out + ([('circle', *navy(f), 30)] if f > 56 else [])
