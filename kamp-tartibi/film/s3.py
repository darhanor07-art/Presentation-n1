"""Slide 3: the screen and the tasbih (plan 3.3). It unrolls, the hero writes on it and beside it, a tasbih bead moves for each line."""
import math
from functools import lru_cache

import numpy as np
import skia

from film import timeline as T
from kit import ease, stage, type as ty

BOX = (4200, 1300, 6120, 2380)
OX, OY = T.ORIGIN['s3']
F0 = T.START['s3']
AXIS = 144                                                    # of the tube
ROWS = ((299, (96, 52, 134, 70, 88), 50, 70), (399, (60, 112, 40, 96, 74, 48), 98, 124), (499, (128, 84, 48, 102), 150, 175))
HEAD = ((ty.line('Тасбихатты'), 372, 70, 98), (ty.line('экраннан'), 472, 124, 150), (ty.line('арабша оқимыз'), 572, 175, 204))
BD, COUNT, SPACE, BARE, JOINT = 37, 33, 2.6, 88, 30
MOVES = (72, 126, 177)


def _rect(x0, y0, x1, y1, r=0):
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(OX + x0, OY + y0, OX + x1, OY + y1), r, r))
    return p


def _down(y0, y1, colours, stops=None):
    """A paint shaded from y0 to y1 (local)."""
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeLinear([(0, OY + y0), (0, OY + y1)], [skia.Color(*c) for c in colours], stops))
    return p


# ---------- the projection screen

def _down_way(f):
    """0 rolled up .. 1 down; late enough to be seen as the camera arrives, with a 1 % settle at the end."""
    return ease.glide(f, 25, 49, 1.8, 2.4) + .01 * ease.bump(f, 46, 4, 7)


def _rail(f):
    return ease.mix(AXIS + 27, 650, _down_way(f))              # rolled up: directly under the tube


def _radius(f):
    return ease.mix(27, 22, _down_way(f))


def _hero_x(f):
    return T.where(F0 + f)[0] - OX


def _cloth(fr, f):
    rail = _rail(f)
    if rail - AXIS < 30:
        return
    sheet = _rect(140, AXIS, 860, rail + 2)
    fr.shadow(sheet, 3, .9, .8)
    fr.rub(sheet)
    cv = fr.alb
    cv.drawPath(sheet, stage.paint((24, 28, 42)))
    top, bottom = max(rail - 468, AXIS), rail - 16
    if bottom <= top:
        return
    white = _rect(156, top, 844, bottom)
    on = ease.smooth(f, 48, 58)
    cv.drawPath(white, stage.paint([int(ease.mix(a, b, on)) for a, b in zip((236, 239, 245), (255, 255, 255))]))
    cv.save()
    cv.clipPath(white, True)
    fall = 1 - .75 * on                                       # the cloth's own shading, outshone by the projector
    cv.drawRect(skia.Rect.MakeLTRB(OX + 156, OY + 160, OX + 844, OY + 650), _down(160, 650, [
        (90, 105, 140, int(v * fall)) for v in (30, 8, 0, 7, 0, 0, 9, 0, 14)], [0, .1, .2, .34, .4, .66, .72, .8, 1]))
    if on > 0:
        edge = dict(Style=skia.Paint.kStroke_Style)
        cv.drawPath(white, stage.paint((184, 206, 255), .38 * on, 17, StrokeWidth=36, **edge))
        cv.drawPath(white, stage.paint((160, 188, 255), .28 * on, 2.5, StrokeWidth=5, **edge))
    _bars(cv, f)
    cv.restore()
    fr._note(fr.things, sheet.getBounds())


@lru_cache(None)
def _row(i):
    y, words = ROWS[i][:2]
    path, x = skia.Path(), 806
    for w in words:
        path.addPath(_rect(x - w, y - 13, x, y + 13, 13))
        x -= w + 22
    return path


def _bars(cv, f):
    """Each row is there only to the right of the hero while it runs left over it."""
    for i, (y, _, t0, t1) in enumerate(ROWS):
        if f <= t0:
            continue
        cv.save()
        if f < t1:
            cv.clipRect(skia.Rect.MakeLTRB(OX + _hero_x(f), OY, OX + 1000, OY + 1080), True)
        cv.drawPath(_row(i), stage.paint(ty.INK, .88))
        cv.restore()


