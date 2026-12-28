"""Slide 2: the phone (plan 3.2). Messages fall into it, it buzzes, the switch goes off, the dark phone slides into the row of phones."""
import math
from functools import lru_cache

import numpy as np
import skia

from film import timeline as T
from kit import ease, stage, type as ty

BOX = (4200, 0, 6120, 1080)
OX, OY = T.ORIGIN['s2']
PW, PH, K = 450, 925, .4                                      # the phone in its own units; world px per unit
CARDS = ((54, 'chat', 'Топ чаты', 'Кім ойнайды?'), (78, 'play', 'Видео', 'Жаңа ролик шықты'),
         (94, 'game', 'Ойын', 'Досың шақырады'), (106, 'bag', 'Дүкен', 'Жеңілдік басталды'),
         (115, 'page', 'Жаңалық', 'Бүгінгі басты оқиға'), (122, 'chat', 'Топ чаты', 'Тағы {} хабарлама'))
CW, CH, PITCH, TOP, CTOP = 392, 104, 114, 66, 752
CX = (PW - CW) / 2
CELL = max(ty.line(d, 'sub', 30).width for d in '0123456789')
BUZZ = [c[0] + 2 for c in CARDS] + [130]
PLACES = (1095, 1296, 1497, 1698)
OTHERS = ((1296, 543, -1.1, (92, 97, 108), 64), (1497, 537, .8, (208, 215, 229), 76), (1698, 541, -.5, (48, 80, 134), 58))
OURS = (36, 43, 60)
MAT = (967, 315, 1826, 765)
TEXT = ((ty.line('Телефонды'), 433, ty.INK), (ty.line('шетке қоямыз'), 533, ty.INK),
        (ty.line('Хабарландырулар', 'sub', 50), 628, ty.INK2), (ty.line('өшірулі тұрады', 'sub', 50), 690, ty.INK2))


def _rr(x, y, w, h, r):
    p = skia.Path()
    p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), r, r))
    return p


def _stroke(col, width, a=1.0, sigma=0, **k):
    return stage.paint(col, a, sigma, Style=skia.Paint.kStroke_Style, StrokeWidth=width, StrokeCap=skia.Paint.kRound_Cap,
                       StrokeJoin=skia.Paint.kRound_Join, **k)


def _grad(p0, p1, colours, stops=None):
    return skia.GradientShader.MakeLinear([p0, p1], [skia.Color(*c) for c in colours], stops)


def _write(cv, line, x, y, col, a=1.0):
    cv.save()
    cv.translate(x, y)
    cv.drawPath(line.path, stage.paint(col, a))
    cv.restore()


# ---------- the interface

def _sign(cv, kind):
    """A simple sign in the 60 unit tile."""
    ink, pale = (76, 99, 145), (222, 229, 242)
    cv.drawPath(_rr(0, 0, 60, 60, 17), stage.paint(pale))
    fill, line = stage.paint(ink), _stroke(ink, 3.6)
    if kind == 'chat':
        cv.drawPath(_rr(12, 13, 27, 21, 9), line)
        cv.drawPath(_rr(22, 25, 28, 21, 9), stage.paint(pale))
        cv.drawPath(_rr(22, 25, 28, 21, 9), fill)
        tail = skia.Path()
        tail.addPoly([(38, 43), (47, 52), (46, 40)], True)
        cv.drawPath(tail, fill)
    elif kind == 'play':
        tri = skia.Path()
        tri.addPoly([(23, 17), (44, 30), (23, 43)], True)
        cv.drawPath(tri, fill)
        cv.drawPath(tri, _stroke(ink, 5))
    elif kind == 'game':
        pad = skia.Path()
        pad.moveTo(19, 20)
        pad.lineTo(41, 20)
        pad.cubicTo(52, 20, 56, 46, 48, 44)
        pad.lineTo(40, 36)
        pad.lineTo(20, 36)
        pad.lineTo(12, 44)
        pad.cubicTo(4, 46, 8, 20, 19, 20)
        cv.drawPath(pad, fill)
        cv.drawLine(18, 28, 26, 28, _stroke(pale, 3))
        cv.drawLine(22, 24, 22, 32, _stroke(pale, 3))
        cv.drawCircle(38, 26, 2.4, stage.paint(pale))
        cv.drawCircle(43, 31, 2.4, stage.paint(pale))
    elif kind == 'bag':
        cv.drawPath(_rr(15, 23, 30, 27, 5), fill)
        handle = skia.Path()
        handle.moveTo(23, 29)
        handle.lineTo(23, 19)
        handle.cubicTo(23, 9, 37, 9, 37, 19)
        handle.lineTo(37, 29)
        cv.drawPath(handle, line)
    else:
        sheet = skia.Path()
        sheet.addPoly([(16, 11), (36, 11), (45, 20), (45, 49), (16, 49)], True)
        cv.drawPath(sheet, line)
        for y, w in ((25, 14), (33, 17), (41, 12)):
            cv.drawLine(23, y, 23 + w, y, _stroke(ink, 3))


