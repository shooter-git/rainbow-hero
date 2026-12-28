"""Build Rainbow Hero's 3D models in Blender and export them as GLB files.

Run:  blender -b --python tools/blender_models.py            (all models)
      blender -b --python tools/blender_models.py -- slime bee (just these)

Output: assets/models/<name>.glb
Every model faces +X, stands on the ground at the origin, and is about real size in meters.
Colors live in materials; the game turns them into cel-shaded colors with ink outlines.
Parts the game animates keep their names (wingL, wingR, clawL, ...).
The hero's hand-drawn head is NOT made here; it always comes from the original drawing.
"""

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / ".pydeps"))  # numpy for the glTF exporter

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

OUT = ROOT / "assets" / "models"
OUT.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------------------------
# Scene and material helpers
# ---------------------------------------------------------------------------------------------

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92


def rgba(hex_color, alpha=1.0):
    h = hex_color.lstrip("#")
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


_mats = {}


def mat(name, color, rough=0.8, glow=0.0, alpha=1.0):
    key = (name, color, glow, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular"].default_value = 0.2
    if glow:
        bsdf.inputs["Emission"].default_value = rgba(color)
        bsdf.inputs["Emission Strength"].default_value = glow
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    m.diffuse_color = rgba(color, alpha)
    _mats[key] = m
    return m


def finish(obj, name, material, smooth=True, subsurf=0, bevel=0.0, bevel_segments=3):
    obj.name = name
    obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(material)
    if bevel:
        b = obj.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = bevel_segments
        b.limit_method = "ANGLE"
    if subsurf:
        s = obj.modifiers.new("subsurf", "SUBSURF")
        s.levels = subsurf
        s.render_levels = subsurf
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
        obj.data.use_auto_smooth = True
        obj.data.auto_smooth_angle = math.radians(50 if bevel else 180)
    return obj


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    return obj


def sphere(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), segs=20, rings=12, subsurf=1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=segs, ring_count=rings)
    return place(finish(bpy.context.object, name, material, subsurf=subsurf), loc, rot, scale)


def ball(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0)):
    """Low-poly sphere made round by subdivision: cheap and very smooth."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=2)
    return place(finish(bpy.context.object, name, material, subsurf=1), loc, rot, scale)


def light_ball(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0)):
    """A cheaper smooth sphere for scenery that appears many times (80 faces)."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=2)
    return place(finish(bpy.context.object, name, material, subsurf=0), loc, rot, scale)


def box(name, size, loc, material, bevel=0.06, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return place(finish(o, name, material, bevel=bevel), loc, rot)


def cyl(name, r, depth, loc, material, rot=(0, 0, 0), verts=20, bevel=0.03, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts)
    return place(finish(bpy.context.object, name, material, bevel=bevel), loc, rot)


def cone(name, r, depth, loc, material, rot=(0, 0, 0), verts=16, r2=0.0, smooth=True):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts)
    return place(finish(bpy.context.object, name, material, smooth=smooth), loc, rot)


def torus(name, major, minor, loc, material, rot=(0, 0, 0), seg=32, mseg=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=seg, minor_segments=mseg)
    return place(finish(bpy.context.object, name, material), loc, rot)


