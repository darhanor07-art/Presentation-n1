"""The room of slide 4 and the people in it, seen straight from above: room, door, cushion, person_a/b/c, speaker, bookp 00-07, pageturn 00-07.

    python3 blender/room.py                  # everything
    python3 blender/room.py person_a door    # only those

100 table px = 1 unit; x to the right, y up (= the picture's up). The heads are not here: the film draws them as navy beads (d 60) at the origins.
"""
import json
import math
import shutil
import sys
from pathlib import Path

import bpy  # first: it brings bmesh and mathutils
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rig  # noqa: E402

SAMPLES = 64
NAVY, NAVY2, DUSK, STEEL, MIST, PALE = "#0F1C3F", "#1B2E5E", "#4C6391", "#6F86AE", "#8FA3C4", "#C9D3E3"
WHITE, WOOD = "#F4F6FA", "#D9BE9A"
CARPET = "#E9ECF2"


# ---------------------------------------------------------------- builders

def mats(**kw):
    return {k: rig.mat(k, v, rough=0.85, spec=0.15) for k, v in kw.items()}


def bake(o):
    """Apply an object's modifiers to its mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    return o


def capsule(bm, p0, p1, r0, r1, squash=1.0):
    """The hull of two balls, squashed in z about its own middle; appended to the bmesh."""
    part = bmesh.new()
    mid = (p0[2] + p1[2]) / 2
    for p, r in ((p0, r0), (p1, r1)):
        for v in bmesh.ops.create_icosphere(part, subdivisions=4, radius=r)["verts"]:
            v.co += Vector(p)
    for v in part.verts:
        v.co.z = mid + (v.co.z - mid) * squash
    hull = bmesh.ops.convex_hull(part, input=part.verts)
    bmesh.ops.delete(part, geom=list({g for g in hull["geom_interior"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
    tmp = bpy.data.meshes.new("part")
    part.to_mesh(tmp)
    part.free()
    bm.from_mesh(tmp)
    bpy.data.meshes.remove(tmp)


def blob(name, parts, material, voxel=0.014, smooth=6, folds=()):
    """Capsules melted into one soft solid. folds: (centre xy, direction in degrees, length, width, depth) creases."""
    bm = bmesh.new()
    for p in parts:
        capsule(bm, *p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new("remesh", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", voxel, True
    s = o.modifiers.new("smooth", "SMOOTH")
    s.factor, s.iterations = 0.6, smooth
    bake(o)
    me = o.data
    if folds:
        n = len(me.vertices)
        co, no = np.empty(n * 3), np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        me.vertex_normals.foreach_get("vector", no)
        co, no = co.reshape(n, 3), no.reshape(n, 3)
        d = np.zeros(n)
        for (cx, cy), ang, length, width, depth in folds:
            a = math.radians(ang)
            u = (co[:, 0] - cx) * math.cos(a) + (co[:, 1] - cy) * math.sin(a)
            v = -(co[:, 0] - cx) * math.sin(a) + (co[:, 1] - cy) * math.cos(a)
            q = (v / width) ** 2
            d += depth * (1 - 2 * q) * np.exp(-q - (u / length) ** 2)
        co += no * (d * np.clip(no[:, 2] * 2, 0, 1))[:, None]
        me.vertices.foreach_set("co", co.ravel())
        me.update()
    me.materials.clear()
    me.materials.append(material)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o


def prism(name, outline, z0, z1, material, bevel=0.0, segments=4):
    """An upright prism over a polygon [(x, y), ...]."""
    n = len(outline)
    v = [(x, y, z) for z in (z0, z1) for x, y in outline]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = rig.add(name, v, f, material)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, segments, "ANGLE"
    return o


def rounded(w, d, r, n=10, cx=0.0, cy=0.0):
    """Outline of a rounded rectangle."""
    out = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(n + 1):
            a = math.radians(90 * k + 90 * i / n)
            out.append((cx + sx * (w / 2 - r) + r * math.cos(a), cy + sy * (d / 2 - r) + r * math.sin(a)))
    return out


def tube(name, pts, radius, material, closed=False):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", radius, 4, True
    s = c.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new(name, c)
    c.materials.append(material)
    bpy.context.scene.collection.objects.link(o)
    return o


def shoot(name, w, h, anchor, frame=None, fade=26):
    """rig.shoot, then the shadow picture runs out softly before its own edge: the sky's shade of a thing is wider than any box."""
    rig.shoot(name, w, h, anchor, frame=frame, samples=SAMPLES)
    path = rig.ASSETS / f"{name if frame is None else f'{name}_{frame:02d}'}_s.png"
    a = np.asarray(Image.open(path), np.float32)
    H, W = a.shape[:2]
    d = np.minimum(np.minimum(*np.mgrid[0:H, 0:W]), np.minimum(*np.mgrid[H - 1:-1:-1, W - 1:-1:-1]))
    t = np.clip(d / (fade * rig.PX), 0, 1)
    Image.fromarray((a * (t * t * (3 - 2 * t))[..., None] + 0.5).astype(np.uint8)).save(path, optimize=True)


