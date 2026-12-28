"""The film's clock, the camera and the hero (the amber bead).

A picture is (g, live): g = frame of the film, live = g in the action, g + j in the loop of a slide (g stays at START + A).
camera(g) -> (cx, cy, z): world point in the middle of the picture and the zoom.
hero(g)   -> (x, y, R): the amber bead's centre (world) and orientation; g may be a float.
`python3 film/timeline.py --dump out/motion.json` writes hero x, y, speed and the camera for every frame (for the sound).
"""
import bisect
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from kit import ease                      # noqa: E402
from kit.bead import TURNS, roll          # noqa: E402
from kit.type import line                 # noqa: E402

SEG = [('s1', 180), ('s2', 285), ('s3', 270), ('s4', 225), ('s5', 255), ('s6', 240), ('s7', 270)]
L = 240
IDS = [k for k, _ in SEG]
A = dict(SEG)
START = {k: sum(a for _, a in SEG[:i]) for i, (k, _) in enumerate(SEG)}
END = sum(A.values())
ORIGIN = {'s1': (0, 0), 's2': (4200, 0), 's3': (4200, 1300), 's4': (6300, 1300), 's5': (6300, 2600), 's6': (8400, 2600), 's7': (0, 0)}

# slide 1's title: its place decides where the two dots are
TITLE = line('Камп тәртібі', 'head', 226)
BASE = 600
X0 = 960 - (TITLE.ink().left() + TITLE.ink().right()) / 2
STEMS = [X0 + x + p.computeTightBounds().centerX() for c, x, p in TITLE.glyphs if c == 'і']
DOT1, DOT2 = [(x, BASE - TITLE.x_height - 46) for x in STEMS]


# ---------- camera

def _pan(f, a, b, p0, p1, dip=1.0):
    t = ease.glide(f, a, b)
    return ease.mix(p0[0], p1[0], t), ease.mix(p0[1], p1[1], t), dip ** (math.sin(math.pi * t) ** 2)


_S2Z = [(0, 1.0), (18, .86), (52, 2.5), (198, 2.56)]
_S7 = [(4, (9360, 3140, 0.0)), (52, (5300, 1900, math.log(.178))), (108, (1526.45, 1093.97, math.log(.62)))]
_S7C = [ease.pchip([(f, v[i]) for f, v in _S7]) for i in range(3)]


def camera(g):
    k = IDS[max(0, bisect.bisect_right(list(START.values()), g) - 1)]
    f = g - START[k]
    if k == 's1':
        t = ease.glide(f, 0, 110)
        return 960.0, ease.mix(556, 540, t), ease.logmix(1.07, 1.0, t)
    if k == 's2':
        if f <= 198:
            z = _S2Z[0][1]
            for (fa, za), (fb, zb) in zip(_S2Z, _S2Z[1:]):
                if f > fa:
                    z = ease.logmix(za, zb, ease.smooth(f, fa, fb))
            return ease.mix(960, 4440, ease.glide(f, 0, 50)), 540.0, z
        t = ease.glide(f, 198, 262)
        return ease.mix(4440, 5160, t), 540.0, ease.logmix(2.56, 1.0, t)
    if k == 's3':
        return _pan(f, 4, 54, (5160, 540), (5160, 1840), .94)
    if k == 's4':
        return _pan(f, 2, 56, (5160, 1840), (7260, 1840), .94)
    if k == 's5':
        return _pan(f, 16, 62, (7260, 1840), (7260, 3140), .94)
    if k == 's6':
        return _pan(f, 22, 76, (7260, 3140), (9360, 3140), .92)
    x, y, lz = (c(f) for c in _S7C)
    return x, y, math.exp(lz)


# ---------- routes

