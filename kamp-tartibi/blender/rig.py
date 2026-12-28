"""One light for every rendered thing of the film, and the three pictures each thing is cut into.

100 px of the film's table = 1 Blender unit. x to the right, y UP (the picture's y goes down), z towards the camera. The table (or the dish a thing lies on) is z = 0.
The light is that of kit/light.py: a sky (75-90 %) and a low sun from the upper left, so that a white level surface in full light comes out white.

    import rig
    rig.reset()
    ... build the thing round the origin, rig.mat(...) for its materials ...
    rig.shoot("t_ball", w=150, h=150, anchor=(75, 75))          # sizes in table px; the thing's origin lies at `anchor` in the picture

writes assets/<name>.png   : the thing alone, straight alpha, under full light
       assets/<name>_s.png : what it takes away from the table: R = the sun's shadow, G = the contact shadow (0 = none, 255 = all)
       and its line in assets/index.json. shoot(..., frame=k) numbers the pictures of a movement: <name>_00.png, <name>_00_s.png ...
Run a script with:  python3 blender/<script>.py [names]      (THREADS=2 python3 ... to leave the other cores alone)
"""
import json
import math
import os
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ASSETS = Path(__file__).resolve().parent.parent / "assets"
PX = 1.5                                             # picture px per table px
SKY = (0.7455, 0.8029, 0.8933)                       # linear light of the sky on a level white surface: kit/light.py AMB ** 2.2
SUN = tuple(1 - c for c in SKY)                      # and of the sun: the two add up to 1
FALL = Vector((0.62, -0.66, -1.0))                   # the sun's rays: a point 1 high throws its shadow 0.62 to the right and 0.66 down
SOFT = math.radians(11)                              # the sun's size, i.e. how soft its shadows are
_n = [0]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.render.threads_mode, s.render.threads = "FIXED", int(os.environ.get("THREADS", "2"))
    s.cycles.use_denoising, s.cycles.denoiser = True, "OPENIMAGEDENOISE"
    s.cycles.use_adaptive_sampling, s.cycles.adaptive_threshold = True, 0.02
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 6, 4, 3
    s.cycles.sample_clamp_indirect = 3
    s.view_settings.view_transform, s.view_settings.look = "Standard", "None"
    s.view_settings.exposure, s.view_settings.gamma = 0, 1
    s.render.film_transparent = True
    s.render.image_settings.file_format, s.render.image_settings.color_mode, s.render.image_settings.color_depth = "PNG", "RGBA", "8"
    w = bpy.data.worlds.new("sky")
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*SKY, 1), 1.0
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle = 1.0, SOFT
    cos = 1 / FALL.length
    top = max(SUN)
    sun.color, sun.energy = tuple(c / top for c in SUN), math.pi * top / cos
    o = bpy.data.objects.new("sun", sun)
    o.rotation_euler = FALL.to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(o)
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    c = bpy.data.objects.new("cam", cam)
    c.location = (0, 0, 30)
    s.collection.objects.link(c)
    s.camera = c
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    g = bpy.context.object
    g.name = "table"
    g.data.materials.append(mat("table", (0.90, 0.92, 0.94), rough=1))
    return s


