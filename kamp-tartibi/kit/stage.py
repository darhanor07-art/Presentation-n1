"""One picture: two skia layers under the same camera, both drawn in WORLD px.

alb: the colours of things in full light (cleared to TABLE). shd: light taken away, R = sun shadow, G = contact shadow, B = warm spot.
A thing = shadow into shd, its shape rubbed out of shd, its colours into alb. Later things throw their shadow on earlier ones.

fr.shadow(path, h, strength=1, contact=1) · fr.rub(path) · fr.slab(path, col, hi, lo, h, edge) · fr.thread(pts, width)
fr.bead(x, y, d, kind, R=None, h=0, turn=0) · fr.sprite(name, x, y, scale, angle, lift, alpha, frame) · fr.ripple(cx, cy, r, w, amp)
fr.text(line, x, y, col, clip=None, alpha=1)     x, y = left end of the baseline; clip = (l, t, r, b) in world px
fr.rise(line, x, y, col, t)                      t 0..1: the line comes up 46 px out of a clip line under its baseline
fr.wipe(line, x, y, col, upto, soft=14)          printed only left of world x = upto, soft edge
fr.stamp(line, x, y, col, t)                     t = frames since the stamp: scale 1.16 -> 1 from its left end, alpha in 3 frames
fr.reveal(line, x, y, col, cx, cy, r, soft=40)   printed only within r of (cx, cy)
fr.alb / fr.shd are the skia canvases for anything else (paint() and shade() make the paints).
"""
import json
import math
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import skia

from . import bead, ease

W, H = 1920, 1080
TABLE = (246, 248, 251)
ASSETS = Path(__file__).resolve().parent.parent / 'assets'
AMB = np.array([.875, .905, .950]) ** 2.2
_t = np.arange(256) / 255
G_LUT = (np.stack([(AMB[i] + (1 - AMB[i]) * _t) ** (1 / 2.2) for i in range(3)], 1)[:, None] * 255 + .5).astype(np.uint8)
SUN_LUT = (255 * (1 - .97 * _t) + .5).astype(np.uint8)
CON_LUT = (255 * (1 - .17 * _t) + .5).astype(np.uint8)
WARM = np.array([.07, -.02, -.20], np.float32)
SAMPLING = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)
LINEAR = skia.SamplingOptions(skia.FilterMode.kLinear)


@lru_cache(512)
def blur(sigma):
    return skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, max(sigma, .05))


def paint(col, a=1.0, sigma=0, **k):
    p = skia.Paint(AntiAlias=True, Color=skia.Color(*col, int(255 * ease.clip(a) + .5)), **k)
    if sigma:
        p.setMaskFilter(blur(sigma))
    return p


def shade(sun=0, contact=0, warm=0, a=255, sigma=0, **k):
    """Paint for the shadow layer (adds up)."""
    return paint((int(sun), int(contact), int(warm)), a / 255, sigma, BlendMode=skia.BlendMode.kPlus, **k)


def _moved(path, dx, dy):
    p = skia.Path(path)
    p.offset(dx, dy)
    return p


def _image(rgba):
    """rgba is premultiplied (skia would else take it for straight alpha and darken every soft edge)."""
    return skia.Image.fromarray(rgba, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType, copy=True)


@lru_cache(None)
def _index():
    return json.loads((ASSETS / 'index.json').read_text())


