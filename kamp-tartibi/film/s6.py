"""Slide 6: the Quran in the middle of a second dish; the bead goes round in silence, and only in the marked part rings of sound go out."""
import math

import skia

from film import timeline as T
from kit import ease, stage, type as ty

OX, OY = T.ORIGIN['s6']
CX, CY = OX + 1410, OY + 505                                   # the middle of the dish
GROOVE, MARK_W = 318, 64
BOX = (OX - 100, OY - 700, OX + 2900, OY + 1700)              # wide: the rings travel far over the table
A, START = T.A['s6'], T.START['s6']
LABEL = ty.line('Құран Кәрім сағаты', 'head', 46)
RULE = [ty.line(t) for t in ('Құранды дауыстап', 'тек Құран Кәрім', 'сағатында оқимыз')]
BASES = (430, 530, 630)
LEFT = 156                                                    # the common left edge of the ink
WAVES = (130, 146, 162)                                       # the rings that bring the three lines
CALM, EVERY, SPEED, REACH = 150, 48, 9.0, 620                 # and the quiet ones that go on


def _wave(f, i):
    """Radius of ring i."""
    return 1500 * (1 - 2 ** (-max(f - WAVES[i], 0) / 19))


def _rings(fr, f, live):
    gone = 1 - ease.smooth(f, A, A + 24)                      # the bead has left: what is still running dies away
    if gone <= 0:
        return
    for i in range(3):
        r = _wave(f, i)
        if 0 < r < 1400:                                      # the last one is gone before the slide comes to rest
            fr.ripple(CX, CY, r, 76, .8 * gone * ease.smooth(r, 60, 260) * (1 - r / 1400) ** .6)
    born = live - (live - START - CALM) % EVERY                # the latest quiet ring, in frames of live
    while born >= START + CALM and (live - born) * SPEED < REACH:
        r = (live - born) * SPEED
        if f <= A or born <= START + A:
            fr.ripple(CX, CY, r, 46, .42 * gone * ease.smooth(r, 60, 230) * (1 - ease.smooth(r, 300, REACH)))
        born -= EVERY


def _tick_path():
    path = skia.Path()
    for k in range(72):
        u, v = math.sin(math.radians(k * 5)), -math.cos(math.radians(k * 5))
        path.moveTo(CX + 354 * u, CY + 354 * v)
        path.lineTo(CX + 364 * u, CY + 364 * v)
    return path


TICKS = _tick_path()


def _mark(fr):
    """The hour: the groove from 165 to 195 degrees in ink. Multiplied over the groove; its two walls are modelled like the groove's own."""
    cap = math.degrees(MARK_W / 2 / GROOVE)
    cv = fr.alb
    cv.saveLayer(skia.Rect.MakeLTRB(CX - 130, CY + 250, CX + 130, CY + 370), skia.Paint(BlendMode=skia.BlendMode.kMultiply))
    for dr, width, col, blur, mode in ((0, MARK_W, ty.INK, 0, skia.BlendMode.kSrcOver),
                                       (-27, 16, (4, 9, 28), 6, skia.BlendMode.kSrcATop),          # the wall away from the window
                                       (21, 13, (70, 92, 148), 6, skia.BlendMode.kSrcATop)):        # the wall that sees it
        r = GROOVE + dr
        p = stage.paint(col, sigma=blur, Style=skia.Paint.kStroke_Style, StrokeWidth=width, StrokeCap=skia.Paint.kRound_Cap,
                        BlendMode=mode)
        cv.drawArc(skia.Rect.MakeLTRB(CX - r, CY - r, CX + r, CY + r), 75 + cap, 30 - 2 * cap, False, p)     # skia: 0 = 3 o'clock
    cv.restore()


def _book(f, hold):
    if f < A:
        return min(max(round(f) - 86, 0), 23)                 # one picture of the book per picture of the film: its turning has its own ease
    return 22 if 96 <= hold % T.L < 108 else 23               # a page edge lifts and lies down again


def draw(fr, f, live, hold):
    fr.sprite('dish_hour', CX, CY)
    _rings(fr, f, live)
    _mark(fr)
    fr.alb.drawPath(TICKS, stage.paint(ty.INK2, .75, Style=skia.Paint.kStroke_Style, StrokeWidth=2.2, StrokeCap=skia.Paint.kRound_Cap))
    fr.sprite('quran', CX, CY, frame=_book(f, hold))
    fr.text(LABEL, CX - LABEL.width / 2, OY + 952, ty.INK)
    for i, (line, y) in enumerate(zip(RULE, BASES)):
        fr.reveal(line, OX + LEFT - line.ink().left(), OY + y, ty.INK, CX, CY, _wave(f, i))


def movers(f):
    return []                                                 # the rings are soft and wide enough without blur


def solids(f):
    return [('rect', CX - 208, CY - 142, CX + 208, CY + 156)]                # the Quran on its stand
