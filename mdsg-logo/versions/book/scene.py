"""The book in Blender: desk, boards, pages, plate, tabs and strips, and one rendered picture per instant of film.py.

python -m versions.book.scene FIRST LAST [--step N] [--pct 33] [--spp N] [--out DIR] [--again] renders previews (with
--list: any frames); the frames of the film itself come from python -m versions.make book render.
"""
import argparse
import os
from math import pi
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

import logo
from versions.book import film, textures
from versions.kit import scene3d

# samples a pixel: while the camera travels, once it slows down, for the last strips alone, and in the still
SPP_MOVE, SPP_SLOW, SPP_REST, SPP_STILL = 8, 16, 32, 160
SLOW_FROM = 120
THREADS = 4

NAVY = "#0F1C3F"
PAGE = (0.0041, 0.0115, 0.0533, 1)  # linear albedo that comes out as NAVY under the lights of _lights()
CARD = (0.84, 0.822, 0.780, 1)  # warm white card of the plate and the letters
SHUTTER = 0.5
PRESS = 1.38  # the stamp on the cover, against the lockup on screen


def _node(tree, kind, **values):
    node = tree.nodes.new(kind)
    for key, value in values.items():
        setattr(node, key, value)
    return node


def _picture(tree, path, vector=None, colour=False, **values):
    """An image texture node; vector: what looks it up, else object coordinates."""
    node = _node(tree, "ShaderNodeTexImage", **values)
    node.image = bpy.data.images.load(str(path), check_existing=True)
    if not colour:
        node.image.colorspace_settings.name = "Non-Color"
    if vector is None:
        vector = _node(tree, "ShaderNodeTexCoord").outputs["Object"]
    tree.links.new(vector, node.inputs[0])
    return node.outputs[0]


def _mapped(tree, scale, location=(0, 0, 0), turn=0.0):
    """Object coordinates, turned about X, then stretched and moved."""
    vector = _node(tree, "ShaderNodeTexCoord").outputs["Object"]
    for values in (dict(Rotation=(turn, 0, 0)), dict(Scale=scale, Location=location)):
        mapping = _node(tree, "ShaderNodeMapping")
        for key, value in values.items():
            mapping.inputs[key].default_value = value
        tree.links.new(vector, mapping.inputs[0])
        vector = mapping.outputs[0]
    return vector


def _tiles(tree, path, units):
    """A tiling greyscale picture laid on whichever side of the object faces it."""
    return _picture(tree, path, _mapped(tree, (1 / units,) * 3), projection="BOX", projection_blend=0.2)


def _math(tree, operation, a, b):
    node = _node(tree, "ShaderNodeMath", operation=operation)
    for socket, value in zip(node.inputs, (a, b)):
        if isinstance(value, (int, float)):
            socket.default_value = value
        else:
            tree.links.new(value, socket)
    return node.outputs[0]


def _shade(tree, colour, picture, low, high):
    """colour (linear RGBA) lighter and darker by a greyscale picture: the tooth of a surface as its tone."""
    ramp = _node(tree, "ShaderNodeValToRGB")
    elements = ramp.color_ramp.elements
    elements[0].position, elements[0].color = 0.2, tuple(c * low for c in colour[:3]) + (1,)
    elements[1].position, elements[1].color = 0.8, tuple(min(c * high, 1) for c in colour[:3]) + (1,)
    tree.links.new(picture, ramp.inputs[0])
    return ramp.outputs[0]


def _paper(name, col, grain, depth=0.1, rough=0.95, spec=0.08):
    """Thick paper with a fine tooth."""
    material = scene3d.mat(name, col, rough, spec)
    tree = material.node_tree
    tone = _shade(tree, col, _tiles(tree, grain, textures.GRAIN_UNITS), 1 - depth, 1 + depth)
    tree.links.new(tone, tree.nodes["Principled BSDF"].inputs["Base Color"])
    return material


