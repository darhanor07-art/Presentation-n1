"""«Диафильм»: the logo as film-strip frames thrown on a navy wall, every picture a pure function of its number.

Five pictures are printed one under another on a strip (M, D, S, G, then the whole logo). The strip is pulled up one
picture at a time through a fixed gate, the lens is turned, and the light is added to the wall in linear light.
"""
from functools import lru_cache

import cv2
import numpy as np
import skia
from scipy import fft

from logo import AX, AY, H, K, LB, LX, QX, QY, ROWS, SX, SY, TB, TP, TX, W, cells, glyph, plate_points

NAME = "MDSG_3_diafilm"
SIZE, FPS, SECONDS = (1920, 1080), 60, 6.8
STILL_FROM = None  # the dust never stops drifting
WD, HT = SIZE

# ---- times (seconds), shared with sound.py
LAMP_ON = 0.25  # the lamp has reached full light
FIRST_LETTER = 1.00  # M can be read
FOCUSED = 1.20  # the lens has come back from the other side
PULLS = ((1.60, 0.32), (2.42, 0.32), (3.24, 0.32), (4.06, 0.40))  # (start, length): each stops dead at start + length
CHORD = PULLS[-1][0] + PULLS[-1][1]  # the whole logo lands
SHARP = 4.80  # the lens has found it

# ---- the strip
PITCH = 1210  # picture to picture
RISE, BRAKE = 0.35, 0.06  # parts of a pull: speeding up, and stopping on the tooth
SETTLE, SETTLE_DECAY, SETTLE_PERIOD, SETTLE_END = 2.4, 0.04, 0.09, 0.2
EXPOSURE = 0.5 / FPS  # the shutter, as a length of time
# meant to stand, so that it can be read: M in focus, each picture once settled, and the logo
HOLDS = [(FOCUSED, PULLS[0][0]),
         *((a + n + SETTLE_END, b) for (a, n), (b, _) in zip(PULLS, PULLS[1:])),
         (SHARP, SECONDS)]

GATE_W, GATE_H, GATE_R, GATE_SOFT = 1840, 1010, 42, 1.5
BASE = 0.008  # what the film's own black lets through
BAR = 0.002  # and the black between two pictures
GRAIN = 0.022
BIG = 2.02  # a word on a one-letter picture, against its size in the lockup

# ---- lens: (time, signed blur radius in px, slope in px/s), joined by cubics
LENS = ((0.20, 120, 0), (0.95, 0, -110), (1.07, -7, 0), (FOCUSED, 0, 0),
        (PULLS[-1][0], 0, 0), (4.40, 3.2, 0), (CHORD, 3.2, 0), (4.66, 0, -28), (4.72, -1, 0), (SHARP, 0, 0))
FRINGE = (1.1, 0.0, -1.3)  # how far red, green and blue focus apart, px
MAGNIFY = (1.0006, 1.0, 0.9994)

GAIN = 1.0  # light of the projector, linear
SHOULDER = 0.9  # above this the light is rolled off, so warm white never clips flat
WARM_START, WARM = (1.0, 0.80, 0.55), (1.0, 0.955, 0.86)
NAVY = "#0F1C3F"

DUST = True  # checks switch it off
DUST_COUNT = 45

_SUB = 4  # rows of the strip per screen row, as in the first film: the lockup comes out identical
_TOP = -65  # strip coordinate of its first row
_LEVEL = 60000  # strip value of clear film


def _smooth(p):
    p = np.clip(p, 0.0, 1.0)
    return p * p * (3 - 2 * p)


# ------------------------------------------------------------------ motion
def _pull_table():
    p = np.linspace(0, 1, 4001)
    speed = _smooth(p / RISE) * (1 - _smooth((p - (1 - BRAKE)) / BRAKE))
    travel = np.concatenate([[0], np.cumsum(speed[1:] + speed[:-1])])
    return p, travel / travel[-1]


_PULL_P, _PULL_X = _pull_table()


def offset(t):
    """How far the strip has been pulled up, px: PITCH * k shows picture k."""
    off = 0.0
    for start, length in PULLS:
        off += PITCH * float(np.interp((t - start) / length, _PULL_P, _PULL_X))
        x = t - start - length
        if 0 < x < SETTLE_END:  # the film settles by a pixel or two on its tooth
            fade = 1 - float(_smooth((x - SETTLE_END / 2) / (SETTLE_END / 2)))
            off += SETTLE * np.exp(-x / SETTLE_DECAY) * np.sin(2 * np.pi * x / SETTLE_PERIOD) * fade
    return float(off)


