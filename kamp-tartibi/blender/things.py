"""The six things of the day, seen from straight above: rug, notebook, bowl, book, ball, pillow.

    python3 blender/things.py [names]          e.g. python3 blender/things.py t_ball
    DRAFT=/some/folder python3 blender/things.py ...      quick pictures (PX 0.75, 24 samples) into that folder

The helpers at the top (mesh builders, printed textures, post-processing) are used by dishes.py and quran.py too.
"""
import math
import os
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy                                           # noqa: E402
import rig                                           # noqa: E402

DRAFT = os.environ.get("DRAFT")
if DRAFT:
    rig.ASSETS, rig.PX = Path(DRAFT), float(os.environ.get("DPX", "0.75"))
SAMPLES = 24 if DRAFT else 64
TMP = Path(tempfile.mkdtemp(prefix="tex_"))

NAVY, NAVY2 = "#0F1C3F", "#1B2E5E"
BLUE1, BLUE2, BLUE3, BLUE4 = "#C9D3E3", "#8FA3C4", "#6F86AE", "#4C6391"
WHITE, WOOD = "#F4F6FA", "#D9BE9A"


# ---------- helpers

def shoot(name, w, h, anchor=None, warm=None, **kw):
    """rig.shoot, then take the sun's warm cast out of the whites (warm = how much red may exceed blue, in 1/255)."""
    anchor = anchor or (w / 2, h / 2)
    rig.shoot(name, w, h, anchor, samples=SAMPLES, **kw)
    stem = name if kw.get("frame") is None else f"{name}_{kw['frame']:02d}"
    fade_shadow(rig.ASSETS / f"{stem}_s.png")
    hug_contact(rig.ASSETS / f"{stem}.png", rig.ASSETS / f"{stem}_s.png")
    if warm is not None:
        cool(rig.ASSETS / f"{stem}.png", warm)


def fade_shadow(path, px=20):
    """The faint far skirt of a shadow must not end in a straight line at the edge of its picture."""
    a = np.array(Image.open(path).convert("RGB")).astype(np.float32)
    h, w = a.shape[:2]
    n = px * rig.PX
    wx = smoothstep(0, n, np.minimum(np.arange(w), w - 1 - np.arange(w)).astype(np.float32))
    wy = smoothstep(0, n, np.minimum(np.arange(h), h - 1 - np.arange(h)).astype(np.float32))
    a = np.clip((a - (3, 14, 0)) * (255 / 252, 255 / 241, 1), 0, 255) * np.outer(wy, wx)[..., None]     # the wide faint skirts go
    Image.fromarray((a + 0.5).astype(np.uint8)).save(path, optimize=True)


def hug_contact(picture, shadow):
    """The contact shadow stays close to the thing: its wide thin halo would show as a square on a white table."""
    away = ndimage.distance_transform_edt(np.array(Image.open(picture).convert("RGBA"))[..., 3] < 128) / rig.PX
    a = np.array(Image.open(shadow).convert("RGB")).astype(np.float32)
    a[..., 1] *= 1 - smoothstep(3, 24, away.astype(np.float32))
    Image.fromarray((a + 0.5).astype(np.uint8)).save(shadow, optimize=True)