def _cloth(name, colour, weave, die=None, normals=None):
    """Navy book cloth; die: a picture of the lockup that is stamped, shallow and a little shiny, into the board."""
    col = scene3d.srgb(colour)
    material = scene3d.mat(name, col, 0.72, 0.28)
    tree = material.node_tree
    shader = tree.nodes["Principled BSDF"]
    threads = _shade(tree, col, _tiles(tree, weave, textures.WEAVE_UNITS), 0.55, 1.5)
    if die is None:
        tree.links.new(threads, shader.inputs["Base Color"])
        return material
    # lid coordinates to the picture: its top row (the top of the lockup) lies towards the hinge
    x0, x1, y0, y1 = _die_box()
    place = _mapped(tree, (1 / (x1 - x0), -1 / (y1 - y0), 1), (-x0 / (x1 - x0), y1 / (y1 - y0), 0))
    mask = _picture(tree, die, place, interpolation="Cubic", extension="CLIP")
    for socket, plain, pressed in (("Roughness", 0.72, 0.42), ("Specular IOR Level", 0.28, 0.46)):
        tree.links.new(_math(tree, "ADD", plain, _math(tree, "MULTIPLY", mask, pressed - plain)), shader.inputs[socket])
    mix = _node(tree, "ShaderNodeMix", data_type="RGBA")
    mix.inputs[7].default_value = scene3d.srgb("#17264B")
    tree.links.new(threads, mix.inputs[6])
    tree.links.new(mask, mix.inputs[0])
    tree.links.new(mix.outputs[2], shader.inputs["Base Color"])
    relief = _node(tree, "ShaderNodeNormalMap", space="OBJECT")
    tree.links.new(_picture(tree, normals, place, extension="EXTEND"), relief.inputs["Color"])
    tree.links.new(relief.outputs[0], shader.inputs["Normal"])
    return material


def _die_box():
    """Where the picture of the whole screen lies on the cover: the lockup centred on it, PRESS times its size."""
    centre_x, centre_y = (film.LEFT + film.RIGHT) / 2, film.HEIGHT / 2
    half_w, half_h = 960 / 360 * PRESS, 540 / 360 * PRESS
    return centre_x - half_w, centre_x + half_w, centre_y - half_h, centre_y + half_h


def _wood(picture):
    """Boards with a long narrow grain along x and a slight gloss."""
    material = scene3d.mat("wood", (0.1, 0.05, 0.02, 1), 0.36, 0.25)
    tree = material.node_tree
    shader = tree.nodes["Principled BSDF"]
    # the desk lies in XZ: turned a quarter about x, its z runs up the picture
    place = _mapped(tree, (1 / textures.WOOD_UNITS[0], 1 / textures.WOOD_UNITS[1], 1), turn=-pi / 2)
    tree.links.new(_picture(tree, picture, place, colour=True), shader.inputs["Base Color"])
    return material


def _leaves(grain):
    """The fore-edge of the pages: fine layers of paper."""
    material = scene3d.mat("leaves", (0.74, 0.70, 0.60, 1), 0.7, 0.2)
    tree = material.node_tree
    layers = _picture(tree, grain, _mapped(tree, (0.012, 1.3, 0.012)), projection="BOX")
    ramp = _node(tree, "ShaderNodeValToRGB")
    elements = ramp.color_ramp.elements
    elements[0].position, elements[0].color = 0.36, scene3d.srgb("#AFA48D")
    elements[1].position, elements[1].color = 0.64, scene3d.srgb("#E9E2CE")
    tree.links.new(layers, ramp.inputs[0])
    tree.links.new(ramp.outputs[0], tree.nodes["Principled BSDF"].inputs["Base Color"])
    return material


def _box(name, x0, x1, y0, y1, z0, z1, material, bevel=0.0, parent=None):
    """A box whose vertices are written as they lie, so that its object coordinates are those of its parent."""
    mesh = bpy.data.meshes.new(name)
    corners = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    mesh.from_pydata(corners, [], faces)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    if bevel:
        modifier = obj.modifiers.new("bevel", "BEVEL")
        modifier.width, modifier.segments = bevel, 3
    return obj


def _empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location, obj.parent = location, parent
    return obj


def _plate(material, parent):
    holes = [scene3d.big(ch) for ch in "MDSG"]
    obj = scene3d.curve("plate", [(scene3d.plate_cmds(),)] + holes, film.PLATE_BODY, film.PLATE_EDGE, material)
    obj.data.offset = -film.PLATE_EDGE  # the rounding must not grow the outline
    s = film.PLATE_SCALE
    obj.scale = (s, s, 1)
    obj.location = (film.AXIS[0] * (1 - s), film.AXIS[1] * (1 - s) - film.HINGE,
                    film.PLATE_BACK + film.PLATE_THICK / 2)
    obj.parent = parent
    return obj