# ---------------------------------------------------------------- the cushion

def cushion(m, angle=0.0):
    """A square soft seat: 104 x 104 x 16, piping round its middle seam, a shallow dent."""
    a, h, n = 0.52, 0.16, 120
    R = Matrix.Rotation(math.radians(angle), 3, "Z")
    g = np.linspace(-1, 1, n)
    U, V = np.meshgrid(g, g)
    # the square of parameters onto a rounded square
    sx, sy = U * np.sqrt(1 - 0.16 * V ** 2), V * np.sqrt(1 - 0.16 * U ** 2)
    k = a / math.sqrt(1 - 0.16)
    X, Y = sx * k, sy * k
    prof = np.clip(1 - np.abs(U) ** 3.2, 0, 1) ** 0.55 * np.clip(1 - np.abs(V) ** 3.2, 0, 1) ** 0.55
    dent = 0.035 * np.exp(-((X / 0.27) ** 2 + ((Y + 0.05) / 0.25) ** 2))
    top = 0.075 + (h - 0.075) * prof - dent * prof
    bot = 0.075 - 0.07 * prof
    verts = []
    for Z in (top, bot):
        verts += [R @ Vector((x, y, z)) for x, y, z in zip(X.ravel(), Y.ravel(), Z.ravel())]
    faces = []
    for layer in (0, 1):
        for j in range(n - 1):
            for i in range(n - 1):
                q = [layer * n * n + j * n + i, layer * n * n + j * n + i + 1, layer * n * n + (j + 1) * n + i + 1, layer * n * n + (j + 1) * n + i]
                faces.append(tuple(q if layer == 0 else q[::-1]))
    rig.add("cushion", verts, faces, m["cush"], smooth=True)
    edge = [(i, 0) for i in range(n - 1)] + [(n - 1, j) for j in range(n - 1)] + [(i, n - 1) for i in range(n - 1, 0, -1)] + [(0, j) for j in range(n - 1, 0, -1)]
    tube("piping", [tuple(R @ Vector((X[j, i], Y[j, i], 0.078))) for i, j in edge], 0.017, m["pipe"], closed=True)


# ---------------------------------------------------------------- people