@lru_cache(64)
def _card(i, number):
    """One message card as a picture, its top left at (0, 0)."""
    _, kind, title, text = CARDS[i]
    rec = skia.PictureRecorder()
    cv = rec.beginRecording(skia.Rect.MakeLTRB(-40, -40, CW + 40, CH + 60))
    cv.drawPath(_rr(2, 7, CW - 4, CH - 2, 26), stage.paint((6, 14, 40), .28, 9))
    cv.drawPath(_rr(0, 0, CW, CH, 26), stage.paint((253, 254, 255)))
    cv.save()
    cv.translate(16, 22)
    _sign(cv, kind)
    cv.restore()
    _write(cv, ty.line(title, 'head', 32), 92, 45, ty.INK)
    before, mark, after = text.partition('{}')
    x = 92
    _write(cv, ty.line(before, 'sub', 30), x, 84, ty.INK2)
    if mark:                                                  # every digit in a cell of the same width: the word after it stands still
        x += ty.line(before, 'sub', 30).width
        for d in str(number):
            digit = ty.line(d, 'sub', 30)
            _write(cv, digit, x + (CELL - digit.width) / 2, 84, ty.INK2)
            x += CELL
        _write(cv, ty.line(after, 'sub', 30), x, 84, ty.INK2)
    return rec.finishRecordingAsPicture()


def _stack(f):
    """(index, top, scale, alpha) of the message cards that can be seen; the oldest first."""
    s = [ease.settle(f, c[0], 3.5) for c in CARDS]
    out = []
    for i in range(len(CARDS)):
        x = ease.clip((f - 176 - 2 * i) / 8)                  # they leave from the lowest (oldest) to the highest
        if f <= CARDS[i][0] or x >= 1:
            continue
        y = TOP + PITCH * sum(s[i + 1:]) - 150 * (1 - s[i]) - 70 * x * x
        out.append((i, y, 1 + .035 * (1 - s[i]), 1 - x * x))
    return out


def _switch(f):
    """(rise of the control card 0..1, knob 0 = on .. 1 = off)."""
    return ease.settle(f, 146, 4), ease.glide(f, 171, 183, 2.0, 2.4)


def _controls(cv, f):
    up, knob = _switch(f)
    if up <= 0:
        return
    y = CTOP + 185 * (1 - up)
    cv.drawPath(_rr(CX + 2, y + 6, CW - 4, 150, 30), stage.paint((6, 14, 40), .34, 11))
    cv.drawPath(_rr(CX, y, CW, 150, 30), stage.paint((253, 254, 255)))
    _write(cv, ty.line('Хабарландырулар', 'head', 30), CX + 24, y + 52, ty.INK)
    _write(cv, ty.line('қосулы' if knob < .5 else 'өшірулі', 'sub', 30), CX + 24, y + 112, ty.INK2)
    sx, sy = CX + CW - 24 - 92, y + 76
    track = [ease.mix(a, b, knob) for a, b in zip(ty.INK, (195, 204, 218))]
    cv.drawPath(_rr(sx, sy, 92, 54, 27), stage.paint([int(v) for v in track]))
    kx, ky = sx + 92 - 27 - 38 * knob, sy + 27
    press = ease.bump(f, 165, 3, 5)
    cv.drawCircle(kx, ky + 3, 22, stage.paint((6, 14, 40), .3, 4))
    cv.drawCircle(kx, ky, 22 - 1.5 * press, stage.paint((255, 255, 255)))
    a = ease.smooth(f, 160, 166) * (1 - ease.smooth(f, 170, 178))
    if a > 0:
        r = 42 * (1.3 - .3 * ease.smooth(f, 160, 166) - .14 * ease.bump(f, 164, 3, 6))
        mx, my = sx + 66, ky + 2 + 26 * (1 - ease.smooth(f, 159, 166))
        cv.drawCircle(mx, my, r, stage.paint(ty.INK, .22 * a, 2.5))
        cv.drawCircle(mx, my, r - 1, _stroke((255, 255, 255), 2, .5 * a))


