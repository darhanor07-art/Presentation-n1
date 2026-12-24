"""Nothing in the book passes through anything: distances between its parts in every frame, from film.py alone.

Every part is a convex body in the world of film.py. A gap along an axis of the separating-axis test is a lower
bound of the distance of two such bodies, so a passed limit is proved and a failed one is at worst too careful.
"""
from math import cos, sin

import cv2
import numpy as np

import logo
from versions.book import film

CLEAR = 0.002  # smallest allowed distance between parts that can be seen, units
HIDDEN = 0.04  # a waiting pack ends at least this far inside the plate's right edge, as the camera sees it
SHUTTER_TIMES = (-0.25 / film.FPS, 0.0, 0.25 / film.FPS)  # what a half-open shutter sees of each frame
FLASH_LEVELS, FLASH_CELLS = 0.8, 60  # a brightness counts as new from here on; cells of 240x135 that may have it


def _rotation(axis, angle):
    c, s = cos(angle), sin(angle)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]]}[axis])


class Body:
    """A prism: a convex outline in its own XY plane, from z0 to z1, turned and placed."""

    def __init__(self, outline, z0, z1, turns=()):
        points = np.array([(x, y, z) for z in (z0, z1) for x, y in outline], float)
        edges = np.roll(outline, -1, axis=0) - np.array(outline, float)
        faces = np.array([(0, 0, 1)] + [(e[1], -e[0], 0) for e in edges], float)
        lines = np.array([(0, 0, 1)] + [(e[0], e[1], 0) for e in edges], float)
        for matrix, shift in turns:
            points = points @ matrix.T + shift
            faces, lines = faces @ matrix.T, lines @ matrix.T
        self.points, self.faces, self.lines = points, faces, lines
        self.low, self.high = points.min(axis=0), points.max(axis=0)