class Book:
    """One scene that renders any number of frames."""

    def __init__(self, folder, pct=100):
        self.scene = scene3d.reset(pct=pct, threads=THREADS)
        cycles = self.scene.cycles
        cycles.max_bounces, cycles.use_light_tree = 1, False  # the navy returns next to no light
        cycles.denoising_prefilter = "ACCURATE"  # the fast one leaves edges rough, and they shimmer
        self._build(textures.make(folder))
        _lights()
        self.camera = scene3d.cam((0, 0, film.DISTANCE), (0, 0, 0), film.LENS)

    def _build(self, found):
        page = _paper("page", PAGE, found["grain"], 0.12)
        card = _paper("card", CARD, found["grain"], 0.035, 0.8, 0.2)
        cloth = _cloth("cloth", "#101D42", found["weave"])
        stamped = _cloth("stamped", "#101D42", found["weave"], found["die"], found["die_normal"])
        x0, x1, height = film.LEFT, film.RIGHT, film.HEIGHT
        y = film.BASE_PAGE
        _box("desk", -60, 64, film.DESK - 0.2, film.DESK, -80, 18, _wood(found["wood"]))
        _box("basecover", x0, x1, film.DESK, film.DESK + 0.11, -0.02, height, cloth, 0.03)
        _box("block", x0 + 0.07, x1 - 0.07, film.DESK + 0.11, y - 0.019, 0.0, height - 0.07, _leaves(found["grain"]))
        _box("basepage", x0 + 0.06, x1 - 0.06, y - 0.019, y, 0.0, height - 0.06, page)
        _box("spine", x0, x1, film.DESK, film.HINGE - 0.006, -film.BOARD, -0.02, cloth, 0.03)

        self.lid = _empty("lid", (0, film.HINGE, 0))
        _box("lidpage", x0 + 0.06, x1 - 0.06, 0, height - 0.06, -film.LEAF, 0, page, parent=self.lid)
        cover = _box("lidcover", x0, x1, 0, height, -film.BOARD, -film.LEAF, cloth, 0.025, self.lid)
        cover.data.materials.append(stamped)
        cover.data.polygons[0].material_index = 1  # its outside alone: the stamp brings its own normals

        # the plate hangs from a carrier that stays parallel to the lid, a tab's length before it
        self.carrier = _empty("carrier", (0, film.HINGE, film.DEPTH))
        self.hang = _empty("hang", parent=self.carrier)  # trembles
        _plate(card, self.hang)
        self.webs = []
        half = film.TAB_WIDTH / 2
        for x, ly in film.TABS:
            x, ly = film.on_page(x, ly, film.PLATE_SCALE)
            ly -= film.HINGE
            _box("foot", x - half, x + half, ly - 0.03, ly + 0.03, 0, film.FOOT, page, parent=self.lid)
            _box("foot", x - half, x + half, ly - 0.03, ly + 0.03, film.FOOT, film.PLATE_BACK, page, parent=self.hang)
            web = _box("web", -half, half, -film.TAB_THICK / 2, film.TAB_THICK / 2, 0, 1, page)
            self.webs.append((web, x, ly))

        self.strips = []
        ink = _paper("ink", CARD, found["grain"], 0.035, 0.8, 0.2)
        for r, word in enumerate(logo.ROWS):
            half = film.STRIP_HALF * film.STRIP_SCALE
            tape = _box("tape", 0, 1, -film.TAPE_HALF, film.TAPE_HALF, *film.TAPE_Z, page, parent=self.lid)
            cards = []
            s = film.STRIP_SCALE
            for i, (ch, w) in enumerate(zip(word, film.widths(r))):
                hinge = _empty(f"hinge{r}_{i}", parent=self.lid)
                leaf = _box("card", 0, w, -half, half, -film.CARD_THICK, 0, page, parent=hinge)
                baseline = logo.CAP * logo.SY / 2 / 100  # under the middle of the strip
                glyph = scene3d.curve("letter", [(logo.OUTLINES[ch], 0, 0, logo.SX, logo.SY)], film.INK_THICK, 0, ink)
                glyph.scale = (s, s, 1)
                glyph.location = (logo.TA / 2 / 100 * s, -baseline * s, film.INK_THICK / 2)
                glyph.parent = hinge
                cards.append((hinge, leaf, glyph))
            self.strips.append((tape, cards))

    def pose(self, t):
        """Everything that moves, at time t."""
        a, eps = film.lid_angle(t), film.tremble(t)
        self.lid.rotation_euler.x = a
        self.carrier.rotation_euler.x = a
        # the tremble turns the plate about its own middle
        middle = Vector((0, film.on_page(0, -logo.H / 2 / 100, film.PLATE_SCALE)[1] - film.HINGE,
                         film.PLATE_BACK + film.PLATE_THICK / 2))
        turn = Matrix.Rotation(eps, 3, "X")
        self.hang.rotation_euler.x = eps
        self.hang.location = middle - turn @ middle
        upright = Matrix.Rotation(a, 3, "X")
        hinge = Vector((0, film.HINGE, 0))
        for web, x, ly in self.webs:
            start = upright @ Vector((x, ly, film.FOOT)) + hinge
            end = upright @ (self.hang.location + turn @ Vector((x, ly, film.FOOT))) + hinge + Vector(
                (0, 0, film.DEPTH))
            along = end - start
            web.location = start
            web.rotation_euler = Vector((0, 0, 1)).rotation_difference(along.normalized()).to_euler()
            web.scale.z = along.length
        for r, (tape, cards) in enumerate(self.strips):
            for obj in [tape] + [o for _, leaf, glyph in cards for o in (leaf, glyph)]:
                obj.hide_render = film.strip(r, t) is None
            # it lies in its place before it is seen: the shutter of its first picture opens earlier than it appears
            left, angle = film.strip(r, max(t, film.appears(r)))
            y = film.row_y(r, t)
            tape.location.x, tape.location.y, tape.scale.x = film.TAPE_FROM, y, left - film.TAPE_FROM
            for (hinge_obj, _, _), (x, z, theta, _) in zip(cards, film.panels(r, left, angle)):
                hinge_obj.location = (x, y, z)
                hinge_obj.rotation_euler.y = theta
        location, aim = film.camera(t)
        self.camera.location = Vector(location)
        self.camera.rotation_euler = scene3d.look(location, aim)

    def moving(self):
        found = [(obj, "rotation_euler") for obj in (self.lid, self.carrier, self.hang)]
        found += [(self.hang, "location"), (self.camera, "location"), (self.camera, "rotation_euler")]
        for web, _, _ in self.webs:
            found += [(web, "location"), (web, "rotation_euler"), (web, "scale")]
        for tape, cards in self.strips:
            found += [(tape, "location"), (tape, "scale")]
            found += [(hinge, path) for hinge, _, _ in cards for path in ("location", "rotation_euler")]
        return found

    def shoot(self, i, path, spp=None):
        """Render frame i (STILL_FROM: the still of the finished page) to path; returns the seconds it took."""
        still = i >= film.STILL_FROM
        t = film.SECONDS if still else i / film.FPS
        cycles, render = self.scene.cycles, self.scene.render
        cycles.seed = i
        cycles.use_adaptive_sampling, cycles.adaptive_threshold = still, 0.02
        cycles.samples = spp or (SPP_STILL if still else SPP_REST if i >= film.REST_FROM else
                                 SPP_SLOW if i >= SLOW_FROM else SPP_MOVE)
        part = None if still else film.unsettled(i)
        render.use_border = part is not None  # the rest of such a picture stays black: film.py takes it from the still
        if part:
            (x0, y0, x1, y1), (width, height), more = part, film.SIZE, 16  # pixels around it for the denoiser
            render.border_min_x, render.border_max_x = (x0 - more) / width, (x1 + more) / width
            render.border_min_y, render.border_max_y = 1 - (y1 + more) / height, 1 - (y0 - more) / height
        if still:
            self.scene.render.use_motion_blur = False
            for block, _ in self.moving():
                block.animation_data_clear()
            self.pose(t)
            return scene3d.shoot(path)
        return scene3d.shoot_blurred(path, lambda dt: self.pose(t + dt / film.FPS), self.moving(), SHUTTER)


