"""«Ырғақ»: the name on the beat, the four initials swung into a row, two scissor cuts (BRIEF.md).

Everything is a pure function of time in seconds. The picture has two colours, so it is drawn as coverage of the
ink, averaged over the open shutter and painted once, which mixes in linear light.
"""
import math
from dataclasses import dataclass
from functools import partial

import cv2
import numpy as np
import skia

from cinetic import stage
from film import paint
from logo import AX, AY, CAP, H, K, LB, LX, QX, QY, ROWS, SX, SY, TA, TB, TP, TX, W, cells, glyph

from . import check

FPS, SECONDS = 60, 5.4
NAME, SIZE = "MDSG_2_yrgaq", (1920, 1080)
PAPER, NAVY = "#FFFFFF", "#0F1C3F"
SHUTTER = 0.5  # half open: a box over 1/120 s
SPACING, MOST = 1.5, 96  # the largest step between two exposures, px; a ceiling on their number
SUBROWS = 4  # skia snaps slanted edges to quarter pixels vertically: raster taller, then average back
STILL_FROM = 234  # the last piece has left the frame: from here one picture

BPM = 128
BEAT = 60 / BPM
FIRST_BEAT = 0.10


def beat(n):
    """Time of beat n."""
    return FIRST_BEAT + n * BEAT


# ---- the words: each is rolled out from behind its line just before its beat
RISE, LAG = 0.26, 0.012  # one letter's way, and the delay from one letter to the next
WORD_START = [-0.055] + [beat(n) - 0.10 for n in (1, 2, 3)]  # the first is already under way at t = 0
# ---- the band and the swing
BAND = beat(4) - 0.03
BAND_RUN = 0.26
SWING = (beat(4.45), beat(6) - 0.02)
NOTES = [beat(6) - BEAT / 4 * n for n in (4, 3, 2, 1)]  # the sixteenths of the swing, the sound's alone
OUTSIDE = 60  # how far the band reaches beyond the frame, px
# ---- the cuts
CUTS = (beat(6), beat(7))
BLADE = 2 / FPS  # the blade needs two frames to run along a cut, from just before the beat
KERF = 3.0  # ground left between a cut piece and the plate, px

CELLS = [cells(r) for r in range(4)]
BOUNDS = {ch: glyph(ch).computeTightBounds() for ch in set("".join(ROWS))}
INITIALS = "MDSG"
LEAD = min(BOUNDS[text[0]].left() for text in ROWS) * SX  # left edge of the words from their first cell, units


def _clip(p):
    return min(max(p, 0.0), 1.0)


def _out(p, power=4):
    return 1 - (1 - _clip(p)) ** power


def _ease(p, into, out_of):
    p = _clip(p)
    return p ** into / (p ** into + (1 - p) ** out_of)


def _mix(a, b, u):
    return a + (b - a) * u


@dataclass(frozen=True)
class Layout:
    size: tuple  # of the frame
    k: float  # screen px per logo unit in the finished lockup
    plate: tuple  # its corner there
    big: float  # px per unit of the words while they are said
    start: tuple  # centre of the first cell and first baseline of those words


def _block_top(height, z):
    """First baseline that centres the four rows in the frame."""
    return height / 2 - (3 * TP - CAP * SY) * z / 2