def seated(m, pose):
    """A person sitting cross-legged on the cushion, seen from above, head left out. The head belongs at (0, 0), the book's middle at (0, 0.62)."""
    p = dict(lean=0.0, elbow=(0.0, 0.0), elbow_r=(0.0, 0.0), knee=(0.0, 0.0), knee_r=(0.0, 0.0), front=1, cush=0.0)
    p.update(pose)
    cushion(m, p["cush"])
    lean = p["lean"]

    def turn(x, y, z):
        c, s = math.cos(lean), math.sin(lean)
        return (x * c - y * s, x * s + y * c, z)

    # crossed legs: thighs out to the knees, shins back across in front
    knees = {-1: (-0.545 + p["knee"][0], 0.345 + p["knee"][1], 0.25), 1: (0.545 + p["knee_r"][0], 0.345 + p["knee_r"][1], 0.25)}
    for side in (-1, 1):
        k = knees[side]
        upper = side == p["front"]
        ankle = (-side * 0.20, 0.47 if upper else 0.36, 0.25 if upper else 0.20)
        blob(f"leg{side}", [((side * 0.20, -0.20, 0.26), k, 0.17, 0.125), (k, ankle, 0.125, 0.078)], m["trousers"], smooth=8,
             folds=[((k[0] * 0.72, k[1] - 0.08), 50 * side + 90, 0.10, 0.028, 0.014), ((k[0] * 0.45, k[1] - 0.14), 50 * side + 90, 0.09, 0.025, 0.011)])
        blob(f"sock{side}", [(ankle, (-side * 0.34, ankle[1] + 0.02, ankle[2] - 0.03), 0.07, 0.062)], m["sock"], smooth=3)
    blob("hips", [((-0.17, -0.19, 0.25), (0.17, -0.19, 0.25), 0.19, 0.19)], m["trousers"])

    # shirt: back, shoulders, sleeves
    parts = [(turn(0, -0.16, 0.24), turn(0, -0.13, 0.46), 0.22, 0.24),
             (turn(-0.33, -0.12, 0.52), turn(0.33, -0.12, 0.52), 0.185, 0.185, 0.95),
             (turn(-0.2, -0.20, 0.50), turn(0.2, -0.20, 0.50), 0.18, 0.18)]
    wrists = {}
    for side, key in ((-1, "elbow"), (1, "elbow_r")):
        ex, ey = p[key]
        shoulder = turn(side * 0.40, -0.11, 0.54)
        elbow = (side * 0.525 + ex, 0.01 + ey, 0.42)
        wrist = (side * 0.41, 0.235, 0.43)
        wrists[side] = wrist
        parts += [(shoulder, elbow, 0.125, 0.095), (elbow, wrist, 0.095, 0.066)]
    el, er = p["elbow"], p["elbow_r"]
    blob("shirt", parts, m["shirt"], smooth=10, folds=[
        ((-0.36, -0.14), 62, 0.13, 0.030, 0.020), ((0.36, -0.14), 118, 0.13, 0.030, 0.020),
        ((-0.20, -0.27), 20, 0.12, 0.028, 0.014), ((0.21, -0.29), 165, 0.11, 0.026, 0.012),
        ((-0.50 + el[0], 0.05 + el[1]), 15, 0.09, 0.022, 0.016), ((0.50 + er[0], 0.05 + er[1]), 165, 0.09, 0.022, 0.016),
        ((-0.47, 0.14 + el[1] * 0.5), -10, 0.07, 0.018, 0.011), ((0.47, 0.14 + er[1] * 0.5), 190, 0.07, 0.018, 0.011),
        ((0.0, -0.33), 90, 0.16, 0.035, -0.010)])
    for side, w in wrists.items():
        hand = (side * 0.37, 0.34, 0.45)
        blob(f"hand{side}", [(w, hand, 0.052, 0.076, 0.72), (hand, (side * 0.27, 0.40, 0.43), 0.048, 0.030),
                             (hand, (side * 0.37, 0.43, 0.41), 0.055, 0.036)], m["skin"], voxel=0.01, smooth=3)
        d = Vector(w) - Vector((side * 0.525, 0.01, 0.42))
        d.normalize()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        c = Vector(w) - d * 0.015
        tube(f"cuff{side}", [tuple(c + (u * math.cos(t) + v * math.sin(t)) * 0.064) for t in np.linspace(0, 2 * math.pi, 40)[:-1]], 0.016, m["collar"], closed=True)
    # neck and collar
    rig.lathe("neck", [(0.0, 0.76), (0.075, 0.75), (0.09, 0.70), (0.09, 0.55)], m["skin"], steps=64).location = turn(0, -0.07, 0)
    tube("collar", [turn(0.135 * math.cos(t), -0.085 + 0.125 * math.sin(t), 0.70 - 0.02 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 72)[:-1]], 0.033, m["collar"], closed=True)


CUSH = dict(cush="#B4C1D9", pipe="#8FA3C4")
TONES = {
    "person_a": (dict(shirt=MIST, collar=PALE, trousers="#2B3D6C", sock=MIST), dict(front=1, cush=-3.0)),
    "person_b": (dict(shirt="#D5DDEB", collar=WHITE, trousers=STEEL, sock=NAVY2),
                 dict(front=-1, lean=0.06, elbow=(0.03, -0.04), elbow_r=(0.01, 0.03), knee=(0.03, -0.03), cush=4.0)),
    "person_c": (dict(shirt=DUSK, collar=STEEL, trousers="#1B2A52", sock=STEEL),
                 dict(front=1, lean=-0.07, elbow=(-0.03, 0.02), elbow_r=(-0.04, -0.05), knee_r=(-0.02, -0.04), cush=-6.0)),
}


def person(name):
    tones, pose = TONES[name]
    rig.reset()
    seated(mats(skin="#DCC9B0", **CUSH, **tones), pose)
    shoot(name, 210, 220, (95, 90))


def empty_cushion():
    rig.reset()
    cushion(mats(**CUSH))
    shoot("cushion", 170, 170, (80, 80))