def _lights():
    """The same from the first frame to the last."""
    world = bpy.context.scene.world.node_tree.nodes["Background"]
    world.inputs[0].default_value, world.inputs[1].default_value = (0.55, 0.68, 1, 1), 0.52
    for light in (
        scene3d.area((-2.6, 4.2, 5.2), (2.0, -1.0, 0.4), 1.8, 200, (1.0, 0.88, 0.72)),  # warm lamp, upper left
        scene3d.area((8.0, 3.0, 6.0), (2.5, -1.0, 0), 3.0, 115, (0.62, 0.78, 1.0)),  # the window, cool
        scene3d.area((1.6, -0.2, 11.0), (1.97, -0.6, 0), 7.0, 750, (1.0, 0.97, 0.93)),  # broad fill from the front
        scene3d.area((0.2, 2.2, -2.8), (2.0, -2.3, 2.0), 2.2, 70, (0.85, 0.9, 1.0)),  # sheen on the closed cover
    ):
        light.visible_camera = False


def name(i):
    return "still.png" if i >= film.STILL_FROM else f"{i:04d}.png"


def render(indices, folder, pct=100, spp=None, again=False):
    """Frames that are not in folder yet (again: all of them), each written whole or not at all."""
    folder = Path(folder)
    wanted = [i for i in indices if 0 <= i <= film.STILL_FROM and (again or not (folder / name(i)).exists())]
    if not wanted:
        print("nothing to render")
        return
    folder.mkdir(parents=True, exist_ok=True)
    book = Book(film.OUT / "textures", pct)
    for i in wanted:
        part = folder / f"part_{name(i)}"
        seconds = book.shoot(i, part, spp)
        os.replace(part, folder / name(i))
        print(f"book frame {name(i)}: {seconds:.1f} s", flush=True)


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