def speed(t):
    """Speed of the strip, px/s."""
    return (offset(t + 0.002) - offset(t - 0.002)) / 0.004


def blur(t):
    """Signed radius of the lens blur, px: positive before the sharp point, negative beyond it, 0 in focus."""
    if t <= LENS[0][0]:
        return float(LENS[0][1])
    for (t0, a, m0), (t1, b, m1) in zip(LENS, LENS[1:]):
        if t <= t1:
            h = t1 - t0
            s = (t - t0) / h
            return float((2 * s ** 3 - 3 * s ** 2 + 1) * a + (s ** 3 - 2 * s ** 2 + s) * h * m0
                         + (-2 * s ** 3 + 3 * s ** 2) * b + (s ** 3 - s ** 2) * h * m1)
    return 0.0


def lamp(t):
    """(brightness, linear colour) of the lamp."""
    p = float(_smooth(t / LAMP_ON))
    colour = np.array(WARM_START, np.float32) + (np.array(WARM, np.float32) - np.array(WARM_START, np.float32)) * p
    return 0.35 + 0.65 * p, colour


# ------------------------------------------------------------------ what is printed on the film
def _polygon(canvas, points, paint):
    path = skia.Path()
    path.moveTo(*points[0])
    for point in points[1:]:
        path.lineTo(*point)
    path.close()
    canvas.drawPath(path, paint)


def _letter(canvas, ch, x, y, sx, sy, paint):
    canvas.save()
    canvas.translate(x, y)
    canvas.scale(sx, sy)
    canvas.drawPath(glyph(ch), paint)
    canvas.restore()


def _small(k):
    """Layout of a one-letter picture, in its own units: (screen px per unit, plate width, gap, left edge)."""
    scale, width, gap = 3.9, 112.0, 16.0
    word = (cells(k)[-1] + 2 * 17.8 * SX) * BIG
    return scale, width, gap, (WD / scale - width - gap - word) / 2


def _picture(canvas, k, clear, black):
    """Picture k in screen pixels: a cropped plate with one letter and its word, or (k == 4) the whole lockup."""
    canvas.save()
    if k == 4:
        canvas.translate(252, 347)
        canvas.scale(K, K)
        _polygon(canvas, plate_points(W, H), clear)
        for ch in LX:
            _letter(canvas, ch, LX[ch], LB, 1, 1, black)
        for row, text in enumerate(ROWS):
            for ch, x in zip(text, cells(row)):
                _letter(canvas, ch, TX + x, TB + row * TP, SX, SY, clear)
    else:
        scale, width, gap, left = _small(k)
        qx, slope = 50.0, (H - QY) / (W - QX)
        canvas.scale(scale, scale)
        canvas.translate(left, (HT / scale - H) / 2)
        _polygon(canvas, [(0, AY), (AX, 0), (width, 0), (width, H - (width - qx) * slope), (qx, H), (0, H)], clear)
        _letter(canvas, "MDSG"[k], 66, LB + 4, 1, 1, black)
        for ch, x in zip(ROWS[k], cells(k)):
            _letter(canvas, ch, width + gap + 17.8 * SX * BIG + x * BIG, LB + 4, SX * BIG, SY * BIG, clear)
    canvas.restore()


def _damage(canvas, k, rng):
    """Hairline scratches and small specks on the first four pictures."""
    for _ in range(int(rng.integers(2, 4))):
        x = rng.uniform(150, WD - 150)
        path = skia.Path()
        path.moveTo(x, rng.uniform(-60, 200))
        path.quadTo(x + rng.uniform(-9, 9), HT / 2, x + rng.uniform(-6, 6), rng.uniform(700, HT + 60))
        for value, alpha in ((0, 38), (255, 4)):  # dark on clear film, a faint glint on black
            canvas.drawPath(path, skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=0.8,
                                             Color=skia.Color(value, value, value, alpha)))
    for _ in range(10):
        x, y = rng.uniform(120, WD - 120), rng.uniform(120, HT - 120)
        r = rng.uniform(0.8, 2.3)
        dark = skia.Paint(AntiAlias=True, Color=skia.Color(0, 0, 0, int(rng.uniform(90, 200))))
        canvas.drawOval(skia.Rect.MakeXYWH(x - r, y - r, 2 * r, 2 * r * rng.uniform(0.6, 1.6)), dark)


