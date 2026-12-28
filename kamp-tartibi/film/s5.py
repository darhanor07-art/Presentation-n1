"""Slide 5: the day (plan 3.5). The bead goes round the groove of a white dish; at each stop one thing wakes and a word is stamped."""
import math

import skia

from film import timeline as T
from kit import ease, stage, type as ty

BOX = (6300, 2600, 8220, 3680)
OX, OY = T.ORIGIN['s5']
CX, CY = OX + 500, OY + 540
R_THINGS, RAISE = 212, 22                                     # the ring of things, lifted to make room for the labels
ARRIVE = (74, 100, 126, 152, 178, 204)
# (picture, clock angle, label, size, shift down from its place, label's baseline under that place, footprint's radius at size 1)
# The shifts even out unequal heights, so that mirrored labels share a baseline and still sit close under their things.
THINGS = tuple((n, a, ty.line(t, 'label', 36), size, dy, under, r) for n, a, t, size, dy, under, r in (
    ('t_rug', 120, 'Намаз', 1.03, -9, 105, 76), ('t_notebook', 180, 'Сабақ', 1.13, 0, 105, 80), ('t_bowl', 240, 'Ас', 1.24, 9, 105, 79),
    ('t_book', 300, 'Оқу', 1.13, -3, 105, 71), ('t_ball', 360, 'Футбол', 1.3, 0, 99, 46), ('t_pillow', 420, 'Ұйқы', 1.01, 6, 105, 81)))


def _place(angle):
    a = math.radians(angle)
    return CX + R_THINGS * math.sin(a), CY - RAISE - R_THINGS * math.cos(a)


def _words():
    """(line, x, baseline, colour, frame of the stamp), in world px."""
    out = []
    for text, base, times in (('Әр істің', 440, ARRIVE[:2]), ('өз уақыты бар', 540, ARRIVE[2:5])):
        for (x, w), t0 in zip(ty.line(text).words, times):
            out.append((w, OX + 1000 + x, OY + base, ty.INK, t0))
    for i, (text, base) in enumerate((('Белгіленген уақытта', 650), ('сол істі жасаймыз', 712))):
        out.append((ty.line(text, 'sub', 50), OX + 1000, OY + base, ty.INK2, ARRIVE[5] + 3 * i))
    return out


WORDS = _words()


def _ticks():
    p = skia.Path()
    for i in range(72):
        c, s = math.cos(math.radians(5 * i)), math.sin(math.radians(5 * i))
        p.moveTo(CX + 392 * c, CY + 392 * s)
        p.lineTo(CX + 402 * c, CY + 402 * s)
    return p


TICKS = _ticks()


def state(f, i):
    """(awake 0..1, resting after it 0..1): a thing wakes on the bead's arrival and lies down when the bead moves on."""
    t0 = ARRIVE[i]
    return ease.settle(f, t0, 4), ease.settle(f, t0 + 12, 5) if i < 5 else 0.0


def _scale(f, i):
    w, d = state(f, i)
    return ease.mix(ease.mix(.86, 1.12, w), 1.0, d) * THINGS[i][3]


def _steam(fr, x, y, live, amp):
    """Two soft wisps over the bowl; the period divides 240 frames."""
    for k in range(2):
        u = (live % 60) / 60 + k / 2
        u -= math.floor(u)
        a = math.sin(math.pi * u) ** 2 * amp
        if a < .01:
            continue
        pts = [(x + (-9 + 18 * k) + 8 * math.sin(2 * math.pi * (1.1 * s - u) + 2.4 * k) * s, y + 16 - 22 * u - 26 * s) for s in
               (j / 14 for j in range(15))]
        p = skia.Path()
        p.addPoly([skia.Point(px, py) for px, py in pts], False)
        stroke = dict(Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap)
        fr.shd.drawPath(p, stage.shade(sun=55 * a, sigma=4, StrokeWidth=7, **stroke))
        fr.alb.drawPath(p, stage.paint((255, 255, 255), .85 * a, sigma=2.6, StrokeWidth=7, **stroke))


def _label(fr, line, x, y, col, t):
    """A label comes up out of a clip line under its baseline. (Not fr.text: it lies on the dish on purpose.)"""
    if t <= 0:
        return
    cv = fr.alb
    cv.save()
    cv.clipRect(skia.Rect.MakeLTRB(x - line.width, y - 2 * line.size, x + line.width, y + .3 * line.size), True)
    cv.translate(x - line.width / 2, y + (1 - t) * 28)
    cv.drawPath(line.path, stage.paint(col, min(1.0, 1.5 * t)))
    cv.restore()


def draw(fr, f, live, hold):
    fr.sprite('dish_day', CX, CY)
    fr.alb.drawPath(TICKS, stage.paint(ty.INK2, .75, Style=skia.Paint.kStroke_Style, StrokeWidth=1.7, StrokeCap=skia.Paint.kRound_Cap))
    for i, (name, angle, label, _, dy, under, _) in enumerate(THINGS):
        w, d = state(f, i)
        x, ring = _place(angle)
        y, scale = ring + dy, _scale(f, i)
        turn = 2 * math.sin(2 * math.pi * live / 80) * ease.settle(f, ARRIVE[i] + 6, 12) if name == 't_ball' else 0
        fr.sprite(name, x, y, scale, turn, 26 * w * (1 - d), ease.mix(.55, 1, w))
        if name == 't_bowl':                                  # the bowl's middle is left of the picture's anchor: the spoon lies beside it
            _steam(fr, x - 15 * scale, y - 2 * scale, live, ease.settle(f, ARRIVE[i] + 4, 14))
        ink = tuple(int(ease.mix(a, b, w * (1 - d))) for a, b in zip(ty.INK2, ty.INK))
        _label(fr, label, x, ring + under, ink, ease.approach(f, ARRIVE[i], 4))
    for line, x, y, col, t0 in WORDS:
        if f >= t0:
            fr.stamp(line, x, y, col, f - t0 + 1)


def movers(f):
    pts = []
    for line, x, y, _, t0 in WORDS:
        k = 1 + .16 * 2 ** (-max(f - t0 + 1, 0) / 2.5)
        pts.append((x + line.width * k, y))
    for i, (_, angle, _, _, dy, _, r) in enumerate(THINGS):
        x, y = _place(angle)
        pts.append((x + r * _scale(f, i), y + dy))
    return pts


def solids(f):
    out = []
    for i, (_, angle, _, _, dy, _, r) in enumerate(THINGS):
        x, y = _place(angle)
        out.append(('circle', x, y + dy, r * _scale(f, i)))
    return out