class Beat:
    """The film in one layout."""

    def __init__(self, layout):
        self.layout = layout
        height, z = layout.size[1], layout.big
        self.edge = layout.start[0] + TA / 2 * z  # where the band stops: between the first and second letters
        first_box = self._box(self.letters(0.0))
        self.final_box = self._box(self.letters(SWING[1]))
        (px, py), k = layout.plate, layout.k
        # margins of the plate round its letters: in the finished logo, and in the band (left, top, right, bottom)
        self.margin = (self.final_box[0] - px, self.final_box[1] - py, px + W * k - self.final_box[2],
                       py + H * k - self.final_box[3])
        self.band_margin = (first_box[0] + OUTSIDE, first_box[1] + OUTSIDE, None, height + OUTSIDE - first_box[3])
        self.first_box = first_box

    # ---- where things are
    def letters(self, t):
        """(letter, centre x, baseline, scale x, scale y) of the four initials."""
        f = self.layout
        g = _ease((t - SWING[0]) / (SWING[1] - SWING[0]), 2.2, 2.8)
        a = g * math.pi / 2
        # they swing on a quarter turn that bulges a little, but never so much that the column would grow
        bulge = min(1 / max(math.cos(a), 1e-9), 1 + 0.17 * math.sin(2 * a))
        sx, sy = _mix(SX * f.big, f.k, g), _mix(SY * f.big, f.k, g)
        end_x, end_y = f.plate[0] + LX["M"] * f.k, f.plate[1] + LB * f.k
        placed = []
        for row, ch in enumerate(INITIALS):
            x = _mix(f.start[0], end_x, g) + (LX[ch] - LX["M"]) * f.k * math.sin(a) * bulge
            y = _mix(f.start[1] + 1.5 * TP * f.big, end_y, g) + (row - 1.5) * TP * f.big * math.cos(a) * bulge
            placed.append((ch, x, y, sx, sy))
        return placed

    @staticmethod
    def _box(letters):
        return (min(x + BOUNDS[c].left() * sx for c, x, y, sx, sy in letters),
                min(y - CAP * sy for c, x, y, sx, sy in letters),
                max(x + BOUNDS[c].right() * sx for c, x, y, sx, sy in letters),
                max(y for c, x, y, sx, sy in letters))

    def rect(self, t):
        """(left, top, right, bottom) of the plate before it is cut: a band that becomes the logo's rectangle."""
        g = _ease((t - SWING[0]) / (SWING[1] - SWING[0]), 2.2, 2.8)
        (px, py), k = self.layout.plate, self.layout.k
        if g >= 1:
            return px, py, px + W * k, py + H * k
        box = self._box(self.letters(t))
        run = _out((t - BAND) / BAND_RUN)
        edge = self.edge * run - OUTSIDE * (1 - run)
        band, final = self.band_margin, self.margin
        upright = g ** 0.6  # the height closes in ahead of the width
        return (box[0] - _mix(band[0], final[0], g), box[1] - _mix(band[1], final[1], upright),
                box[2] + _mix(edge - self.first_box[2], final[2], g), box[3] + _mix(band[3], final[3], upright))

    def words(self, t):
        """(x of the first cell, first baseline, px per unit): the words shrink away to their place on the right."""
        f = self.layout
        if t <= SWING[0]:
            return f.start[0], f.start[1], f.big
        p = (t - SWING[0]) / (SWING[1] - SWING[0])
        z = f.big * (f.k / f.big) ** _ease(p, 2.0, 3.0)
        done = (z - f.big) / (f.k - f.big)
        y = _mix(f.start[1], f.plate[1] + TB * f.k, done)
        # across, the words are led by the plate: the gap from its edge to their initials only ever opens
        before = f.start[0] + LEAD * f.big - self.edge
        after = (TX - W) * f.k + LEAD * f.k
        x = self.rect(t)[2] + _mix(before, after, _ease(p, 2.0, 3.0)) - LEAD * z
        return x, y, z

    def rising(self, t, row):
        """Vertical offsets of a row's letters from their place, px; None for one that has not started."""
        z = self.words(t)[2]
        side = 1 if row % 2 == 0 else -1  # even rows come up from below, odd ones down from above
        offsets = []
        for i in range(len(ROWS[row])):
            p = _out((t - WORD_START[row] - i * LAG) / RISE)
            offsets.append(None if p <= 0 else side * (1 - p) * CAP * SY * z * 1.1)
        return offsets

    def corner(self, n, t):
        """The triangle that cut n takes from the plate: cut's lower-left end, the corner, its upper-right end."""
        left, top, right, bottom = self.rect(t)
        k = self.layout.k
        if n == 0:
            return [(left, top + AY * k), (left, top), (left + AX * k, top)]
        return [(left + QX * k, bottom), (right, bottom), (right, top + QY * k)]

    def plate(self, t):
        """Outline of the plate at time t."""
        left, top, right, bottom = self.rect(t)
        points = [(left, top), (right, top), (right, bottom), (left, bottom)]
        if self.blade(0, t) >= 1:
            low, _, high = self.corner(0, t)
            points[0:1] = [low, high]
        if self.blade(1, t) >= 1:
            low, _, high = self.corner(1, t)
            points[-2:-1] = [high, low]
        return points

    def _kerf(self, n):
        """The cut line's two ends, the corner behind it and the unit normal from the line to that corner."""
        low, corner, high = np.array(self.corner(n, CUTS[n]))
        along = high - low
        normal = np.array([along[1], -along[0]]) / np.hypot(*along)
        if np.dot(corner - low, normal) < 0:
            normal = -normal
        return low, corner, high, normal

    def slit(self, n, t):
        """The ground the blade has opened so far, from the lower-left end of cut n."""
        low, _, high, normal = self._kerf(n)
        along = high - low
        back, tip = low - along * 0.01, low + along * (self.blade(n, t) * 1.01)
        return [back, tip, tip + normal * KERF, back + normal * KERF]

    def piece(self, n, t):
        """The cut piece n: its outline at time t, the corner without the strip the blade takes."""
        low, corner, high, normal = self._kerf(n)
        shrink = 1 - KERF / np.dot(corner - low, normal)
        points = corner + (np.array([low, corner, high]) - corner) * shrink
        v = t - CUTS[n] - 0.75 * BLADE  # it leaves when the blade is through
        if v <= 0:
            return points
        centre = points.mean(axis=0)
        nudge = _out(v / 0.05, 2)
        if n == 0:  # flicked away to the left
            move = (-9 * nudge - 1900 * v ** 1.15, -8 * nudge - 300 * v + 2600 * v ** 2)
            turn = -5.0 * v
        else:  # the sliver drops, fast enough to leave a frame of either height
            fall = self.layout.size[1] - points[:, 1].min() + 40
            move = (4 * nudge + 70 * v, 9 * nudge + fall * max(v - 0.02, 0) ** 2 / 0.43 ** 2)
            turn = 0.45 * v
        c, s = math.cos(turn), math.sin(turn)
        return (points - centre) @ np.array([[c, s], [-s, c]]) + centre + move

    def blade(self, n, t):
        """How far along cut n the blade is, 0..1."""
        return _clip((t - CUTS[n] + BLADE / 4) / BLADE)

    # ---- drawing
    def draw(self, canvas, t):
        """The ink at time t: white on the canvas is ink, black is paper."""
        ink = skia.Paint(AntiAlias=True, Color=0xFFFFFFFF)
        paper = skia.Paint(AntiAlias=True, Color=0xFF000000)
        outline = _path(self.plate(t)) if t > BAND else None
        x0, y0, z = self.words(t)
        canvas.save()
        if outline:
            canvas.clipPath(outline, skia.ClipOp.kDifference, True)
        for row, text in enumerate(ROWS):
            y, cap = y0 + row * TP * z, CAP * SY * z
            canvas.save()
            canvas.clipRect(skia.Rect.MakeLTRB(-10, y - cap * 1.03, self.layout.size[0] + 10, y + cap * 0.03), True)
            for ch, offset, lift in zip(text, CELLS[row], self.rising(t, row)):
                if lift is not None:
                    _glyph(canvas, ch, x0 + offset * z, y + lift, SX * z, SY * z, ink)
            canvas.restore()
        canvas.restore()
        if not outline:
            return
        canvas.drawPath(outline, ink)
        canvas.save()
        canvas.clipPath(outline, skia.ClipOp.kIntersect, True)
        for ch, x, y, sx, sy in self.letters(t):
            _glyph(canvas, ch, x, y, sx, sy, paper)
        canvas.restore()
        for n, start in enumerate(CUTS):
            if self.blade(n, t) >= 1:
                piece = self.piece(n, t)
                if piece[:, 1].min() < self.layout.size[1] and piece[:, 0].max() > 0:
                    canvas.drawPath(_path(piece), ink)
            elif self.blade(n, t) > 0:
                canvas.drawPath(_path(self.slit(n, t)), paper)

    def mask(self, t):
        """uint8 coverage of ink at one instant."""
        width, height = self.layout.size
        pixels = np.zeros((height * SUBROWS, width), np.uint8)
        info = skia.ImageInfo.Make(width, height * SUBROWS, skia.kGray_8_ColorType, skia.kOpaque_AlphaType)
        surface = skia.Surface.MakeRasterDirect(info, pixels)  # must stay alive while its canvas is used
        canvas = surface.getCanvas()
        canvas.clear(0xFF000000)
        canvas.scale(1, SUBROWS)
        self.draw(canvas, t)
        return cv2.resize(pixels, (width, height), interpolation=cv2.INTER_AREA)

    # ---- the shutter
    def anchors(self, t):
        """Screen points of everything that moves, for stage.sample_count."""
        x0, y0, z = self.words(t)
        points = []
        for row, text in enumerate(ROWS):
            for offset, lift in zip(CELLS[row], self.rising(t, row)):
                x, y = x0 + offset * z, y0 + row * TP * z
                lift = lift if lift is not None else (1 if row % 2 == 0 else -1) * CAP * SY * z * 1.1
                # a letter nowhere near the frame needs no exposures
                points.append((min(x, self.layout.size[0] + 50), y + lift))
        for ch, x, y, sx, sy in self.letters(t):
            points += [(x + BOUNDS[ch].left() * sx, y), (x + BOUNDS[ch].right() * sx, y - CAP * sy)]
        left, top, right, bottom = self.rect(max(t, BAND))
        points += [(left, top), (right, bottom)]
        width, height = self.layout.size
        for n, start in enumerate(CUTS):
            piece = self.piece(n, max(t, start))  # out of the frame it needs no exposures either
            points += [tuple(p) for p in np.clip(piece, -50, (width + 50, height + 50))]
            low, _, high = self.corner(n, start)
            points.append(tuple(np.add(low, np.subtract(high, low) * self.blade(n, t))))
        return points

    def exposures(self, i):
        """The instants that make up frame i."""
        if i >= STILL_FROM:
            return (i / FPS,)
        n = min(stage.sample_count(self.anchors, i / FPS, FPS, SHUTTER, spacing=SPACING), MOST)
        return stage.shutter_times(i, FPS, n, SHUTTER)

    def coverage(self, i):
        times = self.exposures(i)
        total = sum(self.mask(t).astype(np.uint32) for t in times)
        return total.astype(np.float32) / (255 * len(times))

    def frame(self, i):
        return paint(self.coverage(i), PAPER, NAVY)


def _glyph(canvas, ch, x, y, sx, sy, colour):
    canvas.save()
    canvas.translate(x, y)
    canvas.scale(sx, sy)
    canvas.drawPath(glyph(ch), colour)
    canvas.restore()


def _path(points):
    path = skia.Path()
    first, *rest = points
    path.moveTo(float(first[0]), float(first[1]))
    for x, y in rest:
        path.lineTo(float(x), float(y))
    path.close()
    return path


WIDE_BIG = 12.6
WIDE = Beat(Layout(SIZE, K, (252, 347), WIDE_BIG, (SIZE[0] / 2 - (139.5 / 2 - 5.0) * WIDE_BIG,
                                                    _block_top(SIZE[1], WIDE_BIG))))
frame = WIDE.frame
lockup = partial(check.lockup, WIDE.layout)
CHECKS = check.checks(WIDE)