def _window(width, height, radius, soft, rows, sub):
    """Coverage of a rounded rectangle centred on the screen's column, in a block of rows (sub rows per px)."""
    pixels = np.zeros((rows * sub, WD), np.uint8)
    info = skia.ImageInfo.Make(WD, rows * sub, skia.kGray_8_ColorType, skia.kOpaque_AlphaType)
    surface = skia.Surface.MakeRasterDirect(info, pixels)
    canvas = surface.getCanvas()
    canvas.clear(0xFF000000)
    canvas.scale(1, sub)
    rect = skia.Rect.MakeXYWH((WD - width) / 2, (rows - height) / 2, width, height)
    canvas.drawRoundRect(rect, radius, radius, skia.Paint(AntiAlias=True, Color=0xFFFFFFFF))
    del surface
    return cv2.GaussianBlur(pixels.astype(np.float32) / 255, (0, 0), soft / 3, sigmaY=soft / 3 * sub)


@lru_cache(maxsize=1)
def _strip():
    """Running sum down the columns of the whole strip's transmission (uint32, one leading row of zeros)."""
    rows = PITCH * _SUB
    total = np.zeros((5 * rows + 1, WD), np.uint32)
    frame_window = _window(GATE_W + 20, GATE_H + 20, GATE_R, GATE_SOFT, PITCH, _SUB)
    rng = np.random.default_rng(12)
    for k in range(5):
        pixels = np.zeros((rows, WD), np.uint8)
        info = skia.ImageInfo.Make(WD, rows, skia.kGray_8_ColorType, skia.kOpaque_AlphaType)
        surface = skia.Surface.MakeRasterDirect(info, pixels)  # must stay alive while its canvas is used
        canvas = surface.getCanvas()
        canvas.clear(0xFF000000)
        canvas.scale(1, _SUB)
        canvas.translate(0, -_TOP)
        clear = skia.Paint(AntiAlias=True, Color=0xFFFFFFFF)
        black = skia.Paint(AntiAlias=True, Color=0xFF000000)
        _picture(canvas, k, clear, black)
        if k < 4:
            _damage(canvas, k, rng)
        del surface
        noise = cv2.GaussianBlur(rng.normal(0, 1, (PITCH, WD)).astype(np.float32), (0, 0), 0.8)
        grain = 1 + GRAIN * np.repeat(noise / noise.std(), _SUB, axis=0)
        film = BAR + (BASE - BAR) * frame_window + pixels.astype(np.float32) / 255 * (1 - BASE)
        block = np.clip(film * grain * _LEVEL, 0, 65535).astype(np.uint32)
        total[1 + k * rows:1 + (k + 1) * rows] = block
    np.cumsum(total, axis=0, out=total)
    return total


@lru_cache(maxsize=1)
def _gate():
    return _window(GATE_W, GATE_H, GATE_R, GATE_SOFT, HT, 4).reshape(HT, 4, WD).mean(axis=1)


def _sum_to(table, at):
    """The running sum at fractional rows."""
    low = np.floor(at).astype(np.int64)
    part = (at - low).astype(np.float32)[:, None]
    a = table[low]
    return a, (table[low + 1] - a).astype(np.float32) * part


def transmission(t):
    """Light let through at each screen pixel while the shutter is open: an exact box blur along the pull."""
    ends = offset(t - EXPOSURE / 2), offset(t + EXPOSURE / 2)
    middle, width = sum(ends) / 2, max(abs(ends[1] - ends[0]), 1.0)
    centre = np.arange(HT) + 0.5 + middle - _TOP
    table = _strip()
    a, part_a = _sum_to(table, (centre - width / 2) * _SUB)
    b, part_b = _sum_to(table, (centre + width / 2) * _SUB)
    total = (b - a).astype(np.float32) + part_b - part_a
    return total / np.float32(width * _SUB * _LEVEL) * _gate()


