"""The split-flap board in Blender: cards, frame, lights, and one rendered picture per instant of film.py.

python -m versions.board.scene FIRST LAST [--step N] [--pct 33] [--out DIR] renders previews; the frames of the
film itself come from python -m versions.make board render.
"""
import argparse
import os
from pathlib import Path

import bpy
import cv2
import numpy as np
import skia
from mathutils import Vector

import logo
from versions.board import film
from versions.kit import scene3d
from versions.kit.scene3d import U

# samples a pixel: while the board moves, where the eye comes to rest, and in the still
SPP_MOVE, SPP_REST, SPP_STILL = 10, 20, 128
REST_FROM = 160
THREADS = 4

LETTERS = film.SEQ + film.BLANK
ATLAS_COLUMNS, ATLAS_ROWS = 6, 3
TILE_W = dict(small=12.4, big=film.BW)  # logo units one letter tile spans
TILE_PX = dict(small=256, big=512)  # its width in pixels
NOTCH = dict(small=(0.5, 0.8), big=(1.2, 1.8))  # width and height of the cut at each end of a hinge
WHITE = (0.84, 0.84, 0.84, 1)
NAVY = "#0F1C3F"
BODY = 0.62  # the panel's paint is darker than the logo's navy: the light on it brings it back


def _atlas(size, folder):
    """A greyscale picture of the eighteen cards of one size, every letter where the lockup wants it."""
    height, sx, sy = (film.CH, logo.SX, logo.SY) if size == "small" else (film.BH, 1.0, 1.0)
    k = TILE_PX[size] / TILE_W[size]
    tw, th = TILE_PX[size], round(height * k)
    pixels = np.zeros((th * ATLAS_ROWS, tw * ATLAS_COLUMNS), np.uint8)
    info = skia.ImageInfo.Make(pixels.shape[1], pixels.shape[0], skia.kGray_8_ColorType, skia.kOpaque_AlphaType)
    surface = skia.Surface.MakeRasterDirect(info, pixels)
    canvas = surface.getCanvas()
    for i, ch in enumerate(film.SEQ):
        row, column = divmod(i, ATLAS_COLUMNS)
        canvas.save()
        canvas.clipRect(skia.Rect.MakeXYWH(column * tw, row * th, tw, th))
        canvas.translate(column * tw + tw / 2, row * th + th / 2 + logo.CAP * sy / 2 * k)
        canvas.scale(k * sx, k * sy)
        canvas.drawPath(logo.glyph(ch), skia.Paint(AntiAlias=True, Color=0xFFFFFFFF))
        canvas.restore()
    path = folder / f"atlas_{size}.png"
    cv2.imwrite(str(path), pixels)
    return path


def _tile(ch):
    """UV offset of a letter's tile."""
    row, column = divmod(LETTERS.index(ch), ATLAS_COLUMNS)
    return column / ATLAS_COLUMNS, 1 - (row + 1) / ATLAS_ROWS, 0.0