def box(x0, x1, y0, y1, z0, z1, turns=()):
    return Body([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, turns)


def gap(a, b):
    """A lower bound of the distance of two bodies; not positive if they touch or overlap."""
    rough = float(np.max(np.maximum(a.low - b.high, b.low - a.high)))
    if rough >= 10 * CLEAR:
        return rough
    crosses = np.cross(a.lines[:, None], b.lines[None]).reshape(-1, 3)
    axes = np.concatenate([a.faces, b.faces, crosses])
    length = np.linalg.norm(axes, axis=1)
    axes = axes[length > 1e-9] / length[length > 1e-9, None]
    pa, pb = a.points @ axes.T, b.points @ axes.T
    return float(np.max(np.maximum(pb.min(axis=0) - pa.max(axis=0), pa.min(axis=0) - pb.max(axis=0))))


def parts(t):
    """The bodies of the book at time t."""
    a, eps = film.lid_angle(t), film.tremble(t)
    lid = (_rotation("x", a), np.array([0, film.HINGE, 0]))
    middle = np.array([0, film.on_page(0, -logo.H / 2 / 100, film.PLATE_SCALE)[1] - film.HINGE,
                       film.PLATE_BACK + film.PLATE_THICK / 2])
    turn = _rotation("x", eps)
    hang = [(turn, middle - turn @ middle), (lid[0], np.array([0, film.HINGE, film.DEPTH]))]
    x0, x1, height, y = film.LEFT, film.RIGHT, film.HEIGHT, film.BASE_PAGE
    found = dict(
        lid=[box(x0 + 0.06, x1 - 0.06, 0, height - 0.06, -film.LEAF, 0, [lid]),
             box(x0, x1, 0, height, -film.BOARD, -film.LEAF, [lid])],
        base=[box(x0, x1, film.DESK, film.DESK + 0.11, -0.02, height),
              box(x0 + 0.07, x1 - 0.07, film.DESK + 0.11, y - 0.019, 0, height - 0.07),
              box(x0 + 0.06, x1 - 0.06, y - 0.019, y, 0, height - 0.06),
              box(x0, x1, film.DESK, film.HINGE - 0.006, -film.BOARD, -0.02)],
        plate=[Body(film.plate_outline(), film.PLATE_BACK, film.PLATE_BACK + film.PLATE_THICK, hang)],
        webs=[], rows=[], tapes=[])
    half = film.TAB_WIDTH / 2
    for x, ly in film.TABS:
        x, ly = film.on_page(x, ly, film.PLATE_SCALE)
        ly -= film.HINGE
        start = lid[0] @ (x, ly, film.FOOT) + lid[1]
        end = lid[0] @ (turn @ ((x, ly, film.FOOT) - middle) + middle) + lid[1] + (0, 0, film.DEPTH)
        along = end - start
        length = np.linalg.norm(along)
        u = along / length
        side = np.array([1.0, 0, 0])
        matrix = np.column_stack([side, np.cross(u, side), u])
        found["webs"].append(box(-half, half, -film.TAB_THICK / 2, film.TAB_THICK / 2, 0, length, [(matrix, start)]))
    for r in range(len(logo.ROWS)):
        state = film.strip(r, t)
        cards = []
        if state is not None:
            left, angle = state
            cy, h = film.row_y(r, t), film.STRIP_HALF * film.STRIP_SCALE
            for x, z, theta, w in film.panels(r, left, angle):
                place = (_rotation("y", theta), np.array([x, cy, z]))
                cards.append(box(0, w, -h, h, -film.CARD_THICK, film.INK_THICK, [place, lid]))
            found["tapes"].append(box(film.TAPE_FROM, left, cy - film.TAPE_HALF, cy + film.TAPE_HALF, *film.TAPE_Z,
                                      [lid]))
        found["rows"].append(cards)
    return found


def _pairs(p):
    """(what, a, b) of every pair that must stay apart."""
    cards = [c for row in p["rows"] for c in row]
    for card in cards:
        yield "plate and strips", p["plate"][0], card
        yield "strips and page", p["lid"][0], card
        for web in p["webs"]:
            yield "tabs and strips", web, card
        for tape in p["tapes"]:
            yield "pull tapes and strips", tape, card
    for upper, lower in zip(p["rows"], p["rows"][1:]):
        for a in upper:
            for b in lower:
                yield "panels of neighbouring strips", a, b
    for tape in p["tapes"]:
        yield "pull tapes and page", p["lid"][0], tape
    for part in p["lid"]:
        for other in p["base"]:
            yield "lid and book block", part, other
    for other in [p["lid"][0], p["base"][2]]:
        yield "plate and pages", p["plate"][0], other
        for web in p["webs"]:
            yield "tabs and pages", web, other
    for web in p["webs"]:
        yield "tab webs and plate", web, p["plate"][0]


def distances():
    """The smallest distance of every kind of pair over all frames, with its frame."""
    worst = {}
    for i in range(film.STILL_FROM + 1):
        for dt in SHUTTER_TIMES:
            for what, a, b in _pairs(parts(i / film.FPS + dt)):
                d = gap(a, b)
                if what not in worst or d < worst[what][0]:
                    worst[what] = (d, i)
    return worst


def _inside(points, polygon):
    """Signed distance of points to a convex outline, positive inside."""
    polygon = np.array(polygon)
    centre = polygon.mean(axis=0)
    found = []
    for a, b in zip(polygon, np.roll(polygon, -1, axis=0)):
        normal = np.array([b[1] - a[1], a[0] - b[0]]) / np.linalg.norm(b - a)
        normal = normal if normal @ (centre - a) > 0 else -normal
        found.append((points - a) @ normal)
    return np.min(found, axis=0)


def _holes():
    """Boxes of the holes of the big letters on the plate, lid coordinates: (x0, x1, y0, y1)."""
    for ch in "MDSG":
        bounds = logo.glyph(ch).computeTightBounds()
        x0, y1 = film.on_page((logo.LX[ch] + bounds.left()) / 100, -(logo.LB + bounds.top()) / 100, film.PLATE_SCALE)
        x1, y0 = film.on_page((logo.LX[ch] + bounds.right()) / 100, -(logo.LB + bounds.bottom()) / 100,
                              film.PLATE_SCALE)
        yield x0, x1, y0 - film.HINGE, y1 - film.HINGE


def tab_margin():
    """How far the glued ends of the tabs stay from the plate's edge and from its holes."""
    half, found = film.TAB_WIDTH / 2, []
    for x, ly in film.TABS:
        x, ly = film.on_page(x, ly, film.PLATE_SCALE)
        ly -= film.HINGE
        corners = np.array([(x + i * half, ly + j * 0.03) for i in (-1, 1) for j in (-1, 1)])
        found.append(_inside(corners, film.plate_outline()).min())
        for x0, x1, y0, y1 in _holes():
            found.append(max(x0 - x - half, x - half - x1, y0 - ly - 0.03, ly - 0.03 - y1))
    return float(min(found))


def seen_on_plate(body, t):
    """The body's corners as the camera sees them, carried onto the plane of the plate (lid coordinates)."""
    eye = film.camera(t)[0]
    plane = film.DEPTH + film.PLATE_BACK
    k = (eye[2] - plane) / (eye[2] - body.points[:, 2])
    seen = eye[:2] + (body.points[:, :2] - eye[:2]) * k[:, None]
    return seen - (0, film.HINGE)


def waiting_packs():
    """(margin to the right edge, margin to the whole outline, margin to the G's hole) of the packs as they appear."""
    outline = film.plate_outline()
    edge = max(x for x, _ in outline)
    hole = max(x1 for _, x1, _, _ in _holes())
    right, inside, left = [], [], []
    for r, start in enumerate(film.STRIP_START):
        for t in (start - 1 / film.FPS, start):
            seen = np.concatenate([seen_on_plate(card, t) for card in parts(t)["rows"][r]])
            right.append(edge - seen[:, 0].max())
            inside.append(_inside(seen, outline).min())
            left.append(seen[:, 0].min() - hole)
    return float(min(right)), float(min(inside)), float(min(left))


def lockup_error():
    """Largest distance on screen, pixels, of a corner of the plate or a strip's start from the lockup."""
    eye = film.camera(film.SECONDS)[0]

    def screen(x, y, z):
        k = film.LENS / 36 * 1920 / (eye[2] - z)
        return np.array([960 + (x - eye[0]) * k, 540 - (y - eye[1]) * k])

    front = film.DEPTH + film.PLATE_BACK + film.PLATE_THICK
    found = [screen(x, y + film.HINGE, front) - (film.CORNER[0] + logo.K * u, film.CORNER[1] + logo.K * v)
             for (x, y), (u, v) in zip(film.plate_outline(), logo.plate_points())]
    for r in range(len(logo.ROWS)):
        left = film.panels(r, film.strip(r, film.SECONDS)[0], 0.0)[0][0]
        seen = screen(left, film.row_y(r) + film.HINGE, film.STRIP_FLOOR + film.INK_THICK)
        middle = logo.TB + r * logo.TP - logo.CAP * logo.SY / 2
        found.append(seen - (film.CORNER[0] + logo.K * (logo.TX - logo.TA / 2), film.CORNER[1] + logo.K * middle))
    return float(max(np.linalg.norm(d) for d in found))


def flash():
    """(cells, frame) of the frame with most brightness that neither neighbour has anywhere near that place.

    What moves is also in the frames beside it, a little further on; what is there for one frame only is a mistake.
    Not looked at: the rim of the picture, where things come in and go out.
    """
    near = np.ones((11, 11), np.uint8)
    seen = []
    for i in range(film.REST_FROM):
        soft = cv2.GaussianBlur(film.frame(i).astype(np.float32), (0, 0), 5)
        x = cv2.resize(soft, (240, 135), interpolation=cv2.INTER_AREA)
        seen.append((x, cv2.erode(x, near), cv2.dilate(x, near)))
    counts = []
    for (_, low0, high0), (x, _, _), (_, low1, high1) in zip(seen, seen[1:], seen[2:]):
        new = np.maximum(x - np.maximum(high0, high1), np.minimum(low0, low1) - x).max(axis=2)
        counts.append(int((new[4:-4, 4:-4] > FLASH_LEVELS).sum()))
    worst = int(np.argmax(counts))
    return counts[worst], worst + 1


def run():
    found = [(f"smallest distance, {what} (frame {i})", f"{d:.4f}", CLEAR, d >= CLEAR - 1e-9)
             for what, (d, i) in distances().items()]
    margin = tab_margin()
    found.append(("tab ends inside the plate and beside its holes", f"{margin:.4f}", CLEAR, margin >= CLEAR))
    right, inside, left = waiting_packs()
    found.append(("waiting packs inside the plate's right edge on screen", f"{right:.4f}", HIDDEN, right >= HIDDEN))
    found.append(("waiting packs within the plate's outline on screen", f"{inside:.4f}", 0, inside >= 0))
    found.append(("waiting packs clear of the G's hole on screen", f"{left:.4f}", 0, left >= 0))
    error = lockup_error()
    found.append(("plate corners and strip starts against the lockup, px", f"{error:.3f}", 0.5, error <= 0.5))
    if (film.FRAMES / "0000.png").exists():  # the pictures of the film are rendered
        cells, i = flash()
        what = f"cells of brightness seen in one frame only (frame {i})"
        found.append((what, cells, FLASH_CELLS, cells <= FLASH_CELLS))
    return found