def speaker():
    """Standing at the lectern, facing down the picture; head at (0, 0), lectern's upper edge 11 px below it."""
    rig.reset()
    m = mats(shirt="#E6ECF7", collar="#FFFFFF", trousers=NAVY2, skin="#D6BE9E", seam=PALE)
    blob("legs", [((-0.17, 0.09, 0.25), (-0.17, 0.09, 0.55), 0.13, 0.15), ((0.17, 0.09, 0.25), (0.17, 0.09, 0.55), 0.13, 0.15)], m["trousers"])
    parts = [((0, 0.13, 0.55), (0, 0.11, 0.86), 0.21, 0.24),
             ((-0.33, 0.11, 0.93), (0.33, 0.11, 0.93), 0.18, 0.18),
             ((-0.2, 0.19, 0.91), (0.2, 0.19, 0.91), 0.17, 0.17)]
    for s in (-1, 1):
        elbow, wrist = (s * 0.56, -0.01, 0.84), (s * 0.47, -0.17, 0.76)
        parts += [((s * 0.40, 0.10, 0.95), elbow, 0.12, 0.092), (elbow, wrist, 0.092, 0.064)]
    blob("shirt", parts, m["shirt"], smooth=10, folds=[
        ((-0.36, 0.13), 118, 0.13, 0.030, 0.018), ((0.36, 0.13), 62, 0.13, 0.030, 0.018),
        ((-0.19, 0.27), 160, 0.11, 0.027, 0.012), ((0.2, 0.29), 15, 0.11, 0.027, 0.012),
        ((-0.53, -0.01), -20, 0.08, 0.022, 0.014), ((0.53, -0.01), 200, 0.08, 0.022, 0.014),
        ((0.0, 0.33), 90, 0.15, 0.030, -0.010)])
    for s in (-1, 1):
        wrist, hand = (s * 0.47, -0.17, 0.76), (s * 0.43, -0.26, 0.73)
        blob(f"hand{s}", [(wrist, hand, 0.058, 0.08, 0.7), (hand, (s * 0.40, -0.35, 0.71), 0.056, 0.036), (hand, (s * 0.33, -0.27, 0.71), 0.042, 0.029)],
             m["skin"], voxel=0.01, smooth=3)
        # cuff, and the two points of the collar
        tube(f"cuff{s}", [(s * 0.47 + 0.064 * math.cos(t), -0.152 + 0.014 * math.cos(t) * s, 0.762 + 0.064 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 40)[:-1]],
             0.016, m["seam"], closed=True)
        prism(f"point{s}", [(s * 0.015, -0.035), (s * 0.20, 0.02), (s * 0.13, -0.135)], 1.07, 1.10, m["collar"], bevel=0.008)
    tube("collar", [(0.145 * math.cos(t), 0.075 + 0.14 * math.sin(t), 1.10) for t in np.linspace(0, 2 * math.pi, 72)[:-1]], 0.032, m["collar"], closed=True)
    shoot("speaker", 230, 210, (100, 80))


# ---------------------------------------------------------------- the room

def shoe(m, x, y, angle, colour, z):
    """One shoe, toe towards +x before turning: rounded heel, a wider flat toe, the foot's opening, laces."""
    c, s = math.cos(angle), math.sin(angle)

    def at(u, v, h):
        return (x + u * c - v * s, y + u * s + v * c, z + h)

    blob("shoe", [(at(-0.10, 0, 0.055), at(0.02, 0, 0.052), 0.064, 0.062, 0.85), (at(0.02, 0, 0.042), at(0.11, 0, 0.034), 0.064, 0.074, 0.6)],
         m[colour], voxel=0.01, smooth=5)
    hole = [at(-0.078 + 0.064 * math.cos(t), 0.042 * math.sin(t), 0.108) for t in np.linspace(0, 2 * math.pi, 40)[:-1]]
    prism("inside", [(p[0], p[1]) for p in hole], z + 0.07, z + 0.111, m["inside"], bevel=0.006)
    tube("rim", hole, 0.010, m[colour], closed=True)
    for u in (0.012, 0.040, 0.068):
        tube("lace", [at(u, -0.030, 0.100 - u * 0.25), at(u, 0.030, 0.100 - u * 0.25)], 0.005, m["frame"])