def srgb(hexa):
    """'#0F1C3F' -> linear RGB"""
    h = hexa.lstrip("#")
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def mat(name, color, rough=0.75, spec=0.3, bump=None, **more):
    """A matte solid. color: linear RGB or '#hex'. bump=(noise scale, strength) for cloth and wood. more: any Principled input by name, spaces as _."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*(srgb(color) if isinstance(color, str) else color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = spec
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    if bump:
        t, bp = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = bump[0], 6
        bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = bump[1], 0.02
        l.new(t.outputs[0], bp.inputs["Height"])
        l.new(bp.outputs[0], b.inputs["Normal"])
    return m


def _render(path, samples):
    s = bpy.context.scene
    s.cycles.samples = samples
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(str(path))
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]


def _save(path, a):
    from PIL import Image
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, optimize=True)


def shoot(name, w, h, anchor, frame=None, samples=96, shadow=True):
    s, table, sun = bpy.context.scene, bpy.data.objects["table"], bpy.data.objects["sun"]
    ASSETS.mkdir(exist_ok=True)
    stem = name if frame is None else f"{name}_{frame:02d}"
    s.render.resolution_x, s.render.resolution_y = round(w * PX), round(h * PX)
    cam = bpy.data.objects["cam"]
    cam.data.ortho_scale = max(w, h) / 100
    cam.location = ((w / 2 - anchor[0]) / 100, -(h / 2 - anchor[1]) / 100, 30)
    things = [o for o in s.collection.all_objects if o.type in {"MESH", "CURVE", "FONT", "SURFACE", "META"} and o is not table]
    table.visible_camera = False
    s.render.film_transparent = True
    for o in things:
        o.visible_camera = True
    s.view_settings.view_transform = "Standard"
    a = _render(ASSETS / f"{stem}.png", samples)
    _save(ASSETS / f"{stem}.png", a)
    if shadow:
        # the table alone, once in the sun and once under the sky; the thing only throws its shadow
        table.visible_camera = True
        s.render.film_transparent = False
        for o in things:
            o.visible_camera = False
        keep = table.data.materials[0]
        table.data.materials[0] = bpy.data.materials.get("white") or mat("white", (1, 1, 1), rough=1, spec=0)
        s.view_settings.view_transform = "Raw"
        b, bg, e = s.cycles.max_bounces, s.world.node_tree.nodes["Background"], sun.data.energy
        s.cycles.max_bounces = 0
        tmp = ASSETS / f".{stem}_tmp.png"
        bg.inputs[1].default_value = 0
        r = _render(tmp, 64)[..., 0] / SUN[0]
        bg.inputs[1].default_value, sun.data.energy = 1, 0
        g = _render(tmp, 64)[..., 1] / SKY[1]
        bg.inputs[1].default_value, sun.data.energy, s.cycles.max_bounces = 1, e, b
        table.data.materials[0] = keep
        s.view_settings.view_transform = "Standard"
        tmp.unlink()
        out = np.zeros((*r.shape, 3), np.float32)
        out[..., 0], out[..., 1] = 1 - r, 1 - g
        out[out < 0.012] = 0
        _save(ASSETS / f"{stem}_s.png", out)
    index = ASSETS / "index.json"
    d = json.loads(index.read_text()) if index.is_file() else {}
    e = d.setdefault(name, {})
    e.update(w=w, h=h, anchor=list(anchor), px=PX)
    if frame is not None:
        e["frames"] = max(e.get("frames", 0), frame + 1)
    index.write_text(json.dumps(d, indent=1, sort_keys=True))
    print(stem, a.shape[1], "x", a.shape[0], flush=True)


# ---------- small builders

def add(name, verts, faces, material=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o


def box(name, x, y, z, w, d, h, material, bevel=0.03, angle=0, segments=3):
    """A box standing on z, centred on x, y; bevelled edges."""
    v = [(sx * w / 2, sy * d / 2, sz * h) for sz in (0, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = add(name, v, f, material)
    o.location, o.rotation_euler = (x, y, z), (0, 0, angle)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments = min(bevel, w / 2.1, d / 2.1, h / 2.1), segments
    return o


def lathe(name, profile, material, steps=256, smooth=True):
    """Turn a profile [(radius, z), ...] round the z axis."""
    n = len(profile)
    v = [(r * math.cos(t), r * math.sin(t), z) for t in np.linspace(0, 2 * math.pi, steps, endpoint=False) for r, z in profile]
    f = [(i * n + j, i * n + j + 1, (i + 1) % steps * n + j + 1, (i + 1) % steps * n + j) for i in range(steps) for j in range(n - 1)]
    o = add(name, v, f, material, smooth)
    if smooth:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
        o.select_set(False)
    return o
