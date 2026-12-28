"""The Quran on its rehal, seen from straight above: 24 pictures from closed (00) to open (23).

    python3 blender/quran.py                all frames
    python3 blender/quran.py 0 2 4 ...      only these (so that two processes can share the work)
    DRAFT=/folder DPX=1 python3 blender/quran.py 0 12 23      quick pictures
    python3 blender/quran.py check          prints the clearances of every frame (nothing passes through anything)

The book is drawn as sheets: each is a curve in the x-z plane (x across the book, z up) pulled out along y. A curve is made
from its direction angle along its own length, so paper bends but never stretches. Closed, the spine is on the right; the front
cover and three leaves turn over to the right, the book slides so that its spine ends in the middle of the stand, and it lies
open and level. No letters anywhere: calm grey lines.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rig                                           # noqa: E402  (brings bpy, and with it mathutils)
import things as T                                   # noqa: E402
from mathutils import Vector                          # noqa: E402
from mathutils.geometry import delaunay_2d_cdt        # noqa: E402

N_FRAMES = 24
BOX, ANCHOR = (460, 360), (212, 160)
W, H = 1.66, 2.36                                    # a page
TANB = 0.22                                          # slope of the stand's two arms
Z0 = 0.17                                            # height of the valley of the stand
ARM, DEPTH, BOARD = 2.05, 2.82, 0.085                # reach of an arm, depth of the stand along y, thickness of the wood
N = 90                                               # points along a sheet

GOLD = "#C8A65A"
# name, thickness, width of the sheet; listed from the bottom of the closed book upwards
SHEETS = [("back", 0.040, W + 0.055), ("B", 0.084, W), ("L1", 0.009, W - 0.004), ("L2", 0.009, W - 0.006),
          ("L3", 0.009, W - 0.008), ("A", 0.058, W - 0.002), ("front", 0.040, W + 0.055)]
TOTAL = sum(t for _, t, _ in SHEETS)
MID = {}                                             # height of each sheet's middle in the closed book
_z = 0
for _n, _t, _w in SHEETS:
    MID[_n] = _z + _t / 2
    _z += _t
TC = 0.040
# how far each sheet's middle lies over the arm when the book is open (before the swelling of the pages)
OPEN_C = {"back": TC / 2, "B": TC + 0.042, "front": TC / 2, "A": TC + 0.030, "L3": TC + 0.066, "L2": TC + 0.077, "L1": TC + 0.088}
RIGHT = ("front", "A", "L3", "L2", "L1")
TIMING = {"front": (0.0, 0.70), "A": (0.0, 0.70), "L3": (0.17, 0.80), "L2": (0.29, 0.90), "L1": (0.41, 1.0)}
LAG = {"front": 0.10, "A": 0.22, "L3": 0.62, "L2": 0.66, "L1": 0.70}


def sm(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def arm_z(x):
    return Z0 + TANB * np.abs(x)


def swell(s):
    """A page rises out of the gutter, is fullest a little way out and falls gently to its edge."""
    return 1.22 * (1 - np.exp(-s / 0.12)) * (1 - 0.17 * (s / W) ** 1.5)


def curves(u):
    """u = 0..1 -> {name: (N, 2) x-z points of the sheet's middle, from the spine outwards}."""
    q = float(sm((u - 0.02) / 0.74))                 # the spine: slides to the middle and lays itself flat
    cx = (W / 2) * (1 - q)
    psi = (1 - q) * math.pi / 2                      # direction of the line of roots: upwards (closed) -> to the right (open)
    z_closed = arm_z(W / 2 + 0.055) + 0.004          # the closed book lies level across both arms
    lift = float(sm((u - 0.80) / (22 / 23 - 0.80))) if u <= 22.5 / 23 else 0.0
    out, angles, roots = {}, {}, {}
    for name, th, width in SHEETS:
        s = np.linspace(0, width, N)
        h = MID[name]
        right = name in RIGHT
        xo = (h - TOTAL / 2)                         # root in the open book
        zo = arm_z(xo) + (OPEN_C[name] if name in ("back", "front") else TC + 0.008 + 0.3 * (OPEN_C[name] - TC))
        zc = z_closed + h
        root = np.array((cx + (h - TOTAL / 2) * math.cos(psi) + (TOTAL / 2) * math.cos(psi) * (q > 0.999) * 0, 0.0))
        root[0] = (1 - q) * (W / 2) + q * xo
        root[1] = (1 - q) * zc + q * zo + 0.035 * math.sin(math.pi * q)
        # the direction of the open sheet, from the height it should have over the arm
        sign = 1 if right else -1
        x = xo + sign * s
        if name in ("back", "front"):
            zt = arm_z(x) + OPEN_C[name]
            zt = arm_z(x) + OPEN_C[name] + (zo - arm_z(xo) - OPEN_C[name]) * np.exp(-s / 0.1)
        else:
            base = arm_z(x) + TC + 0.006
            zt = base + (OPEN_C[name] - TC) * swell(s)
            zt = zt + (zo - zt[0]) * np.exp(-s / 0.06)
        slope = np.arctan2(np.gradient(zt), np.gradient(x) * sign)        # angle over the level, seen from the spine outwards
        th_open = slope if right else math.pi - slope
        th_closed = np.full(N, math.pi)
        if right:
            a, b = TIMING[name]
            p = float(sm((u - a) / (b - a)))
            lag = LAG[name]
            e = np.clip(p * (1 + lag) - lag * (s / width), 0, 1)
            e = 0.5 * e + 0.5 * sm(e)
            ang = th_closed + (th_open - th_closed) * e
            if name == "L1":
                ang = ang + math.radians(11) * lift * (s / width) ** 2
        else:
            ang = th_closed + (th_open - th_closed) * q
        angles[name], roots[name] = ang, root
    # in the order of the closed book, each sheet is turned at least as far as the one under it: so they cannot cross
    below = angles["B"]
    for name in ("L1", "L2", "L3", "A", "front"):
        x = np.interp(np.linspace(0, 1, N) * dict((n, w) for n, _, w in SHEETS)[name],
                      np.linspace(0, 1, N) * dict((n, w) for n, _, w in SHEETS)["B"], below) if name == "L1" else below
        if u < 0.999:
            angles[name] = np.minimum(angles[name], x)
        below = angles[name]
    for name, th, width in SHEETS:
        s, ang, root = np.linspace(0, width, N), angles[name], roots[name]
        ds = s[1] - s[0]
        am = (ang[1:] + ang[:-1]) / 2
        P = np.concatenate([[root], root + np.cumsum(np.stack([np.cos(am), np.sin(am)], 1) * ds, 0)])
        # nothing sinks into the wood
        floor = arm_z(P[:, 0]) + (th / 2 if name in ("back", "front") else TC + th / 2 * 0.3)
        P[:, 1] = np.maximum(P[:, 1], floor)
        out[name] = P
    # nor into the sheet under it: keep the order where two sheets lie on one another
    for under, over in (("back", "B"), ("front", "A"), ("A", "L3"), ("L3", "L2"), ("L2", "L1")):
        separate(out, under, over, u)
    return out, q


def separate(out, under, over, u):
    """Where `over` lies (nearly level) above `under`, lift it clear of it."""
    t = {n: th for n, th, _ in SHEETS}
    U, O = out[under], out[over]
    need = (t[under] + t[over]) / 2 * 0.92
    if under == "back":
        order = np.argsort(U[:, 0])
        ux, uz = U[order, 0], U[order, 1]
    else:
        a, b = TIMING[under]
        if u < a + 0.93 * (b - a):                   # still in the air: the angles keep the order
            return
        order = np.argsort(U[:, 0])
        ux, uz = U[order, 0], U[order, 1]
        if u < TIMING[over][0] + 0.93 * (TIMING[over][1] - TIMING[over][0]):
            return
    z = np.interp(O[:, 0], ux, uz, left=-9, right=-9) + need * np.clip(np.linspace(0, 6, len(O)), 0, 1)
    O[:, 1] = np.maximum(O[:, 1], z)


# ---------- the printed faces

def page_image(seed, gutter):
    """gutter = +1: the spine is at the picture's right edge (a left-hand page), -1: at its left."""
    S = 6
    w, h = round(W * 100) * S, round(H * 100) * S
    im = Image.new("RGB", (w, h), "#F8F5EC")
    d = ImageDraw.Draw(im)

    def frame(m, lw, col):
        d.rectangle([m * S, m * S, w - m * S, h - m * S], outline=col, width=round(lw * S))

    frame(10, 2.4, GOLD)
    frame(15, 1.1, GOLD)
    y0, n = 30, 13
    pitch = (H * 100 - 2 * y0) / (n - 1)
    x0, x1 = 23, W * 100 - 23
    r = np.random.default_rng(seed)
    marked = {2, 6, 9}
    for i in range(n):
        y = y0 + i * pitch
        a, b = x0, x1
        if i == n - 1:
            a, b = x0 + 30, x1 - 30
        if i in marked:
            a = x0 + 11
            mx = x0 + 3.6
            d.ellipse([(mx - 4.2) * S, (y - 4.2) * S, (mx + 4.2) * S, (y + 4.2) * S], outline=GOLD, width=round(1.4 * S))
            d.ellipse([(mx - 1.4) * S, (y - 1.4) * S, (mx + 1.4) * S, (y + 1.4) * S], fill=GOLD)
        d.line([(a * S, y * S), (b * S, y * S)], fill="#9EA3B1", width=round(2.5 * S))
        for x in (a, b):
            d.ellipse([(x - 1.25) * S, (y - 1.25) * S, (x + 1.25) * S, (y + 1.25) * S], fill="#9EA3B1")
    a = np.asarray(im).astype(np.float32)
    xx = (np.arange(w) + 0.5) / S
    d_gut = (w / S - xx) if gutter > 0 else xx
    shade = 1 - 0.23 * np.exp(-d_gut / 16) + 0.015 * np.exp(-((d_gut - 40) / 22) ** 2)
    return Image.fromarray(np.clip(a * shade[None, :, None], 0, 255).astype(np.uint8))


def star(d, S, cx, cy, r, width, col):
    """An eight-pointed star: two squares, one turned by 45 degrees."""
    for turn in (0, 45):
        pts = [((cx + r * math.cos(math.radians(turn + k * 90))) * S, (cy + r * math.sin(math.radians(turn + k * 90))) * S) for k in range(4)]
        d.line(pts + pts[:2], fill=col, width=round(width * S), joint="curve")


def cover_image():
    S = 6
    w, h = round((W + 0.055) * 100) * S, round((H + 0.09) * 100) * S
    im = Image.new("RGB", (w, h), T.NAVY2)
    d = ImageDraw.Draw(im)
    Wp, Hp = w / S, h / S

    def frame(m, lw):
        d.rectangle([m * S, m * S, w - m * S, h - m * S], outline=GOLD, width=round(lw * S))

    frame(10, 2.0)
    frame(16, 0.9)
    for x, y in ((24, 24), (Wp - 24, 24), (24, Hp - 24), (Wp - 24, Hp - 24)):
        star(d, S, x, y, 6.0, 1.0, GOLD)
    cx, cy = Wp / 2, Hp / 2
    d.ellipse([(cx - 43) * S, (cy - 43) * S, (cx + 43) * S, (cy + 43) * S], outline=GOLD, width=round(1.0 * S))
    star(d, S, cx, cy, 36, 2.0, GOLD)
    star(d, S, cx, cy, 22, 1.0, GOLD)
    d.ellipse([(cx - 7) * S, (cy - 7) * S, (cx + 7) * S, (cy + 7) * S], outline=GOLD, width=round(1.4 * S))
    for dy in (-60, 60):
        y = cy + dy
        d.polygon([(cx * S, (y - 8) * S), ((cx + 5) * S, y * S), (cx * S, (y + 8) * S), ((cx - 5) * S, y * S)], outline=GOLD, width=round(1.0 * S))
    return im


def wood_image():
    w, h = 900, 1200
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = yy + 9 * T.noise2(xx, yy, 2, 420) + 3 * T.noise2(xx, yy, 5, 90)
    g = T.noise2(np.zeros_like(warp), warp, 8, 46) * 0.6 + T.noise2(np.zeros_like(warp), warp, 9, 13) * 0.4
    g = g + 0.25 * T.noise2(xx * 0.08, warp, 4, 9)
    base = np.array((214, 189, 156), np.float32)
    a = base * (1 + 0.062 * g)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# ---------- building

def materials():
    m = {}
    m["pageL"] = T.printed("page_l", page_image(3, 1), rough=0.95, spec=0.04)
    m["pageR"] = T.printed("page_r", page_image(3, -1), rough=0.95, spec=0.04)
    m["cover"] = T.printed("cover", cover_image(), rough=0.55, spec=0.25, bump=(70, 0.12))
    m["navy"] = rig.mat("navy", T.NAVY2, rough=0.55, spec=0.25, bump=(70, 0.12))
    m["lining"] = rig.mat("lining", "#D5DCEA", rough=0.95, spec=0.03)
    m["edge"] = rig.mat("edge", "#E4E1D8", rough=0.95, spec=0.03)
    m["edge2"] = rig.mat("edge2", "#C9C8C6", rough=0.95, spec=0.03)
    m["wood"] = T.printed("wood", wood_image(), rough=0.62, spec=0.25, bump=(30, 0.08))
    m["inlay"] = rig.mat("inlay", "#A98C69", rough=0.6, spec=0.2)
    m["ribbon"] = rig.mat("ribbon", T.NAVY2, rough=0.5, spec=0.3)
    return m


def normals(P):
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return np.stack([d[:, 1], -d[:, 0]], 1)          # up, for a sheet that runs to the left


def sheet(name, P, th, height, width, faces, edges, round_=0.035, layers=1):
    """faces = (material of the side that is up in the closed book, the other side); edges = materials of the cut edges."""
    s = np.linspace(0, 1, len(P))
    nrm = normals(P)
    t = np.full(len(P), th)
    if name in ("A", "B"):
        t = th * (0.55 + 0.45 * sm(s * width / 0.22))
    d_tip = (1 - s) * width
    cut = round_ - np.sqrt(np.clip(round_ ** 2 - np.clip(round_ - d_tip, 0, None) ** 2, 0, None))
    half = height / 2 - cut
    for k in range(layers):
        lo, hi = -0.5 + k / layers, -0.5 + (k + 1) / layers
        shrink = 0.011 * (k if name == "B" else layers - 1 - k)     # the leaves of a block step in: their edges are seen
        n_end = len(P) - (int(round(shrink / (width / len(P)))) if layers > 1 else 0)
        V, F, fm, uv = [], [], [], []
        for i in range(n_end):
            for off in (hi, lo):
                p = P[i] + nrm[i] * off * t[i]
                for sy in (-1, 1):
                    V.append((p[0], sy * (half[i] - shrink), p[1]))
        # per point: 0 top -y, 1 top +y, 2 bottom -y, 3 bottom +y

        def quad(ids, mi, uvs=None):
            F.append(ids)
            fm.append(mi)
            uv.extend(uvs or [(0.5, 0.5)] * 4)

        def v01(sy):
            return (sy + 1) / 2

        for i in range(n_end - 1):
            a, b = i * 4, (i + 1) * 4
            quad((a, a + 1, b + 1, b), 0, [(1 - s[i], 0), (1 - s[i], 1), (1 - s[i + 1], 1), (1 - s[i + 1], 0)])
            quad((a + 2, b + 2, b + 3, a + 3), 1, [(s[i], 0), (s[i + 1], 0), (s[i + 1], 1), (s[i], 1)])
            quad((a, b, b + 2, a + 2), 2 + (k % 2))
            quad((a + 1, a + 3, b + 3, b + 1), 2 + (k % 2))
        e = (n_end - 1) * 4
        quad((e, e + 1, e + 3, e + 2), 2 + (k % 2))
        quad((0, 2, 3, 1), 2 + (k % 2))
        T.mesh(f"{name}{k}", V, F, [faces[0], faces[1], edges[0], edges[1]], fmat=fm, uvs=uv, sharp=50)


def spine(C, m):
    """The back of the book: a rounded strip through the roots of all the sheets."""
    roots = np.array([C[n][0] for n, _, _ in SHEETS])
    a, b = roots[0], roots[-1]
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    out = np.array((d[1], -d[0]))
    a, b = a - d * 0.022, b + d * 0.022
    pts = [a + (b - a) * k + out * (0.012 + 0.040 * math.sin(math.pi * k)) * math.sin(math.pi * min(max(k, 0.02), 0.98)) ** 0.25
           for k in np.linspace(0, 1, 24)]
    P = np.array(pts)
    P[:, 1] = np.maximum(P[:, 1], arm_z(P[:, 0]) + 0.012)
    V, F = [], []
    for p in P:
        V += [(p[0], -(H + 0.09) / 2 + 0.004, p[1]), (p[0], (H + 0.09) / 2 - 0.004, p[1])]
    for i in range(len(P) - 1):
        F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    o = T.mesh("spine", V, F, [m["navy"]], sharp=80)
    so = o.modifiers.new("t", "SOLIDIFY")
    so.thickness, so.offset = 0.022, 0


def ribbon(C, m):
    """A navy marker in the gutter, on the lower half of the pages, hanging out at the foot."""
    B = C["B"]
    nrm = normals(B)
    i = int(0.05 / (W / (N - 1)))
    p = B[i] + nrm[i] * (0.084 / 2 + 0.008)
    x, z = float(p[0]), float(p[1])
    base = arm_z(x) + 0.014
    ys = [H / 2 - 0.02, 0.2, -H / 2 + 0.1, -H / 2 - 0.005, -H / 2 - 0.055, -DEPTH / 2 + 0.02, -DEPTH / 2 - 0.05, -DEPTH / 2 - 0.11]
    zs = [z - 0.012, z, z, z - 0.008, max(base, z - 0.07), base, base - 0.02, base - 0.07]
    xs = [x, x, x, x, x - 0.01, x - 0.035, x - 0.055, x - 0.072]
    hw = 0.025
    V, F = [], []
    for k in range(len(ys)):
        V += [(xs[k] - hw, ys[k], zs[k]), (xs[k] + hw, ys[k], zs[k])]
    for k in range(len(ys) - 1):
        F.append((2 * k + 2, 2 * k + 3, 2 * k + 1, 2 * k))
    n = len(ys) - 1                                   # the swallow tail
    end = np.array((xs[-1], ys[-1], zs[-1]))
    V += [tuple(end + (0, 0.05, 0.012)), tuple(end + (-hw, -0.045, -0.02)), tuple(end + (hw, -0.045, -0.02))]
    a = 2 * n
    F += [(a, a + 3, a + 2), (a + 1, a + 2, a + 4), (a, a + 2, a + 1)]
    o = T.mesh("ribbon", V, F, [m["ribbon"]], sharp=30)
    so = o.modifiers.new("t", "SOLIDIFY")
    so.thickness, so.offset = 0.007, 0


def stand(m):
    n = 61
    yy = np.linspace(-1, 1, n)

    def end(v):                                       # the outline of an arm's far end: two horns and a soft point between
        a = abs(v)
        return ARM - 0.135 * math.sin(math.pi * min(a / 0.86, 1)) ** 1.2 * (a < 0.86) + 0.025 * math.exp(-(v / 0.09) ** 2)

    def lens(u, y, wid, length, k=28):
        """A pierced oval opening, standing along y."""
        return [(u + wid / 2 * math.cos(a), y + length / 2 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, k, endpoint=False)]

    def star8(u, y, r):
        return [(u + (r if k % 2 == 0 else r * 0.765) * math.cos(k * math.pi / 8), y + (r if k % 2 == 0 else r * 0.765) * math.sin(k * math.pi / 8))
                for k in range(16)]

    for side in (-1, 1):
        poly = [(0.055, -DEPTH / 2)] + [(end(v), v * DEPTH / 2) for v in yy] + [(0.055, DEPTH / 2)]
        holes = [lens(ARM - 0.24, 0.0, 0.10, 0.34), lens(ARM - 0.25, -0.66, 0.09, 0.46), lens(ARM - 0.25, 0.66, 0.09, 0.46),
                 star8(1.22, 0.0, 0.23), lens(1.22, -0.70, 0.15, 0.56), lens(1.22, 0.70, 0.15, 0.56)]
        loops, start = [], 0
        for loop in [poly] + holes:
            loops.append(list(range(start, start + len(loop))))
            start += len(loop)
        flat, _, tris, *_ = delaunay_2d_cdt([Vector(p) for loop in [poly] + holes for p in loop], [], loops, 2, 1e-6)
        k = len(flat)
        V = [(side * u, y, Z0 - BOARD + TANB * u) for u, y in flat] + [(side * u, y, Z0 + TANB * u) for u, y in flat]
        F, directed = [], set()
        for t in tris:
            (x0, y0), (x1, y1), (x2, y2) = (flat[i] for i in t)
            if (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0) < 0:
                t = t[::-1]                                    # counter-clockwise in (u, y)
            directed |= {(t[i], t[(i + 1) % 3]) for i in range(3)}
            up = t if side > 0 else t[::-1]
            F.append(tuple(i + k for i in up))
            F.append(tuple(up[::-1]))
        rim = [(a_, b_) for a_, b_ in directed if (b_, a_) not in directed]          # the outline and the openings
        for a_, b_ in rim:
            f = (b_, a_, a_ + k, b_ + k)
            F.append(f[::-1] if side > 0 else f)
        o = T.mesh("arm", V, F, [m["wood"]], smooth=False)
        uv = o.data.uv_layers.new(name="uv")
        for loop in o.data.loops:
            co = o.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (co.x / 4.4 + 0.5 + 0.07 * side, co.y / 3.0 + 0.5)
        ring = {frozenset((a_ + j, b_ + j)) for a_, b_ in rim for j in (0, k)}       # soften only these edges
        weight = o.data.attributes.new("bevel_weight_edge", "FLOAT", "EDGE")
        weight.data.foreach_set("value", [1.0 if frozenset(e.vertices) in ring else 0.0 for e in o.data.edges])
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.use_clamp_overlap = 0.012, 2, "WEIGHT", True
        # the inlaid line that follows the outline
        pts = [(1.0, -DEPTH / 2 + 0.065)] + [(end(v) - 0.065, v * (DEPTH / 2 - 0.065)) for v in yy] + [(1.0, DEPTH / 2 - 0.065)]
        T.tube("inlay", [(side * u, y, Z0 + TANB * u) for u, y in pts], 0.0085, m["inlay"], caps=False, sides=8)
        # the legs: the same boards carried on past the crossing, down to the table
        leg = [(0.0, Z0 - BOARD - 0.01), (1.46, 0.0)]
        V = []
        for u, z in leg:
            for y in (-DEPTH / 2 + 0.05, DEPTH / 2 - 0.05):
                V += [(side * u, y, z), (side * u, y, z + BOARD * 0.9)]
        F = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (0, 4, 6, 2)]
        o = T.mesh("leg", V, F, [m["wood"]], sharp=30)
    # the interlocking knuckles of the joint
    ys = np.linspace(-DEPTH / 2, DEPTH / 2, 12)
    for i, (y0, y1) in enumerate(zip(ys, ys[1:])):
        side = 1 if i % 2 else -1                     # a finger of one board reaching across into the other
        T.prism("finger", T.rrect(0.17, (y1 - y0) - 0.012, 0.045, cx=side * 0.022), Z0 - BOARD - 0.004, Z0 + 0.003 + 0.002 * (side > 0),
                m["wood"] if i % 2 else m["inlay"], bevel=0.02)