def room():
    rig.reset()
    m = mats(wall="#E6EBF4", carpet=CARPET, line="#B9C5DA", wood=WOOD, wood2="#C9AE8A", white="#FBFCFE", frame=MIST, navy=NAVY2,
             ink=NAVY, steel=STEEL, mist=MIST, pale=PALE, dusk=DUSK, paper="#EEF1F6", inside="#33456F", welt="#C9D3E3", shoe_w="#DDE3EE")
    weave = rig.mat("weave", CARPET, rough=1, spec=0.05, bump=(520, 0.10))
    O, I = 4.20, 3.94
    DT, DB = -2.12, -3.08                      # the door's opening in the left wall

    # floor, to the middle of the walls
    prism("floor", [(-4.1, -4.1), (4.1, -4.1), (4.1, 4.1), (-4.1, 4.1)], 0.0, 0.006, weave)
    prism("edge_outer", rounded(6.86, 6.86, 0.10), 0.006, 0.0075, m["line"])
    prism("edge_inner", rounded(6.82, 6.82, 0.085), 0.006, 0.0085, weave)

    # walls: one U-shaped piece, open where the door is
    wall = [(-O, DT), (-O, O - 0.05), (-O + 0.05, O), (O - 0.05, O), (O, O - 0.05), (O, -O + 0.05), (O - 0.05, -O), (-O + 0.05, -O), (-O, -O + 0.05),
            (-O, DB), (-I, DB), (-I, -I), (I, -I), (I, I), (-I, I), (-I, DT)]
    prism("walls", wall, 0.0, 0.90, m["wall"], bevel=0.045)

    # the sill: low and round, a bead rolls over it
    prism("sill", [(-4.2, DB), (-3.94, DB), (-3.94, DT), (-4.2, DT)], 0.0, 0.035, m["wood"], bevel=0.028, segments=6)

    # whiteboard in front of the top wall, its tray and two pens
    prism("board_frame", rounded(3.44, 0.085, 0.02, cy=3.90), 0.16, 0.86, m["frame"], bevel=0.015)
    prism("board", rounded(3.36, 0.045, 0.01, cy=3.89), 0.20, 0.875, m["white"], bevel=0.008)
    prism("tray", rounded(3.0, 0.19, 0.03, cy=3.77), 0.19, 0.235, m["pale"], bevel=0.015)
    for x0, ang in ((0.62, 0.02), (1.06, -0.05)):
        d = Vector((math.cos(ang), math.sin(ang), 0))
        a = Vector((x0, 3.745, 0.27))
        tube("pen", [tuple(a), tuple(a + d * 0.30)], 0.033, m["navy"])
        tube("cap", [tuple(a + d * 0.30), tuple(a + d * 0.38)], 0.037, m["ink"])
        tube("end", [tuple(a - d * 0.03), tuple(a)], 0.035, m["white"])
    prism("eraser", rounded(0.30, 0.13, 0.035, cx=-1.10, cy=3.77), 0.235, 0.32, m["dusk"], bevel=0.02)

    # lectern: a pillar and a pale wood top that falls a little towards the speaker
    prism("foot", rounded(0.56, 0.36, 0.08, cy=3.09), 0.0, 0.05, m["pale"], bevel=0.015)
    prism("pillar", rounded(0.30, 0.20, 0.06, cy=3.09), 0.05, 0.54, m["pale"], bevel=0.02)
    tilt = math.radians(8)
    top = bpy.data.objects.new("lectern", None)
    bpy.context.scene.collection.objects.link(top)
    top.location, top.rotation_euler = (0, 3.10, 0.60), (-tilt, 0, 0)          # the far (upper) edge is the low one
    for o in (prism("slab", rounded(1.14, 0.52, 0.055), 0.0, 0.065, m["wood"], bevel=0.018),
              prism("lip", rounded(1.02, 0.035, 0.012, cy=0.205), 0.06, 0.092, m["wood2"], bevel=0.008),
              prism("sheet", rounded(0.46, 0.33, 0.012, cy=-0.02), 0.064, 0.072, m["white"], bevel=0.002)):
        o.parent = top

    rng = np.random.default_rng(11)
    # low bookshelf along the right wall: books standing, seen from their tops
    x0, x1, y0, y1 = 3.58, 3.935, -1.45, 2.55
    prism("shelf_base", [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 0.0, 0.10, m["wood"], bevel=0.012)
    prism("shelf_back", [(x1 - 0.035, y0), (x1, y0), (x1, y1), (x1 - 0.035, y1)], 0.0, 0.50, m["wood"], bevel=0.01)
    for y in (y0, y0 + (y1 - y0) / 3, y0 + 2 * (y1 - y0) / 3, y1 - 0.045):
        prism("shelf_side", [(x0, y), (x1, y), (x1, y + 0.045), (x0, y + 0.045)], 0.0, 0.52, m["wood"], bevel=0.012)
    cols = ["navy", "steel", "paper", "mist", "dusk", "navy", "pale", "steel", "ink", "mist"]
    third = (y1 - y0) / 3
    k = 0
    for bay in range(3):
        y = y0 + bay * third + 0.065
        end = y0 + (bay + 1) * third - 0.02 - (0.34 if bay == 1 else 0.0)
        while True:
            t = rng.uniform(0.075, 0.15)
            if y + t > end:
                break
            h, depth = rng.uniform(0.36, 0.50), rng.uniform(0.245, 0.275)
            c = cols[k % len(cols)]
            k += 1
            bx0 = x0 + 0.022 + rng.uniform(0, 0.018)
            prism("book", [(bx0, y), (bx0 + depth, y), (bx0 + depth, y + t - 0.012), (bx0, y + t - 0.012)], 0.10, 0.10 + h, m[c], bevel=0.014)
            if t > 0.085 and k % 3 == 0:      # here and there the page block shows from above between the two covers
                prism("pages", [(bx0 + 0.035, y + 0.017), (bx0 + depth - 0.012, y + 0.017), (bx0 + depth - 0.012, y + t - 0.029), (bx0 + 0.035, y + t - 0.029)],
                      0.10 + h, 0.10 + h + 0.004, m["paper"])
            y += t
        if bay == 1:           # two books lying flat in the gap
            prism("flat1", rounded(0.27, 0.25, 0.015, cx=x0 + 0.165, cy=end + 0.16), 0.10, 0.17, m["dusk"], bevel=0.012)
            prism("flat2", rounded(0.24, 0.22, 0.015, cx=x0 + 0.17, cy=end + 0.155), 0.17, 0.23, m["paper"], bevel=0.012)

    # shoes on a low rack along the left wall, above the door; the last pair's room is still free
    rx0, rx1, ry0, ry1 = -3.935, -3.50, -1.90, 1.62
    for x in (rx0 + 0.03, rx0 + 0.15, rx0 + 0.27, rx1 - 0.05):
        prism("slat", rounded(0.055, ry1 - ry0, 0.02, cx=x + 0.01, cy=(ry0 + ry1) / 2), 0.10, 0.14, m["wood"], bevel=0.012)
    for y in (ry0 + 0.03, (ry0 + ry1) / 2, ry1 - 0.03):
        prism("bar", rounded(rx1 - rx0, 0.06, 0.02, cx=(rx0 + rx1) / 2, cy=y), 0.0, 0.10, m["wood2"], bevel=0.012)
    pairs = ["navy", "shoe_w", "steel", "navy", "dusk", "mist", "navy"]
    for i, c in enumerate(pairs):
        y = ry1 - 0.21 - i * 0.445
        for side in (-1, 1):
            shoe(m, -3.715 + rng.uniform(-0.014, 0.014), y + side * 0.084, math.pi + rng.uniform(-0.07, 0.07), c, 0.14)

    shoot("room", 1040, 1040, (520, 520), fade=20)
    outer_shadow("room")


def door():
    rig.reset()
    m = mats(leaf=WOOD, panel="#CFB391", metal=NAVY2)
    prism("leaf", rounded(0.955, 0.11, 0.025, cx=0.4825), 0.012, 0.88, m["leaf"], bevel=0.02)
    prism("top_line", rounded(0.80, 0.028, 0.012, cx=0.47), 0.875, 0.883, m["panel"])
    for s in (-1, 1):
        tube("stem", [(0.80, s * 0.05, 0.56), (0.80, s * 0.085, 0.56)], 0.018, m["metal"])
        tube("handle", [(0.805, s * 0.087, 0.56), (0.70, s * 0.087, 0.56)], 0.022, m["metal"])
    rig.lathe("pin", [(0.0, 0.90), (0.03, 0.897), (0.038, 0.88), (0.038, 0.02)], m["metal"], steps=48).location = (0.025, 0, 0)
    shoot("door", 210, 180, (34, 46))


def outer_shadow(name):
    """The sky's shade round the outside of the walls (G) is very wide. Hold it close to them: short and weaker on the two lit
    sides (left, top), longer on the other two, and nothing left well before the box ends."""
    path = rig.ASSETS / f"{name}_s.png"
    a = np.asarray(Image.open(path), np.float32).copy()
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    x, y = (x + 0.5) / rig.PX - W / rig.PX / 2, (y + 0.5) / rig.PX - H / rig.PX / 2      # table px from the middle, y down
    dx, dy = np.maximum(np.abs(x) - 420, 0), np.maximum(np.abs(y) - 420, 0)
    d = np.hypot(dx, dy)
    far = np.clip((x + y) / 160 + 0.5, 0, 1)                                            # 0 on the lit sides, 1 on the shaded
    far = far * far * (3 - 2 * far)
    t = np.clip(d / (30 + 56 * far), 0, 1)
    k = (1 - t * t * (3 - 2 * t)) * np.where(d > 0, 0.5 + 0.5 * far, 1)
    a[..., 1] *= k
    Image.fromarray((a + 0.5).astype(np.uint8)).save(path, optimize=True)


# ---------------------------------------------------------------- the small book

BW, BH = 0.36, 0.50          # one page: 36 x 50 px
TC, TB, Z0 = 0.016, 0.050, 0.07   # cover, page block, height of the book over the table


def curve(theta, bend, length, n=40):
    """A sheet hinged at the spine: (s, u, z, angle) along it. theta = angle at the spine, bend = how far the free edge lags."""
    s = np.linspace(0, length, n)
    phi = theta - bend * math.sin(theta) * (s / length) ** 1.3
    ds = np.diff(s)
    mid = (phi[1:] + phi[:-1]) / 2
    u = np.concatenate([[0], np.cumsum(np.cos(mid) * ds)])
    z = np.concatenate([[0], np.cumsum(np.sin(mid) * ds)])
    return s, u, z, phi


def ribbon(name, x0, u, z, lo, hi, y0, y1, material):
    """A bent slab: between the offsets lo(s) and hi(s) along the normal of the curve (u, z), over y0..y1."""
    n = len(u)
    du, dz = np.gradient(u), np.gradient(z)
    L = np.hypot(du, dz)
    nu, nz = -dz / L, du / L
    lo, hi = np.broadcast_to(lo, n), np.broadcast_to(hi, n)
    v = [(x0 + u[i] + nu[i] * o[i], y, z[i] + nz[i] * o[i]) for y in (y0, y1) for o in (lo, hi) for i in range(n)]
    f = []
    for i in range(n - 1):
        a, b, c, d = i, i + n, i + 2 * n, i + 3 * n     # lo/y0, hi/y0, lo/y1, hi/y1
        f += [(a, a + 1, b + 1, b), (c, d, d + 1, c + 1), (b, b + 1, d + 1, d), (a, c, c + 1, a + 1)]
    f += [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)]
    return rig.add(name, v, f, material)


