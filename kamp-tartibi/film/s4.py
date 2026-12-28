"""Slide 4: the room (plan 3.4). The bead comes in by the door, sits down in the free place, the door closes, all books open."""
import math
from functools import lru_cache

import cv2
import numpy as np
import skia

from film import timeline as T
from kit import ease, stage, type as ty

BOX = (6300, 1300, 8220, 2380)
OX, OY = T.ORIGIN['s4']
A = T.A['s4']
ROOM, SPEAKER, HINGE = (1380, 540), (1380, 196), (973, 752)
COLS, ROWS = (1115, 1295, 1475, 1655), (358, 518, 678)
FREE = (1475, 678)
PX = 1.5                                                      # picture px per table px in assets/
# per place, rows from the board: person, angle, offset, head's turn, delay of its book
_PLACES = (('a', 1.5, -2, 1, 0, 0), ('b', -2.0, 1, -2, 3, 1), ('c', 0.6, -1, 2, 5, 0), ('a', -1.4, 3, 0, 2, 1),
           ('c', -2.5, 2, 1, 4, 1), ('a', 0.9, -3, -1, 1, 0), ('b', 2.2, 1, 3, 0, 1), ('c', -0.7, -2, -2, 3, 0),
           ('b', -0.6, 0, -2, 5, 0), ('c', -1.8, 3, 1, 2, 1), ('b', 0.0, 0, 0, 0, 0), ('a', 2.4, -2, -1, 4, 1))