def build(u):
    rig.reset()
    m = materials()
    C, q = curves(u)
    stand(m)
    for name, th, width in SHEETS:
        if name in ("front", "back"):
            faces = (m["cover"], m["lining"]) if name == "front" else (m["lining"], m["navy"])
            sheet(name, C[name], th, H + 0.09, width, faces, (m["navy"], m["navy"]), round_=0.05)
        else:
            sheet(name, C[name], th, H, width, (m["pageL"], m["pageR"]), (m["edge"], m["edge2"]),
                  layers={"A": 3, "B": 4}.get(name, 1))
    spine(C, m)
    ribbon(C, m)
    return C


# ---------- checks

def cross(P, Q):
    """Do the two polylines cross (leaving the roots out)?"""
    a, b = P[6:-1], P[7:]
    c, d = Q[6:-1], Q[7:]

    def side(p, q, r):
        return (q[..., 0] - p[..., 0]) * (r[..., 1] - p[..., 1]) - (q[..., 1] - p[..., 1]) * (r[..., 0] - p[..., 0])

    A, B = a[:, None], b[:, None]
    s1, s2 = side(A, B, c[None]), side(A, B, d[None])
    s3, s4 = side(c[None], d[None], A), side(c[None], d[None], B)
    return int(((s1 * s2 < 0) & (s3 * s4 < 0)).sum())


