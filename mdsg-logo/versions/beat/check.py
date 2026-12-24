"""The film's own acceptance criteria, measured on every exposure; each returns (name, measured, limit, ok)."""
import itertools
from functools import partial

import cv2
import numpy as np
import skia

from logo import LB, LX, ROWS, SX, SY, TB, TP, TX, cells, glyph, plate_points

from . import film

FRAME_MARGIN = 10  # initials stay this far from the top and bottom of the frame, px
LETTER_GAP = 6  # and this far from each other
PIECE_1_GONE, PIECE_2_GONE = 3.25, 3.90


def lockup(layout):
    """Coverage of the exact finished logo in this layout, drawn from ../../../logo.py at 4x."""
    (width, height), k, scale = layout.size, layout.k, 4
    surface = skia.Surface(width * scale, height * scale)
    canvas = surface.getCanvas()
    canvas.clear(0xFF000000)
    canvas.scale(scale, scale)
    canvas.translate(*layout.plate)
    canvas.scale(k, k)
    path = skia.Path()
    path.setFillType(skia.PathFillType.kEvenOdd)
    points = plate_points()
    path.moveTo(*points[0])
    for point in points[1:]:
        path.lineTo(*point)
    path.close()
    for ch, x in LX.items():
        path.addPath(glyph(ch), x, LB)
    white = skia.Paint(AntiAlias=True, Color=0xFFFFFFFF)
    canvas.drawPath(path, white)
    for row, text in enumerate(ROWS):
        for ch, offset in zip(text, cells(row)):
            canvas.save()
            canvas.translate(TX + offset, TB + row * TP)
            canvas.scale(SX, SY)
            canvas.drawPath(glyph(ch), white)
            canvas.restore()
    fine = surface.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 0].astype(np.float32) / 255
    return cv2.resize(fine, (width, height), interpolation=cv2.INTER_AREA)


def _exposures(beat, first, last=np.inf):
    for i in range(round(film.SECONDS * film.FPS)):
        for t in beat.exposures(i):
            if first <= t <= last:
                yield t


def _mask(beat, draw):
    width, height = beat.layout.size
    surface = skia.Surface(width, height)
    canvas = surface.getCanvas()
    canvas.clear(0xFF000000)
    draw(canvas, skia.Paint(AntiAlias=True, Color=0xFFFFFFFF))
    return surface.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 0] > 127


def opening(beat):
    """The first picture is already under way, and the first word stands in time."""
    full = film.CAP * SY * beat.layout.big * 1.1
    risen = [1 - abs(lift) / full for lift in beat.rising(0.0, 0)[:3]]
    late = max(abs(lift) for lift in beat.rising(film.FIRST_BEAT + 0.16, 0))
    return [("M, U, G risen in the first picture", " ".join(f"{p:.2f}" for p in risen), "0.3 to 0.8",
             all(0.3 <= p <= 0.8 for p in risen)),
            (f"MUGALIM off its place at {film.FIRST_BEAT + 0.16:.2f} s, px", f"{late:.2f}", 2, late <= 2)]


def initials(beat):
    """On every exposure of the swing the four letters are inside the frame, apart, and whole on the plate."""
    height = beat.layout.size[1]
    margin = gap_ok = inside = np.inf
    touching = 0
    for t in _exposures(beat, film.SWING[0], film.CUTS[0]):
        letters = beat.letters(t)
        boxes = [beat._box([one]) for one in letters]
        left, top, right, bottom = beat.rect(t)
        for box in boxes:
            margin = min(margin, box[1], height - box[3])
            inside = min(inside, box[0] - left, box[1] - top, right - box[2], bottom - box[3])
        for (a, one), (b, two) in itertools.combinations(zip(boxes, letters), 2):
            apart = max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3])
            gap_ok = min(gap_ok, apart)
            if apart > LETTER_GAP:
                continue
            # their boxes are close: look at the ink itself
            grown = []
            for ch, x, y, sx, sy in (one, two):
                ink = _mask(beat, lambda canvas, paint: film._glyph(canvas, ch, x, y, sx, sy, paint))
                kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (LETTER_GAP + 1, LETTER_GAP + 1))
                grown.append(cv2.dilate(ink.astype(np.uint8), kernel) > 0)
            touching += bool((grown[0] & grown[1]).any())
    return [("initials: nearest to the top or bottom of the frame, px", f"{margin:.1f}", f">= {FRAME_MARGIN}",
             margin >= FRAME_MARGIN),
            (f"initials: exposures with ink of two closer than {LETTER_GAP} px", touching, 0, touching == 0),
            ("initials: smallest distance of their boxes, px", f"{gap_ok:.1f}", "(information)", True),
            ("initials: nearest to the plate's edge, px", f"{inside:.1f}", "> 0", inside > 0)]