def cool(path, warm, floor=150):
    a = np.array(Image.open(path).convert("RGBA")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (b >= floor) & (r - b > warm)
    a[..., 0] = np.where(m, b + warm, r)
    a[..., 1] = np.where(m, np.minimum(g, b + (warm * 2) // 3), g)
    Image.fromarray(a.astype(np.uint8)).save(path, optimize=True)


def mesh(name, verts, faces, mats, fmat=None, uvs=None, smooth=True, sharp=40, cols=None):
    """A mesh with several materials; uvs = one (u, v) per face corner; cols = one grey factor or rgb per vertex (attribute 'col')."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.update()
    for m in mats:
        me.materials.append(m)
    if fmat is not None:
        me.polygons.foreach_set("material_index", np.asarray(fmat, np.int32))
    if uvs is not None:
        layer = me.uv_layers.new(name="uv")
        layer.data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    if cols is not None:
        att = me.attributes.new("col", "FLOAT_COLOR", "POINT")
        c = np.ones((len(verts), 4), np.float32)
        c[:, :3] = np.asarray(cols, np.float32).reshape(len(verts), -1)
        att.data.foreach_set("color", c.ravel())
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def vcol(m):
    """Multiply a material's colour by the vertex attribute 'col'."""
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    at, mx = n.new("ShaderNodeAttribute"), n.new("ShaderNodeVectorMath")
    at.attribute_name, mx.operation = "col", "MULTIPLY"
    sock = b.inputs["Base Color"]
    if sock.links:
        l.new(sock.links[0].from_socket, mx.inputs[0])
    else:
        mx.inputs[0].default_value = tuple(sock.default_value)[:3]
    l.new(at.outputs["Color"], mx.inputs[1])
    l.new(mx.outputs[0], sock)
    return m


def printed(name, image, rough=0.85, spec=0.12, bump=None):
    """A material that carries a PIL picture (sRGB)."""
    p = TMP / f"{name}.png"
    image.convert("RGB").save(p)
    m = rig.mat(name, (1, 1, 1), rough=rough, spec=spec, bump=bump)
    n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new("ShaderNodeTexImage")
    t.image, t.extension = bpy.data.images.load(str(p)), "EXTEND"
    l.new(t.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
    return m


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def turn(x, y, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return x * c - y * s, x * s + y * c


def noise2(x, y, seed=0, scale=1.0):
    """Smooth noise in -1..1 from a few sines."""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(6):
        a, k, p = r.uniform(0, 6.28), r.uniform(0.6, 1.6) / scale * 6.28, r.uniform(0, 6.28)
        out = out + np.sin((x * math.cos(a) + y * math.sin(a)) * k + p)
    return out / 3.5


def surface(name, X, Y, Z, zb, material, cols=None, angle=0, at=(0, 0), sharp=60, uv=None):
    """A closed soft solid from a grid: top Z and bottom zb over the points X, Y (all (ny, nx) arrays)."""
    ny, nx = X.shape
    X, Y = turn(X, Y, angle)
    X, Y = X + at[0], Y + at[1]
    zb = np.broadcast_to(zb, Z.shape)
    V = np.concatenate([np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([X, Y, zb], -1).reshape(-1, 3)])
    n = ny * nx
    F = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            F.append((a, a + 1, a + nx + 1, a + nx))
            F.append((n + a + nx, n + a + nx + 1, n + a + 1, n + a))
    rim = ([i for i in range(nx)] + [j * nx + nx - 1 for j in range(1, ny)]
           + [(ny - 1) * nx + i for i in range(nx - 2, -1, -1)] + [j * nx for j in range(ny - 2, 0, -1)])
    for k, a in enumerate(rim):
        b = rim[(k + 1) % len(rim)]
        F.append((b, a, n + a, n + b))
    c = None
    if cols is not None:
        c = np.concatenate([cols.reshape(n, -1)] * 2)
    uvs = None
    if uv is not None:
        u, v = uv
        flat = np.stack([u, v], -1).reshape(-1, 2)
        flat = np.concatenate([flat, flat])
        uvs = [flat[i] for f in F for i in f]
    return mesh(name, V, F, [material], cols=c, sharp=sharp, uvs=uvs)


def prism(name, poly, z0, z1, material, bevel=0.012, segments=3, angle=0, at=(0, 0)):
    """An outline (list of x, y, counter-clockwise) pulled up from z0 to z1, soft edges."""
    n = len(poly)
    P = [(turn(x, y, angle)[0] + at[0], turn(x, y, angle)[1] + at[1]) for x, y in poly]
    V = [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P]
    F = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = mesh(name, V, F, [material], smooth=True, sharp=40)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, segments, "ANGLE"
        b.harden_normals = False
    return o


def rrect(w, h, r, k=8, cx=0, cy=0):
    out = []
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            out.append((cx + sx * (w / 2 - r) + r * math.cos(a), cy + sy * (h / 2 - r) + r * math.sin(a)))
    return out


def tube(name, pts, radius, material, caps=True, sides=12):
    """A round rod along points; radius a number or one per point."""
    P = np.asarray(pts, float)
    R = np.broadcast_to(radius, len(P))
    if caps:
        d0 = P[0] - P[1]
        d1 = P[-1] - P[-2]
        d0, d1 = d0 / np.linalg.norm(d0), d1 / np.linalg.norm(d1)
        P = np.concatenate([[P[0] + d0 * R[0] * f for f in (0.9, 0.6)], P, [P[-1] + d1 * R[-1] * f for f in (0.6, 0.9)]])
        R = np.concatenate([[R[0] * .3, R[0] * .8], R, [R[-1] * .8, R[-1] * .3]])
    V = []
    up = np.array([0, 0, 1.0])
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        t /= np.linalg.norm(t)
        a = np.cross(up if abs(t[2]) < 0.9 else np.array([1.0, 0, 0]), t)
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        for k in range(sides):
            q = 2 * math.pi * k / sides
            V.append(p + R[i] * (math.cos(q) * a + math.sin(q) * b))
    F = []
    for i in range(len(P) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            F.append((a, b, b + sides, a + sides))
    F.append(tuple(range(sides - 1, -1, -1)))
    F.append(tuple((len(P) - 1) * sides + k for k in range(sides)))
    return mesh(name, V, F, [material], sharp=60)


# ---------- 1. the prayer rug

def rug_texture():
    S = 10                                          # picture px per table px; the rug is 82 x 118 px without fringes
    w, h = 82 * S, 118 * S
    im = Image.new("RGB", (w, h), NAVY2)
    d = ImageDraw.Draw(im)

    def rect(m, fill):
        d.rectangle([m * S, m * S, w - m * S, h - m * S], fill=fill)

    rect(2.6, WHITE)
    rect(4.2, BLUE4)
    for x, y in [(x, 8.6) for x in np.linspace(8.6, 73.4, 8)] + [(x, 109.4) for x in np.linspace(8.6, 73.4, 8)] \
            + [(8.6, y) for y in np.linspace(19.8, 98.2, 8)] + [(73.4, y) for y in np.linspace(19.8, 98.2, 8)]:
        r = 2.9
        d.polygon([((x - r) * S, y * S), (x * S, (y - r) * S), ((x + r) * S, y * S), (x * S, (y + r) * S)], fill=WHITE)
    rect(13, WHITE)
    rect(14.8, BLUE1)

    def arch(x0, x1, spring, apex, bottom, fill):
        cx = (x0 + x1) / 2
        half = (x1 - x0) / 2
        pts = [(x0, bottom), (x0, spring)]
        for t in np.linspace(0, 1, 60):             # the pointed mihrab arch: two curves meeting in a point
            p0, p1, p2, p3 = np.array((x0, spring)), np.array((x0, spring - 0.62 * (spring - apex))), \
                np.array((cx - 0.28 * half, apex + 0.36 * (spring - apex))), np.array((cx, apex))
            u = 1 - t
            pts.append(tuple(u ** 3 * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t ** 3 * p3))
        right = [(2 * cx - x, y) for x, y in pts[::-1]]
        d.polygon([(x * S, y * S) for x, y in pts + right], fill=fill)

    arch(19, 63, 54, 21, 101, NAVY)
    arch(22, 60, 55, 26.5, 98, WHITE)
    arch(24.4, 57.6, 55.5, 30.5, 95.6, NAVY2)
    # a small hanging lamp under the point of the arch
    d.line([(41 * S, 33 * S), (41 * S, 46 * S)], fill=BLUE1, width=int(1.1 * S))
    d.polygon([(41 * S, 44 * S), (47 * S, 53 * S), (41 * S, 63 * S), (35 * S, 53 * S)], fill=WHITE)
    d.ellipse([38.6 * S, 50.6 * S, 43.4 * S, 55.4 * S], fill=NAVY2)
    # weave
    a = np.asarray(im).astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    weave = 1 + 0.045 * np.sin(yy / S * 2 * math.pi / 2.1) + 0.03 * np.sin(xx / S * 2 * math.pi / 1.9)
    grain = 1 + 0.05 * noise2(xx / S, yy / S, 3, 7)
    a = a * (weave * grain)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def t_rug():
    rig.reset()
    W, H, th, ang = 0.80, 1.12, 0.032, -12
    face = printed("rugface", rug_texture(), rough=1, spec=0.05, bump=(90, 0.35))
    nx, ny = 70, 100
    u, v = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, ny))
    X = u * W / 2 * (1 + 0.004 * noise2(v, u, 1, 1.2))
    Y = v * H / 2
    edge = np.minimum((1 - np.abs(u)) * W / 2, (1 - np.abs(v)) * H / 2)
    Z = 0.012 + (th - 0.012) * np.sqrt(np.clip(edge / 0.022, 0, 1))
    surface("rug", X, Y, Z, 0.0, face, angle=ang, uv=((u + 1) / 2, (v + 1) / 2))
    thread = rig.mat("fringe", "#E4E8F0", rough=1, spec=0.05)
    r = np.random.default_rng(5)
    for side in (-1, 1):
        for x in np.linspace(-W / 2 + 0.028, W / 2 - 0.028, 17):
            L = 0.085 + r.uniform(-0.012, 0.012)
            dx = r.uniform(-0.016, 0.016)
            pts = [(x, side * (H / 2 - 0.01), 0.018), (x + dx * 0.4, side * (H / 2 + L * 0.5), 0.011),
                   (x + dx, side * (H / 2 + L), 0.01)]
            tube("fr", [(*turn(px, py, ang), pz) for px, py, pz in pts], [0.012, 0.01, 0.011], thread, sides=8)
    shoot("t_rug", 150, 150, warm=6)


# ---------- 2. the notebook

def page_texture_note(side):
    S = 8
    w, h = 57 * S, 90 * S
    im = Image.new("RGB", (w, h), "#F6F7FA")
    d = ImageDraw.Draw(im)
    for y in np.arange(14, 86, 7.4):
        d.line([(5 * S if side > 0 else 4 * S, y * S), (w - (4 * S if side > 0 else 5 * S), y * S)], fill="#98AACB", width=int(1.0 * S))
    for y in np.linspace(9, 81, 9):                  # punched holes by the rings
        x = 3.0 if side > 0 else 54.0
        d.ellipse([(x - 1.4) * S, (y - 1.4) * S, (x + 1.4) * S, (y + 1.4) * S], fill="#46567E")
    return im


def t_notebook():
    rig.reset()
    ang = 8
    cover = rig.mat("cover", NAVY2, rough=0.7, bump=(60, 0.2))
    prism("cov", rrect(1.31, 0.99, 0.055), 0.0, 0.035, cover, bevel=0.012, angle=ang)
    under = rig.mat("under", "#E7EAF1", rough=0.9)
    PW, PH = 0.585, 0.91
    for side in (-1, 1):
        face = printed(f"note{side}", page_texture_note(side), rough=0.95, spec=0.05)
        for k, (dw, z) in enumerate([(0.014, 0.05), (0.007, 0.064)]):          # the pages under the top one
            prism("stack", rrect(PW + dw, PH + dw, 0.02, cx=side * (0.03 + (PW + dw) / 2)), z - 0.015, z, under, bevel=0.004, angle=ang)
        nx, ny = 60, 40
        s, v = np.meshgrid(np.linspace(0, 1, nx), np.linspace(-1, 1, ny))
        lift = 0.085 * (1 - np.exp(-s * PW / 0.055)) - 0.034 * s ** 1.6
        X = side * (0.028 + s * PW)
        Y = v * PH / 2 * (1 + 0.006 * np.sin(s * 3.14))
        Z = 0.058 + lift + 0.004 * s ** 4 * (1 - v ** 2)
        u = s if side > 0 else 1 - s
        if side < 0:
            X, Y, Z, u, v2 = X[:, ::-1], Y[:, ::-1], Z[:, ::-1], u[:, ::-1], v[:, ::-1]
        else:
            v2 = v
        surface("page", X, Y, Z, Z - 0.012, face, angle=ang, uv=(u, (v2 + 1) / 2))
    wire = rig.mat("wire", "#5E739E", rough=0.35, spec=0.5, Metallic=0.6)
    for y in np.linspace(-0.37, 0.37, 9):
        pts = [(0.072 * math.cos(a), y - 0.012 + 0.024 * a / math.pi, 0.075 + 0.062 * math.sin(a)) for a in np.linspace(0, math.pi, 20)]
        tube("ring", [(*turn(px, py, ang), pz) for px, py, pz in pts], 0.0125, wire, sides=8)
    # the pen, across the right page
    body = rig.mat("pen", NAVY, rough=0.38, spec=0.4)
    metal = rig.mat("penmetal", "#B9C4D8", rough=0.3, spec=0.5, Metallic=0.7)
    a, b = np.array((0.02, -0.34)), np.array((0.60, 0.31))
    d = (b - a) / np.linalg.norm(b - a)
    L = np.linalg.norm(b - a)

    def at(t, z=0.19, off=0):
        p = a + d * t * L + np.array((-d[1], d[0])) * off
        return (*turn(p[0], p[1], ang), z)

    tube("barrel", [at(t) for t in np.linspace(0.16, 1.0, 20)], 0.043, body)
    tube("cone", [at(t) for t in (0.0, 0.035, 0.08, 0.13, 0.17)], [0.006, 0.014, 0.027, 0.037, 0.042], metal, caps=False)
    tube("point", [at(t) for t in (-0.015, 0.012)], 0.008, body)
    tube("band", [at(t) for t in (0.66, 0.71)], 0.047, metal, caps=False)
    tube("clip", [at(t, 0.238, 0.012) for t in np.linspace(0.69, 0.95, 8)], 0.0135, metal)
    shoot("t_notebook", 150, 150, warm=4)


# ---------- 3. the bowl of soup

def t_bowl():
    rig.reset()
    cx, cy = -0.15, 0.02
    china = rig.mat("china", "#F5F7FB", rough=0.3, spec=0.35)
    blue = rig.mat("chinablue", NAVY2, rough=0.3, spec=0.35)
    R = 0.47
    prof = [(0, 0.0), (0.22, 0.0), (0.24, 0.035), (0.31, 0.06), (0.40, 0.135), (0.45, 0.23), (R, 0.31), (R - 0.004, 0.327),
            (R - 0.016, 0.336), (R - 0.030, 0.334), (R - 0.052, 0.326), (R - 0.066, 0.315), (R - 0.070, 0.305), (R - 0.078, 0.285),
            (0.36, 0.23), (0.31, 0.16), (0.2, 0.10), (0.0, 0.09)]
    fine = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for t in np.linspace(0, 1, 5)[:-1]:
            fine.append((r0 + (r1 - r0) * t, z0 + (z1 - z0) * t))
    fine.append(prof[-1])
    o = rig.lathe("bowl", fine, china, steps=160)
    o.data.materials.append(blue)
    for p in o.data.polygons:
        c = p.center
        r = math.hypot(c.x, c.y)
        if (R - 0.052 < r < R - 0.014 and c.z > 0.3) or (R - 0.094 < r < R - 0.082 and c.z > 0.24):
            p.material_index = 1
    o.location = (cx, cy, 0)
    # the broth: a pale, clear surface with a soft ring where it meets the wall
    Rs, zs = 0.385, 0.262
    rr, tt = np.meshgrid(np.linspace(0, 1, 30), np.linspace(0, 2 * math.pi, 120))
    V = np.stack([cx + rr * Rs * np.cos(tt), cy + rr * Rs * np.sin(tt), np.full_like(rr, zs) + 0.004 * rr ** 8], -1).reshape(-1, 3)
    ny, nx = rr.shape
    F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    base = np.array(rig.srgb("#C4AD94"))
    shade = 1 - 0.20 * smoothstep(0.6, 1.0, rr) + 0.07 * noise2(rr * np.cos(tt), rr * np.sin(tt), 11, 0.7) * (1 - rr ** 4)
    mesh("broth", V, F, [vcol(rig.mat("broth", tuple(base), rough=0.32, spec=0.25))], cols=np.repeat(shade.reshape(-1, 1), 3, 1))
    r = np.random.default_rng(2)

    def blob(x, y, rx, ry, rz, mat, rot, seed, square=0.6, z=zs):
        nu, nv = 28, 14
        V, F = [], []
        for j in range(nv + 1):
            ph = -math.pi / 2 + math.pi * j / nv
            for i in range(nu):
                th = 2 * math.pi * i / nu
                c = [math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph)]
                c = [math.copysign(abs(q) ** square, q) for q in c]
                k = 1 + 0.10 * float(noise2(np.float64(c[0] + c[2]), np.float64(c[1] - c[2]), seed, 1.6))
                px, py = turn(c[0] * rx * k, c[1] * ry * k, rot)
                V.append((cx + x + px, cy + y + py, z + c[2] * rz * k))
        for j in range(nv):
            for i in range(nu):
                a, b = j * nu + i, j * nu + (i + 1) % nu
                F.append((a, b, b + nu, a + nu))
        mesh("piece", V, F, [mat], sharp=80)

    meat = rig.mat("meat", "#76574F", rough=0.7, bump=(30, 0.8))
    potato = rig.mat("potato", "#EFE5D0", rough=0.6, bump=(25, 0.3))
    noodle = rig.mat("noodle", "#F1ECE2", rough=0.45)
    # square noodles, lying in the broth
    for x, y, a, s, z in [(-0.19, 0.03, 20, 0.18, 0.012), (0.09, -0.19, -30, 0.17, 0.014), (0.05, 0.20, 50, 0.16, 0.011)]:
        u, v = np.meshgrid(np.linspace(-1, 1, 16), np.linspace(-1, 1, 16))
        Z = zs + z + 0.005 * noise2(u, v, int(a) % 7, 2.0)
        surface("noodle", u * s / 2 * (1 + 0.05 * v), v * s / 2, Z, Z - 0.014, noodle, angle=a, at=(cx + x, cy + y))
    blob(0.085, 0.075, 0.115, 0.095, 0.052, meat, 25, 4, 0.65)
    blob(-0.09, -0.135, 0.095, 0.082, 0.045, meat, -40, 8, 0.65)
    blob(-0.085, 0.145, 0.100, 0.088, 0.05, potato, 35, 5, 0.6)
    blob(0.185, -0.075, 0.084, 0.078, 0.045, potato, -15, 9, 0.6)
    onion = rig.mat("onion", "#F7F5F0", rough=0.4)
    for x, y, rad in [(-0.015, 0.005, 0.058), (0.20, 0.12, 0.046), (-0.215, -0.075, 0.040)]:        # rings of onion
        tube("onion", [(cx + x + rad * math.cos(a), cy + y + rad * math.sin(a), zs + 0.016) for a in np.linspace(0, 2 * math.pi, 40)],
             0.0095, onion, caps=False, sides=8)
    # the napkin and the spoon
    cloth = rig.mat("napkin", "#9AADCD", rough=1, spec=0.05, bump=(70, 0.4))
    nx0 = 0.50
    for k, (dx, dy, z) in enumerate([(0.0, 0.0, 0.0), (0.012, 0.0, 0.025)]):
        u, v = np.meshgrid(np.linspace(-1, 1, 36), np.linspace(-1, 1, 70))
        w, h = 0.29 - 0.03 * k, 0.86 - 0.02 * k
        edge = np.minimum((1 - np.abs(u)) * w / 2, (1 - np.abs(v)) * h / 2)
        Z = z + 0.008 + 0.022 * np.sqrt(np.clip(edge / 0.02, 0, 1)) + 0.003 * noise2(u * w, v * h, 4 + k, 0.3)
        col = np.ones_like(u)
        if k:
            col = np.where(np.abs(u - 0.62) < 0.09, 1.55, 1.0)
        m = vcol(rig.mat(f"napkin{k}", "#9AADCD", rough=1, spec=0.05, bump=(70, 0.4)))
        surface("napkin", u * w / 2, v * h / 2, Z, z, m, cols=np.repeat(col[..., None], 3, -1), angle=-4, at=(nx0 + dx, -0.01 + dy))
    steel = rig.mat("steel", "#C3CCDD", rough=0.3, spec=0.5, Metallic=0.75)
    sx, sy, sa, z = nx0 - 0.005, 0.0, -4, 0.072

    def sp(x, y, zz):
        px, py = turn(x, y, sa)
        return (sx + px, sy + py, zz)

    # the hollow of the spoon
    rr, tt = np.meshgrid(np.linspace(0, 1, 20), np.linspace(0, 2 * math.pi, 60))
    ex, ey = 0.092, 0.135
    zr = z + 0.045
    X = rr * ex * np.cos(tt) * (1 - 0.06 * np.sin(tt))
    Y = 0.22 + rr * ey * np.sin(tt)
    V = [sp(x, y, zr - 0.05 * (1 - q * q)) for x, y, q in zip(X.ravel(), Y.ravel(), rr.ravel())]
    ny, nx = rr.shape
    F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    o = mesh("spoonbowl", V, F, [steel], sharp=80)
    so = o.modifiers.new("t", "SOLIDIFY")
    so.thickness, so.offset = 0.014, 0
    tube("lip", [sp(ex * math.cos(t) * (1 - 0.06 * math.sin(t)), 0.22 + ey * math.sin(t), zr) for t in np.linspace(0, 2 * math.pi, 60)],
         0.0095, steel, caps=False, sides=8)
    hy = np.linspace(0.092, -0.37, 24)
    tt = (0.092 - hy) / 0.462
    tube("handle", [sp(0, y, z + 0.030 - 0.02 * math.sin(math.pi * t)) for y, t in zip(hy, tt)],
         0.017 + 0.022 * smoothstep(0.4, 1.0, tt), steel)
    shoot("t_bowl", 150, 150)
    cool(rig.ASSETS / "t_bowl.png", 8, floor=232)     # only the whites; the soup keeps its beige


# ---------- 4. two books

def book(name, w, h, z, cover_col, angle, at, pages_t=0.085, frame_col=BLUE1, ribbon=None):
    cm = rig.mat(name + "c", cover_col, rough=0.62, spec=0.25, bump=(80, 0.15))
    paper = rig.mat(name + "p", "#F2F3F6", rough=0.95, spec=0.05)
    edge = rig.mat(name + "e", "#8E9AB6", rough=1, spec=0)
    ct = 0.028
    fore = 0.052                                        # how much of the leaves shows beyond the upper cover (right and below)
    kw = dict(angle=angle, at=at)

    def part(x0, x1, y0, y1, za, zb, m, r=0.02, bv=0.01):
        prism(name, rrect(x1 - x0, y1 - y0, r, cx=(x0 + x1) / 2, cy=(y0 + y1) / 2), za, zb, m, bevel=bv, **kw)

    L, R, B, T = -w / 2, w / 2, -h / 2, h / 2
    part(L, R, B, T, z, z + ct, cm)
    n = 4
    for k in range(n):                                  # the leaves, stepping in as they go up, so that their edge is seen from above
        q = k / (n - 1)
        za = z + ct + pages_t * k / n
        part(L + 0.03, R - 0.010 - fore * q * 0.95, B + 0.012 + fore * q * 0.95, T - 0.012, za, za + pages_t / n,
             paper if k % 2 == 0 else rig.mat(name + f"q{k}", "#DDE2EC", rough=1, spec=0), r=0.008, bv=0.003)
    zt = z + ct + pages_t
    part(L, R - fore - 0.006, B + fore + 0.006, T, zt, zt + ct + 0.006, cm)
    top = zt + ct + 0.006
    # the rounded back
    tube(name + "spine", [(*np.add(turn(L + 0.035, y, angle), at), zt - pages_t / 2 + 0.014) for y in np.linspace(B + 0.085, T - 0.07, 8)],
         (pages_t + 2 * ct) / 2 + 0.004, cm, sides=20)
    fm = rig.mat(name + "f", frame_col, rough=0.6)
    # the groove of the hinge and one quiet frame and label on the cover
    part(L + 0.085, L + 0.097, B + fore + 0.02, T - 0.015, top - 0.004, top + 0.002, edge, r=0.003, bv=0.001)
    x0, x1, y0, y1 = L + 0.15, R - fore - 0.07, B + fore + 0.075, T - 0.07
    for a, b, c, d in [(x0, x1, y0, y0 + 0.016), (x0, x1, y1 - 0.016, y1), (x0, x0 + 0.016, y0 + 0.016, y1 - 0.016), (x1 - 0.016, x1, y0 + 0.016, y1 - 0.016)]:
        part(a, b, c, d, top - 0.004, top + 0.004, fm, r=0.004, bv=0.001)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    part(mx - 0.13, mx + 0.13, my + 0.05, my + 0.16, top - 0.004, top + 0.005, fm, r=0.015, bv=0.002)
    if ribbon:
        rm = rig.mat(name + "r", ribbon, rough=0.6, spec=0.3)
        rx = 0.10
        poly = [(rx - 0.038, B + 0.05), (rx - 0.038 + 0.03, B - 0.20), (rx + 0.03, B - 0.16), (rx + 0.072, B - 0.20),
                (rx + 0.038, B + 0.05)]
        prism(name + "rib", poly, zt - 0.05, zt - 0.036, rm, bevel=0.002, **kw)


def t_book():
    rig.reset()
    book("low", 0.88, 1.08, 0.0, "#8198C0", -12, (-0.01, 0.01), frame_col=WHITE)
    book("top", 0.69, 0.90, 0.143, NAVY2, 9, (0.015, 0.02), frame_col="#A9B9D6", ribbon="#E9EDF5")
    shoot("t_book", 150, 150, (72, 72), warm=5)


# ---------- 5. the football

def ball_faces():
    phi = (1 + 5 ** 0.5) / 2
    ico = []
    for a, b in ((1, phi), (-1, phi), (1, -phi), (-1, -phi)):
        ico += [(0, a, b), (a, b, 0), (b, 0, a)]
    ico = np.array(ico, float)
    d = np.linalg.norm(ico[:, None] - ico[None], axis=-1)
    nb = [list(np.where(np.abs(d[i] - 2) < 1e-6)[0]) for i in range(12)]

    def cut(i, j):
        return ico[i] + (ico[j] - ico[i]) / 3

    def order(pts, c):
        n = c / np.linalg.norm(c)
        e1 = pts[0] - c
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(n, e1)
        return sorted(pts, key=lambda p: math.atan2((p - c) @ e2, (p - c) @ e1))

    faces = []
    for i in range(12):
        pts = [cut(i, j) for j in nb[i]]
        faces.append(order(pts, np.mean(pts, 0)))
    for i in range(12):
        for j in nb[i]:
            for k in nb[i]:
                if i < j < k and k in nb[j]:
                    pts = [cut(a, b) for a, b in ((i, j), (j, i), (j, k), (k, j), (k, i), (i, k))]
                    faces.append(order(pts, np.mean(pts, 0)))
    assert len(faces) == 32
    return faces


def t_ball():
    rig.reset()
    R = 0.45
    faces = ball_faces()
    circ = np.linalg.norm(faces[0][0])
    # turn a pentagon towards the camera, a little off the middle (up and to the left)
    c0 = np.mean(faces[0], 0)
    c0 /= np.linalg.norm(c0)
    el, az = math.radians(19), math.radians(128)
    goal = np.array((math.sin(el) * math.cos(az), math.sin(el) * math.sin(az), math.cos(el)))
    v, c = np.cross(c0, goal), c0 @ goal
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    M = np.eye(3) + K + K @ K / (1 + c)
    spin = math.radians(14)
    K2 = np.array([[0, -goal[2], goal[1]], [goal[2], 0, -goal[0]], [-goal[1], goal[0], 0]])
    M = (np.eye(3) + math.sin(spin) * K2 + (1 - math.cos(spin)) * K2 @ K2) @ M
    N = 26
    V, F, fm, col = [], [], [], []
    for poly in faces:
        P = [p / circ for p in poly]                    # on the unit sphere
        n = len(P)
        cen = np.mean(P, 0)
        apo = np.linalg.norm((P[0] + P[1]) / 2 - cen)
        for s in range(n):
            a, b = P[s], P[(s + 1) % n]
            base = len(V)
            idx = {}
            for i in range(N + 1):
                q = 1 - i / N                           # weight of the centre
                q = q ** 1.0
                for j in range(i + 1):
                    w = (1 - q)
                    tb = w * (j / i) if i else 0
                    p = cen * q + a * (w - tb) + b * tb
                    u = p / np.linalg.norm(p)
                    dist = q * apo                      # distance to the seam
                    seam = math.exp(-(dist / 0.024) ** 2)
                    puff = 1 - math.exp(-dist / 0.07)
                    rad = R * (1 - 0.040 * seam + 0.008 * (puff - 1))
                    idx[i, j] = len(V)
                    V.append(M @ u * rad + np.array((0, 0, R)))
                    col.append(1.0)
            for i in range(N):
                for j in range(i + 1):
                    F.append((idx[i, j], idx[i + 1, j], idx[i + 1, j + 1]))
                    fm.append(0 if n == 5 else 1)
                    if j < i:
                        F.append((idx[i, j], idx[i + 1, j + 1], idx[i, j + 1]))
                        fm.append(0 if n == 5 else 1)
            for i in range(N + 1):
                for j in range(i + 1):
                    dist = (1 - i / N) * apo
                    col[idx[i, j]] = (math.exp(-(dist / 0.017) ** 2), n)
    # the seam line: the same blue-grey on both sides of it
    seamc = np.array(rig.srgb("#7E8FB4"))
    cols = []
    for k, n in col:
        base = np.array(rig.srgb("#132348" if n == 5 else "#F3F5F9"))
        target = seamc if n == 6 else np.array(rig.srgb("#4A5C88"))
        cols.append(base + (target - base) * k)
    mats = [vcol(rig.mat("five", (1, 1, 1), rough=0.48, spec=0.25, bump=(120, 0.12))),
            vcol(rig.mat("six", (1, 1, 1), rough=0.48, spec=0.25, bump=(120, 0.12)))]
    V = np.array(V)
    o = mesh("ball", V, F, mats, fmat=fm, cols=np.array(cols), sharp=80)
    # weld the edges of the faces so that the leather is one skin
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(o.data)
    bm.free()
    shoot("t_ball", 150, 150, (60, 60), warm=3)


# ---------- 6. the pillow and the blanket

def t_pillow():
    rig.reset()
    ang = 9
    A, B, Hh = 0.61, 0.49, 0.20
    at = (-0.01, 0.015)

    def top(x, y):
        """The pillow's upper skin (in its own axes)."""
        u = np.clip(x / (A * (0.86 + 0.14 * np.clip(y / B, -1, 1) ** 2)), -1, 1)
        v = np.clip(y / (B * (0.86 + 0.14 * np.clip(x / A, -1, 1) ** 2)), -1, 1)
        h = np.clip((1 - np.abs(u) ** 2.4) * (1 - np.abs(v) ** 2.4), 0, 1) ** 0.48
        dent = 0.11 * np.exp(-(((x + 0.02) / 0.23) ** 2 + ((y - 0.17) / 0.15) ** 2))
        wr = 0
        for cx, cy, a in ((-1, 1, -36), (1, 1, 34), (1, -1, -40), (-1, -1, 34)):      # creases that run in from the corners
            dx, dy = x - cx * A * 0.80, y - cy * B * 0.80
            px, py = turn(dx, dy, -a)
            wr = wr - 0.030 * np.exp(-(px / 0.20) ** 2 - (py / 0.024) ** 2)
        return 0.06 + Hh * h - dent * h + wr * h + 0.006 * noise2(x, y, 7, 0.45) * h

    ux = np.sin(np.linspace(-math.pi / 2, math.pi / 2, 150))
    u, v = np.meshgrid(ux, ux)
    X = u * A * (0.86 + 0.14 * v ** 2)
    Y = v * B * (0.86 + 0.14 * u ** 2)
    Z = top(X, Y)
    zb = 0.055 - 0.055 * ((1 - np.abs(u) ** 4) * (1 - np.abs(v) ** 4)) ** 0.4
    pm = rig.mat("pillow", "#EEF1F8", rough=0.92, spec=0.08, bump=(55, 0.18))
    surface("pillow", X, Y, Z, zb, pm, angle=ang, at=at, sharp=70)
    piping = rig.mat("piping", BLUE2, rough=0.8)
    edge = [(X[0, i], Y[0, i]) for i in range(150)] + [(X[j, -1], Y[j, -1]) for j in range(1, 150)] \
        + [(X[-1, i], Y[-1, i]) for i in range(148, -1, -1)] + [(X[j, 0], Y[j, 0]) for j in range(148, -1, -1)]
    tube("piping", [(*np.add(turn(x, y, ang), at), 0.058) for x, y in edge[::3] + edge[:1]], 0.0125, piping, sides=8)
    # the folded blanket across the lower end
    bm = vcol(rig.mat("blanket", "#6F86AE", rough=1, spec=0.03, bump=(45, 0.6)))

    def fold(x0, x1, y0, y1, lift, th, seed, stripes):
        u, v = np.meshgrid(np.linspace(0, 1, 220), np.linspace(0, 1, 220))
        x = x0 + (x1 - x0) * u + 0.010 * noise2(v, u, seed, 0.6)
        y = y0 + (y1 - y0) * v + 0.012 * noise2(u, v, seed + 1, 0.5)
        e = np.minimum(np.minimum(u, 1 - u) * (x1 - x0), np.minimum(v, 1 - v) * (y1 - y0))
        roll = np.sqrt(np.clip(1 - (1 - np.clip(e / 0.07, 0, 1)) ** 2, 0, 1))
        base = top(x * 0.93, np.maximum(y, -B * 0.74)) + lift
        Z = base + th * roll + 0.006 * noise2(x, y, seed + 2, 0.3)
        col = np.ones((*u.shape, 3))
        white = np.array(rig.srgb("#EEF1F7")) / np.array(rig.srgb("#6F86AE"))
        for s0, s1 in stripes:
            k = (smoothstep(s0 - 0.004, s0 + 0.004, y) * (1 - smoothstep(s1 - 0.004, s1 + 0.004, y)))[..., None]
            col = col * (1 - k) + white * k
        surface("fold", x, y, Z, np.maximum(base - 0.08, 0.004), bm, cols=col, angle=ang - 4, at=at, sharp=75)

    fold(-0.54, 0.55, -0.545, -0.075, 0.015, 0.050, 20, [(-0.415, -0.375), (-0.34, -0.315)])
    fold(-0.53, 0.54, -0.235, -0.050, 0.072, 0.048, 30, [])
    shoot("t_pillow", 150, 150, (73, 73), warm=4)


ALL = dict(t_rug=t_rug, t_notebook=t_notebook, t_bowl=t_bowl, t_book=t_book, t_ball=t_ball, t_pillow=t_pillow)

if __name__ == "__main__":
    for n in sys.argv[1:] or ALL:
        ALL[n]()