def swell(s):
    """Thickness of a page block along the page, as a part of its full thickness: down into the gutter, rounded, thinning out."""
    t = s / BW
    return np.clip(t / 0.16, 0.03, 1) ** 0.55 * (1 - 0.28 * np.clip((t - 0.3) / 0.7, 0, 1))


def lines(m, x0, u, z, off, s, sheet_name, sign, short=(0.72, 1.0)):
    """Calm grey lines on a sheet, lying at off(s) along its normal."""
    for i in range(8):
        y = BH / 2 - 0.085 - i * 0.048
        end = 0.31 * (short[0] if i == 7 else short[1] - 0.04 * ((i * 5) % 3))
        keep = (s >= 0.055) & (s <= end)
        idx = np.nonzero(keep)[0]
        o = np.broadcast_to(off, len(s))[idx]
        ribbon(sheet_name, x0, u[idx], z[idx], o - 0.0006 * sign, o + 0.0016 * sign, y - 0.0045, y + 0.0045, m["ink"])


def book(m, theta, leaf=None):
    """theta: the front cover's turn from closed (0) to lying open (pi). leaf: the angle of one turning leaf of the open book."""
    q = theta / math.pi
    x0 = -BW / 2 * (1 - q * q * (3 - 2 * q))       # the spine moves to the middle
    zc = Z0 + TC + TB / 2
    w = BW
    # back cover and the right half of the pages
    s, u, z, _ = curve(0, 0, w, 80)
    ribbon("back", x0, u, z + Z0, 0.0, TC, -BH / 2 - 0.008, BH / 2 + 0.008, m["cover"])
    open_ = q
    flat = TB / 2
    right = flat + (flat * (swell(s) - 1)) * open_          # closed: flat; open: the block swells and dips into the gutter
    short = w - 0.012
    keep = s <= short
    ribbon("pages_r", x0, u[keep], z[keep] + Z0 + TC, 0.0, right[keep], -BH / 2 + 0.006, BH / 2 - 0.006, m["paper"])
    if theta > 0.35:
        lines(m, x0, u, z + Z0 + TC, right, s, "text_r", 1)
    # the turning half: the cover, the pages that go with it, two loose leaves lagging behind
    s, u, z, _ = curve(theta, 0.10, w + 0.012 * 0, 80)
    ribbon("front", x0, u, z + zc, TB / 2, TB / 2 + TC, -BH / 2 - 0.008, BH / 2 + 0.008, m["cover"])
    s, u, z, _ = curve(theta, 0.22, short, 80)
    left = flat + (flat * (swell(s) - 1)) * open_
    # measured from the cover: the block's free face is towards the right-hand pages when closed and upwards when open
    ribbon("pages_l", x0, u, z + zc, TB / 2 - left, TB / 2 - 0.0005, -BH / 2 + 0.006, BH / 2 - 0.006, m["paper"])
    if theta > math.pi - 1.3:
        lines(m, x0, u, z + zc, TB / 2 - left, s, "text_l", -1, short=(1.0, 1.0))
    spine = [(x0 - TC * 0.4, -BH / 2 - 0.008, Z0 + TC / 2), (x0 - TC * 0.4, BH / 2 + 0.008, Z0 + TC / 2)]
    if theta == 0:
        prism("spine", [(x0 - 0.024, -BH / 2 - 0.008), (x0 + 0.012, -BH / 2 - 0.008), (x0 + 0.012, BH / 2 + 0.008), (x0 - 0.024, BH / 2 + 0.008)],
              Z0, Z0 + 2 * TC + TB, m["cover"], bevel=0.018)
        prism("band", rounded(0.018, BH - 0.07, 0.008, cx=x0 + 0.05), Z0 + 2 * TC + TB, Z0 + 2 * TC + TB + 0.002, m["band"])
    else:
        tube("spine", spine, TC * 0.7, m["cover"])
    if 0.05 < theta < math.pi - 0.05:
        for k, frac in enumerate((0.74, 0.46)):
            a = theta * frac
            s, u, z, _ = curve(a, 0.55, short, 60)
            prof = right_top(s, open_) * (1 - frac) + right_top(s, open_) * frac
            zz = z + Z0 + TC + prof + 0.004
            ribbon(f"loose{k}", x0, u, zz, 0.0, 0.004, -BH / 2 + 0.008, BH / 2 - 0.008, m["leaf"])
    if leaf is not None:
        s, u, z, phi = curve(leaf, 0.95, short, 80)
        rise = right_top(s, 1.0) + 0.004
        ribbon("turn", x0, u, z + Z0 + TC + rise, 0.0, 0.0035, -BH / 2 + 0.006, BH / 2 - 0.006, m["leaf"])
        # its lines on both faces
        lines(m, x0, u, z + Z0 + TC + rise, 0.0035, s, "turn_a", 1)
        lines(m, x0, u, z + Z0 + TC + rise, 0.0, s, "turn_b", -1)