def _screen(cv, f, live):
    """Everything on the glass, in units."""
    off = ease.clip((f - 200) / 10)
    off = 1 - (1 - off) ** 2.4
    glass = _rr(12.5, 12.5, PW - 25, PH - 25, 55)
    cv.save()
    cv.clipPath(glass, True)
    if off < 1:
        cv.drawPaint(stage.paint((39, 64, 111)))
        cv.drawPaint(skia.Paint(Shader=_grad((0, 0), (PW, PH), ((255, 255, 255, 16), (255, 255, 255, 0), (0, 0, 20, 34)))))
        white = (232, 238, 250)
        for j in range(4):
            cv.drawPath(_rr(338 + 9 * j, 46 - 5 * (j + 1), 6, 5 * (j + 1), 2), stage.paint(white))
        cv.drawPath(_rr(382, 28, 30, 17, 5), _stroke(white, 2.4))
        cv.drawPath(_rr(386, 32, 19, 9, 2), stage.paint(white))
        cv.drawPath(_rr(414.5, 33, 3, 7, 1.5), stage.paint(white))
        count = int(round(ease.mix(24, 57, ease.smooth(round(f), 128, 142))))         # one number for the whole exposure
        for i, y, k, alpha in _stack(f):
            cv.save()
            cv.translate(CX + CW / 2, y + CH / 2)
            cv.scale(k, k)
            cv.translate(-CW / 2, -CH / 2)
            if alpha < 1:
                cv.saveLayerAlpha(skia.Rect.MakeLTRB(-40, -40, CW + 40, CH + 60), int(255 * alpha + .5))
            cv.drawPicture(_card(i, count if i == len(CARDS) - 1 else 0))
            if alpha < 1:
                cv.restore()
            cv.restore()
        _controls(cv, f)
        if off > 0:
            cv.drawPaint(stage.paint((11, 16, 30), off))
    else:
        cv.drawPaint(stage.paint((11, 16, 30)))
    sign = ease.smooth(f, 204, 214)
    if sign > 0:
        _bell(cv, sign)
    cv.restore()
    if off > 0:
        _reflections(cv, live, off, 0)
    cv.drawCircle(PW / 2, 38, 9, stage.paint((5, 8, 16)))
    cv.drawCircle(PW / 2, 38, 9, _stroke((58, 70, 100), 1.4, .7))
    cv.drawCircle(PW / 2 - 3, 35.5, 2, stage.paint((120, 140, 190), .5))


def _bell(cv, a):
    """52 units: a bell with a line through it."""
    col, dark = (96, 112, 146), (11, 16, 30)
    cv.save()
    cv.translate(PW / 2, PH / 2)
    p = skia.Path()
    p.moveTo(-21, 13)
    p.cubicTo(-13, 8, -17, -20, 0, -20)
    p.cubicTo(17, -20, 13, 8, 21, 13)
    p.close()
    cv.drawPath(p, _stroke(col, 4, a))
    cv.drawLine(0, -20, 0, -25, _stroke(col, 4.5, a))
    cv.drawArc(skia.Rect.MakeLTRB(-7, 11, 7, 24), 20, 140, False, _stroke(col, 4, a))
    cv.drawLine(-20, -23, 22, 21, _stroke(dark, 11, a))
    cv.drawLine(-22, -23, 20, 23, _stroke(col, 4, a))
    cv.restore()


def _reflections(cv, live, a, seed):
    """Falling snow and a broad diagonal sheen in a dark glass; exact period 240."""
    t = (live % 240) / 240
    cv.save()
    cv.clipPath(_rr(8, 8, PW - 16, PH - 16, 60), True)
    mid = 330 + 90 * seed % 260 + 40 * math.sin(2 * math.pi * (t + .23 * seed))
    d = np.array((.87, .49))
    c = np.array((PW / 2, mid))
    cv.drawPaint(skia.Paint(Shader=_grad(tuple(c - 210 * d), tuple(c + 210 * d),
                                         [(190, 210, 255, int(v * a)) for v in (0, 6, 15, 18, 7, 0)], [0, .2, .4, .52, .72, 1])))
    g = np.random.default_rng(11 + seed)
    for x, y, r, al, ph in g.random((8, 5)):
        px, py = 30 + x * (PW - 60) + 12 * math.sin(2 * math.pi * (t + ph)), (y + t) % 1 * (PH + 60) - 30
        cv.drawCircle(px, py, 4 + 9 * r, stage.paint((206, 222, 255), (.07 + .10 * al) * a, 1.5 + 4 * r))
    cv.restore()


# ---------- the phones and the mat

def _to_world(cx, cy, angle=0.0):
    m = skia.Matrix()
    m.setTranslate(cx, cy)
    m.preRotate(angle)
    m.preScale(K, K)
    m.preTranslate(-PW / 2, -PH / 2)
    return m