# ------------------------------------------------------------------ the lens
def _disc(radius):
    n = int(np.ceil(radius + 2))
    y, x = np.mgrid[-n:n + 1, -n:n + 1].astype(np.float32)
    d = np.hypot(x, y)
    disc = np.clip((radius - d) / 0.8 + 0.5, 0, 1) * (1 + 0.25 * (d / radius) ** 4)  # a slightly brighter rim
    return disc / disc.sum()


def _defocus(picture, radius):
    if radius < 0.6:
        return picture
    disc = _disc(radius)
    if disc.shape[0] < 25:
        return cv2.filter2D(picture, -1, disc, borderType=cv2.BORDER_CONSTANT)
    p = disc.shape[0] // 2
    size = [fft.next_fast_len(n + disc.shape[0]) for n in picture.shape]
    out = fft.irfft2(fft.rfft2(picture, size) * fft.rfft2(disc, size), size)
    return np.maximum(out[p:p + HT, p:p + WD], 0).astype(np.float32)


def image(t):
    """The picture as it arrives at the wall, three colours: (H, W, 3) linear transmission."""
    through, b = transmission(t), blur(t)
    if b == 0:
        return np.repeat(through[..., None], 3, axis=2)
    apart = min(1.0, abs(b) / 6)  # the fringes fade out with the blur
    channels = []
    for shift, magnify in zip(FRINGE, MAGNIFY):
        a = _defocus(through, abs(b + shift * apart))
        z = 1 + (magnify - 1) * apart
        if z != 1:
            matrix = np.float32([[z, 0, WD / 2 * (1 - z)], [0, z, HT / 2 * (1 - z)]])
            a = cv2.warpAffine(a, matrix, SIZE, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        channels.append(a)
    return np.stack(channels, axis=-1)


# ------------------------------------------------------------------ wall, lamp, dust
def _linear(colour):
    v = np.array([int(colour[j:j + 2], 16) for j in (1, 3, 5)]) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype(np.float32)


@lru_cache(maxsize=1)
def _room():
    """What stands still: the wall's texture, the fall of the lamp's light, and the dither."""
    y, x = np.mgrid[0:HT, 0:WD].astype(np.float32)
    far = np.hypot((x - 960) / 1100, (y - 520) / 820)
    falloff = 1.0 - 0.34 * np.clip(far, 0, 1.6) ** 2
    rng = np.random.default_rng(5)
    fine, broad = (cv2.GaussianBlur(rng.normal(0, 1, (HT, WD)).astype(np.float32), (0, 0), s) for s in (1.3, 14))
    wall = 1 + 0.018 * fine / fine.std() + 0.012 * broad / broad.std()
    dither = (rng.random((HT, WD)) - rng.random((HT, WD))).astype(np.float32) * 0.5
    return wall[..., None].astype(np.float32), falloff[..., None].astype(np.float32), dither[..., None]


def _halo(light, divide, sigma):
    small = cv2.resize(light, (WD // divide, HT // divide), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0, 0), sigma), SIZE, interpolation=cv2.INTER_LINEAR)


def _motes():
    """Each mote: start x, start y, rise px/s, sway px, sway rate, phase, radius px, brightness in levels."""
    rng = np.random.default_rng(9)
    radius = rng.uniform(2, 12, DUST_COUNT)
    return list(zip(rng.uniform(0, WD, DUST_COUNT), rng.uniform(0, HT + 60, DUST_COUNT),
                    rng.uniform(9, 34, DUST_COUNT) * rng.choice((-1, 1), DUST_COUNT, p=(0.75, 0.25)),
                    rng.uniform(8, 30, DUST_COUNT), rng.uniform(0.4, 1.3, DUST_COUNT),
                    rng.uniform(0, 2 * np.pi, DUST_COUNT), radius,
                    rng.uniform(5.5, 12.8, DUST_COUNT) * (6 / (radius + 6)) ** 0.2))


_MOTES = _motes()


def _dust(t):
    """Soft discs drifting in the beam, in sRGB levels. They leave the frame whole before coming back."""
    levels = np.zeros((HT, WD), np.float32)
    for x0, y0, rise, sway, rate, phase, radius, bright in _MOTES:
        x = x0 + sway * np.sin(rate * t + phase)
        y = (y0 + rise * t) % (HT + 60) - 30
        beam = max(0.0, 1 - abs(x - 960) / (520 + 0.55 * max(y, 0))) ** 0.35
        n = int(radius) + 2
        left, right = max(int(x) - n, 0), min(int(x) + n + 1, WD)
        top, bottom = max(int(y) - n, 0), min(int(y) + n + 1, HT)
        if beam == 0 or right <= left or bottom <= top:
            continue
        d = np.hypot(np.arange(left, right) - x, np.arange(top, bottom)[:, None] - y)
        disc = np.clip((radius - d) / 1.6 + 0.5, 0, 1) * (0.7 + 0.3 * np.clip(d / radius, 0, 1) ** 4)
        levels[top:bottom, left:right] += (bright * beam * disc).astype(np.float32)
    return np.minimum(levels, 9.0)


def frame(i):
    """Frame i, uint8 sRGB (1080, 1920, 3)."""
    t = i / FPS
    wall, falloff, dither = _room()
    strength, colour = lamp(t)
    picture = image(t)
    halo = picture * 0.93 + _halo(picture, 4, 9) * 0.05 + _halo(picture, 8, 26) * 0.05
    light = halo * (colour * (strength * GAIN)) * falloff
    ambient = 0.62 + 1.1 * float(picture.mean()) * strength  # the room is lit by what comes back from the wall
    out = (_linear(NAVY) * ambient + light) * wall
    over = np.maximum(out - SHOULDER, 0)
    out = np.minimum(out, SHOULDER) + (1 - SHOULDER) * (1 - np.exp(-over / (1 - SHOULDER)))
    out = np.where(out <= 0.0031308, out * 12.92, 1.055 * np.maximum(out, 1e-9) ** (1 / 2.4) - 0.055) * 255
    if DUST:
        motes = _dust(t) * strength
        out += motes[..., None] * np.clip(1 - out / 255, 0, 1) ** 0.25 * colour
    return np.clip(out + dither + 0.5, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ checks of this film
SHARP_SPANS = ((FOCUSED, PULLS[0][0]), (1.94, 2.42), (2.76, 3.24), (3.58, 4.06), (SHARP, SECONDS - 1 / FPS))


def _plate_edge(t):
    """x of the plate's right edge of the picture that stands at time t."""
    k = round(offset(t) / PITCH)
    if k == 4:
        return 252 + K * W
    scale, width, _, left = _small(k)
    return (left + width) * scale


def _edge_width(image, x):
    """10-90 % width of the falling edge at x, px, from the rows through the middle of the plate."""
    left = int(x) - 8
    profile = image[500:580, left:left + 17].astype(np.float64).mean(axis=(0, 2))
    share = (profile - profile[-1]) / (profile[0] - profile[-1])
    at = [np.argmax(share < level) for level in (0.9, 0.1)]
    high, low = (j - 1 + (share[j - 1] - level) / (share[j - 1] - share[j]) for j, level in zip(at, (0.9, 0.1)))
    return float(low - high)


def check_sharp():
    found = []
    for start, end in SHARP_SPANS:
        frames = np.unique(np.linspace(np.ceil(start * FPS), np.floor(end * FPS), 4).round().astype(int))
        widest = max(_edge_width(frame(int(i)), _plate_edge(i / FPS)) for i in frames)
        found.append((f"plate edge 10-90 % from {start:.2f} to {end:.2f} s, px", f"{widest:.2f}", 2.6, widest <= 2.6))
    return found


def check_still_without_dust():
    global DUST
    DUST = False
    try:
        first = frame(round(SHARP * FPS))
        differing = sum(not np.array_equal(first, frame(i))
                        for i in range(round(SHARP * FPS) + 1, round(SECONDS * FPS)))
    finally:
        DUST = True
    return [(f"pictures differing from {SHARP:.2f} s on, dust off", differing, 0, differing == 0)]


def check_strip():
    positions = np.array([offset(t) for t in np.arange(0, SECONDS, 1 / 2000)])
    back = float(np.max(np.maximum.accumulate(positions) - positions))
    return [("strip moves backwards by at most, px", f"{back:.2f}", 3, back <= 3)]


def check_brightness():
    import sys

    from versions.kit import reel

    means = [float(image.mean()) for image in reel.ordered(sys.modules[__name__], range(round(SECONDS * FPS)))]
    step = float(np.abs(np.diff(means)).max())
    return [("mean brightness change between frames, levels", f"{step:.2f}", 10, step <= 10)]


CHECKS = [check_sharp, check_still_without_dust, check_strip, check_brightness]