def band(beat):
    """Full height until the swing; then the rectangle, with no corner jumping."""
    height = beat.layout.size[1]
    early = [beat.rect(t) for t in _exposures(beat, film.BAND + 1e-9, film.SWING[0])]
    full = all(top <= 0 and bottom >= height for _, top, _, bottom in early)
    times = np.arange(film.BAND, film.CUTS[0], 1 / 960)
    steps = np.abs(np.diff(np.array([beat.rect(t) for t in times]), axis=0))
    # a jump is a step far larger than both the steps beside it
    beside = np.maximum(np.vstack([steps[1:2], steps[:-1]]), np.vstack([steps[1:], steps[-2:-1]]))
    jump = float((steps - 1.5 * beside).max())
    return [("band covers the full height until the swing", full, True, full),
            ("largest jump of a plate corner between 1/960 s steps, px", f"{max(jump, 0):.2f}", 1, jump <= 1)]


def word_gap(beat):
    """Once a word's initial is out from under the plate, the gap only opens."""
    gaps = []
    for t in _exposures(beat, film.SWING[0], film.CUTS[0]):
        x, _, z = beat.words(t)
        left = min(x + film.BOUNDS[text[0]].left() * SX * z for text in ROWS)
        gaps.append(left - beat.rect(t)[2])
    gaps = np.array(gaps)
    out = gaps[np.argmax(gaps > 0):]
    closing = float((np.maximum.accumulate(out) - out).max())
    return [("words: the gap to the plate closes again by, px", f"{closing:.2f}", 0.25, closing <= 0.25),
            ("words: final gap, px", f"{gaps[-1]:.1f}", "> 0", gaps[-1] > 0)]


def pieces(beat):
    """The cut pieces keep off the plate and the words, and leave the frame in time."""
    width, height = beat.layout.size
    covered = [0, 0]
    gone = [0.0, 0.0]
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))  # 2 px of the 3 px kerf must be ground
    for n, start in enumerate(film.CUTS):
        for t in _exposures(beat, start):
            if beat.blade(n, t) < 1:
                continue
            piece = beat.piece(n, t)
            if not (piece[:, 1].min() < height and piece[:, 0].max() > 0 and piece[:, 0].min() < width):
                continue
            gone[n] = max(gone[n], t)
            ink = _mask(beat, lambda canvas, paint: canvas.drawPath(film._path(piece), paint))
            plate = _mask(beat, lambda canvas, paint: canvas.drawPath(film._path(beat.plate(t)), paint))

            def words(canvas, paint):
                x, y, z = beat.words(t)
                for row, text in enumerate(ROWS):
                    for ch, offset in zip(text, film.CELLS[row]):
                        film._glyph(canvas, ch, x + offset * z, y + row * TP * z, SX * z, SY * z, paint)

            taken = cv2.dilate(plate.astype(np.uint8), kernel) > 0
            covered[n] += bool((ink & (taken | _mask(beat, words))).any())
    return [("piece 1: exposures on the plate or a word", covered[0], 0, covered[0] == 0),
            ("piece 2: exposures on the plate or a word", covered[1], 0, covered[1] == 0),
            ("piece 1 last seen, s", f"{gone[0]:.3f}", f"< {PIECE_1_GONE}", gone[0] < PIECE_1_GONE),
            ("piece 2 last seen, s", f"{gone[1]:.3f}", f"< {PIECE_2_GONE}", gone[1] < PIECE_2_GONE)]


def shutter(beat):
    """Enough exposures: nothing moves more than 1.5 px from one to the next."""
    worst = 0.0
    for i in range(film.STILL_FROM):
        times = beat.exposures(i)
        if len(times) < film.MOST:
            continue
        points = np.array([beat.anchors(t) for t in times])
        worst = max(worst, float(np.linalg.norm(np.diff(points, axis=0), axis=2).max()))
    return [("largest step between exposures where their number is capped, px", f"{worst:.2f}", film.SPACING,
             worst <= film.SPACING * 1.05)]


def checks(beat):
    return [partial(f, beat) for f in (opening, initials, band, word_gap, pieces, shutter)]