def tube(name, points, radius, material, resolution=6):
    """A smooth bent tube through points (antennae, cactus arms, legs)."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(points))
    spline.resolution_u = resolution
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    return finish(obj, name, material)


def group(name, children, loc=(0, 0, 0)):
    """An empty that parents parts the game animates as one piece."""
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    for c in children:
        c.parent = e
        c.location = Vector(c.location) - Vector(loc)
    return e


WHITE = lambda: mat("white", "#ffffff", 0.5)  # noqa: E731
INK = lambda: mat("ink", "#23272e", 0.4)  # noqa: E731


def eyes(x, z, spread, size=0.12, look=(1, 0, 0), y0=0.0, prefix="eye"):
    """Googly eyes on the front (+X) of a creature."""
    parts = []
    for side, s in (("L", 1), ("R", -1)):
        white = ball(f"{prefix}{side}", size, (x, y0 + s * spread, z), WHITE(), scale=(0.8, 1, 1.1))
        pupil = ball(f"{prefix}Pupil{side}", size * 0.55, (x + size * 0.62 * look[0], y0 + s * spread + size * 0.1 * look[1], z - size * 0.12), INK())
        shine = ball(f"{prefix}Shine{side}", size * 0.18, (x + size * 0.95, y0 + s * spread + size * 0.2, z + size * 0.15), WHITE())
        parts += [white, pupil, shine]
    return parts


def smile(x, z, width, material=None, y0=0.0, name="mouth"):
    material = material or INK()
    pts = [(x, y0 - width, z + 0.02), (x + 0.02, y0 - width * 0.4, z - width * 0.35), (x + 0.02, y0 + width * 0.4, z - width * 0.35), (x, y0 + width, z + 0.02)]
    return tube(name, pts, 0.018 if width < 0.2 else 0.03, material)


def export(name):
    bpy.ops.object.select_all(action="SELECT")
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_texcoords=False, export_normals=True, export_materials="EXPORT",
        export_extras=False, export_animations=False,
    )
    tris = sum(len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"exported {path.name}: ~{tris} faces")


MODELS = {}


def model(fn):
    MODELS[fn.__name__] = fn
    return fn


# ---------------------------------------------------------------------------------------------
# Enemies
# ---------------------------------------------------------------------------------------------

@model
def slime():
    body = mat("body", "#b76ef0", 0.35)
    b = ball("body", 0.56, (0, 0, 0.42), body, scale=(1, 1, 0.78))
    ball("belly", 0.4, (0.2, 0, 0.3), mat("belly", "#dcb6ff", 0.4), scale=(0.7, 0.9, 0.6))
    ball("shine", 0.13, (0.18, 0.26, 0.74), WHITE(), scale=(1, 1.3, 0.6))
    eyes(0.42, 0.6, 0.17, 0.12)
    smile(0.53, 0.42, 0.11)
    return b


@model
def bee():
    yellow = mat("body", "#ffc928", 0.45)
    black = INK()
    ball("body", 0.42, (0, 0, 0.0), yellow, scale=(1.3, 1, 1))
    for i, x in enumerate((-0.2, 0.08)):
        torus(f"stripe{i}", 0.37 - abs(x) * 0.3, 0.07, (x, 0, 0), black, rot=(0, math.pi / 2, 0))
    cone("stinger", 0.1, 0.28, (-0.62, 0, -0.02), black, rot=(0, -math.pi / 2, 0))
    eyes(0.36, 0.1, 0.15, 0.12)
    smile(0.5, -0.08, 0.08)
    for side, s in (("L", 1), ("R", -1)):
        tube(f"antenna{side}", [(0.3, s * 0.1, 0.3), (0.38, s * 0.16, 0.5), (0.5, s * 0.22, 0.62)], 0.018, black)
        ball(f"antennaTip{side}", 0.05, (0.5, s * 0.22, 0.62), black)
        w = ball(f"wing{side}", 0.3, (-0.05, s * 0.36, 0.38), mat("wing", "#e4f6ff", 0.2, alpha=0.8), scale=(0.7, 0.28, 1))
        w.rotation_euler = (s * 0.35, 0, 0)
    return None


@model
def crab():
    red = mat("body", "#f0604d", 0.45)
    dark = mat("shell", "#c9443a", 0.5)
    ball("body", 0.5, (0, 0, 0.42), red, scale=(0.9, 1.25, 0.62))
    ball("shell", 0.42, (-0.05, 0, 0.5), dark, scale=(0.85, 1.15, 0.5))
    for side, s in (("L", 1), ("R", -1)):
        tube(f"stalk{side}", [(0.25, s * 0.14, 0.62), (0.3, s * 0.16, 0.82)], 0.035, red)
        ball(f"eye{side}", 0.11, (0.32, s * 0.17, 0.9), WHITE())
        ball(f"eyePupil{side}", 0.06, (0.41, s * 0.17, 0.9), INK())
        arm = tube(f"arm{side}", [(0.2, s * 0.5, 0.4), (0.45, s * 0.72, 0.5), (0.62, s * 0.7, 0.62)], 0.06, red)
        claw = ball(f"claw{side}", 0.2, (0.72, s * 0.7, 0.66), red, scale=(1.1, 0.8, 0.9))
        pin = cone(f"pincer{side}", 0.09, 0.25, (0.9, s * 0.66, 0.74), red, rot=(0, math.pi / 2 - 0.4, 0))
        group(f"clawGroup{side}", [arm, claw, pin], loc=(0.2, s * 0.5, 0.4))
        for i in range(3):
            tube(f"leg{side}{i}", [(-0.1 + i * 0.15, s * 0.45, 0.35), (-0.15 + i * 0.15, s * 0.72, 0.25), (-0.18 + i * 0.15, s * 0.8, 0.0)], 0.035, red)
    smile(0.44, 0.38, 0.1)
    return None


@model
def gearbot():
    metal = mat("body", "#f2a93b", 0.35)
    cyl("body", 0.5, 0.36, (0, 0, 0.62), metal, rot=(math.pi / 2, 0, 0), verts=32, bevel=0.05)
    for i in range(10):
        a = i / 10 * math.tau
        box(f"tooth{i}", (0.2, 0.34, 0.2), (math.cos(a) * 0.58, 0, 0.62 + math.sin(a) * 0.58), metal, bevel=0.04, rot=(0, -a, 0))
    # A face on both flat sides of the gear, so it's friendly from either side as it rolls.
    for side, s in (("A", 1), ("B", -1)):
        for e, ex in (("L", -0.16), ("R", 0.16)):
            ball(f"eye{side}{e}", 0.12, (ex, s * 0.2, 0.78), WHITE(), scale=(1, 0.6, 1.1))
            ball(f"eyePupil{side}{e}", 0.065, (ex + 0.02, s * 0.27, 0.76), INK())
        pts = [(-0.12, s * 0.2, 0.52), (-0.05, s * 0.21, 0.45), (0.05, s * 0.21, 0.45), (0.12, s * 0.2, 0.52)]
        tube(f"mouth{side}", pts, 0.02, INK())
    return None


@model
def crystal():
    ice = mat("body", "#7fe3f5", 0.15, glow=0.25)
    deep = mat("deep", "#5a8cf0", 0.2, glow=0.2)
    cyl("body", 0.42, 0.9, (0, 0, 0.55), ice, verts=6, bevel=0.02)
    cone("tip", 0.42, 0.5, (0, 0, 1.25), ice, verts=6, smooth=False)
    cone("base", 0.42, 0.2, (0, 0, 0.0), ice, verts=6, smooth=False, rot=(math.pi, 0, 0))
    bpy.data.objects["base"].location.z = 0.1
    cone("shardL", 0.18, 0.6, (-0.15, 0.36, 0.3), deep, rot=(0.5, 0, 0), verts=5, smooth=False)
    cone("shardR", 0.18, 0.6, (-0.15, -0.36, 0.3), deep, rot=(-0.5, 0, 0), verts=5, smooth=False)
    eyes(0.3, 0.72, 0.13, 0.1)
    smile(0.36, 0.52, 0.08)
    return None


@model
def jelly():
    pink = mat("body", "#ff8fc8", 0.25, alpha=0.9)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=24, ring_count=12)
    dome = bpy.context.object
    # Cut the bottom half off to make a dome.
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in dome.data.vertices:
        v.select = v.co.z < -0.05
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")
    finish(dome, "body", pink, subsurf=1)
    place(dome, (0, 0, 0.55), scale=(1, 1, 0.85))
    for i in range(6):
        a = i / 6 * math.tau
        x, y = math.cos(a) * 0.3, math.sin(a) * 0.3
        tube(f"tentacle{i}", [(x, y, 0.55), (x * 1.2, y * 1.2, 0.42), (x * 0.9, y * 0.9, 0.3), (x * 1.1, y * 1.1, 0.2)], 0.05, pink)
    eyes(0.42, 0.72, 0.15, 0.1)
    smile(0.47, 0.6, 0.08)
    return None


@model
def boss_prism():
    """The Prism Keeper: a big, friendly-looking crystal golem boss."""
    body = mat("body", "#a78bff", 0.2, glow=0.15)
    face = mat("face", "#f3ecff", 0.3)
    gold = mat("gold", "#ffd23f", 0.3, glow=0.2)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=1.3, subdivisions=1)
    core = finish(bpy.context.object, "body", body, smooth=False)
    place(core, (0, 0, 2.3), scale=(1, 1, 1.25))
    ball("facePlate", 0.72, (0.85, 0, 2.45), face, scale=(0.35, 1, 0.85))
    eyes(1.1, 2.6, 0.3, 0.2)
    smile(1.12, 2.15, 0.25)
    for i in range(5):
        a = (i - 2) * 0.35
        cone(f"crown{i}", 0.18, 0.7, (0.1 + math.cos(a) * 0.0, math.sin(a) * 0.9, 3.9 - abs(i - 2) * 0.12), gold, verts=5, smooth=False, rot=(a * 0.6, 0, 0))
    for side, s in (("L", 1), ("R", -1)):
        parts = []
        for j in range(3):
            bpy.ops.mesh.primitive_ico_sphere_add(radius=0.42 - j * 0.06, subdivisions=1)
            o = finish(bpy.context.object, f"arm{side}{j}", body, smooth=False)
            place(o, (0.2 + j * 0.25, s * (1.6 + j * 0.55), 2.2 - j * 0.35))
            parts.append(o)
        group(f"arm{side}", parts, loc=(0.2, s * 1.6, 2.2))
        cone(f"foot{side}", 0.5, 0.8, (0, s * 0.6, 0.4), body, verts=6, smooth=False)
    return None


# ---------------------------------------------------------------------------------------------
# Scenery
# ---------------------------------------------------------------------------------------------

@model
def tree_round():
    bark = mat("bark", "#8a5a3a", 0.9)
    leaf = mat("leaf", "#4cb857", 0.8)
    leaf2 = mat("leaf2", "#62cf6a", 0.8)
    fruit = mat("fruit", "#ff7a59", 0.5)
    tube("trunk", [(0, 0, 0), (0.05, 0, 0.9), (-0.05, 0.03, 1.7)], 0.2, bark)
    tube("branch", [(0, 0, 1.2), (0.35, 0.2, 1.6), (0.55, 0.3, 1.9)], 0.08, bark)
    light_ball("crown", 0.95, (0, 0, 2.35), leaf)
    light_ball("crown2", 0.7, (0.55, 0.3, 2.1), leaf2)
    light_ball("crown3", 0.72, (-0.5, -0.3, 2.15), leaf)
    light_ball("crown4", 0.55, (0.1, -0.5, 2.8), leaf2)
    for i, (x, y, z) in enumerate([(0.5, 0.75, 2.5), (-0.7, 0.5, 2.3), (0.1, -0.6, 3.1), (0.85, -0.2, 2.2)]):
        light_ball(f"fruit{i}", 0.12, (x, y, z), fruit)


@model
def tree_pine():
    bark = mat("bark", "#7a4e32", 0.9)
    tube("trunk", [(0, 0, 0), (0, 0, 1.0)], 0.22, bark)
    for i, (r, z, c) in enumerate([(1.35, 1.4, "#2f9e6a"), (1.08, 2.1, "#3bb57a"), (0.78, 2.75, "#4bc98a")]):
        o = cone(f"layer{i}", r, 1.3, (0, 0, z), mat(f"pine{i}", c, 0.8), verts=10)
        s = o.modifiers.new("subsurf", "SUBSURF"); s.levels = 1
    ball("snowcap", 0.13, (0, 0, 3.12), mat("cap", "#ffe98a", 0.5))


@model
def bush():
    leaf = mat("leaf", "#47b659", 0.8)
    leaf2 = mat("leaf2", "#5acb6a", 0.8)
    light_ball("b0", 0.55, (0, 0, 0.35), leaf)
    light_ball("b1", 0.45, (0.5, 0.1, 0.3), leaf2)
    light_ball("b2", 0.42, (-0.45, -0.1, 0.28), leaf2)
    for i, (x, y) in enumerate([(0.3, 0.45), (-0.2, 0.5), (0.6, -0.3)]):
        light_ball(f"berry{i}", 0.08, (x, y, 0.55), mat("berry", "#ff4f7b", 0.4))


@model
def flower():
    stem = mat("stem", "#3f9a4a", 0.8)
    tube("stem", [(0, 0, 0), (0.05, 0, 0.35), (0, 0.02, 0.62)], 0.03, stem)
    leafm = mat("leaf", "#52b95a", 0.8)
    light_ball("leaf", 0.12, (0.1, 0, 0.25), leafm, scale=(1.4, 0.5, 0.35), rot=(0, -0.5, 0))
    petal = mat("petal", "#ff6fae", 0.6)
    for i in range(6):
        a = i / 6 * math.tau
        light_ball(f"petal{i}", 0.12, (0, math.cos(a) * 0.14, 0.64 + math.sin(a) * 0.14), petal, scale=(0.45, 1, 1))
    light_ball("center", 0.09, (0.02, 0, 0.64), mat("center", "#ffd23f", 0.5))


@model
def tulip():
    stem = mat("stem", "#3f9a4a", 0.8)
    tube("stem", [(0, 0, 0), (0, 0.03, 0.4), (0, 0, 0.7)], 0.03, stem)
    petal = mat("petal", "#ffb02e", 0.6)
    for i in range(3):
        a = i / 3 * math.tau
        light_ball(f"petal{i}", 0.14, (math.cos(a) * 0.06, math.sin(a) * 0.06, 0.82), petal, scale=(0.7, 0.7, 1.3), rot=(math.sin(a) * 0.3, -math.cos(a) * 0.3, 0))


@model
def mushroom():
    stem = mat("stem", "#fff4e0", 0.7)
    cap = mat("cap", "#ee4444", 0.5)
    cyl("stem", 0.14, 0.5, (0, 0, 0.25), stem, r2=0.11, verts=16)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, segments=20, ring_count=10)
    c = bpy.context.object
    for v in c.data.vertices:
        if v.co.z < 0:
            v.co.z *= 0.15
    finish(c, "cap", cap, subsurf=0)
    place(c, (0, 0, 0.52), scale=(1, 1, 0.75))
    for i, (x, y, z) in enumerate([(0.2, 0.15, 0.78), (-0.15, -0.22, 0.8), (0.05, -0.05, 0.86), (0.3, -0.18, 0.68), (-0.28, 0.14, 0.7)]):
        light_ball(f"dot{i}", 0.06, (x, y, z), WHITE(), scale=(1, 1, 0.5))


@model
def rock():
    stone = mat("stone", "#a39fb8", 0.9)
    stone2 = mat("stone2", "#8e8aa6", 0.9)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.55, subdivisions=1)
    r = finish(bpy.context.object, "rock", stone, smooth=True, bevel=0.05)
    place(r, (0, 0, 0.28), scale=(1.2, 1, 0.7))
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.3, subdivisions=1)
    place(finish(bpy.context.object, "pebble", stone2, bevel=0.03), (0.55, 0.3, 0.15), scale=(1, 1, 0.7))


@model
def fence():
    wood = mat("paint", "#fff4dd", 0.7)
    for i, x in enumerate((-0.9, 0.0, 0.9)):
        box(f"post{i}", (0.14, 0.14, 0.95), (x, 0, 0.47), wood, bevel=0.03)
        cone(f"tip{i}", 0.1, 0.16, (x, 0, 1.02), wood, verts=4, smooth=False, rot=(0, 0, math.pi / 4))
    box("rail0", (2.0, 0.08, 0.12), (0, 0, 0.7), wood, bevel=0.02)
    box("rail1", (2.0, 0.08, 0.12), (0, 0, 0.32), wood, bevel=0.02)


@model
def mailbox():
    post = mat("post", "#8a5a3a", 0.9)
    body = mat("box", "#2f7fe0", 0.4)
    box("post", (0.12, 0.12, 1.0), (0, 0, 0.5), post)
    box("box", (0.55, 0.3, 0.3), (0, 0, 1.12), body, bevel=0.08)
    box("flag", (0.04, 0.2, 0.1), (-0.1, -0.17, 1.2), mat("flag", "#e8453c", 0.5), bevel=0.01)


@model
def cactus():
    green = mat("cactus", "#3fae6a", 0.7)
    ribs = mat("ribs", "#2f8e55", 0.7)
    tube("trunk", [(0, 0, 0), (0, 0, 0.8), (0, 0, 1.7)], 0.28, green)
    tube("armL", [(0, 0.2, 0.8), (0, 0.55, 0.85), (0, 0.6, 1.2), (0, 0.6, 1.4)], 0.16, green)
    tube("armR", [(0, -0.2, 1.1), (0, -0.5, 1.1), (0, -0.55, 1.45), (0, -0.55, 1.6)], 0.14, green)
    light_ball("top", 0.28, (0, 0, 1.7), green)
    flower = mat("bloom", "#ff6fae", 0.5)
    for i in range(5):
        a = i / 5 * math.tau
        light_ball(f"bloom{i}", 0.07, (math.cos(a) * 0.08, math.sin(a) * 0.08, 1.98), flower)
    for i in range(6):
        a = i / 6 * math.tau
        box(f"rib{i}", (0.03, 0.03, 1.4), (math.cos(a) * 0.27, math.sin(a) * 0.27, 0.8), ribs, bevel=0)


@model
def mesa():
    layers = ["#e59866", "#f4b183", "#d9825b", "#f7c59f"]
    for i, c in enumerate(layers):
        r = 1.6 - i * 0.18
        o = cyl(f"layer{i}", r, 0.8, (0, 0, 0.4 + i * 0.8), mat(f"sand{i}", c, 0.9), verts=9, bevel=0.08, r2=r * 0.92)
        o.rotation_euler = (0, 0, i * 0.4)


@model
def barrel():
    wood = mat("wood", "#b8733a", 0.8)
    band = mat("band", "#5b6573", 0.4)
    cyl("barrel", 0.42, 1.0, (0, 0, 0.5), wood, verts=16, bevel=0.06)
    b = bpy.data.objects["barrel"]
    s = b.modifiers.new("cast", "CAST"); s.factor = 0.25; s.cast_type = "SPHERE"
    for i, z in enumerate((0.22, 0.78)):
        torus(f"band{i}", 0.44, 0.03, (0, 0, z), band)


@model
def tumbleweed():
    """A tangled ball of dry, twiggy branches (about 0.95 m across), with twigs poking out."""
    import random
    rnd = random.Random(7)
    tones = [mat("straw", "#c9a36b", 0.9), mat("strawDark", "#a8814a", 0.9), mat("strawLight", "#dcc08a", 0.9)]
    C, R = (0.0, 0.0, 0.47), 0.44

    def on_sphere(theta, phi, r):
        return (C[0] + r * math.sin(theta) * math.cos(phi), C[1] + r * math.sin(theta) * math.sin(phi), C[2] + r * math.cos(theta))

    # Curling twigs wound round and round the ball, spread evenly over it (golden-angle spiral),
    # at a few depths so it looks tangled.
    n = 40
    for i in range(n):
        theta0 = math.acos(1 - 2 * (i + 0.5) / n)
        phi0 = i * 2.39996
        dtheta, dphi = rnd.uniform(-0.6, 0.6), rnd.uniform(1.0, 1.9) * rnd.choice((-1, 1))
        r = R * rnd.uniform(0.7, 1.0)
        pts = [on_sphere(min(math.pi - 0.08, max(0.08, theta0 + dtheta * k / 4 + rnd.uniform(-0.1, 0.1))), phi0 + dphi * k / 4, r * rnd.uniform(0.95, 1.05)) for k in range(5)]
        tube(f"twig{i}", pts, rnd.uniform(0.016, 0.024), tones[i % 3], resolution=3)
    # Short spiky twigs sticking out all over.
    for i in range(18):
        theta, phi = math.acos(1 - 2 * (i + 0.5) / 18), i * 2.39996 + 1
        a, b = on_sphere(theta, phi, R * 0.88), on_sphere(theta + rnd.uniform(-0.2, 0.2), phi + rnd.uniform(-0.2, 0.2), R * 1.18)
        tube(f"spike{i}", [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.02), b], 0.013, tones[(i + 1) % 3], resolution=2)


@model
def building():
    wall = mat("wall", "#4b4f8f", 0.6)
    roof = mat("roof", "#ff6fae", 0.5)
    glow = mat("window", "#ffe98a", 0.5, glow=2.0)
    box("tower", (2.4, 2.4, 6.0), (0, 0, 3.0), wall, bevel=0.1)
    box("roof", (2.6, 2.6, 0.3), (0, 0, 6.15), roof, bevel=0.08)
    for fl in range(5):
        for j in (-0.6, 0.6):
            box(f"winX{fl}{j}", (0.06, 0.5, 0.6), (1.21, j, 1.0 + fl * 1.05), glow, bevel=0.02)
            box(f"winY{fl}{j}", (0.5, 0.06, 0.6), (j, 1.21, 1.0 + fl * 1.05), glow, bevel=0.02)
            box(f"winY2{fl}{j}", (0.5, 0.06, 0.6), (j, -1.21, 1.0 + fl * 1.05), glow, bevel=0.02)
    cyl("antenna", 0.05, 1.0, (0.4, 0.4, 6.8), mat("metal", "#c9d1dd", 0.3))
    ball("beacon", 0.12, (0.4, 0.4, 7.35), mat("beacon", "#ff4f7b", 0.3, glow=3.0))


@model
def streetlamp():
    metal = mat("metal", "#3a4556", 0.4)
    tube("pole", [(0, 0, 0), (0, 0, 2.4), (0.2, 0, 2.8), (0.5, 0, 2.85)], 0.09, metal)
    cyl("foot", 0.22, 0.2, (0, 0, 0.1), metal, verts=12)
    ball("lamp", 0.22, (0.55, 0, 2.7), mat("light", "#fff2a8", 0.3, glow=3.0), scale=(1, 1, 0.8))
    cone("shade", 0.3, 0.2, (0.55, 0, 2.9), metal, verts=16)


@model
def neon_star():
    glow = mat("neon", "#ff4fd8", 0.3, glow=3.0)
    pts = []
    for i in range(11):
        a = math.pi / 2 + i * math.tau / 10
        r = 0.9 if i % 2 == 0 else 0.4
        pts.append((0, math.cos(a) * r, 2.2 + math.sin(a) * r))
    tube("star", pts, 0.09, glow, resolution=2)
    cyl("pole", 0.08, 1.9, (0, 0, 0.95), mat("metal", "#3a4556", 0.4))


@model
def cone_traffic():
    orange = mat("orange", "#ff8a2a", 0.5)
    cone("cone", 0.25, 0.7, (0, 0, 0.4), orange, verts=16, r2=0.04)
    torus("stripe", 0.17, 0.035, (0, 0, 0.45), WHITE())
    box("base", (0.6, 0.6, 0.08), (0, 0, 0.04), orange, bevel=0.03)


@model
def crystal_cluster():
    colors = ["#7fe3f5", "#a78bff", "#ff8fc8"]
    spots = [(0, 0, 0, 1.6, 0.3), (0.35, 0.2, -0.3, 1.0, 0.2), (-0.3, 0.25, 0.4, 1.2, 0.22), (0.1, -0.35, 0.2, 0.8, 0.18)]
    for i, (x, y, tilt, h, r) in enumerate(spots):
        o = cone(f"c{i}", r, h, (x, y, h / 2), mat(f"cr{i}", colors[i % 3], 0.1, glow=0.6), verts=6, smooth=False)
        o.rotation_euler = (tilt * 0.6, tilt, 0)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.45, subdivisions=1)
    place(finish(bpy.context.object, "base", mat("moonrock", "#6f6a9a", 0.9), bevel=0.04), (0, 0, 0.1), scale=(1.4, 1.2, 0.5))


@model
def telescope():
    brass = mat("brass", "#ffc94d", 0.3)
    tubec = mat("tube", "#5a63c9", 0.4)
    for i, a in enumerate((0, 2.1, 4.2)):
        tube(f"leg{i}", [(0, 0, 1.3), (math.cos(a) * 0.6, math.sin(a) * 0.6, 0)], 0.04, brass)
    cyl("tube", 0.22, 1.8, (0.2, 0, 1.7), tubec, rot=(0, math.radians(60), 0), verts=20, r2=0.16)
    cyl("lens", 0.25, 0.12, (0.2 + 0.78, 0, 1.7 + 0.45), brass, rot=(0, math.radians(60), 0), verts=20)


@model
def planet():
    ball("planet", 1.0, (0, 0, 0), mat("planet", "#ffa3c7", 0.6))
    ball("spot", 0.3, (0.3, 0.7, 0.4), mat("spot", "#ff7fb0", 0.6), scale=(1, 0.4, 1))
    torus("ring", 1.55, 0.08, (0, 0, 0), mat("ring", "#ffe98a", 0.4, glow=0.3), rot=(0.4, 0.2, 0), mseg=8)


@model
def moon_rock():
    rockm = mat("moonrock", "#9d98c9", 0.95)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.7, subdivisions=2)
    r = finish(bpy.context.object, "rock", rockm)
    place(r, (0, 0, 0.35), scale=(1.3, 1, 0.6))
    for i, (x, y) in enumerate([(0.3, 0.2), (-0.35, -0.1), (0.05, -0.4)]):
        cyl(f"crater{i}", 0.13, 0.04, (x, y, 0.72), mat("crater", "#7c77ad", 0.95), verts=12)


@model
def house():
    """The red house from the drawing: the goal of every level. Door faces +X."""
    red = mat("walls", "#e5423a", 0.7)
    roofm = mat("roof", "#8d939c", 0.8)
    blue = mat("window", "#2f6fe0", 0.3)
    frame = mat("frame", "#fff4dd", 0.6)
    box("walls", (3.0, 3.2, 2.6), (0, 0, 1.3), red, bevel=0.08)
    bpy.ops.mesh.primitive_cone_add(radius1=2.5, depth=1.8, vertices=4)
    roof = finish(bpy.context.object, "roof", roofm, smooth=False, bevel=0.06)
    place(roof, (0, 0, 3.5), rot=(0, 0, math.pi / 4), scale=(1, 1.08, 1))
    box("chimney", (0.4, 0.4, 1.0), (-0.6, 0.8, 3.9), mat("brick", "#b8453c", 0.8))
    box("door", (0.12, 0.95, 1.55), (1.52, 0, 0.78), INK(), bevel=0.04)
    ball("knob", 0.06, (1.6, -0.3, 0.8), mat("knob", "#ffd23f", 0.3))
    for i, y in enumerate((-1.0, 1.0)):
        box(f"window{i}", (0.1, 0.72, 0.72), (1.52, y, 1.75), blue, bevel=0.03)
        box(f"frameV{i}", (0.12, 0.06, 0.76), (1.56, y, 1.75), frame, bevel=0.01)
        box(f"frameH{i}", (0.12, 0.76, 0.06), (1.56, y, 1.75), frame, bevel=0.01)
    box("step", (0.6, 1.2, 0.16), (1.75, 0, 0.08), mat("stone", "#b5b0d6", 0.9), bevel=0.04)


# ---------------------------------------------------------------------------------------------

def build(models, argv=None):
    """Build and export each model in `models` (or only the names given after `--`)."""
    argv = sys.argv if argv is None else argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    for name in args or list(models):
        reset()
        _mats.clear()
        models[name]()
        export(name)


# Other scripts (tools/blender_world_models.py, tools/blender_gear_models.py) import the
# helpers above:  sys.path.insert(0, "tools"); from blender_models import *
if __name__ == "__main__":
    build(MODELS)
