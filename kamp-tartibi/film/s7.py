"""Slide 7: the bead is home; a second thread is drawn down from the title's thread and leaves a bead with its rule at every row."""
import math

import numpy as np
import skia

from film import s1, timeline as T
from kit import ease, stage, type as ty

BOX = (-500, 560, 2800, 1850)
TX = 225.0                                                    # the second thread
LEFT = T.X0 + T.TITLE.ink().left()                            # the rows stand under the «К»
RULES = ('Телефон шетте, хабарландырулар өшірулі', 'Тасбихатты экраннан арабша оқимыз', 'Сабақ пен оқу кезінде бәріміз бөлмедеміз',
         'Әр істің өз уақыты бар', 'Құранды дауыстап тек Құран Кәрім сағатында оқимыз')
LINES = [ty.line(t, 'sub', 56 / .62) for t in RULES]
BASES = [223 + y / .62 for y in (440, 556, 672, 788, 904)]    # rows of the resting picture (zoom .62, top of the frame at y 223)
ROWS = [y - 18 / .62 for y in BASES]                          # bead centres
RIDE = 36                                                     # the last bead rides this far above the lower end
END = ROWS[-1] + RIDE
KNOT = 24                                                     # what the end still gives when the thread is pulled taut


# the lower end comes down fast, then lets the beads off one by one, seven frames apart, and settles softly
_end = ease.pchip([(116, s1.CORD)] + [(133 + 7 * i, ROWS[i] + RIDE + 60 * (4 - i)) for i in range(4)] + [(168, END)])


def bead_y(f, i):
    """Bead i rides stacked at the lower end and is left behind, softly, at its row."""
    raw = _end(f) - RIDE - 60 * (4 - i)
    return raw if i == 4 else raw - 14 * float(np.logaddexp(0, (raw - ROWS[i]) / 14))


def _first(test):
    return next(f / 4 for f in range(116 * 4, 240 * 4) if test(f / 4))


RESTS = [_first(lambda f, i=i: ROWS[i] - bead_y(f, i) < 2.5) for i in range(5)]      # the clicks
STARTS = [f - 2 for f in RESTS]                               # each rule sets out as its bead arrives


def _line_x(f, i):
    return LEFT - LINES[i].ink().left() - 220 * (1 - ease.approach(f, STARTS[i], 5))


def _print(fr, f, i):
    """The rule is drawn out from behind its bead: it slides to the right while its print runs out of the bead."""
    line, x, y = LINES[i], _line_x(f, i), BASES[i]
    t = ease.glide(f, STARTS[i], STARTS[i] + 30, 1.3, 2.4)
    if t <= 0:
        return
    soft = 170
    upto = TX + t * (LEFT + line.ink().width() + soft - TX)
    clip = (TX, y - 100, LEFT + line.ink().width() + 60, y + 40)
    if t >= 1:
        return fr.text(line, x, y, ty.INK, clip=clip)
    cv = fr.alb
    area = skia.Rect.MakeLTRB(*clip)
    cv.saveLayer(area, None)
    fr.text(line, x, y, ty.INK, clip=clip)
    shader = skia.GradientShader.MakeLinear([(upto - soft, 0), (upto, 0)], [0xFF000000, 0])
    cv.drawRect(area, skia.Paint(Shader=shader, BlendMode=skia.BlendMode.kDstIn))
    cv.restore()


def _knot(y, grow):
    """A small tight turn of the thread round (TX, y)."""
    a = np.linspace(0, 3.4 * math.pi * grow, max(3, int(60 * grow))) - math.pi / 2
    r = np.linspace(7.5, 5.5, len(a))
    return np.stack([TX + r * np.cos(a), y + .8 * r * np.sin(a) + np.linspace(-2, 2, len(a))], 1)


def _thread(fr, f):
    grow = ease.smooth(f, 111, 118)
    if grow <= 0:
        return
    end = _end(f) + KNOT * ease.settle(f, 160, 7)
    if end > s1.CORD + 6:
        ys = np.arange(s1.CORD, end, 4.0)
        fr.thread(np.stack([np.full(len(ys) + 1, TX), np.append(ys, end)], 1))
        loose = 1 - ease.smooth(f, 144, 178)                  # the free end: a loose curl while it moves, straight when taut
        n, length = 16, (14 + 34 * loose) * ease.smooth(f, 117, 126)
        if length > 3:
            u = np.linspace(0, 1, n)
            th = math.pi / 2 + loose * (4.6 * u ** 1.6 + .25 * math.sin(f / 3.5))
            step = np.stack([np.cos(th), np.sin(th)], 1) * length / (n - 1)
            step[0] = 0
            fr.thread(np.array([TX, end + 3]) + np.cumsum(step, 0))
        fr.thread(_knot(end, 1.0))
    fr.thread(_knot(float(s1.CORD), grow))


def draw(fr, f, live, hold):
    if f <= 111:
        return
    for i in range(5):
        _print(fr, f, i)
    _thread(fr, f)
    for cv in (fr.alb, fr.shd):                               # the beads come out from behind the title's thread
        cv.save()
        cv.clipRect(skia.Rect.MakeLTRB(TX - 80, s1.CORD + 3.5, TX + 110, BOX[3]), True)
    for i in range(5):
        y = bead_y(f, i)
        if y > s1.CORD - 30:
            fr.bead(TX, y, 60, 'navy', turn=(i * 2 + 1) % len(stage.bead.TURNS))
    for cv in (fr.alb, fr.shd):
        cv.restore()


def movers(f):
    return [(TX, bead_y(f, i)) for i in range(5)] + [(_line_x(f, i) if f > STARTS[i] else LEFT, BASES[i]) for i in range(5)]


def solids(f):
    out = [('circle', TX, bead_y(f, i), 30) for i in range(5) if bead_y(f, i) > s1.CORD]
    for i, line in enumerate(LINES):
        if f > STARTS[i] + 4:
            box = line.ink().makeOffset(_line_x(f, i), BASES[i])
            out.append(('rect', box.left(), box.top(), box.right(), box.bottom()))
    return out


if __name__ == '__main__':
    print('beads at rest at f', RESTS, ' rules set out at f', STARTS)
    print('widest rule ends at screen x', max((LEFT + line.ink().width() + 21.9) * .62 for line in LINES))