@lru_cache(256)
def _sprite(name):
    """(colour, shadow) images, premultiplied, with mipmaps; shadow is None if the thing throws none."""
    a = cv2.cvtColor(cv2.imread(str(ASSETS / f'{name}.png'), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA)
    a[..., :3] = cv2.multiply(a[..., :3], cv2.merge([a[..., 3]] * 3), scale=1 / 255)
    s, path = None, ASSETS / f'{name}_s.png'
    if path.exists():
        r, g = cv2.split(cv2.cvtColor(cv2.imread(str(path)), cv2.COLOR_BGR2RGB))[:2]
        s = _image(cv2.merge([r, g, np.zeros_like(r), np.maximum(r, g)])).withDefaultMipmaps()
    return _image(a).withDefaultMipmaps(), s


class Frame:
    def __init__(self):
        self.a = np.zeros((H, W, 4), np.uint8)
        self.s = np.zeros((H, W, 4), np.uint8)
        kind = dict(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType)
        self._surf = skia.Surface(self.a, **kind), skia.Surface(self.s, **kind)
        self.alb, self.shd = [s.getCanvas() for s in self._surf]
        self.begin((960, 540, 1.0))

    def begin(self, cam):
        self.cam = cx, cy, z = cam
        self.z = z
        self.texts, self.things = [], []          # screen rects of what was drawn, for checks.py
        for cv, col in ((self.alb, skia.Color(*TABLE)), (self.shd, 0)):
            cv.restoreToCount(1)
            cv.resetMatrix()
            cv.clear(col)
            cv.translate(W / 2, H / 2)
            cv.scale(z, z)
            cv.translate(-cx, -cy)

    def screen(self, x, y):
        cx, cy, z = self.cam
        return (x - cx) * z + W / 2, (y - cy) * z + H / 2

    def _note(self, into, rect):
        (l, t), (r, b) = self.screen(rect.left(), rect.top()), self.screen(rect.right(), rect.bottom())
        into.append((l, t, r, b))

    # ---------- solids

    def shadow(self, path, h, strength=1.0, contact=1.0):
        s = self.shd
        for k, (f, b) in enumerate(((.25, 1.2), (.6, 3.0), (1.0, 5.5))):     # sun: softer with height, three copies along the light
            s.drawPath(_moved(path, .62 * h * f, .66 * h * f), shade(255 * strength, a=255 * (.62 if k < 2 else .75), sigma=b + h * .1 * f))
        p = _moved(path, 1.5, 2)
        s.drawPath(p, shade(contact=255 * contact, a=150, sigma=7))
        s.drawPath(p, shade(contact=255 * contact, a=110, sigma=18))

    def rub(self, path, alpha=1.0):
        self.shd.drawPath(path, paint((0, 0, 0), alpha, BlendMode=skia.BlendMode.kDstOut))

    def slab(self, path, col, hi, lo, h=17, edge=2.2, strength=1.0):
        """A flat solid of height h: shadow, fill, bevel lit from the upper left."""
        self.shadow(path, h, strength)
        self.rub(path)
        cv = self.alb
        cv.drawPath(path, paint(col))
        cv.save()
        cv.clipPath(path, True)
        for d, c, b in ((edge, hi, .7), (-edge, lo, .8)):
            cv.drawPath(skia.Op(path, _moved(path, d, d), skia.kDifference_PathOp), paint(c, sigma=b))
        cv.restore()
        self._note(self.things, path.getBounds())

    def thread(self, pts, width=6.5):
        """The navy thread along pts (N, 2), about 4 px apart: shadow, colour, a light line, the twist."""
        path = skia.Path()
        path.addPoly([skia.Point(float(x), float(y)) for x, y in pts], False)
        stroke = dict(Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap)
        self.shd.drawPath(_moved(path, 4, 5), shade(200, a=200, sigma=2.4, StrokeWidth=width + .5, **stroke))
        self.shd.drawPath(path, paint((0, 0, 0), BlendMode=skia.BlendMode.kDstOut, StrokeWidth=width, **stroke))
        k = width / 6.5
        self.alb.drawPath(path, paint((52, 68, 104), StrokeWidth=width, **stroke))
        self.alb.drawPath(_moved(path, 0, -1.4 * k), paint((120, 138, 176), StrokeWidth=1.6 * k, **stroke))
        d = np.hypot(*np.diff(pts, axis=0).T)
        s = np.concatenate([[0], np.cumsum(d)])
        at = np.arange(4, s[-1] - 4, 9 * k)
        p = np.stack([np.interp(at, s, pts[:, 0]), np.interp(at, s, pts[:, 1])], 1)
        t = np.stack([np.interp(at + 2, s, pts[:, 0]), np.interp(at + 2, s, pts[:, 1])], 1) - p
        t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
        v = (t * 1.7 + np.stack([-t[:, 1], t[:, 0]], 1) * 2.4) * k
        marks = skia.Path()
        for (x, y), (a, b) in zip(p.tolist(), v.tolist()):
            marks.moveTo(x - a, y - b)
            marks.lineTo(x + a, y + b)
        self.alb.drawPath(marks, paint((106, 124, 164), .75, StrokeWidth=1.3 * k, **stroke))

    def bead(self, x, y, d, kind, R=None, h=0, turn=0):
        r = d / 2
        sx, sy = .62 * h, .66 * h

        def spot(dx, dy, rx, ry, p):
            self.shd.drawOval(skia.Rect.MakeXYWH(x + dx - rx, y + dy - ry, 2 * rx, 2 * ry), p)
        spot(sx + .38 * r, sy + .42 * r, .8 * r, .8 * r, shade(235, a=235, sigma=r * .13 + h * .06))
        spot(sx + .945 * r, sy + 1.005 * r, .725 * r, .725 * r, shade(200, a=200, sigma=r * .22 + h * .1))
        fade = 1 / (1 + h / 12)
        spot(2, 3, .8 * r, .8 * r, shade(contact=210 * fade, a=210, sigma=r * .2 + h * .15))
        if kind == 'amber':
            spot(sx + 1.05 * r, sy + 1.06 * r, .46 * r, .42 * r, shade(warm=255, sigma=r * .22))
        px = max(2, int(math.ceil(d * self.z - .01)))
        im = _image(bead.resting(px, kind, turn) if R is None else bead.ball(px, kind, R))
        at = skia.Rect.MakeXYWH(x - r, y - r, d, d)
        self.shd.drawImageRect(im, at, LINEAR, skia.Paint(BlendMode=skia.BlendMode.kDstOut))       # rubbed out up to its very rim
        self.alb.drawImageRect(im, at, LINEAR)
        self._note(self.things, skia.Rect.MakeXYWH(x - r, y - r, d, d))

    def sprite(self, name, x, y, scale=1.0, angle=0.0, lift=0.0, alpha=1.0, frame=0):
        """A rendered thing from assets/: its anchor lies at (x, y); angle in degrees, clockwise."""
        e = _index()[name]
        img, shadow = _sprite(f'{name}_{int(frame):02d}' if 'frames' in e else name)
        ax, ay = e['anchor']
        dst = skia.Rect.MakeXYWH(-ax * scale, -ay * scale, e['w'] * scale, e['h'] * scale)

        def put(cv, image, at, p):
            cv.save()
            cv.translate(*at)
            cv.rotate(angle)
            cv.drawImageRect(image, dst, SAMPLING, p)
            cv.restore()
        if shadow is not None:
            p = skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kPlus, Alphaf=alpha)
            if lift:
                p.setColorFilter(skia.ColorFilters.Matrix([1, 0, 0, 0, 0, 0, 1 / (1 + lift / 10), 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]))
                p.setImageFilter(skia.ImageFilters.Blur(.12 * lift, .12 * lift))
            put(self.shd, shadow, (x + .62 * lift, y + .66 * lift), p)
        put(self.shd, img, (x, y), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kDstOut, Alphaf=alpha))
        put(self.alb, img, (x, y), skia.Paint(AntiAlias=True, Alphaf=alpha))
        m = skia.Matrix()
        m.setRotate(angle)
        self._note(self.things, m.mapRect(dst).makeOffset(x, y))

    def ripple(self, cx, cy, r, w=26, amp=1.0):
        """A ring of sound: light inside, blue-grey outside, like a ripple in milk."""
        if amp <= .004 or r <= 1:
            return
        for dr, col, a in ((-.22, (255, 255, 255), 1.0), (.22, (146, 165, 202), .55)):
            self.alb.drawCircle(cx, cy, max(r + dr * w, 0), paint(col, a * amp, sigma=w * .2, Style=skia.Paint.kStroke_Style,
                                                                  StrokeWidth=w * .45))

    # ---------- printed text (no shadow)

    def text(self, line, x, y, col, clip=None, alpha=1.0):
        if alpha <= .004:
            return
        cv = self.alb
        cv.save()
        if clip is not None:
            cv.clipRect(skia.Rect.MakeLTRB(*clip), True)
        cv.translate(x, y)
        cv.drawPath(line.path, paint(col, alpha))
        cv.restore()
        box = line.ink().makeOffset(x, y)
        if alpha > .5 and (clip is None or box.intersect(skia.Rect.MakeLTRB(*clip))):
            self._note(self.texts, box)

    def rise(self, line, x, y, col, t, d=46):
        if t <= 0:
            return
        low = y + .28 * line.size
        self.text(line, x, y + (1 - t) * d, col, clip=(x - 50, y - 2 * line.size, x + line.width + 50, low), alpha=min(1.0, t * 1.5))

    def stamp(self, line, x, y, col, t):
        if t <= 0:
            return
        k = 1 + .16 * (1 - ease.approach(t, 0, 2.5))
        mx, my = x, y - line.x_height / 2                       # from its left end: the space before it stays
        self.alb.save()
        self.alb.translate(mx, my)
        self.alb.scale(k, k)
        self.alb.translate(-mx, -my)
        self.text(line, x, y, col, alpha=min(1.0, t / 3))
        self.alb.restore()

    def _masked(self, line, x, y, col, shader):
        cv = self.alb
        area = line.ink().makeOffset(x, y).makeOutset(4, 4)
        cv.saveLayer(area, None)
        cv.drawPath(_moved(line.path, x, y), paint(col))
        cv.drawRect(area, skia.Paint(Shader=shader, BlendMode=skia.BlendMode.kDstIn))
        cv.restore()

    def wipe(self, line, x, y, col, upto, soft=14):
        left, right = x + line.ink().left(), x + line.ink().right()
        if upto <= left:
            return
        if upto >= right + soft:
            return self.text(line, x, y, col)
        self._masked(line, x, y, col, skia.GradientShader.MakeLinear([(upto - soft, 0), (upto, 0)], [0xFF000000, 0]))
        if upto > (left + right) / 2:
            self._note(self.texts, line.ink().makeOffset(x, y))

    def reveal(self, line, x, y, col, cx, cy, r, soft=40):
        if r <= 0:
            return
        box = line.ink().makeOffset(x, y)
        far = max(math.hypot(px - cx, py - cy) for px in (box.left(), box.right()) for py in (box.top(), box.bottom()))
        if r >= far + soft:
            return self.text(line, x, y, col)
        self._masked(line, x, y, col, skia.GradientShader.MakeRadial((cx, cy), r, [0xFF000000, 0xFF000000, 0],
                                                                     [0, max(0.0, 1 - soft / r), 1]))

    # ---------- the finished picture

    def finish(self, lit, alb=None, shd=None):
        """Compose with the lit map: uint8 RGB."""
        a, s = self.a if alb is None else alb, self.s if shd is None else shd
        sun, contact, warm = cv2.split(s)[:3]
        t = cv2.multiply(lit, cv2.LUT(sun, SUN_LUT), scale=1 / 255)
        g = cv2.LUT(cv2.merge([t, t, t]), G_LUT)
        k = cv2.LUT(contact, CON_LUT)
        g = cv2.multiply(g, cv2.merge([k, k, k]), scale=1 / 255)
        out = cv2.multiply(cv2.cvtColor(a, cv2.COLOR_RGBA2RGB), g, scale=1 / 255)
        x, y, w, h = cv2.boundingRect(warm)
        if w:
            roi = np.s_[y:y + h, x:x + w]
            amt = (warm[roi].astype(np.float32) * lit[roi] / 65025)[..., None]
            out[roi] = np.clip(out[roi] * (1 + amt * WARM) + .5, 0, 255).astype(np.uint8)
        return out


def expose(fr, shots):
    """Motion blur: shots = [(cam, draw(fr)), ...] along the shutter. Returns the mean (alb, shd) layers."""
    sa, ss = np.zeros(fr.a.shape, np.uint16), np.zeros(fr.s.shape, np.uint16)
    for cam, draw in shots:
        fr.begin(cam)
        draw(fr)
        cv2.add(sa, fr.a, sa, dtype=cv2.CV_16U)
        cv2.add(ss, fr.s, ss, dtype=cv2.CV_16U)
    k = 1 / len(shots)
    return cv2.convertScaleAbs(sa, alpha=k), cv2.convertScaleAbs(ss, alpha=k)
