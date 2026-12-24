"""Checks of this film alone, computed from the falls and the poses, and from the still of the final view."""
from types import SimpleNamespace

import numpy as np

import logo
from versions.board import film

STILL_RMS = 0.10  # the lit view of the board against the lockup: its gaps count


def _text():
    """Rows and big cards from their lock times on, at every frame."""
    wrong = 0
    for cell in film.CELLS:
        if cell in logo.LX:
            locked, target = film.LOCK[film.BIG.index(cell)] + film.BIG_AFTER, cell
        else:
            locked, target = film.LOCK[cell[0]] + 0.17, film.NAMES[cell[0]][cell[1]]
        for i in range(int(np.ceil(locked * film.FPS)), film.STILL_FROM):
            wrong += film.state(cell, i / film.FPS) != (target, target, None)
    lands = [[film.BY_CELL[r, c][-1][2] for c in range(11)] for r in range(4)]
    ordered = all(np.all(np.diff(row) > 0) for row in lands)
    sweep = max(row[-1] - start for row, start in zip(lands, film.LOCK))
    return [("cards with a wrong letter after their lock (cell x frame)", wrong, 0, wrong == 0),
            ("each row stops from left to right", ordered, True, ordered),
            ("longest sweep of a row, s", f"{sweep:.3f}", 0.17, sweep <= 0.17)]


def _order():
    """No flap goes back; a card changes its letter only under the flap (one fall ends before the next)."""
    back, overlap, order = 0, 0, 0
    for cell, falls in film.BY_CELL.items():
        for n, fall in enumerate(falls):
            angles = [film.angle(fall, t) for t in np.linspace(fall[1], fall[2], 50)]
            back += int(np.any(np.diff(angles) < 0))
            if n:
                overlap += fall[1] < falls[n - 1][2]
                order += fall[3] != falls[n - 1][4]
            if fall[4] != film.BLANK:
                # one card on in the alphabet, or two where the cell passes over its own letter
                ring = film.SEQ
                target = cell if cell in logo.LX else film.NAMES[cell[0]][cell[1]]
                step = (ring.index(fall[4]) - ring.index(fall[3])) % len(ring)
                passed = ring[(ring.index(fall[3]) + 1) % len(ring)]
                order += not (step == 1 or step == 2 and passed == target)
    return [("falls whose angle goes back", back, 0, back == 0),
            ("falls that start before the card's last has landed", overlap, 0, overlap == 0),
            ("falls out of alphabetical order (passing over its own letter allowed)", order, 0, order == 0)]


def _clearances():
    """Smallest free distances over every exposure, logo units; a negative one is two parts inside each other."""
    from versions.board import scene  # the outlines of the cards

    holes, half = scene.windows(), film.THICK / 2
    above, inside = np.inf, np.inf
    for i in range(film.FIRST_STILL):
        for dt in (-film.SHUTTER / 2, 0.0, film.SHUTTER / 2):
            for cell in film.CELLS:
                fall = film.state(cell, i / film.FPS)[2]
                if not fall:
                    continue
                a = film.angle(fall, (i + dt) / film.FPS)
                x, y, _, _, _ = film.card(cell)
                corners = np.array(scene.outline(cell, "flap"))
                px = x + np.tile(corners[:, 0], 2)
                py, pz = np.tile(corners[:, 1], 2), np.repeat([half, -half], len(corners))
                up = py * np.cos(a) - pz * np.sin(a)  # turned about the hinge
                z = film.FLAP_Z + py * np.sin(a) + pz * np.cos(a)
                above = min(above, z.min() - (film.CARD_Z + half))
                x0, y0, x1, y1 = holes[cell if cell in logo.LX else cell[0]]
                inside = min(inside, px.min() - x0, x1 - px.max(), (-y + up.min()) + y1, -y0 - (-y + up.max()))
    boxes = []
    for cell in film.CELLS:
        x, y, left, right, height = film.card(cell)
        boxes.append((x + left, y - height / 2, x + right, y + height / 2))
    apart = min(max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3])
                for n, a in enumerate(boxes) for b in boxes[n + 1:])
    windows = list(holes.values())
    web = min(max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3])
              for n, a in enumerate(windows) for b in windows[n + 1:])
    found = [("falling flap in front of the fixed halves", above), ("flap inside its window", inside),
             ("card to card", apart), ("window to window", web)]
    return [(f"clearance, {name}, units", f"{value:.3f}", "> 0", value > 0) for name, value in found]


def _marks():
    """Corners of the plate and of the words, as points of the plane the camera is set to."""
    points = logo.plate_points(logo.W, logo.H)
    right = logo.TX + logo.word_width(1)
    points += [(logo.TX, 0), (right, 0), (right, logo.H), (logo.TX, logo.H)]
    return np.array([(x * film.U, -y * film.U, film.REF_Z) for x, y in points])


def _camera():
    marks = _marks()
    final = film.project(marks, film.camera(film.SECONDS))
    early = film.project(marks, film.camera(film.DISSOLVE[0]))
    exact = np.stack([marks[:, 0], -marks[:, 1]], 1) / film.U * logo.K + film.first.ORIGIN_END
    residual = np.linalg.norm(early - final, axis=1).max()
    error = np.linalg.norm(final - exact, axis=1).max()
    return [("camera residual at 3.05 s, px", f"{residual:.3f}", 0.3, residual <= 0.3),
            ("final view against the lockup's places, px", f"{error:.3f}", 0.3, error <= 0.3)]


def _ends():
    from versions.kit import checks

    i = film.FIRST_STILL
    view = SimpleNamespace(SECONDS=(i + 1) / film.FPS, FPS=film.FPS, LIT=True, frame=film.frame)
    rms = float(checks.check_logo(view)[0][1])
    flat = np.array_equal(film.frame(film.STILL_FROM), film.first.paint(film.first.mask(6.4, 1) / 255))
    return [("view of the board at 3.05 s vs lockup, rms", f"{rms:.4f}", STILL_RMS, rms <= STILL_RMS),
            (f"frame {film.STILL_FROM} is the flat lockup", flat, True, flat)]


CHECKS = [_text, _order, _clearances, _camera, _ends]
