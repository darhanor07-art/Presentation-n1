"""Blender helpers of the two Cycles films: the logo's outlines as curves, materials, lights, camera, rendering.

1 Blender unit = 100 logo units. A logo point (x, y), y down, lies at (x * U, -y * U, z): the lockup stands in the
XY plane, faces +Z and has +Y up. Run with the mdsg-logo folder on sys.path (python -m versions.make does that).
"""
import math
import time

import bpy
from mathutils import Matrix, Vector

import logo

U = 0.01  # Blender units per logo unit


def look(loc, target, roll=0.0):
    """Euler angles of a camera at loc that looks at target with an exactly level horizon."""
    forward = (Vector(target) - Vector(loc)).normalized()
    right = forward.cross(Vector((0, 1, 0))).normalized()
    up = right.cross(forward)
    return (Matrix((right, up, -forward)).transposed() @ Matrix.Rotation(roll, 3, "Z")).to_euler()


def reset(w=1920, h=1080, spp=32, pct=100, threads=4):
    """An empty scene with the render settings both films share; returns it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    cycles.device = "CPU"
    cycles.samples, cycles.use_adaptive_sampling, cycles.adaptive_threshold = spp, True, 0.03
    cycles.use_denoising, cycles.denoiser = True, "OPENIMAGEDENOISE"
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces, cycles.transmission_bounces = 4, 3, 2, 2
    cycles.use_light_tree = True
    render = scene.render
    render.resolution_x, render.resolution_y, render.resolution_percentage = w, h, pct
    render.threads_mode, render.threads = "FIXED", threads
    render.use_persistent_data = True
    render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform, scene.view_settings.look = "Standard", "None"
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    return scene


def splines(cu, commands, ox=0, oy=0, sx=1, sy=1):
    """Commands of logo.OUTLINES (y down), scaled and then moved, as closed bezier splines of cu (y up)."""
    def point(p):
        return (ox + p[0] * sx) * U, -(oy + p[1] * sy) * U, 0

    loops, loop = [], None
    for command, *v in commands:
        if command == "M":
            loop = [dict(p=(v[0], v[1]), l=None, r=None)]
        elif command == "L":
            loop.append(dict(p=(v[0], v[1]), l=None, r=None))
        elif command == "C":
            loop[-1]["r"] = (v[0], v[1])
            loop.append(dict(p=(v[4], v[5]), l=(v[2], v[3]), r=None))
        elif command == "Z":
            if len(loop) > 1 and math.dist(loop[0]["p"], loop[-1]["p"]) < 1e-3:  # closed by hand already
                loop[0]["l"] = loop.pop()["l"]
            loops.append(loop)
    for points in loops:
        spline = cu.splines.new("BEZIER")
        spline.bezier_points.add(len(points) - 1)
        spline.use_cyclic_u, spline.resolution_u = True, 16
        for b, q in zip(spline.bezier_points, points):
            b.handle_left_type = b.handle_right_type = "FREE"
            b.co, b.handle_left, b.handle_right = point(q["p"]), point(q["l"] or q["p"]), point(q["r"] or q["p"])


def curve(name, parts, depth=0.01, bevel=0, mat=None):
    """A filled, extruded curve object. parts: tuples of arguments of splines(); loops inside loops are holes."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = depth / 2, bevel, 2
    for part in parts:
        splines(cu, *part)
    obj = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(obj)
    if mat:
        cu.materials.append(mat)
    return obj


def plate_cmds():
    """The plate's outline as commands."""
    points = logo.plate_points(logo.W, logo.H)
    return [("M", *points[0])] + [("L", *p) for p in points[1:]] + [("Z",)]


def big(ch):
    """splines() arguments of one of the four big letters at its place."""
    return logo.OUTLINES[ch], logo.LX[ch], logo.LB


def word_parts(r):
    """splines() arguments of the letters of word r at their places."""
    return [(logo.OUTLINES[ch], logo.TX + o, logo.TB + r * logo.TP, logo.SX, logo.SY)
            for ch, o in zip(logo.ROWS[r], logo.cells(r))]


def srgb(colour):
    """'#RRGGBB' as a linear RGBA tuple."""
    values = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in values) + (1,)


def mat(name, col, rough=0.9, spec=0.2):
    """A plain principled material; col is linear RGBA."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = col
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Specular IOR Level"].default_value = spec
    return material


def area(loc, target, size, power, col=(1, 1, 1)):
    """A square area light at loc that faces target."""
    light = bpy.data.lights.new("area", "AREA")
    light.size, light.energy, light.color = size, power, col
    obj = bpy.data.objects.new("area", light)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return obj


def cam(loc, target, lens=85, fstop=None, focus=None):
    """The scene's camera, level, looking at target; with fstop it has depth of field, focused on target."""
    camera = bpy.data.cameras.new("camera")
    camera.lens = lens
    obj = bpy.data.objects.new("camera", camera)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = look(loc, target)
    bpy.context.scene.camera = obj
    if fstop:
        camera.dof.use_dof = True
        camera.dof.aperture_fstop = fstop
        camera.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    return obj


def shoot(path):
    """Render the scene to a PNG at path; returns the seconds it took."""
    bpy.context.scene.render.filepath = str(path)
    start = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - start


def shoot_blurred(path, pose, moving, shutter=0.5):
    """Render with motion blur from three poses: shutter opening, middle, closing.

    pose(dt) sets the scene as it is dt frames away from the picture's instant; moving lists the
    (datablock, data_path) pairs pose changes that must blur. The keys sit exactly on the three times Cycles
    reads, so their interpolation does not matter. Everything else pose sets (hide_render, custom
    properties) keeps the value of the middle. Returns the seconds the render took.
    """
    scene = bpy.context.scene
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = shutter
    scene.render.motion_blur_position = "CENTER"
    for block, _ in moving:
        block.animation_data_clear()
    for dt in (-shutter / 2, shutter / 2, 0.0):  # the middle last: it stays set
        pose(dt)
        for block, data_path in moving:
            block.keyframe_insert(data_path, frame=1 + dt)
    scene.frame_set(1)
    return shoot(path)