PLACES = [(COLS[i % 4] + dx, ROWS[i // 4] + dy, 'person_' + k, a, turn, i // 4, lag)
          for i, (k, a, dx, dy, turn, lag) in enumerate(_PLACES)]
HERO = 10                                                     # index of the free place
OTHERS = [p for i, p in enumerate(PLACES) if i != HERO]
TURNS_AT = ((14, 5), (52, 0), (90, 8), (128, 3), (166, 11), (204, 6))      # (phase of the loop, place): one page at a time

LINES = tuple((ty.line(t, f, s), y, col) for t, f, s, y, col in (
    ('Сабақ пен оқу', 'head', 86, 372, ty.INK), ('кезінде бәріміз', 'head', 86, 472, ty.INK),
    ('бөлмедеміз', 'head', 86, 572, ty.INK), ('Ешкім басқа жерде қалмайды', 'sub', 50, 662, ty.INK2)))


def _words():
    """(word, x, y, colour, start): a word rises once the bead is under its middle; lines 3 frames apart."""
    way = [(f / 4, T.where(T.START['s4'] + f / 4)[0] - OX) for f in range(4 * 100)]
    out = []
    for i, (ln, y, col) in enumerate(LINES):
        for x, w in ln.words:
            mid = 150 + x + w.width / 2
            out.append((w, 150 + x, y, col, next(f for f, hx in way if hx >= mid) + 3 * i))
    return out


WORDS = _words()


# ---------- the room, scaled to the table once (it is large and every sub-frame of a blur draws it)

@lru_cache(1)
def _room():
    """(picture, shadow with the floor itself already taken out), one image pixel a table px."""
    e = stage._index()['room']
    out = []
    for img in stage._sprite('room'):
        a = np.zeros((e['h'], e['w'], 4), np.uint8)
        surface = skia.Surface(a, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType)
        surface.getCanvas().drawImageRect(img, skia.Rect.MakeWH(e['w'], e['h']), stage.SAMPLING, skia.Paint(AntiAlias=True))
        del surface
        out.append(a)
    pic, shadow = out
    shadow = cv2.multiply(shadow, cv2.merge([255 - pic[..., 3]] * 4), scale=1 / 255)
    return stage._image(pic).withDefaultMipmaps(), stage._image(shadow).withDefaultMipmaps(), e['anchor']


def _floor(fr):
    pic, shadow, (ax, ay) = _room()
    x, y = ROOM[0] + OX - ax, ROOM[1] + OY - ay
    fr.shd.drawImage(shadow, x, y, stage.SAMPLING, skia.Paint(BlendMode=skia.BlendMode.kPlus))
    fr.alb.drawImage(pic, x, y, stage.SAMPLING)
    fr._note(fr.things, skia.Rect.MakeXYWH(x, y, pic.width(), pic.height()))


# ---------- the door

def door_angle(f):
    """0 = open (turned into the room), 90 = closed (in the wall), degrees clockwise."""
    if f > A:
        return 90 * (1 - ease.glide(f - A, 2, 16, 2.0, 2.4))
    return 90 * ease.glide(f, 114, 134) - 1.2 * ease.bump(f, 134, 3, 8)


def _leaf(angle, half=5.5):
    """The leaf's four corners (local px) and the way to its free end."""
    a = math.radians(angle)
    c, s = math.cos(a), math.sin(a)
    return [(HINGE[0] + u * c - v * s, HINGE[1] + u * s + v * c) for u, v in ((0, -half), (96, -half), (96, half), (0, half))]


def _door(fr, angle):
    """The leaf without its shadow picture (which would turn with it); its shade is made here and fades as it goes into the wall."""
    leaf = skia.Path()
    leaf.addPoly([skia.Point(x + OX, y + OY) for x, y in _leaf(angle)], True)
    out = ease.clip(1 - angle / 90)
    if out > 0:
        fr.shadow(leaf, 45, out, out)
    e, img = stage._index()['door'], stage._sprite('door')[0]
    (ax, ay), w, h = e['anchor'], e['w'], e['h']
    for cv, p in ((fr.shd, skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kDstOut)), (fr.alb, skia.Paint(AntiAlias=True))):
        cv.save()
        cv.translate(HINGE[0] + OX, HINGE[1] + OY)
        cv.rotate(angle)
        cv.drawImageRect(img, skia.Rect.MakeXYWH(-ax, -ay, w, h), stage.SAMPLING, p)
        cv.restore()


# ---------- the shoulders under the hero's head

@lru_cache(1)
def _body():
    """person_b without its cushion (and its outline), cut out with a hand-drawn outline in picture px."""
    a = cv2.imread(str(stage.ASSETS / 'person_b.png'), cv2.IMREAD_UNCHANGED)
    outline = np.array([(48, 82), (52, 73), (65, 68), (90, 62), (120, 57), (170, 53), (190, 54), (203, 58), (204, 67), (228, 66), (236, 70),
                        (242, 80), (242, 92), (232, 112), (228, 122), (236, 131), (234, 143), (225, 158), (215, 175), (205, 181), (190,189),
                        (170, 192), (140, 193), (110, 194), (95, 188), (78, 183), (66, 170), (56, 155), (55, 142), (58, 130), (62, 118),
                        (55, 105), (48, 95)])
    m = np.zeros(a.shape[:2], np.uint8)
    cv2.fillPoly(m, [outline * 8], 255, cv2.LINE_AA, 3)
    al = cv2.multiply(cv2.GaussianBlur(m, (0, 0), .7), a[..., 3], scale=1 / 255)
    rgb = cv2.multiply(a[..., :3], cv2.merge([al] * 3), scale=1 / 255)
    im = cv2.cvtColor(np.dstack([rgb, al]), cv2.COLOR_BGRA2RGBA)
    path = skia.Path()
    path.addPoly([skia.Point(float(x), float(y)) for x, y in outline], True)
    return stage._image(im).withDefaultMipmaps(), path


def _sit(fr, f, breath):
    """The shoulders grow out under the bead (f 102) and sink back when it gets up (slide 5, f 0..10)."""
    gone = ease.smooth(f, A, A + 10)
    k = ease.settle(f, 102, 5) * (1 - gone)
    alpha = ease.smooth(f, 102, 107) * (1 - ease.smooth(f, A + 5, A + 10))
    if alpha <= 0:
        return
    x, y, name, angle = PLACES[HERO][:4]
    x, y = x + OX, y + OY
    whole = ease.smooth(f, 112, 122) * (1 - ease.smooth(f, A, A + 4))     # the picture with the shade it throws on the cushion
    if whole > 0:
        fr.sprite(name, x, y, breath, angle, alpha=whole)
    if whole >= 1:
        return
    img, path = _body()
    ax, ay = stage._index()[name]['anchor']
    s = (.55 + .45 * k) * breath
    shade = stage.shade(sun=90 * alpha * (1 - whole), contact=110 * alpha * (1 - whole), sigma=9)
    rub = skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kDstOut, Alphaf=alpha)
    for cv, p, dx in ((fr.shd, shade, 5), (fr.shd, rub, 0), (fr.alb, skia.Paint(AntiAlias=True, Alphaf=alpha), 0)):
        cv.save()
        cv.translate(x + dx, y + 1.4 * dx)
        cv.rotate(angle)
        cv.scale(s / PX, s / PX)
        cv.translate(-ax * PX, -ay * PX)
        if dx:
            cv.drawPath(path, p)
        else:
            cv.drawImage(img, 0, 0, stage.SAMPLING, p)
        cv.restore()