def _card_material(name, ground, ink, atlas, rough, attribute):
    material = scene3d.mat(name, ground, rough, 0.2)
    tree = material.node_tree
    nodes = tree.nodes
    uv, offset = nodes.new("ShaderNodeUVMap"), nodes.new("ShaderNodeAttribute")
    offset.attribute_type, offset.attribute_name = "OBJECT", attribute
    add, image, mix = nodes.new("ShaderNodeVectorMath"), nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeMix")
    image.image = bpy.data.images.load(str(atlas))
    image.image.colorspace_settings.name, image.interpolation = "Non-Color", "Cubic"
    mix.data_type = "RGBA"
    mix.inputs[6].default_value, mix.inputs[7].default_value = ground, ink
    tree.links.new(uv.outputs[0], add.inputs[0])
    tree.links.new(offset.outputs["Vector"], add.inputs[1])
    tree.links.new(add.outputs[0], image.inputs[0])
    tree.links.new(image.outputs[0], mix.inputs[0])
    tree.links.new(mix.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
    return material


def outline(cell, part):
    """Corners (x from the letter's centre, y from the hinge, logo units, y up) of 'top', 'bottom' or 'flap'."""
    _, _, left, right, height = film.card(cell)
    w, h = NOTCH["big" if cell in logo.LX else "small"]
    y0, y1 = (0.0 if part == "flap" else film.HALF_GAP), height / 2
    points = [(left + w, y0), (right - w, y0), (right - w, y0 + h), (right, y0 + h), (right, y1), (left, y1),
              (left, y0 + h), (left + w, y0 + h)]
    return [(x, -y) for x, y in reversed(points)] if part == "bottom" else points


def _slab(name, cell, part, front, back=None):
    """A thin card with a letter tile on its front and, for the flap, the other half of the next one on its back."""
    size = "big" if cell in logo.LX else "small"
    points, n = outline(cell, part), len(outline(cell, part))
    z = film.THICK / 2
    verts = [(x * U, y * U, z * U) for x, y in points] + [(x * U, y * U, -z * U) for x, y in points]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new(name="UVMap")
    height = film.card(cell)[4]
    for face in mesh.polygons:
        for loop in face.loop_indices:
            x, y, _ = verts[mesh.loops[loop].vertex_index]
            x, y = x / U, y / U * (-1 if face.index == 1 else 1)  # turned over, the flap's back is its lower half
            uv.data[loop].uv = ((x / TILE_W[size] + 0.5) / ATLAS_COLUMNS, (y / height + 0.5) / ATLAS_ROWS)
    mesh.materials.append(front)
    if back:
        mesh.materials.append(back)
        mesh.polygons[1].material_index = 1
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def _rect(x0, y0, x1, y1):
    return ([("M", x0, y0), ("L", x1, y0), ("L", x1, y1), ("L", x0, y1), ("Z",)],)


def _grown(points, d):
    """A convex polygon with every edge moved d outwards."""
    p = np.array(points)
    centre = p.mean(axis=0)
    lines = []
    for a, b in zip(p, np.roll(p, -1, axis=0)):
        normal = np.array([b[1] - a[1], a[0] - b[0]]) / np.linalg.norm(b - a)
        normal = normal if normal @ (a - centre) > 0 else -normal
        lines.append((normal, normal @ a + d))
    return [tuple(np.linalg.solve([n0, n1], [c0, c1])) for (n0, c0), (n1, c1) in zip(lines[-1:] + lines[:-1], lines)]


def windows():
    """Openings around the cards, (x0, y0, x1, y1) in logo units: one per big card, one per row of small ones."""
    found = {}
    for cell in film.BIG:
        x, y, left, right, height = film.card(cell)
        found[cell] = (x + left - film.HOLE, y - height / 2 - film.HOLE, x + right + film.HOLE,
                       y + height / 2 + film.HOLE)
    for row in range(4):
        x0, y, left, _, height = film.card((row, 0))
        x1, _, _, right, _ = film.card((row, 10))
        found[row] = (x0 + left - film.HOLE, y - height / 2 - film.HOLE, x1 + right + film.HOLE,
                      y + height / 2 + film.HOLE)
    return found


def _frame(plate_material, body, dark):
    """The white plate and the navy panel around it, faces at FRONT_Z, and the dark inside of the box behind."""
    holes = windows()
    plate = scene3d.curve("plate", [(scene3d.plate_cmds(),)] + [_rect(*holes[c]) for c in film.BIG], 2.2 * U,
                          0.1 * U, plate_material)
    plate.location.z = (film.FRONT_Z - 1.2) * U
    edge = _grown(logo.plate_points(logo.W, logo.H), 0.6)
    around = [("M", *edge[0])] + [("L", *p) for p in edge[1:]] + [("Z",)]
    panel = scene3d.curve("panel", [_rect(-300, -300, 760, 400), (around,)] + [_rect(*holes[r]) for r in range(4)],
                          2.0 * U, 0.1 * U, body)
    panel.location.z = (film.FRONT_Z - 1.1) * U
    bpy.ops.mesh.primitive_plane_add(size=30, location=(2, -1, -3 * U))
    bpy.context.object.data.materials.append(dark)


def build(folder):
    """The whole board; returns {cell: (upper half, lower half, flap)}."""
    folder.mkdir(parents=True, exist_ok=True)
    navy = scene3d.srgb(NAVY)
    atlas = {size: _atlas(size, folder) for size in TILE_W}
    looks = dict(small=(tuple(c * 0.7 for c in navy[:3]) + (1,), WHITE, 0.45), big=(WHITE, navy, 0.5))
    materials = {size: tuple(_card_material(f"{size}_{a}", *looks[size][:2], atlas[size], looks[size][2], a)
                             for a in ("tile", "tile2")) for size in looks}
    cells = {}
    for cell in film.CELLS:
        front, back = materials["big" if cell in logo.LX else "small"]
        x, y = film.card(cell)[:2]
        name = str(cell)
        parts = (_slab(name + "t", cell, "top", front), _slab(name + "b", cell, "bottom", front),
                 _slab(name + "f", cell, "flap", front, back))
        for obj, z in zip(parts, (film.CARD_Z, film.CARD_Z, film.FLAP_Z)):
            obj.location = (x * U, -y * U, z * U)
            obj["tile"] = obj["tile2"] = (0.0, 0.0, 0.0)
        cells[cell] = parts
    paint = tuple(c * BODY for c in navy[:3]) + (1,)
    _frame(scene3d.mat("plate", WHITE, 0.5, 0.3), scene3d.mat("body", paint, 0.65, 0.06),
           scene3d.mat("dark", (0.004, 0.006, 0.014, 1), 0.6, 0.2))
    return cells


def _lights():
    """The same from the first frame to the last."""
    background = bpy.context.scene.world.node_tree.nodes["Background"]
    background.inputs[0].default_value, background.inputs[1].default_value = (0.45, 0.6, 1, 1), 0.28
    scene3d.area((-0.6, 3.4, 3.2), (1.9, -0.5, 0), 1.6, 240, (1, 0.95, 0.88))  # key, from the upper left
    scene3d.area((6.5, 1.5, 4.0), (2.5, -0.5, 0), 2.4, 70, (0.6, 0.75, 1))  # cool side light
    scene3d.area((1.9, -0.6, 8.5), (1.95, -0.53, 0), 5.0, 205, (1, 0.98, 0.95))  # broad fill from the front


class Board:
    """One scene that renders any number of frames."""

    def __init__(self, folder, pct=100):
        self.scene = scene3d.reset(pct=pct, threads=THREADS)
        self.scene.cycles.max_bounces = 2
        self.scene.cycles.use_light_tree = False  # three lights: the tree costs more than it saves
        self.cells = build(folder)
        _lights()
        self.camera = scene3d.cam((0, 0, 9), (0, 0, 0), 60, fstop=8.0, focus=9.0)

    def shoot(self, i, path, spp=None):
        """Render frame i (FIRST_STILL: the still of the final view) to path."""
        still = i >= film.FIRST_STILL
        t = film.SECONDS if still else i / film.FPS
        falling = {}
        for cell, parts in self.cells.items():
            upper, lower, fall = film.state(cell, t)
            parts[0]["tile"], parts[1]["tile"] = _tile(upper), _tile(lower)
            parts[2].hide_render = fall is None
            if fall:
                falling[cell] = fall
                parts[2]["tile"], parts[2]["tile2"] = _tile(fall[3]), _tile(fall[4])
            for obj in parts:
                obj.update_tag()

        def pose(dt):
            at = t + dt / film.FPS
            for cell, parts in self.cells.items():
                fall = falling.get(cell)
                parts[2].rotation_euler.x = film.angle(fall, at) if fall else 0.0
            view = film.camera(at)
            self.camera.location = Vector(view["loc"])
            self.camera.rotation_euler = scene3d.look(view["loc"], view["aim"])
            self.camera.data.lens = view["lens"]

        view = film.camera(t)
        dof = self.camera.data.dof
        dof.aperture_fstop, dof.focus_distance = view["fstop"], view["focus"]
        self.scene.cycles.seed = i
        self.scene.cycles.samples = spp or (SPP_STILL if still else SPP_REST if i >= REST_FROM else SPP_MOVE)
        moving = [(parts[2], "rotation_euler") for parts in self.cells.values()]
        moving += [(self.camera, "location"), (self.camera, "rotation_euler"), (self.camera.data, "lens")]
        return scene3d.shoot_blurred(path, pose, moving, film.SHUTTER)


def name(i):
    return "still.png" if i >= film.FIRST_STILL else f"{i:04d}.png"


def render(indices, folder, pct=100, spp=None, again=False):
    """Frames that are not in folder yet (again: all of them), each written whole or not at all."""
    folder = Path(folder)
    wanted = [i for i in indices if 0 <= i <= film.FIRST_STILL and (again or not (folder / name(i)).exists())]
    if not wanted:
        print("nothing to render")
        return
    board = Board(folder.parent / "atlas", pct)
    folder.mkdir(parents=True, exist_ok=True)
    for i in wanted:
        part = folder / f"part_{name(i)}"
        seconds = board.shoot(i, part, spp)
        os.replace(part, folder / name(i))
        print(f"board frame {name(i)}: {seconds:.1f} s", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=int, nargs="+", help="FIRST LAST, or with --list any indices")
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--step", type=int, default=1)
    parser.add_argument("--pct", type=int, default=33)
    parser.add_argument("--spp", type=int)
    parser.add_argument("--out")
    parser.add_argument("--again", action="store_true")
    a = parser.parse_args()
    indices = a.frames if a.list else range(a.frames[0], a.frames[1] + 1, a.step)
    render(indices, a.out or film.OUT / f"preview{a.pct}", a.pct, a.spp, a.again)


if __name__ == "__main__":
    main()