class Route:
    """Lines, arcs and Béziers, measured by their length. at(s) -> (x, y)."""

    def __init__(self, start):
        self.pts = [np.array(start, float)]
        self.len = [0.0]
        self.marks = []

    def _add(self, q):
        d = np.hypot(*np.diff(np.vstack([self.pts[-1], q]), axis=0).T)
        self.pts.extend(q)
        self.len.extend(self.len[-1] + np.cumsum(d))
        return self

    def line(self, p):
        a, b = self.pts[-1], np.array(p, float)
        n = max(2, int(np.hypot(*(b - a)) / 4))
        return self._add(a + (b - a) * np.linspace(0, 1, n + 1)[1:, None])

    def arc(self, centre, a0, a1):
        """Screen angles in degrees: 0 = right, 90 = down. The radius is that of the present end."""
        c = np.array(centre, float)
        r = np.hypot(*(self.pts[-1] - c))
        t = np.radians(np.linspace(a0, a1, max(8, int(abs(a1 - a0) / 360 * 2 * math.pi * r / 2))))[1:]
        return self._add(c + r * np.stack([np.cos(t), np.sin(t)], 1))

    def bez(self, *ctrl):
        """Quadratic (2 points more) or cubic (3 points more)."""
        P = np.array([self.pts[-1], *ctrl], float)
        t = np.linspace(0, 1, 900)[1:, None]
        while len(P) > 1:
            P = [(1 - t) * a + t * b for a, b in zip(P, P[1:])]
        return self._add(P[0])

    def mark(self):
        self.marks.append(self.len[-1])
        return self

    def done(self):
        self.xy = np.array(self.pts)
        self.L = self.len[-1]
        return self

    def at(self, s):
        return float(np.interp(s, self.len, self.xy[:, 0])), float(np.interp(s, self.len, self.xy[:, 1]))


def _runs(keys, v0):
    """s(f) through (frame, s) keys with speed v0 at every key and one smooth swell between: v0 + (v1 - v0) sin²."""
    def at(f):
        for (fa, sa), (fb, sb) in zip(keys, keys[1:]):
            if f <= fb:
                T, u = fb - fa, ease.clip((f - fa) / (fb - fa))
                v1 = 2 * (sb - sa) / T - v0
                return sa + T * (v0 * u + (v1 - v0) * (u / 2 - math.sin(2 * math.pi * u) / (4 * math.pi)))
        return keys[-1][1]
    return at


def _on(route, s_of):
    return lambda f: route.at(s_of(f))


def _s1():
    x0, x1 = DOT2[0], 2010.0
    return lambda f: (x1 if f <= 74 else x0 + (x1 - x0) * 2 ** (-(f - 74) / 5), DOT2[1])


def _s2():
    come = Route(DOT2).bez((2600, 437), (3300, 640), (4320, 640)).done()
    # knocked about by the buzzing phone to the lower left, where the close-up still sees it; when the phone leaves it rolls on by itself
    knocked = Route((4320, 640)).bez((4210, 620), (4160, 700), (4250, 710)).done()
    on = Route((4250, 710)).bez((4225, 835), (4380, 800)).done()
    kicks = list(zip((56, 80, 96, 108, 117, 124, 130), np.diff([0, .07, .17, .30, .45, .62, .80, 1.0])))

    def at(f):
        if f <= 52:
            return come.at(come.L * ease.glide(f, 0, 52, 2.1, 2.4))
        if f >= 212:
            return on.at(on.L * ease.glide(f, 212, 256))
        done = sum(d * ease.approach(f, t, 4) for t, d in kicks)
        x, y = knocked.at(knocked.L * done)
        return x - 9 * ease.settle(f, 52, 3) * (1 - done), y
    return at


def _s3():
    ox, oy = ORIGIN['s3']

    def p(x, y):
        return x + ox, y + oy
    r = Route((4380, 800)).bez(p(180, -260), p(918, -330), p(918, -40)).line(p(918, 259)).arc(p(878, 259), 0, 90).mark()
    r.line(p(215, 299)).mark()
    for y, x, right in ((299, 1545, True), (349, 215, False), (399, 1449, True), (449, 215, False), (499, 1708, True)):
        r.arc(p(215 if right else r.pts[-1][0] - ox, y + 25), -90, -270 if right else 90).line(p(x, y + 50)).mark()
    r.arc(p(1708, 674.5), -90, 90).line(p(1030, 800)).done()
    first = ease.hermite([(0, 0, 0), (50, r.marks[0], 18)])
    runs = _runs(list(zip((50, 70, 98, 124, 150, 175, 204), r.marks)), 18)
    last = ease.hermite([(204, r.marks[-1], 18), (246, r.L, 0)])
    return _on(r, lambda f: first(f) if f <= 50 else runs(f) if f <= 204 else last(f))


def _s4():
    r = Route((5230, 2100)).line((7725, 2100)).arc((7725, 2050), 90, 0).line((7775, 1978)).done()
    return _on(r, ease.pchip([(2, 0), (30, 1000), (58, 2000), (80, 2470), (102, r.L)]))