def _tube(fr, f):
    r = _radius(f)
    body = _rect(132, AXIS - r, 868, AXIS + r)
    fr.shadow(body, 20)
    fr.rub(body)
    cv = fr.alb
    cv.drawPath(body, _down(AXIS - r, AXIS + r, [(214, 221, 234, 255), (255, 255, 255, 255), (236, 240, 248, 255), (186, 197, 219, 255),
                                                 (148, 161, 190, 255), (178, 189, 212, 255)], [0, .25, .48, .76, .94, 1]))
    for x0, x1 in ((120, 137), (863, 880)):
        cap = _rect(x0, AXIS - 25, x1, AXIS + 25, 6)
        fr.shadow(cap, 22, .8, .6)
        fr.rub(cap)
        cv.drawPath(cap, _down(AXIS - 25, AXIS + 25, [(196, 205, 222, 255), (244, 247, 252, 255), (172, 183, 208, 255),
                                                      (112, 126, 160, 255)], [0, .28, .72, 1]))
        inner = x1 - 4 if x0 < 500 else x0 + 2.5
        cv.drawPath(_rect(inner, AXIS - 24, inner + 1.5, AXIS + 24), stage.paint((106, 120, 154), .6))
    fr._note(fr.things, _rect(120, AXIS - r, 880, AXIS + r).getBounds())


def _bottom_rail(fr, f):
    y = _rail(f)
    bar, tab = _rect(132, y, 868, y + 18, 8), _rect(478, y + 15, 522, y + 28, 5)
    fr.shadow(tab, 6)
    fr.rub(tab)
    fr.alb.drawPath(tab, stage.paint((36, 42, 62)))
    fr.alb.drawPath(_rect(488, y + 20, 512, y + 23.5, 1.7), stage.paint((214, 221, 234)))
    fr.shadow(bar, 12)
    fr.rub(bar)
    cv = fr.alb
    cv.drawPath(bar, _down(y, y + 18, [(236, 240, 248, 255), (255, 255, 255, 255), (184, 195, 218, 255), (138, 152, 184, 255)],
                           [0, .3, .78, 1]))
    for x in (132, 856):
        cv.drawPath(_rect(x, y, x + 12, y + 18, 5), stage.paint((96, 109, 144), .75))
    fr._note(fr.things, bar.getBounds())


# ---------- the tasbih

@lru_cache(1)
def _loop():
    """The thread's closed way as (s, x, y), local; s = 0 at the right end where the imam bead hangs, then downwards and round."""
    t = np.linspace(0, 2 * math.pi, 4001)
    wave = 1 + .022 * np.sin(3 * t) * np.sin(t / 2) ** 2 + .016 * np.sin(5 * t) * np.sin(t / 2) ** 2
    c, s = np.cos(t), np.sin(t)
    shape = np.stack([np.sign(c) * np.abs(c) ** (2 / 2.5) * wave, np.sign(s) * np.abs(s) ** (2 / 2.5) * wave], 1)
    want = COUNT * BD + (COUNT - 2) * SPACE + BARE + JOINT
    a, ry = 290.0, 94.0
    for _ in range(8):                                        # the width that gives the wanted length
        p = shape * (a, ry)
        length = np.hypot(*np.diff(p, axis=0).T).sum()
        a += (want - length) / 4
    p = shape * (a, ry) + (756 - a, 848)
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    return d, p[:, 0], p[:, 1]


def _at(s):
    d, x, y = _loop()
    return float(np.interp(s % d[-1], d, x)), float(np.interp(s % d[-1], d, y))


def beads(f):
    """Centres (local) of the 33 beads at frame f."""
    d = _loop()[0]
    step, ahead = BD + SPACE, 23                              # beads on the chain that goes from the joint along the bottom to the top
    low = [JOINT / 2 + BD / 2 + k * step for k in range(ahead)]
    high = [d[-1] - JOINT / 2 - BD / 2 - k * step for k in range(COUNT - ahead)]
    for t in MOVES:
        if f <= t:
            break
        s = high.pop()
        to = low[-1] + BD + .1
        low.append(ease.mix(s, to, ease.smooth(f, t, t + 10)) + 1.2 * ease.bump(f, t + 10, 3, 6))     # it touches and gives back a little
    return [_at(s) for s in low + high[::-1]]


@lru_cache(1)
def _strands():
    g = np.random.default_rng(5)
    return [(float(u), float(g.uniform(.82, 1.06)), float(g.uniform(-.06, .06)), int(g.integers(3))) for u in np.linspace(-1, 1, 30)]


JOIN, CAP = (756, 848), (836, 882)


def _tassel(fr, live):
    cv, shd = fr.alb, fr.shd
    ph = 2 * math.pi * (live % 240) / 240
    threads = [skia.Path(), skia.Path(), skia.Path()]
    base = math.atan2(915 - CAP[1], 915 - CAP[0])
    for i, (u, length, bend, tone) in enumerate(_strands()):
        a = base + .27 * u + math.radians(1.7) * math.sin(ph + .9 * u) + math.radians(.5) * math.sin(2 * ph + i)
        x0, y0 = OX + CAP[0] + 3 - 4 * u * math.sin(base), OY + CAP[1] + 2 + 4 * u * math.cos(base)
        x2, y2 = x0 + 84 * length * math.cos(a), y0 + 84 * length * math.sin(a)
        mx, my = x0 + 44 * math.cos(base + .2 * u + bend), y0 + 44 * math.sin(base + .2 * u + bend)
        threads[tone].moveTo(x0, y0)
        threads[tone].quadTo(mx, my, x2, y2)
    line = dict(Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap)
    for p in threads:
        q = skia.Path(p)
        q.offset(4, 5)
        shd.drawPath(q, stage.shade(120, a=140, sigma=2, StrokeWidth=3, **line))
    for p, col in zip(threads, ((19, 32, 70), (42, 60, 108), (82, 102, 154))):
        shd.drawPath(p, stage.paint((0, 0, 0), BlendMode=skia.BlendMode.kDstOut, StrokeWidth=1.8, **line))
        cv.drawPath(p, stage.paint(col, StrokeWidth=1.8, **line))