def check():
    names = [n for n, _, _ in SHEETS]
    for k in range(N_FRAMES):
        C, _ = curves(k / (N_FRAMES - 1))
        bad = [f"{a}x{b}:{cross(C[a], C[b])}" for i, a in enumerate(names) for b in names[i + 1:] if cross(C[a], C[b])]
        wood = min(float((C[n][:, 1] - arm_z(C[n][:, 0])).min()) for n in names)
        top = max(float(C[n][:, 1].max()) for n in names)
        span = (min(float(C[n][:, 0].min()) for n in names), max(float(C[n][:, 0].max()) for n in names))
        print(f"{k:02d} crossings {bad or 'none'}  lowest over the wood {wood:.3f}  highest {top:.2f}  x {span[0]:.2f}..{span[1]:.2f}")


def frame(k):
    build(k / (N_FRAMES - 1))
    T.shoot("quran", *BOX, ANCHOR, frame=k)
    T.cool(rig.ASSETS / f"quran_{k:02d}.png", 16, floor=200)     # cream stays cream, never yellow


if __name__ == "__main__":
    if "check" in sys.argv:
        check()
    else:
        for k in [int(a) for a in sys.argv[1:]] or range(N_FRAMES):
            try:
                frame(k)
            except ValueError:                        # assets/index.json was being written by somebody else just then
                frame(k)