def right_top(s, open_):
    return TB / 2 + (TB / 2 * (swell(s) - 1)) * open_


def book_mats():
    return mats(cover=NAVY2, paper="#F1F3F8", leaf="#FBFCFF", ink="#97A5C0", band=MIST)


OPENING = (0, 20, 46, 78, 112, 143, 166, 180)
TURN = (None, 16, 42, 74, 108, 140, 164, None)
BOX = (140, 130, (62, 56))


def bookp(k):
    rig.reset()
    book(book_mats(), math.radians(OPENING[k]))
    shoot("bookp", *BOX, frame=k, fade=20)


def all_bookp():
    for k in range(8):
        bookp(k)


def all_pageturn():
    for k in range(8):
        rig.reset()
        book(book_mats(), math.pi, None if TURN[k] is None else math.radians(TURN[k]))
        shoot("pageturn", *BOX, frame=k, fade=20)
    # the first and the last picture ARE the open book
    if (rig.ASSETS / "bookp_07.png").is_file():
        for k in (0, 7):
            for tail in (".png", "_s.png"):
                shutil.copyfile(rig.ASSETS / f"bookp_07{tail}", rig.ASSETS / f"pageturn_{k:02d}{tail}")


THINGS = {
    "room": room,
    "door": door,
    "cushion": empty_cushion,
    "person_a": lambda: person("person_a"),
    "person_b": lambda: person("person_b"),
    "person_c": lambda: person("person_c"),
    "speaker": speaker,
    "bookp": all_bookp,
    "pageturn": all_pageturn,
}

if __name__ == "__main__":
    for n in sys.argv[1:] or THINGS:
        THINGS[n]()
