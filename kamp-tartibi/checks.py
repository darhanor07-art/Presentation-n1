"""Checks of the whole film: python3 checks.py   (exit code 1 if anything fails)"""
import math
import sys

import cv2
import numpy as np
import skia

from film import s1, scene, timeline as T

W, H = 1920, 1080
FAILED = []


def report(name, ok, note=''):
    print('ok  ' if ok else 'FAIL', name, note, flush=True)
    if not ok:
        FAILED.append(name)


def _segment(p, a, b):
    a, b, p = np.array(a, float), np.array(b, float), np.array(p, float)
    t = np.clip(np.dot(p - a, b - a) / max(np.dot(b - a, b - a), 1e-9), 0, 1)
    return float(np.hypot(*(p - a - t * (b - a))))


def clearance(p, shape):
    """From the hero's rim to a solid: ('circle', x, y, r), ('rect', x0, y0, x1, y1) or ('poly', points, half_width)."""
    kind, *a = shape
    x, y = p
    if kind == 'circle':
        d = math.hypot(x - a[0], y - a[1]) - a[2]
    elif kind == 'rect':
        d = math.hypot(max(a[0] - x, 0, x - a[2]), max(a[1] - y, 0, y - a[3]))
    else:
        d = min(_segment(p, u, v) for u, v in zip(a[0], a[0][1:])) - a[1]
    return d - 30


def slide(g):
    return max((k for k in T.IDS if T.START[k] <= g), key=T.START.get)


def hero_against_solids():
    worst = {}
    for i in range(T.END * 4 + 1):
        g = i / 4
        x, y = T.where(g)
        for key, mod in scene.SCENES.items():
            b = mod.BOX
            if b[0] - 30 < x < b[2] + 30 and b[1] - 30 < y < b[3] + 30:
                d = min((clearance((x, y), s) for s in mod.solids(g - T.START[key])), default=1e9)
                if d < worst.get(key, (1e9, 0))[0]:
                    worst[key] = (d, g)
    for key, (d, g) in worst.items():
        report(f'hero clear of {key} solids', d >= 0, f'closest {d:.1f} px at g={g}')


def hero_inside():
    worst = {}
    for i in range(T.END * 4 + 1):
        g = i / 4
        if g < 80:                                            # it has not come in yet
            continue
        (x, y), (cx, cy, z) = T.where(g), T.camera(g)
        sx, sy = (x - cx) * z + W / 2, (y - cy) * z + H / 2
        m = min(sx, sy, W - sx, H - sy)
        k = slide(g)
        if m < worst.get(k, (1e9, 0))[0]:
            worst[k] = (m, g)
    for k, (m, g) in worst.items():
        report(f'hero inside the picture, {k}', m >= 40, f'centre at least {m:.0f} px from the edge (g={g})')


def _outline(path, step=2.0):
    m, pts = skia.PathMeasure(path, False), []
    while True:
        for d in np.arange(0, m.getLength(), step):
            p = m.getPosTan(float(d))[0]
            pts.append((p.x(), p.y()))
        if not m.nextContour():
            return np.array(pts)


def _overlap(a, b):
    r = skia.Op(a, b, skia.kIntersect_PathOp)
    return r is not None and not r.isEmpty() and max(r.getBounds().width(), r.getBounds().height()) > .6


def letters():
    bad, out, near = [], 0, {'navy': 1e9, 'amber': 1e9}
    for i in range(T.A['s1'] * 4 + 1):
        f = i / 4
        ps = s1.pieces(f)
        bad += [(f, a, b) for a in range(len(ps)) for b in range(a + 1, len(ps)) if _overlap(ps[a], ps[b])]
        if f >= 34:
            cx, cy, z = T.camera(f)
            for p in ps:
                q = p.getBounds()
                out += min((q.left() - cx) * z + 960, (q.top() - cy) * z + 540, 960 - (q.right() - cx) * z) < 0
        if f >= 56 and i % 2 == 0:
            lines = np.vstack([_outline(p) for p in ps])
            for name, at in (('navy', s1.navy(f)), ('amber', T.where(f))):
                near[name] = min(near[name], float(np.hypot(*(lines - at).T).min()))
    report('s1: no two letters overlap (every 1/4 frame)', not bad, f'{len(bad)} overlaps {bad[:3]}')
    report('s1: nothing leaves the picture from f 34', not out, f'{out}')
    report('s1: beads never touch a letter', min(near.values()) >= 31, ', '.join(f'{k} {v:.1f}' for k, v in near.items()))


def picture(g, live):
    return scene.render(g, live).astype(np.int16)


def loops():
    for k in T.IDS:
        g = T.START[k] + T.A[k]
        p = {j: picture(g, g + j) for j in (0, 100, 101, 238, 239)}
        d = lambda a, b: float(np.abs(p[a] - p[b]).mean())
        seam, ref = d(239, 0), max(d(100, 101), d(238, 239))
        same = np.array_equal(p[0], picture(g, g + T.L))
        report(f'{k} loop', same and seam <= 1.25 * ref + .01, f'239->0 {seam:.4f}, neighbours {ref:.4f}, period exact {same}')


def joins():
    for a, b in zip(T.IDS, T.IDS[1:]):
        g, f = T.START[a] + T.A[a], T.START[b]
        report(f'{a} -> {b}: first picture is loop picture 0', g == f)


def resting():
    for k in T.IDS:
        g = T.START[k] + T.A[k]
        picture(g, g)
        fr = scene._frame()
        near, over = [], []
        for t in fr.texts:
            if t[2] <= 0 or t[0] >= W or t[3] <= 0 or t[1] >= H:
                continue
            if t[0] < 96 or t[1] < 96 or t[2] > W - 96 or t[3] > H - 96:
                near.append([round(v) for v in t])
            over += [[round(v) for v in t] for o in fr.things
                     if min(t[2], o[2]) - max(t[0], o[0]) > 2 and min(t[3], o[3]) - max(t[1], o[1]) > 2]
        report(f'{k} at rest: text 96 px from the edges and over nothing', not near and not over,
               f'near/cut {near[:3]} over {over[:3]}' if near or over else f'{len(fr.texts)} texts')


if __name__ == '__main__':
    cv2.setNumThreads(2)
    for check in (hero_against_solids, hero_inside, letters, joins, loops, resting):
        check()
    print('FAILED:' if FAILED else 'all passed', *FAILED, sep='\n  ')
    sys.exit(bool(FAILED))