def _s5():
    r = Route((7775, 1978)).line((7775, 2050)).arc((7725, 2050), 0, 90).line((7210, 2100)).arc((7210, 2160), -90, -180)
    r.line((7150, 3140)).mark()
    for a in (30, 90, 150, 210, 270, 330):
        r.arc((6800, 3140), a - (30 if a == 30 else 60), a).mark()
    r.done()
    m = r.marks
    come = ease.hermite([(12, 0, 0), (62, m[0], 22), (74, m[1], 0)])

    def s(f):
        if f <= 74:
            return come(f)
        return m[1] + sum((m[k + 2] - m[k + 1]) * ease.glide(f, t - 15, t, 2.4) for k, t in enumerate((100, 126, 152, 178, 204)))
    return _on(r, s)


def _s6():
    r = Route(_s5end()).arc((6800, 3140), 330, 630).mark().line((9810, 2787)).mark().arc((9810, 3105), 270, 450).done()
    return _on(r, ease.hermite([(0, 0, 0), (36, r.marks[0], 95), (74, r.marks[1], 45), (128, r.L, 0)]))


def _s5end():
    return 6800 + 350 * math.cos(math.radians(330)), 3140 + 350 * math.sin(math.radians(330))


def _s7():
    y = DOT2[1]
    r = Route((9810, 3423)).line((8370, 3423)).arc((8370, 3363), 90, 180).line((8310, 2550)).arc((8250, 2550), 0, -90)
    r.line((3300, 2490)).bez((2700, 2490), (2230, 2000), (2230, 1400)).line((2230, y + 60)).arc((2170, y + 60), 0, -90).line(DOT2).done()
    return _on(r, lambda f: r.L * ease.glide(f, 2, 116, 2.4, 2.7))


_POS = {k: fn() for k, fn in zip(IDS, (_s1, _s2, _s3, _s4, _s5, _s6, _s7))}
_STARTS = list(START.values())


def where(g):
    """Position of the hero only."""
    k = IDS[max(0, bisect.bisect_right(_STARTS, g) - 1)]
    return _POS[k](g - START[k])


_table = None


def hero(g):
    global _table
    g = ease.clip(g, 0, END)
    if _table is None:                        # the orientation is the sum of all the rolling before: integrate once, in quarter frames
        pos = [where(i / 4) for i in range(END * 4 + 1)]
        R = [TURNS[0]]
        for (x0, y0), (x1, y1) in zip(pos, pos[1:]):
            R.append(roll(R[-1], x1 - x0, y1 - y0))
        # the hole's axis, chosen in the bead itself so that it lies flat in both pictures where the bead rests as a dot
        a = np.cross(R[A['s1'] * 4][2], R[-1][2])
        _table = pos, R, _turn_x_to(a / np.linalg.norm(a))
    pos, R, C = _table
    i = int(g * 4)
    x, y = where(g)
    return x, y, roll(R[i], x - pos[i][0], y - pos[i][1]) @ C


def _turn_x_to(a):
    """A rotation that carries the x axis onto the unit vector a."""
    b = np.cross(a, (0, 0, 1) if abs(a[2]) < .9 else (0, 1, 0))
    b /= np.linalg.norm(b)
    return np.stack([a, b, np.cross(a, b)], 1)


def motion():
    out = {'fps': 30, 'frames': END + 1, 'start': START, 'A': A, 'x': [], 'y': [], 'speed': [], 'cx': [], 'cy': [], 'z': []}
    for g in range(END + 1):
        x, y = where(g)
        pts = [where(ease.clip(g - .5 + i / 16, 0, END)) for i in range(17)]
        way = sum(math.dist(u, v) for u, v in zip(pts, pts[1:]))          # along the path: the chord would dip in every turn
        cx, cy, z = camera(g)
        for key, v in zip(('x', 'y', 'speed', 'cx', 'cy', 'z'), (x, y, way, cx, cy, z)):
            out[key].append(round(v, 4))
    return out


if __name__ == '__main__':
    if '--dump' in sys.argv:
        path = Path(sys.argv[sys.argv.index('--dump') + 1])
        path.parent.mkdir(parents=True, exist_ok=True)
        m = motion()
        path.write_text(json.dumps(m))
        v = np.array(m['speed'])
        dv = np.abs(np.diff(v))
        print('written', path, 'DOT1', DOT1, 'DOT2', DOT2)
        print('max speed', v.max().round(1), 'largest speed steps:', [(int(i), round(float(dv[i]), 1)) for i in np.argsort(dv)[::-1][:8]])