# ---------- books

def _opened(f, row, lag):
    """Frame 0..7 of bookp: the rows open one after the other, from the board to the back, 1.25 frames a picture."""
    return int(ease.clip((f - 136 - 11 * row - lag) / 1.25, 0, 7))


def _page(f, live, i):
    """Frame of pageturn for place i, or None while nothing turns."""
    if f < 172:
        return None
    for at, who in TURNS_AT:
        t = live % T.L - at
        if who == i and 0 <= t < 18:
            return min(7, int(ease.smooth(t, 0, 17) * 7 + .5))
    return None


def draw(fr, f, live, hold):
    _floor(fr)
    _door(fr, door_angle(f))
    hx, hy = PLACES[HERO][:2]
    fr.sprite('cushion', hx + OX, hy + OY, angle=-4.0)
    for i, (x, y, name, angle, turn, row, lag) in enumerate(PLACES):
        breath = 1 + .006 * math.sin(2 * math.pi * (live / 80 + i * .37))
        if i == HERO:
            _sit(fr, f, breath)
        else:
            fr.sprite(name, x + OX, y + OY, breath, angle)
        leaf = _page(f, live, i)
        a = math.radians(angle)
        bx, by = x + OX + 62 * math.sin(a), y + OY - 62 * math.cos(a)
        if leaf is None:
            fr.sprite('bookp', bx, by, angle=angle, frame=_opened(f, row, lag))
        else:
            fr.sprite('pageturn', bx, by, angle=angle, frame=leaf)
        if i != HERO:
            fr.bead(x + OX, y + OY, 60, 'navy', turn=turn, h=8)
    x, y = SPEAKER[0] + OX, SPEAKER[1] + OY
    fr.sprite('speaker', x, y, 1 + .006 * math.sin(2 * math.pi * live / 80))
    fr.bead(x, y, 60, 'navy', turn=2, h=8)
    for word, wx, wy, col, t0 in WORDS:
        fr.rise(word, wx + OX, wy + OY, col, ease.approach(f, t0, 4.5))


def movers(f):
    pts = [(x + OX, y + OY) for x, y in _leaf(door_angle(f))[1:3]]
    pts += [(wx + OX, wy + OY + 46 * (1 - ease.approach(f, t0, 4.5))) for _, wx, wy, _, t0 in WORDS]
    s = 120 * ease.settle(f, 102, 5) * (1 - ease.smooth(f, A, A + 10))
    for x, y, *_, row, lag in PLACES:                      # the covers on their way over
        u = ease.clip((f - 136 - 11 * row - lag) / 10)
        pts.append((x + OX - 36 * math.cos(math.pi * u), y + OY - 62))
    return pts + [(FREE[0] + OX - s, FREE[1] + OY + s / 2)]


def _rect(x0, y0, x1, y1):
    return 'rect', x0 + OX, y0 + OY, x1 + OX, y1 + OY


def solids(f):
    walls = [_rect(960, 120, 1800, 146), _rect(960, 934, 1800, 960), _rect(1774, 120, 1800, 960),
             _rect(960, 120, 986, 752), _rect(960, 848, 986, 960)]
    rack, shelf = _rect(986, 378, 1030, 730), _rect(1738, 285, 1774, 685)
    a = math.radians(door_angle(f))
    leaf = 'poly', [(HINGE[0] + OX, HINGE[1] + OY), (HINGE[0] + OX + 96 * math.cos(a), HINGE[1] + OY + 96 * math.sin(a))], 11
    people = [('circle', x + OX, y + OY, 58) for x, y, *_ in OTHERS]
    return walls + [rack, shelf, leaf] + people + [('circle', SPEAKER[0] + OX, SPEAKER[1] + OY, 58)]