def _body(cv, frame, r):
    metal = skia.Paint(AntiAlias=True)
    lift = [min(255, int(v * 1.25 + 14)) for v in frame]
    for y, h in ((205, 62), (290, 112)):                      # side keys
        cv.drawPath(_rr(PW - 6, y, 10, h, 4), stage.paint([int(v * .9) for v in frame]))
    outer = _rr(0, 0, PW, PH, r)
    metal.setShader(_grad((0, 0), (PW, PH), ([*lift, 255], [*frame, 255], [int(v * .7) for v in frame] + [255]), [0, .45, 1]))
    cv.drawPath(outer, metal)
    edge = _stroke((0, 0, 0), 3.6)                            # the edge that catches the window on the upper left
    edge.setShader(_grad((0, 0), (PW * .8, PH * .8), ((232, 240, 255, 255), (178, 192, 222, 170), (120, 134, 166, 40),
                                                      (6, 8, 16, 150)), [0, .3, .65, 1]))
    cv.drawPath(_rr(2.2, 2.2, PW - 4.4, PH - 4.4, r - 2), edge)
    cv.drawPath(_rr(8, 8, PW - 16, PH - 16, r - 7), stage.paint((8, 11, 20)))
    cv.drawPath(_rr(8, 8, PW - 16, PH - 16, r - 7), _stroke((96, 108, 140), 1.3, .55))


def _phone(fr, m, frame, r):
    """Shadow and body; returns the canvas in the phone's units (save() done)."""
    path = _rr(0, 0, PW, PH, r)
    path.transform(m)
    fr.shadow(path, 11)
    fr.rub(path)
    cv = fr.alb
    cv.save()
    cv.concat(m)
    _body(cv, frame, r)
    fr._note(fr.things, path.getBounds())
    return cv


def _mat(fr):
    l, t, r, b = MAT
    fr.slab(_rr(OX + l, OY + t, r - l, b - t, 34), (214, 222, 234), (236, 241, 249), (184, 194, 213), h=5, edge=1.8)
    fr.things.pop()                                           # the phones lie on it
    for dy, col in ((1.2, (244, 247, 252)), (0, (160, 173, 200))):        # the stitched line and its light edge
        p = _stroke(col, 1.6)
        p.setPathEffect(skia.DashPathEffect.Make([7, 7], 0))
        fr.alb.drawPath(_rr(OX + l + 15, OY + t + 15 + dy, r - l - 30, b - t - 30, 21), p)


def _buzz(f):
    """(sideways world px, degrees)."""
    for t in BUZZ:
        u = f - t
        if 0 < u < 8:
            e = (1 - u / 8) ** 1.5
            return 1.3 * e * math.sin(2 * math.pi * u / 2.7), .25 * e * math.sin(2 * math.pi * u / 2.7 + 1.1)
    return 0.0, 0.0


def _ours(f):
    """Centre (world) and angle of our phone."""
    t = ease.glide(f, 206, 264, 2.0, 3.2)
    dx, a = _buzz(f)
    return OX + ease.mix(240, PLACES[0], t) + dx, OY + 540, a - .7 * math.sin(math.pi * t) ** 2


def draw(fr, f, live, hold):
    cx, cy, a = _ours(f)
    if f > 206:
        left = cx - PW * K / 2
        for line, base, col in TEXT:
            fr.text(line, OX + 150, OY + base, col, clip=(OX, OY, left, OY + 1080))
    _mat(fr)
    for i, (x, y, angle, frame, r) in enumerate(OTHERS):
        cv = _phone(fr, _to_world(OX + x, OY + y, angle), frame, r)
        cv.drawPath(_rr(12.5, 12.5, PW - 25, PH - 25, r - 12), stage.paint((11, 16, 30)))
        _bell(cv, 1.0)
        _reflections(cv, live, 1.0, i + 1)
        cv.drawCircle((PW / 2, 52, PW / 2)[i], (36, 36, 34)[i], (9, 8, 10)[i], stage.paint((5, 8, 16)))
        cv.restore()
    cv = _phone(fr, _to_world(cx, cy, a), OURS, 67.5)
    _screen(cv, f, live)
    cv.restore()


def movers(f):
    cx, cy, a = _ours(f)
    m = _to_world(cx, cy, a)
    pts = [(0, 0), (PW, 0), (0, PH), (PW, PH)]
    at = {i: y for i, y, _, _ in _stack(f)}
    pts += [(CX, max(at.get(i, -CH), -CH)) for i in range(len(CARDS))]
    up, knob = _switch(f)
    pts += [(CX, CTOP + 185 * (1 - up)), (340 - 38 * knob, CTOP + 100)]
    return [(q.x(), q.y()) for q in m.mapPoints([skia.Point(*p) for p in pts])]


def solids(f):
    cx, cy, _ = _ours(f)
    w, h = PW * K / 2, PH * K / 2
    return [('rect', x - w, y - h, x + w, y + h) for x, y in [(cx, cy)] + [(OX + o[0], OY + o[1]) for o in OTHERS]]