def _turned(cx, cy, ang, x0, y0, x1, y1, r):
    """A round-cornered bar along the direction ang (degrees) from (cx, cy), local."""
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(x0, y0, x1, y1), r, r))
    m = skia.Matrix()
    m.setRotate(ang)
    m.postTranslate(OX + cx, OY + cy)
    p.transform(m)
    return p


def _navy_solid(fr, path, ang, cx, cy, half, h=20):
    fr.shadow(path, h)
    fr.rub(path)
    n = (-math.sin(math.radians(ang)), math.cos(math.radians(ang)))
    p = skia.Paint(AntiAlias=True)
    ends = [(OX + cx + k * half * n[0], OY + cy + k * half * n[1]) for k in (-1, 1)]
    p.setShader(skia.GradientShader.MakeLinear(ends, [skia.Color(*c) for c in ((52, 70, 122), (118, 140, 194), (27, 44, 92), (8, 16, 42))],
                                               [0, .24, .55, 1]))
    fr.alb.drawPath(path, p)


def _tasbih(fr, f, live):
    d, x, y = _loop()
    at = np.arange(0, d[-1], 4)
    pts = np.stack([np.interp(at, d, x) + OX, np.interp(at, d, y) + OY], 1)
    fr.thread(np.vstack([pts, pts[:2]]), 3.4)
    _tassel(fr, live)
    ang = math.degrees(math.atan2(CAP[1] - JOIN[1], CAP[0] - JOIN[0]))
    (jx, jy), (cx, cy) = JOIN, CAP
    _navy_solid(fr, _turned(jx, jy, ang, -6, -5, 16, 5, 5), ang, jx, jy, 5, 8)
    _navy_solid(fr, _turned(jx, jy, ang, 12, -13, 72, 13, 13), ang, jx, jy, 13)
    _navy_solid(fr, _turned(jx, jy, ang, 41, -13.5, 43.5, 13.5, 1), ang, jx, jy, 13.5, 2)
    _navy_solid(fr, _turned(cx, cy, ang, -16, -9, 8, 9, 7), ang, cx, cy, 9, 12)
    fr.alb.drawPath(_turned(cx, cy, ang, 3, -9.5, 7, 9.5, 1.5), stage.paint((168, 182, 214)))
    for i, (bx, by) in enumerate(beads(f)):
        fr.bead(OX + bx, OY + by, BD, 'navy', turn=i % 6)


def draw(fr, f, live, hold):
    _cloth(fr, f)
    _bottom_rail(fr, f)
    _tube(fr, f)
    _tasbih(fr, f, live)
    for line, base, t0, t1 in HEAD:
        if f >= t1 + 4:
            fr.text(line, OX + 1000, OY + base, ty.INK)
        elif f > t0:
            upto = max(_hero_x(t0 + .5 * i) for i in range(int(2 * (f - t0)) + 1))
            fr.wipe(line, OX + 1000, OY + base, ty.INK, OX + upto)


def movers(f):
    y = OY + _rail(f)
    now = beads(f)
    moved = [now[min(23 + i, COUNT - 1)] if f > t else (0, 0) for i, t in enumerate(MOVES)]
    return [(OX + 132, y), (OX + 868, y + 18)] + [(OX + x, OY + v) for x, v in moved]


def solids(f):
    r, y = _radius(f), _rail(f)
    ang = math.atan2(CAP[1] - JOIN[1], CAP[0] - JOIN[0])
    imam = ((OX + JOIN[0], OY + JOIN[1]), (OX + CAP[0] + 8 * math.cos(ang), OY + CAP[1] + 8 * math.sin(ang)))
    tail = ((OX + CAP[0], OY + CAP[1]), (OX + 915, OY + 915))
    return ([('rect', OX + 120, OY + AXIS - max(r, 25), OX + 880, OY + AXIS + max(r, 25)),
             ('rect', OX + 132, OY + y, OX + 868, OY + y + 18), ('rect', OX + 478, OY + y + 15, OX + 522, OY + y + 28),
             ('poly', imam, 14), ('poly', tail, 20)] + [('circle', OX + bx, OY + by, BD / 2) for bx, by in beads(f)])
