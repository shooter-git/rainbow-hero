"""Build Rainbow Hero's world models (enemies, bosses and scenery for every world) in Blender.

Run:  blender -b --python tools/blender_world_models.py              (all models)
      blender -b --python tools/blender_world_models.py -- bat ghost (just these)

Output: assets/models/<name>.glb
Same conventions as tools/blender_models.py (whose helpers this reuses):
  * meters, every model faces +X, +Y is the model's left ("L"), -Y its right ("R");
  * walkers and scenery stand on the ground at the origin, flyers are centered at z = 0;
  * parts the game animates are named exactly (wingL, armR, barrel, head, seg0, ...);
    a moving part made of several meshes is an empty ("group") placed at its pivot;
  * solid material colors only; the game re-shades them as cel/toon with ink outlines.
    Meshes whose names contain shine/pupil/stripe/dot/spot/mouth/... get no outline.
Face budgets: creatures <= ~3000, bosses <= ~6000, scenery <= ~900 (scenery is instanced).
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_models import *  # noqa: E402,F401,F403  (helpers; numpy path for the glTF exporter)

import bmesh  # noqa: E402
import bpy  # noqa: E402

MODELS = {}
TAU = math.tau
PI = math.pi


def model(fn):
    MODELS[fn.__name__] = fn
    return fn


# ---------------------------------------------------------------------------------------------
# Light-weight helpers (the shared ball()/eyes() are ~1000 faces per sphere; these are cheaper)
# ---------------------------------------------------------------------------------------------

def orb(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), sub=2, subsurf=0):
    """Ico sphere: sub=1 is 20 triangles, sub=2 is 80, sub=3 is 320; subsurf=1 rounds it (x3 quads)."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub)
    return place(finish(bpy.context.object, name, material, subsurf=subsurf), loc, rot, scale)


def gem(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), sub=0):
    """Faceted (flat shaded) ico sphere: rocks, crystals, sugar grains."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub)
    return place(finish(bpy.context.object, name, material, smooth=False), loc, rot, scale)


def _recalc(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()


def mesh(name, verts, faces, material, smooth=True, solid=0.0, subsurf=0, bevel=0.0, angle=None, recalc=True):
    """A mesh straight from vertex/face lists. solid>0 thickens a flat sheet (wings, flags, leaves)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if recalc:
        _recalc(me)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    if solid:
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = solid
        s.offset = 0
    finish(o, name, material, smooth=smooth, subsurf=subsurf, bevel=bevel)
    if angle is not None and smooth:
        o.data.auto_smooth_angle = math.radians(angle)
    return o


def lathe(name, prof, material, segs=16, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True,
          fn=None, subsurf=0, angle=None, phase=0.0):
    """Revolve a (radius, z) profile around Z. r=0 makes a closed pole. fn(x, y, z, a, r) -> (x, y, z)
    reshapes every vertex (wavy hems, pleats, bumps)."""
    verts, rings = [], []
    for r, z in prof:
        if r < 1e-6:
            rings.append([len(verts)])
            verts.append((0, 0, z))
            continue
        ring = []
        for i in range(segs):
            a = i / segs * TAU + phase
            p = (r * math.cos(a), r * math.sin(a), z)
            if fn:
                p = fn(p[0], p[1], p[2], a, r)
            ring.append(len(verts))
            verts.append(p)
        rings.append(ring)
    faces = []
    for A, B in zip(rings, rings[1:]):
        if len(A) == 1 and len(B) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(A) == 1:
                faces.append((A[0], B[j], B[i]))
            elif len(B) == 1:
                faces.append((A[i], A[j], B[0]))
            else:
                faces.append((A[i], A[j], B[j], B[i]))
    o = mesh(name, verts, faces, material, smooth=smooth, subsurf=subsurf, angle=angle)
    return place(o, loc, rot, scale)


def tb(name, pts, r, material, res=4, bres=1, radii=None, caps=True):
    """Like tube() but lighter, and with optional per-point radius factors for tapering."""
    if len(pts) == 2:  # a 2-point NURBS makes an empty mesh: add a midpoint
        pts = [pts[0], mix(pts[0], pts[1], 0.5), pts[1]]
        radii = radii and [radii[0], (radii[0] + radii[1]) / 2, radii[1]]
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = r
    curve.bevel_resolution = bres
    curve.use_fill_caps = caps
    spline = curve.splines.new("NURBS")
    spline.points.add(len(pts) - 1)
    for i, (p, co) in enumerate(zip(spline.points, pts)):
        p.co = (*co, 1)
        if radii:
            p.radius = radii[i]
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(pts))
    spline.resolution_u = res
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return finish(bpy.context.object, name, material)


def fan(name, center, rim, material, solid=0.03, smooth=True, closed=False):
    """A flat-ish sheet fanned from `center` through the `rim` points (wings, fins, pennants)."""
    verts = [center] + list(rim)
    n = len(rim)
    faces = [(0, i + 1, i + 2) for i in range(n - 1)]
    if closed:
        faces.append((0, n, 1))
    return mesh(name, verts, faces, material, smooth=smooth, solid=solid)


def ribbon(name, spine, widths, side, material, fold=0.0, solid=0.025, up=(0, 0, 1)):
    """A leaf / flag strip along `spine` points. `side(i)` or a fixed vector gives the width
    direction; `fold` lifts the midrib along `up` so the leaf has a V crease."""
    verts, faces = [], []
    for i, (c, w) in enumerate(zip(spine, widths)):
        sv = side(i) if callable(side) else side
        u = up(i) if callable(up) else up
        verts += [tuple(c[k] + sv[k] * w for k in range(3)),
                  tuple(c[k] + u[k] * fold * min(1.0, w * 8) for k in range(3)),
                  tuple(c[k] - sv[k] * w for k in range(3))]
    for i in range(len(spine) - 1):
        a, b = i * 3, (i + 1) * 3
        faces += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2)]
    return mesh(name, verts, faces, material, solid=solid)


def apply_scale(o):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def parent_keep(child, parent):
    """Parent without moving (parent must have identity rotation/scale)."""
    child.parent = parent
    child.location = Vector(child.location) - Vector(parent.location)
    return child


def peepers(x, z, spread, size=0.12, look=(1, 0, 0), y0=0.0, prefix="eye", sub=3, subsurf=0):
    """Googly eyes like eyes(), at a fraction of the faces."""
    parts = []
    for side, s in (("L", 1), ("R", -1)):
        y = y0 + s * spread
        parts.append(orb(f"{prefix}{side}", size, (x, y, z), WHITE(), scale=(0.8, 1, 1.1), sub=sub, subsurf=subsurf))
        parts.append(orb(f"{prefix}Pupil{side}", size * 0.55, (x + size * 0.62 * look[0], y + size * 0.1 * look[1], z - size * 0.12 + size * 0.1 * look[2]), INK(), sub=max(1, sub - 1), subsurf=subsurf))
        parts.append(orb(f"{prefix}Shine{side}", size * 0.18, (x + size * 0.95, y + size * 0.2, z + size * 0.15), WHITE(), sub=1))
    return parts


def blush(x, z, spread, size=0.07, y0=0.0, color="#ffa3c0", name="blushSpot"):
    m = mat("blush", color, 0.6)
    return [orb(f"{name}{side}", size, (x, y0 + s * spread, z), m, scale=(0.35, 1, 0.7), sub=1) for side, s in (("L", 1), ("R", -1))]


def brows(x, z, spread, width=0.09, tilt=0.03, r=0.018, y0=0.0, name="brow"):
    """Little eyebrows; tilt>0 makes the inner ends lower (determined), <0 worried."""
    out = []
    for side, s in (("L", 1), ("R", -1)):
        yi, yo = y0 + s * (spread - width), y0 + s * (spread + width)
        out.append(tb(f"{name}{side}", [(x, yi, z - tilt), (x + 0.01, (yi + yo) / 2, z + 0.012), (x, yo, z + tilt * 0.4)], r, INK(), res=3, bres=1))
    return out


def grin(x, z, width, y0=0.0, name="mouth", r=None, material=None, depth=0.35):
    """A smile curve (like smile()) with a lighter tube."""
    pts = [(x, y0 - width, z + 0.02), (x + 0.02, y0 - width * 0.4, z - width * depth), (x + 0.02, y0 + width * 0.4, z - width * depth), (x, y0 + width, z + 0.02)]
    return tb(name, pts, r or (0.018 if width < 0.2 else 0.035), material or INK(), res=5, bres=1)


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


# ---------------------------------------------------------------------------------------------
# More helpers: cheap cylinders/boxes, swept tubes with stripes, arches, stars
# ---------------------------------------------------------------------------------------------

def cy(name, r, depth, loc, material, rot=(0, 0, 0), verts=12, r2=None, bevel=0.0, angle=40):
    """Cylinder / frustum with an optional one-segment chamfer (much lighter than cyl())."""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts)
    o = finish(bpy.context.object, name, material, bevel=bevel, bevel_segments=1)
    o.data.auto_smooth_angle = math.radians(angle)
    return place(o, loc, rot)


def bx(name, size, loc, material, bevel=0.03, rot=(0, 0, 0), bseg=1):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return place(finish(o, name, material, bevel=bevel, bevel_segments=bseg), loc, rot)


def smooth_path(ctrl, n):
    """Catmull-Rom through the control points, resampled to n evenly spaced points."""
    P = [Vector(ctrl[0])] + [Vector(c) for c in ctrl] + [Vector(ctrl[-1])]
    dense = []
    for k in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[k - 1], P[k], P[k + 1], P[k + 2]
        for q in range(24):
            t = q / 24
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    dense.append(Vector(ctrl[-1]))
    L = [0.0]
    for a, b in zip(dense, dense[1:]):
        L.append(L[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        target = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < target:
            j += 1
        t = (target - L[j]) / max(1e-9, L[j + 1] - L[j])
        out.append(dense[j].lerp(dense[j + 1], t))
    return out


def sweep(name, pts, radius, mats, sides=8, stripe=None, caps=True, twist=0.0):
    """A tube swept along dense points. radius: number or per-point list. stripe(i, j) picks the
    material (index into mats) of the quad at ring i, side j: candy stripes, bark rings."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    rs = radius if isinstance(radius, (list, tuple)) else [radius] * n
    tans = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
    nrm = tans[0].orthogonal().normalized()
    verts, faces, fmat = [], [], []
    for i in range(n):
        t = tans[i]
        nrm = (nrm - t * nrm.dot(t)).normalized()
        b = t.cross(nrm)
        for j in range(sides):
            a = j / sides * TAU + twist * i
            verts.append(tuple(pts[i] + (nrm * math.cos(a) + b * math.sin(a)) * rs[i]))
    for i in range(n - 1):
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
            fmat.append(stripe(i, j) if stripe else 0)
    if caps:
        for i, c in ((0, pts[0]), (n - 1, pts[-1])):
            ci = len(verts)
            verts.append(tuple(c))
            for j in range(sides):
                k = (j + 1) % sides
                faces.append((ci, i * sides + j, i * sides + k))
                fmat.append(stripe(i, j) if stripe else 0)
    o = mesh(name, verts, faces, mats[0])
    for m in mats[1:]:
        o.data.materials.append(m)
    # _recalc keeps face order, so the stripe indices still line up.
    for poly, mi in zip(o.data.polygons, fmat):
        poly.material_index = mi
    return o


def arch(name, r, length, loc, material, segs=10, rot=(0, 0, 0)):
    """Half cylinder (dome side up) lying along Y: trunk lids, igloo tunnels."""
    verts, faces = [], []
    for side in (-1, 1):
        for i in range(segs + 1):
            a = i / segs * PI
            verts.append((r * math.cos(a), side * length / 2, r * math.sin(a)))
    m = segs + 1
    for i in range(segs):
        faces.append((i, i + 1, m + i + 1, m + i))
    faces.append(tuple(range(m)))
    faces.append(tuple(range(2 * m - 1, m - 1, -1)))
    faces.append((0, m, 2 * m - 1, m - 1))
    o = mesh(name, verts, faces, material, angle=40)
    return place(o, loc, rot)


def track(direction):
    """Euler rotation that turns local +Z toward `direction`."""
    return Vector(direction).normalized().to_track_quat("Z", "Y").to_euler()


def on_ball(name, center, R, direction, r, material, flat=0.3, sub=1, sink=0.0):
    d = Vector(direction).normalized()
    loc = Vector(center) + d * (R - sink)
    return orb(name, r, tuple(loc), material, scale=(1, 1, flat), rot=track(d), sub=sub)


def star_mesh(name, r_out, r_in, depth, loc, material, points=5, rot=(0, 0, 0)):
    """A chunky 5-point star standing in the YZ plane (faces +X)."""
    verts = [(depth / 2, 0, 0), (-depth / 2, 0, 0)]
    rim = []
    for i in range(points * 2):
        a = PI / 2 + i * PI / points
        r = r_out if i % 2 == 0 else r_in
        rim.append(len(verts))
        verts.append((0, math.cos(a) * r, math.sin(a) * r))
    n = len(rim)
    faces = [(0, rim[i], rim[(i + 1) % n]) for i in range(n)] + [(1, rim[(i + 1) % n], rim[i]) for i in range(n)]
    o = mesh(name, verts, faces, material, smooth=False)
    return place(o, loc, rot)


# ---------------------------------------------------------------------------------------------
# Enemies
# ---------------------------------------------------------------------------------------------

@model
def hopper():
    green = mat("body", "#5fd35a", 0.45)
    belly = mat("belly", "#e3f9a8", 0.5)
    spots = mat("spots", "#3fae4a", 0.5)
    orb("torso", 0.46, (0, 0, 0.47), green, scale=(1.05, 1, 0.84), subsurf=1)
    orb("belly", 0.34, (0.2, 0, 0.36), belly, scale=(0.62, 0.85, 0.72))
    for side, s in (("L", 1), ("R", -1)):
        orb(f"eyeBump{side}", 0.165, (0.17, s * 0.2, 0.8), green, sub=2)
    peepers(0.26, 0.86, 0.2, 0.13)
    grin(0.49, 0.5, 0.2, depth=0.3)
    blush(0.42, 0.56, 0.31, 0.07)
    for i, (x, y) in enumerate([(-0.15, 0.12), (-0.28, -0.1), (-0.05, -0.2)]):
        orb(f"dot{i}", 0.06, (x, y, 0.84 - abs(x) * 0.4), spots, scale=(1, 1, 0.4), sub=1)
    for side, s in (("L", 1), ("R", -1)):
        # Front arms.
        tb(f"arm{side}", [(0.25, s * 0.22, 0.35), (0.34, s * 0.28, 0.15), (0.36, s * 0.3, 0.04)], 0.05, green)
        orb(f"hand{side}", 0.07, (0.4, s * 0.3, 0.03), green, scale=(1.4, 1.1, 0.5), sub=1)
        # Big folded back legs: thigh, shin, long foot. Pivot at the hip.
        thigh = orb(f"thigh{side}", 0.25, (-0.22, s * 0.36, 0.3), green, scale=(1.35, 0.7, 0.85), rot=(0, 0.35, 0), sub=2)
        shin = tb(f"shin{side}", [(-0.45, s * 0.42, 0.18), (-0.25, s * 0.46, 0.1), (-0.02, s * 0.44, 0.07)], 0.07, green)
        foot = orb(f"foot{side}", 0.13, (0.06, s * 0.44, 0.04), green, scale=(1.8, 1.0, 0.35), sub=1)
        toes = [orb(f"toe{side}{k}", 0.05, (0.26, s * (0.44 + dy), 0.03), green, scale=(1, 1, 0.6), sub=1) for k, dy in enumerate((-0.08, 0, 0.08))]
        group(f"leg{side}", [thigh, shin, foot, *toes], loc=(-0.12, s * 0.3, 0.42))


@model
def plane():
    paper = mat("body", "#fbfaf2", 0.7)
    pink = mat("trim", "#ff7fb5", 0.6)
    blue = mat("trim2", "#5fb8ff", 0.6)
    N, T, K = (0.62, 0, 0.0), (-0.58, 0, 0.0), (-0.55, 0, -0.24)
    WL, WR = (-0.62, 0.56, 0.13), (-0.62, -0.56, 0.13)
    mesh("paper", [N, T, WL, WR, K], [(0, 2, 1), (0, 1, 3), (0, 4, 1)], paper, smooth=False, solid=0.025)
    # Little upturned wing tips.
    for side, W, s in (("L", WL, 1), ("R", WR, -1)):
        a, b = mix(N, W, 0.8), W
        mesh(f"winglet{side}", [a, b, (b[0], b[1], b[2] + 0.14), (a[0] + 0.06, a[1], a[2] + 0.05)], [(0, 1, 2, 3)], paper, smooth=False, solid=0.02)
        for k, (t0, t1, m) in enumerate(((0.52, 0.6, pink), (0.64, 0.7, blue))):
            quad = [mix(N, W, t0), mix(N, W, t1), mix(T, W, t1), mix(T, W, t0)]
            quad = [(p[0], p[1], p[2] + 0.018) for p in quad]
            mesh(f"stripe{side}{k}", quad, [(0, 1, 2, 3)], m, smooth=False, solid=0.006)
    peepers(0.26, 0.09, 0.085, 0.085)
    grin(0.42, 0.02, 0.04, r=0.012)


@model
def turret():
    yellow = mat("body", "#ffcf33", 0.5)
    green = mat("band", "#2fb36a", 0.5)
    base = mat("base", "#5b6bb0", 0.5)
    cy("base", 0.44, 0.16, (0, 0, 0.08), base, verts=16, bevel=0.04)
    cy("swivel", 0.3, 0.08, (0, 0, 0.18), mat("swivel", "#7d8bd0", 0.4), verts=16, bevel=0.02)
    bx("crate", (0.62, 0.7, 0.58), (0, 0, 0.5), yellow, bevel=0.05, bseg=2)
    for i, z in enumerate((0.26, 0.74)):
        bx(f"stripe{i}", (0.64, 0.72, 0.07), (0, 0, z), green, bevel=0.01)
    # Open flaps at the top.
    for side, s in (("L", 1), ("R", -1)):
        bx(f"flap{side}", (0.56, 0.03, 0.22), (0, s * 0.39, 0.84), yellow, bevel=0.01, rot=(s * -0.45, 0, 0))
    # Two spare crayons peeking out of the box.
    for i, (y, c) in enumerate(((0.2, "#4f7cff"), (-0.2, "#8e5cff"))):
        m = mat(f"spare{i}", c, 0.5)
        cy(f"spare{i}", 0.075, 0.26, (-0.18, y, 0.84), m, verts=10)
        cone(f"spareTip{i}", 0.075, 0.12, (-0.18, y, 1.03), m, verts=10)
    peepers(0.31, 0.5, 0.15, 0.11)
    grin(0.33, 0.36, 0.08)
    # The crayon cannon: pivot at its back end.
    red = mat("crayon", "#ff4d5e", 0.5)
    wrap = mat("wrap", "#ff8a95", 0.6)
    z = 0.93
    b1 = cy("barrelBody", 0.13, 0.84, (0.17, 0, z), red, rot=(0, PI / 2, 0), verts=14, bevel=0.02)
    b2 = cy("barrelWrap", 0.138, 0.46, (0.12, 0, z), wrap, rot=(0, PI / 2, 0), verts=14)
    b3 = cy("barrelTip", 0.13, 0.2, (0.69, 0, z), red, rot=(0, PI / 2, 0), verts=14, r2=0.05, bevel=0.0)
    rings = [torus(f"barrelStripe{i}", 0.14, 0.012, (x, 0, z), INK(), rot=(0, PI / 2, 0), seg=14, mseg=4) for i, x in enumerate((-0.05, 0.29))]
    group("barrel", [b1, b2, b3, *rings], loc=(-0.25, 0, z))


@model
def eraser():
    pink = mat("body", "#ff9ec4", 0.7)
    blue = mat("sleeve", "#4d9dff", 0.5)
    box("block", (0.5, 0.74, 0.8), (0, 0, 0.52), pink, bevel=0.1)
    box("sleeve", (0.54, 0.78, 0.34), (0, 0, 0.3), blue, bevel=0.04)
    for i, z in enumerate((0.16, 0.44)):
        box(f"stripe{i}", (0.55, 0.79, 0.03), (0, 0, z), WHITE(), bevel=0.005)
    box("stripeStar", (0.02, 0.2, 0.08), (0.275, 0, 0.3), WHITE(), bevel=0.005)
    peepers(0.25, 0.7, 0.15, 0.11)
    brows(0.265, 0.87, 0.15, width=0.07, tilt=0.008)
    grin(0.26, 0.56, 0.06)
    blush(0.25, 0.6, 0.27, 0.05)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"foot{side}", 0.1, (0.05, s * 0.18, 0.06), mat("feet", "#e5739f", 0.6), scale=(1.5, 1, 0.6), sub=1)


@model
def bat():
    purple = mat("body", "#9a6bff", 0.45)
    wingm = mat("wing", "#7b4fe0", 0.5)
    belly = mat("belly", "#d9c6ff", 0.5)
    orb("torso", 0.3, (0, 0, 0), purple, scale=(0.95, 1, 1.05), subsurf=1)
    orb("belly", 0.21, (0.14, 0, -0.07), belly, scale=(0.6, 0.9, 0.85))
    for side, s in (("L", 1), ("R", -1)):
        cone(f"ear{side}", 0.1, 0.26, (-0.02, s * 0.15, 0.36), purple, rot=(-s * 0.4, 0, 0), verts=10)
        cone(f"earInnerSpot{side}", 0.055, 0.16, (0.035, s * 0.155, 0.34), mat("inner", "#ffb3d1", 0.5), rot=(-s * 0.4, 0, 0), verts=8)
        orb(f"foot{side}", 0.05, (0.0, s * 0.1, -0.32), purple, sub=1)
    peepers(0.22, 0.07, 0.12, 0.1)
    grin(0.28, -0.08, 0.07)
    blush(0.25, -0.02, 0.2, 0.045)
    for side, s in (("L", 1), ("R", -1)):
        rim = [(0.1, 0.0, 0.1), (0.16, 0.35, 0.3), (0.06, 0.82, 0.36), (-0.12, 0.72, 0.12), (-0.07, 0.56, 0.14),
               (-0.24, 0.44, 0.0), (-0.12, 0.3, 0.05), (-0.22, 0.14, -0.06), (-0.1, 0.0, -0.06)]
        pts = [(x, s * (0.24 + u), z) for x, u, z in rim]
        mem = fan(f"membrane{side}", (0, s * 0.24, 0.02), pts, wingm, solid=0.025)
        bone = tb(f"wingBone{side}", [(0.05, s * 0.24, 0.08), (0.16, s * 0.59, 0.3), (0.06, s * 1.06, 0.36)], 0.025, purple, res=3)
        group(f"wing{side}", [mem, bone], loc=(0, s * 0.24, 0.05))


def make_bomb(prefix="bomb", c=(0, 0, 0), r=0.2, lean=0.0):
    """Round bomb with a cap, a curly fuse and a glowing spark. lean tips the fuse toward -X."""
    dark = mat("bomb", "#3a3f5c", 0.35)
    x, y, z = c
    parts = [orb(f"{prefix}Ball", r, c, dark, subsurf=1, sub=1),
             orb(f"{prefix}Shine", r * 0.2, (x + r * 0.5, y - r * 0.38, z + r * 0.62), WHITE(), sub=1),
             cyl(f"{prefix}Cap", r * 0.36, r * 0.35, (x, y, z + r * 0.98), mat("cap", "#8e96b0", 0.4), verts=12, bevel=0.01)]
    cl, sl = math.cos(lean), math.sin(lean)
    offs = [(0, 0, r * 1.1), (-r * 0.1, 0, r * 1.45), (r * 0.15, r * 0.05, r * 1.7), (r * 0.3, 0, r * 1.8)]
    fuse = []
    for i, (ox, oy, oz) in enumerate(offs):
        if i:  # bend everything above the cap around the cap top
            oz -= r * 1.1
            ox, oz = ox * cl - oz * sl, ox * sl + oz * cl
            oz += r * 1.1
        fuse.append((x + ox, y + oy, z + oz))
    parts.append(tb(f"{prefix}Fuse", fuse, r * 0.07, mat("fuse", "#c9a36b", 0.8), res=4))
    sx, sy, sz = fuse[-1]
    spark = mat("spark", "#ffd23f", 0.3, glow=3.0)
    spark2 = mat("spark2", "#ff8a2a", 0.3, glow=2.5)
    parts.append(orb(f"{prefix}Spark", r * 0.17, (sx, sy, sz), spark, sub=1))
    for k in range(5):
        a = k / 5 * TAU
        d = (math.cos(a), 0.3 * math.sin(a * 2), math.sin(a))
        parts.append(cone(f"{prefix}SparkRay{k}", r * 0.08, r * 0.35, (sx + d[0] * r * 0.25, sy + d[1] * r * 0.2, sz + d[2] * r * 0.25), spark2,
                          rot=(0, math.atan2(d[0], d[2]), 0), verts=5, smooth=False))
    return parts


@model
def bomb():
    make_bomb("bomb", (0, 0, -0.06), 0.21)


@model
def bomber():
    sky = mat("body", "#6cc6ff", 0.4)
    yellow = mat("fins", "#ffd23f", 0.5)
    orb("balloon", 0.45, (0, 0, 0.12), sky, scale=(1.3, 1, 0.95), subsurf=1)
    torus("stripe", 0.41, 0.055, (-0.12, 0, 0.12), mat("band", "#ff6b8a", 0.5), rot=(0, PI / 2, 0), seg=24, mseg=6).scale = (1, 1, 0.97)
    cone("beak", 0.1, 0.2, (0.63, 0, 0.06), mat("beak", "#ff9a2a", 0.5), rot=(0, PI / 2, 0), verts=10)
    peepers(0.46, 0.22, 0.15, 0.11)
    blush(0.52, 0.08, 0.22, 0.05)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"flipper{side}", 0.22, (-0.02, s * 0.44, 0.1), yellow, scale=(1, 0.28, 0.55), rot=(s * 0.4, 0, 0), sub=2)
        orb(f"tailFin{side}", 0.18, (-0.56, s * 0.17, 0.16), yellow, scale=(1.1, 0.25, 0.6), rot=(-s * 1.2, 0, 0), sub=1)
    orb("tailFinTop", 0.18, (-0.56, 0, 0.36), yellow, scale=(1.1, 0.25, 0.6), sub=1)
    metal = mat("hook", "#8e96b0", 0.4)
    torus("hook", 0.06, 0.018, (0, 0, -0.35), metal, rot=(PI / 2, 0, 0), seg=12, mseg=4)
    c, r = (0, 0, -0.73), 0.2
    loop = torus("bombLoop", 0.05, 0.016, (0, 0, -0.44), metal, rot=(0, PI / 2, 0), seg=12, mseg=4)
    parts = make_bomb("bomb", c, r, lean=1.3)
    group("bomb", parts + [loop], loc=c)


@model
def ghost():
    sheet = mat("body", "#f8f6ff", 0.6)

    def hem(x, y, z, a, r):
        if z < -0.36:
            z += 0.07 * math.sin(a * 6)
        return (x, y, z)
    prof = [(0, 0.55), (0.2, 0.52), (0.34, 0.43), (0.42, 0.27), (0.44, 0.08), (0.46, -0.12), (0.49, -0.3), (0.52, -0.42),
            (0.44, -0.42), (0.3, -0.34), (0, -0.3)]
    lathe("sheet", prof, sheet, segs=20, fn=hem, subsurf=1)
    peepers(0.38, 0.22, 0.14, 0.12)
    grin(0.44, 0.07, 0.07)
    blush(0.41, 0.12, 0.26, 0.06)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"arm{side}", 0.13, (0.08, s * 0.45, -0.05), sheet, scale=(0.6, 0.55, 1.1), rot=(-s * 0.6, 0, 0), sub=2)


@model
def squid():
    body = mat("body", "#ff9a76", 0.45)
    light = mat("dots", "#ffcdb8", 0.5)
    prof = [(0, 0.78), (0.1, 0.68), (0.22, 0.48), (0.31, 0.24), (0.35, 0.02), (0.31, -0.13), (0.2, -0.2), (0, -0.21)]
    lathe("mantle", prof, body, segs=18, subsurf=1)
    for side, s in (("L", 1), ("R", -1)):
        fan(f"fin{side}", (-0.02, s * 0.18, 0.5), [(0.12, s * 0.2, 0.62), (0.02, s * 0.46, 0.66), (-0.12, s * 0.22, 0.3)], body, solid=0.05)
    for i, (x, y, z) in enumerate([(0.22, 0.08, 0.46), (0.16, -0.12, 0.58), (0.27, -0.1, 0.34)]):
        orb(f"dot{i}", 0.05, (x, y, z), light, scale=(0.4, 1, 1), sub=1)
    peepers(0.3, 0.05, 0.14, 0.12)
    grin(0.34, -0.09, 0.06)
    blush(0.3, -0.03, 0.24, 0.05)
    for i in range(6):
        a = (i + 0.5) / 6 * TAU
        c, s = math.cos(a), math.sin(a)
        pts = [(0.2 * c, 0.2 * s, -0.15), (0.26 * c, 0.26 * s, -0.36), (0.2 * c, 0.2 * s, -0.5), (0.3 * c, 0.3 * s, -0.6)]
        tb(f"tentacle{i}", pts, 0.065, body, radii=[1, 0.9, 0.7, 0.45], res=4)


@model
def ember():
    fire = mat("body", "#ff8a2a", 0.4, glow=0.9)
    core = mat("core", "#ffd23f", 0.4, glow=1.2)
    orb("blob", 0.4, (0, 0, 0.4), fire, scale=(1, 1, 1.0), subsurf=1)
    tb("flame", [(0, 0, 0.55), (-0.04, 0, 0.75), (-0.14, 0, 0.88), (-0.1, 0, 1.0)], 0.3, fire, radii=[1, 0.7, 0.35, 0.05], res=5, bres=2)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"lick{side}", [(0, s * 0.22, 0.5), (-0.05, s * 0.3, 0.66), (-0.1, s * 0.28, 0.76)], 0.12, fire, radii=[1, 0.5, 0.05], res=4)
    orb("belly", 0.3, (0.2, 0, 0.33), core, scale=(0.55, 0.85, 0.8))
    tb("flameCore", [(0.1, 0, 0.6), (0.06, 0, 0.74), (-0.02, 0, 0.84)], 0.12, core, radii=[1, 0.5, 0.05], res=4)
    peepers(0.33, 0.47, 0.13, 0.11)
    grin(0.38, 0.32, 0.07)


@model
def taffy():
    pink = mat("body", "#ff8fc8", 0.35)
    wrap = mat("wrapper", "#bfe6ff", 0.4)
    orb("candy", 0.4, (0, 0, 0.4), pink, scale=(0.95, 1.2, 0.9), subsurf=1)
    for side, s in (("L", 1), ("R", -1)):
        t = torus(f"stripe{side}", 0.335, 0.03, (0, s * 0.22, 0.4), WHITE(), rot=(PI / 2, 0, 0), seg=24, mseg=6)
        t.scale = (1, 1, 0.95)
        cyl(f"twist{side}", 0.11, 0.18, (0, s * 0.53, 0.4), wrap, rot=(-s * PI / 2, 0, 0), verts=8, r2=0.05, bevel=0.0)
        cone(f"wrapEnd{side}", 0.05, 0.24, (0, s * 0.71, 0.4), wrap, rot=(-s * PI / 2, 0, 0), verts=8, r2=0.24, smooth=False)
        orb(f"foot{side}", 0.09, (0.08, s * 0.2, 0.06), mat("feet", "#f06aa9", 0.5), scale=(1.4, 1, 0.6), sub=1)
    peepers(0.35, 0.5, 0.14, 0.11)
    grin(0.39, 0.34, 0.07)
    blush(0.35, 0.4, 0.25, 0.05)


@model
def vine():
    clay = mat("pot", "#e0764a", 0.8)
    stemm = mat("stem", "#3f9a4a", 0.7)
    lime = mat("body", "#7ed957", 0.45)
    lathe("pot", [(0, 0), (0.25, 0), (0.32, 0.3), (0.39, 0.3), (0.4, 0.44), (0.34, 0.44), (0.33, 0.4), (0, 0.4)], clay, segs=16, angle=40)
    cyl("soil", 0.335, 0.04, (0, 0, 0.415), mat("soil", "#7a4e32", 0.9), verts=16, bevel=0.0)
    tb("stalk", [(0, 0, 0.4), (0.03, 0, 0.6), (-0.04, 0, 0.8), (0.02, 0, 0.98)], 0.05, stemm)
    for side, s, z in (("L", 1, 0.58), ("R", -1, 0.72)):
        orb(f"leaf{side}", 0.14, (0, s * 0.14, z), stemm, scale=(0.5, 1.2, 0.25), rot=(s * 0.4, 0, 0), sub=1)
    petal = mat("petal", "#ffd23f", 0.5)
    parts = [orb("headBulb", 0.3, (0.1, 0, 1.13), lime, scale=(1.05, 1, 0.9), subsurf=1)]
    parts.append(orb("mouth", 0.3, (0.3, 0, 1.03), mat("mouthPink", "#e0457b", 0.5), scale=(0.25, 0.62, 0.3), sub=2))
    parts.append(orb("mouthTongue", 0.12, (0.36, 0, 0.99), mat("tongue", "#ff8fb0", 0.5), scale=(0.35, 1, 0.4), sub=1))
    parts += peepers(0.3, 1.27, 0.13, 0.12)
    parts += blush(0.32, 1.14, 0.25, 0.05)
    for i in range(7):
        a = i / 7 * TAU + 0.2
        d = (0, math.cos(a), math.sin(a))
        parts.append(orb(f"petal{i}", 0.15, (-0.1, d[1] * 0.33, 1.13 + d[2] * 0.3), petal, scale=(0.3, 0.6, 1), rot=(a - PI / 2, 0, 0), sub=1))
    group("head", parts, loc=(0.02, 0, 0.96))


@model
def lace():
    body = mat("body", "#ff6fae", 0.6)
    aglet = mat("aglet", "#e4ecff", 0.25)
    d = (math.sin(PI / 2 - 0.35), 0, math.cos(PI / 2 - 0.35))
    c = (0.18, 0, 0.24)
    cyl("aglet", 0.17, 0.42, c, aglet, rot=(0, PI / 2 - 0.35, 0), verts=14, bevel=0.02)
    front = (c[0] + d[0] * 0.21, 0, c[2] + d[2] * 0.21)
    orb("agletCap", 0.17, front, aglet, scale=(0.7, 1, 1), rot=(0, -0.35, 0), sub=2)
    torus("stripeCrimp", 0.175, 0.022, (c[0] - d[0] * 0.12, 0, c[2] - d[2] * 0.12), mat("crimp", "#9fb0d8", 0.4), rot=(0, PI / 2 - 0.35, 0), seg=14, mseg=4)
    peepers(0.27, 0.5, 0.11, 0.12)
    grin(front[0] + 0.09, front[2] - 0.01, 0.05, r=0.014)
    for i in range(5):
        x = -0.1 - i * 0.24
        y = 0.08 * math.sin(i * 1.4)
        yaw = 0.35 * math.cos(i * 1.4)
        r = 0.21 - i * 0.012
        o = orb(f"seg{i}", r, (x, y, r * 0.5), body, scale=(1, 0.75, 0.5), rot=(0, 0, yaw), sub=1, subsurf=1)
        apply_scale(o)
    # A tiny frayed tuft at the tail end (moves with seg4).
    tuft = [cone(f"tuft{k}", 0.03, 0.12, (-1.2, 0.08 * math.sin(5.6) + (k - 1) * 0.05, 0.08), body, rot=(0, -PI / 2, (k - 1) * 0.4), verts=5) for k in range(3)]
    tail = bpy.data.objects["seg4"]
    for t in tuft:
        parent_keep(t, tail)


@model
def snowman():
    snow = mat("body", "#f7fbff", 0.6)
    coal = INK()
    orb("ballBottom", 0.38, (0, 0, 0.36), snow, subsurf=1)
    orb("ballMiddle", 0.28, (0, 0, 0.82), snow, subsurf=1, sub=1)
    orb("ballHead", 0.21, (0, 0, 1.17), snow, subsurf=1, sub=1)
    tb("nose", [(0.18, 0, 1.15), (0.3, 0, 1.14), (0.42, 0, 1.12)], 0.045, mat("carrot", "#ff8a2a", 0.5), radii=[1, 0.6, 0.12], res=3)
    peepers(0.165, 1.24, 0.08, 0.075)
    for i, (y, z) in enumerate([(-0.1, 1.1), (-0.05, 1.07), (0.0, 1.06), (0.05, 1.07), (0.1, 1.1)]):
        orb(f"dotMouth{i}", 0.02, (math.sqrt(max(0, 0.21 ** 2 - (z - 1.17) ** 2 - y * y)), y, z), coal, sub=1)
    for i, z in enumerate((0.92, 0.8, 0.68)):
        orb(f"dotButton{i}", 0.035, (math.sqrt(max(0, 0.28 ** 2 - (z - 0.82) ** 2)) - 0.01, 0, z), coal, sub=1)
    blush(0.17, 1.14, 0.12, 0.035)
    red = mat("scarf", "#ff4d5e", 0.6)
    torus("scarf", 0.17, 0.055, (0, 0, 1.0), red, seg=18, mseg=8)
    bx("scarfTail", (0.05, 0.1, 0.3), (0.13, 0.13, 0.86), red, bevel=0.02, rot=(0.2, -0.3, 0.3))
    for i, z in enumerate((0.8, 0.9)):
        bx(f"stripeScarf{i}", (0.055, 0.105, 0.025), (0.13 + (0.9 - z) * 0.06, 0.13 - (0.9 - z) * 0.02, z), WHITE(), bevel=0.005, rot=(0.2, -0.3, 0.3))
    blue = mat("hat", "#3f5fd0", 0.5)
    hat = [cy("hatBrim", 0.19, 0.035, (0, 0, 1.35), blue, verts=18, bevel=0.01),
           cy("hatTop", 0.125, 0.22, (0, 0, 1.47), blue, verts=18, bevel=0.02),
           cy("hatStripe", 0.128, 0.05, (0, 0, 1.39), red, verts=18, bevel=0.0)]
    group("hat", hat, loc=(0, 0, 1.33)).rotation_euler = (0.18, -0.08, 0)
    stick = mat("stick", "#8a5a3a", 0.9)
    for side, s in (("L", 1), ("R", -1)):
        a = tb(f"stick{side}", [(0, s * 0.22, 0.88), (0.04, s * 0.45, 0.98), (0.07, s * 0.62, 1.12)], 0.025, stick, res=3)
        f1 = tb(f"twigA{side}", [(0.06, s * 0.57, 1.08), (0.12, s * 0.66, 1.2)], 0.018, stick, res=2)
        f2 = tb(f"twigB{side}", [(0.07, s * 0.6, 1.1), (0.04, s * 0.74, 1.13)], 0.018, stick, res=2)
        group(f"arm{side}", [a, f1, f2], loc=(0, s * 0.24, 0.88))


@model
def moth():
    cream = mat("body", "#fff0c9", 0.7)
    fluff = mat("fluff", "#ffe2a8", 0.8)
    wingm = mat("wing", "#ffc98f", 0.6)
    spotm = mat("spot", "#c9b3ff", 0.5)
    orb("thorax", 0.26, (0.04, 0, 0), cream, subsurf=1, sub=1)
    orb("abdomen", 0.17, (-0.25, 0, -0.04), cream, scale=(1.5, 1, 0.95), sub=2)
    for i, x in enumerate((-0.22, -0.34)):
        t = torus(f"stripe{i}", 0.145 - (i * 0.03), 0.02, (x, 0, -0.04), fluff, rot=(0, PI / 2, 0), seg=14, mseg=4)
    orb("head", 0.2, (0.3, 0, 0.06), cream, sub=2)
    for i in range(7):
        a = i / 7 * TAU
        orb(f"fuzz{i}", 0.09, (0.18, math.cos(a) * 0.19, 0.02 + math.sin(a) * 0.17), fluff, sub=1)
    peepers(0.41, 0.11, 0.1, 0.1)
    grin(0.48, -0.02, 0.05, r=0.014)
    blush(0.45, 0.02, 0.16, 0.04)
    tipm = mat("glow", "#fff27a", 0.3, glow=3.0)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"antenna{side}", [(0.33, s * 0.06, 0.2), (0.42, s * 0.15, 0.38), (0.5, s * 0.24, 0.45)], 0.015, mat("antenna", "#b08a5a", 0.7), res=3)
        orb(f"antennaTip{side}", 0.05, (0.5, s * 0.24, 0.45), tipm, sub=1)
        fore = orb(f"forewing{side}", 0.4, (0.1, s * 0.5, 0.12), wingm, scale=(0.72, 1, 0.1), rot=(s * 0.5, 0, -s * 0.25), sub=2)
        hind = orb(f"hindwing{side}", 0.28, (-0.14, s * 0.4, 0.05), wingm, scale=(0.85, 1, 0.1), rot=(s * 0.4, 0, s * 0.45), sub=2)
        s1 = orb(f"spotFore{side}", 0.1, (0.12, s * 0.53, 0.2), spotm, scale=(1, 1, 0.25), rot=(s * 0.5, 0, 0), sub=1)
        s2 = orb(f"spotHind{side}", 0.07, (-0.17, s * 0.43, 0.11), spotm, scale=(1, 1, 0.25), rot=(s * 0.4, 0, 0), sub=1)
        group(f"wing{side}", [fore, hind, s1, s2], loc=(0.02, s * 0.16, 0.06))


@model
def roller():
    gum = mat("body", "#ff5a7a", 0.25)
    R = 0.57  # visible radius after smoothing
    orb("ball", 0.585, (0, 0, 0.55), gum, subsurf=1)
    on_ball("shine", (0, 0, 0.55), R, (0.45, 0.5, 0.75), 0.13, WHITE(), flat=0.35, sub=2, sink=-0.01)
    for i, (x, y) in enumerate([(-0.18, 0.1), (-0.18, -0.1), (-0.32, 0.0)]):
        on_ball(f"dotHole{i}", (0, 0, 0.55), R, (x, y, math.sqrt(R * R - x * x - y * y)), 0.06, mat("hole", "#8a2440", 0.6), flat=0.35, sub=2)
    peepers(0.5, 0.72, 0.17, 0.14)
    brows(0.52, 0.93, 0.17, width=0.08, tilt=0.02)
    grin(0.565, 0.5, 0.13)
    blush(0.53, 0.57, 0.3, 0.06)


@model
def shard():
    ice = mat("body", "#7fe3f5", 0.15, glow=0.6)
    deep = mat("deep", "#5a8cf0", 0.2, glow=0.8)
    cone("crown", 0.36, 0.22, (0, 0, 0.19), ice, verts=8, r2=0.2, rot=(0, 0, PI / 8), smooth=False)
    cone("pavilion", 0.36, 0.62, (0, 0, -0.23), ice, verts=8, rot=(PI, 0, PI / 8), smooth=False)
    peepers(0.31, 0.1, 0.13, 0.12)
    grin(0.3, -0.1, 0.07)
    blush(0.3, -0.03, 0.22, 0.045)
    for side, s in (("L", 1), ("R", -1)):
        gem(f"bit{side}", 0.1, (-0.05, s * 0.55, 0.05 - s * 0.1), deep, scale=(0.7, 0.7, 1.4), rot=(s * 0.4, 0, 0))


# ---------------------------------------------------------------------------------------------
# Bosses
# ---------------------------------------------------------------------------------------------

@model
def boss_king():
    """The Scribble King: a round king made of marker scribbles, with crown, cape and scepter."""
    core = mat("body", "#efe4ff", 0.6)
    C, R = (0, 0, 2.05), 1.55
    orb("scribbleBody", R, C, core, subsurf=1)
    # Marker scribbles: curly loops wrapped around the body in rainbow colors.
    colors = ["#ff4d5e", "#ff9a2a", "#ffd23f", "#4fcf5a", "#4f9dff", "#9a6bff", "#ff6fcf"]
    for k, col in enumerate(colors):
        m = mat(f"marker{k}", col, 0.5)
        n = Vector((math.sin(k * 2.3), math.cos(k * 1.7), math.sin(k * 0.9 + 1))).normalized()
        u = n.orthogonal().normalized()
        v = n.cross(u)
        pts = []
        N = 26
        for i in range(N + 1):
            t = i / N * TAU * 0.92 + k
            rr = R + 0.04 + 0.03 * math.sin(3 * t + k)
            base = (u * math.cos(t) + v * math.sin(t))
            curl = 0.16 * math.sin(5 * t)
            p = base * rr + n * curl
            p = p.normalized() * rr
            pts.append((C[0] + p.x, C[1] + p.y, C[2] + p.z))
        tb(f"scribble{k}", pts, 0.065, m, res=1, bres=1)
    peepers(1.33, 2.45, 0.45, 0.36)
    brows(1.5, 3.0, 0.45, width=0.2, tilt=0.035, r=0.05)
    grin(1.5, 1.72, 0.42, r=0.05)
    blush(1.42, 1.95, 0.85, 0.16)
    # Cape hanging from the back shoulders.
    capem = mat("cape", "#d8344f", 0.6)
    trim = mat("trim", "#ffd23f", 0.4, glow=0.2)
    rows, cols = 9, 16
    verts, faces = [], []
    for j in range(rows):
        t = j / (rows - 1)
        z = 3.0 - t * 2.85
        rr = 1.2 + t * 0.75
        for i in range(cols):
            a = PI * 0.55 + i / (cols - 1) * PI * 0.9
            wave = 0.1 * math.sin(i * 1.6) * t
            verts.append((math.cos(a) * (rr + wave) - 0.1, math.sin(a) * (rr + wave), z))
    for j in range(rows - 1):
        for i in range(cols - 1):
            a = j * cols + i
            faces.append((a, a + 1, a + cols + 1, a + cols))
    mesh("cape", verts, faces, capem, solid=0.07)
    hem = [verts[(rows - 1) * cols + i] for i in range(cols)]
    tb("capeTrim", [(x, y, z + 0.08) for x, y, z in hem], 0.09, trim, res=2)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"clasp{side}", 0.16, (0.0, s * 1.2, 3.0), trim, sub=2)
    # Crown.
    gold = mat("gold", "#ffcc33", 0.3, glow=0.2)
    parts = [lathe("crownBand", [(0.72, 0.0), (0.78, 0.05), (0.78, 0.4), (0.72, 0.42), (0.66, 0.4), (0.66, 0.02)], gold, segs=20, loc=(0, 0, 3.45), angle=40)]
    for i in range(6):
        a = i / 6 * TAU
        parts.append(cone(f"crownPoint{i}", 0.2, 0.5, (math.cos(a) * 0.72, math.sin(a) * 0.72, 4.1), gold, verts=6))
        parts.append(orb(f"crownBall{i}", 0.08, (math.cos(a) * 0.72, math.sin(a) * 0.72, 4.37), gold, sub=1))
    for i, (a, col) in enumerate(((0, "#ff4d8a"), (PI / 3, "#4f9dff"), (-PI / 3, "#4fcf5a"))):
        parts.append(orb(f"crownGem{i}", 0.12, (math.cos(a) * 0.79, math.sin(a) * 0.79, 3.66), mat(f"gem{i}", col, 0.2, glow=0.5), scale=(0.5, 1, 1.2), rot=(0, 0, a), sub=1))
    crown = group("crown", parts, loc=(0, 0, 3.45))
    crown.rotation_euler = (0.12, -0.12, 0)
    # Arms: armR holds the scepter.
    glove = mat("glove", "#ffffff", 0.5)
    sleeve = mat("sleeve", "#9a6bff", 0.5)
    for side, s in (("L", 1), ("R", -1)):
        sh = (0.25, s * 1.4, 2.1)
        if side == "L":
            hand = (0.75, s * 2.05, 1.55)
            arm = tb(f"arm{side}Tube", [sh, (0.5, s * 1.85, 1.9), hand], 0.17, sleeve, res=3, bres=2)
        else:
            hand = (0.8, s * 2.0, 2.45)
            arm = tb(f"arm{side}Tube", [sh, (0.55, s * 1.85, 2.2), hand], 0.17, sleeve, res=3, bres=2)
        mitt = orb(f"hand{side}", 0.3, hand, glove, sub=2)
        thumb = orb(f"thumb{side}", 0.12, (hand[0] + 0.2, hand[1] - s * 0.1, hand[2] + 0.18), glove, sub=1)
        parts = [arm, mitt, thumb]
        if side == "R":
            hx, hy, hz = hand
            parts.append(cyl("scepterRod", 0.07, 2.4, (hx + 0.05, hy, hz + 0.4), gold, verts=10, bevel=0.01))
            parts.append(orb("scepterKnob", 0.13, (hx + 0.05, hy, hz - 0.82), gold, sub=1))
            parts.append(orb("scepterBall", 0.2, (hx + 0.05, hy, hz + 1.65), gold, sub=2))
            parts.append(star_mesh("scepterStar", 0.5, 0.22, 0.2, (hx + 0.05, hy, hz + 2.1), mat("star", "#ff6fcf", 0.3, glow=0.8)))
        group(f"arm{side}", parts, loc=sh)
    shoe = mat("shoe", "#7a4fe0", 0.5)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"foot{side}", 0.42, (0.45, s * 0.7, 0.3), shoe, scale=(1.45, 1, 0.7), sub=2)


@model
def boss_moon():
    """The Eraser Moon: a huge pink eraser-moon face in a blue sleeve, with floating hands."""
    pink = mat("body", "#ffa6c9", 0.75)
    R = 2.2
    orb("moonFace", R, (0, 0, 0), pink, subsurf=1)
    blue = mat("sleeve", "#4d9dff", 0.5)
    cyl("sleeve", R + 0.06, 0.9, (-0.1, 0, 0), blue, rot=(0, PI / 2, 0), verts=40, bevel=0.05)
    for i, x in enumerate((-0.52, 0.32)):
        torus(f"stripe{i}", R + 0.07, 0.05, (x, 0, 0), WHITE(), rot=(0, PI / 2, 0), seg=40, mseg=6)
    box("stripeLabel", (0.6, 0.06, 0.5), (-0.1, R + 0.08, 0), WHITE(), bevel=0.02)
    box("stripeLabelR", (0.6, 0.06, 0.5), (-0.1, -R - 0.08, 0), WHITE(), bevel=0.02)
    crater = mat("crater", "#f27fae", 0.8)
    for i, (d, r) in enumerate([((0.5, 0.55, 0.8), 0.32), ((0.55, -0.6, 0.75), 0.22), ((0.35, 0.8, -0.45), 0.26),
                                ((0.6, -0.35, -0.8), 0.2), ((-0.2, 0.3, 0.95), 0.35), ((0.2, -0.85, 0.2), 0.18),
                                ((-0.5, -0.4, -0.75), 0.3)]):
        on_ball(f"crater{i}", (0, 0, 0), R, d, r, crater, flat=0.25, sub=2, sink=0.02)
    peepers(1.92, 0.62, 0.62, 0.46)
    brows(2.12, 1.27, 0.62, width=0.26, tilt=0.09, r=0.06)
    grin(2.16, -0.52, 0.5, r=0.08, depth=0.3)
    blush(2.02, -0.1, 1.0, 0.22)
    # Floating mitten hands.
    hand = mat("hands", "#ffd0e2", 0.6)
    for side, s in (("L", 1), ("R", -1)):
        c = (0.9, s * 3.1, -0.7)
        mitt = orb(f"mitt{side}", 0.68, c, hand, scale=(0.8, 0.7, 1), sub=2, subsurf=1)
        thumb = orb(f"thumb{side}", 0.26, (c[0] + 0.3, c[1] - s * 0.46, c[2] + 0.25), hand, sub=2)
        cuff = torus(f"cuff{side}", 0.4, 0.13, (c[0] - 0.1, c[1], c[2] - 0.62), blue, seg=16, mseg=6)
        group(f"arm{side}", [mitt, thumb, cuff], loc=c)


@model
def boss_wyrm_head():
    """The Wing Wyrm's head: a friendly dragon head with wings behind it. Centered."""
    teal = mat("body", "#46c98f", 0.45)
    cream = mat("belly", "#fff1b8", 0.5)
    orange = mat("fins", "#ff9a4a", 0.5)
    orb("skull", 1.0, (0, 0, 0.15), teal, scale=(1.1, 1, 0.92), subsurf=1)
    orb("snout", 0.62, (0.95, 0, -0.12), teal, scale=(1.1, 1.1, 0.68), sub=2, subsurf=1)
    orb("jaw", 0.55, (0.78, 0, -0.55), cream, scale=(1.25, 1.05, 0.45), sub=2, subsurf=1)
    orb("mouth", 0.5, (0.98, 0, -0.39), mat("mouthIn", "#c2335d", 0.5), scale=(1.0, 0.85, 0.24), sub=2)
    orb("mouthTongue", 0.3, (1.12, 0, -0.43), mat("tongue", "#ff8fb0", 0.5), scale=(1.0, 1.1, 0.35), sub=1)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"nostrilDot{side}", 0.07, (1.58, s * 0.2, 0.02), mat("nostril", "#2f8e65", 0.5), scale=(0.5, 1, 1.2), sub=1)
    peepers(0.72, 0.62, 0.42, 0.3)
    blush(1.1, 0.12, 0.6, 0.12)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"horn{side}", [(-0.15, s * 0.45, 0.8), (-0.55, s * 0.6, 1.3), (-1.05, s * 0.62, 1.42)], 0.2, cream, radii=[1, 0.6, 0.12], res=4, bres=2)
        fan(f"frill{side}", (-0.25, s * 0.85, 0.15), [(0.05, s * 0.95, 0.45), (-0.45, s * 1.35, 0.55), (-0.3, s * 1.25, 0.15), (-0.7, s * 1.35, 0.05), (-0.35, s * 0.95, -0.2)], orange, solid=0.07)
    for i in range(3):
        cone(f"crest{i}", 0.16 - i * 0.03, 0.4 - i * 0.07, (-0.55 - i * 0.35, 0, 0.95 - i * 0.28), orange, rot=(0, -0.5 - i * 0.25, 0), verts=8)
    # Wings behind the head (pivot at the shoulder): broad, scalloped, spread out sideways.
    wingm = mat("wing", "#ffb36b", 0.5)
    for side, s in (("L", 1), ("R", -1)):
        root = (-0.95, s * 0.6, 0.3)
        bone = tb(f"wingBone{side}", [root, (-1.15, s * 1.8, 1.0), (-1.5, s * 3.0, 1.2)], 0.13, teal, radii=[1, 0.8, 0.4], res=4, bres=2)
        claw = cone(f"wingClaw{side}", 0.08, 0.25, (-1.52, s * 3.1, 1.3), cream, rot=(-s * 0.6, 0, 0), verts=6)
        rim = [(-1.15, s * 1.8, 0.98), (-1.5, s * 2.98, 1.16), (-2.35, s * 2.7, 0.8), (-2.0, s * 2.3, 0.75),
               (-2.55, s * 1.8, 0.5), (-2.05, s * 1.4, 0.45), (-2.3, s * 0.9, 0.22), (-1.5, s * 0.62, 0.1)]
        mem = fan(f"membrane{side}", root, rim, wingm, solid=0.05)
        group(f"wing{side}", [bone, claw, mem], loc=root)


@model
def boss_wyrm_segment():
    teal = mat("body", "#46c98f", 0.45)
    orb("segment", 0.6, (0, 0, 0), teal, subsurf=1)
    orb("bellyPlate", 0.5, (0.02, 0, -0.2), mat("belly", "#fff1b8", 0.5), scale=(0.95, 0.9, 0.62), sub=2)
    fan("spinePlate", (0.02, 0, 0.45), [(0.3, 0, 0.5), (0.14, 0, 0.82), (-0.08, 0, 1.0), (-0.22, 0, 0.8), (-0.42, 0, 0.45)], mat("fins", "#ff9a4a", 0.5), solid=0.1)
    light = mat("spots", "#7fe0b3", 0.5)
    for side, s in (("L", 1), ("R", -1)):
        on_ball(f"spot{side}", (0, 0, 0), 0.6, (0.1, s * 1, 0.35), 0.13, light, flat=0.35, sub=2)


@model
def boss_wyrm_tail():
    teal = mat("body", "#46c98f", 0.45)

    def bend(x, y, z, a, r):
        return (x - 0.18 * min(0.0, z) ** 2, y, z)
    prof = [(0, 0.45), (0.3, 0.42), (0.52, 0.2), (0.52, -0.1), (0.42, -0.5), (0.3, -0.95), (0.18, -1.35), (0.08, -1.65), (0, -1.75)]
    lathe("tail", prof, teal, segs=16, rot=(0, PI / 2, 0), fn=bend, subsurf=1)
    orange = mat("fins", "#ff9a4a", 0.5)
    # Flag-fin at the tip and a small spine plate.
    tip = (-1.75, 0, 0.55)
    fan("tailFlag", (tip[0] + 0.1, 0, tip[2] - 0.05), [(tip[0] + 0.1, 0, tip[2] + 0.2), (tip[0] - 0.25, 0, tip[2] + 0.75), (tip[0] - 0.7, 0, tip[2] + 0.45),
                                                      (tip[0] - 0.45, 0, tip[2] + 0.1), (tip[0] - 0.6, 0, tip[2] - 0.25), (tip[0] - 0.1, 0, tip[2] - 0.2)], orange, solid=0.09)
    fan("spinePlate", (0.0, 0, 0.42), [(0.25, 0, 0.45), (0.08, 0, 0.8), (-0.2, 0, 0.88), (-0.35, 0, 0.62), (-0.5, 0, 0.4)], orange, solid=0.09)
    fan("spinePlate2", (-0.75, 0, 0.35), [(-0.6, 0, 0.36), (-0.75, 0, 0.62), (-0.95, 0, 0.66), (-1.05, 0, 0.45), (-1.1, 0, 0.3)], orange, solid=0.08)


# ---------------------------------------------------------------------------------------------
# Scenery: castle
# ---------------------------------------------------------------------------------------------

@model
def castle_tower():
    stone = mat("stone", "#c9c3e6", 0.9)
    prof = [(0, 0), (1.12, 0), (1.08, 0.25), (1.0, 0.36), (1.0, 2.45), (1.06, 2.52), (1.06, 2.62), (1.0, 2.7),
            (1.0, 4.65), (1.2, 4.85), (1.2, 5.25), (0.95, 5.25), (0.95, 5.15), (0, 5.15)]
    lathe("tower", prof, stone, segs=16, angle=40)
    for i in range(8):
        a = i / 8 * TAU + PI / 8
        bx(f"merlon{i}", (0.28, 0.42, 0.42), (math.cos(a) * 1.07, math.sin(a) * 1.07, 5.44), stone, bevel=0.0, rot=(0, 0, a))
    wood = mat("door", "#8a5a3a", 0.8)
    bx("door", (0.2, 0.62, 0.85), (1.02, 0, 0.47), wood, bevel=0.02)
    cy("doorTop", 0.31, 0.2, (1.02, 0, 0.9), wood, rot=(0, PI / 2, 0), verts=10)
    dark = mat("window", "#3b3355", 0.6)
    for i, (a, z) in enumerate(((0.0, 3.3), (1.3, 3.9), (-1.2, 1.8))):
        bx(f"window{i}", (0.12, 0.18, 0.5), (math.cos(a) * 0.98, math.sin(a) * 0.98, z), dark, bevel=0.0, rot=(0, 0, a))
    cy("pole", 0.045, 1.3, (0, 0, 5.8), mat("pole", "#8a5a3a", 0.8), verts=6)
    orb("poleKnob", 0.08, (0, 0, 6.47), mat("gold", "#ffd23f", 0.4), sub=2)
    fan("pennant", (0, 0, 6.35), [(-0.02, 0, 6.02), (-0.4, -0.35, 6.12), (-0.25, -0.75, 6.2), (-0.1, -0.35, 6.28), (0, 0, 6.4)],
        mat("pennant", "#ff4d8a", 0.6), solid=0.03)


@model
def banner():
    wood = mat("pole", "#8a5a3a", 0.8)
    gold = mat("gold", "#ffd23f", 0.4)
    cy("pole", 0.06, 3.2, (0, 0, 1.6), wood, verts=8)
    orb("knob", 0.12, (0, 0, 3.28), gold, sub=2)
    cy("crossbar", 0.04, 1.2, (0.07, 0, 3.0), wood, rot=(PI / 2, 0, 0), verts=6)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"barEnd{side}", 0.06, (0.07, s * 0.62, 3.0), gold, sub=1)
    # Flag hanging from the crossbar, gently rippled, with a swallow-tail bottom.
    cols, rows = 6, 6
    verts, faces = [], []
    for j in range(rows):
        t = j / (rows - 1)
        for i in range(cols):
            u = i / (cols - 1)
            y = (u - 0.5) * 1.0
            z = 2.97 - t * 1.8
            if j == rows - 1:
                z += 0.35 * (1 - abs(u - 0.5) * 2)
            x = 0.1 + 0.05 * math.sin(u * PI * 2 + t * 2) * t
            verts.append((x, y, z))
    for j in range(rows - 1):
        for i in range(cols - 1):
            a = j * cols + i
            faces.append((a, a + 1, a + cols + 1, a + cols))
    mesh("flag", verts, faces, mat("flag", "#8a4fff", 0.6), solid=0.03)
    star_mesh("emblemStar", 0.25, 0.11, 0.04, (0.15, 0, 2.3), gold)
    bx("stripeTrim", (0.03, 1.0, 0.08), (0.13, 0, 2.9), gold, bevel=0.0)


@model
def torch():
    """Wall torch: the back plate sits flat on a wall at x=0, bottom of the bracket at z=0."""
    iron = mat("iron", "#4a4f63", 0.5)
    bx("plate", (0.06, 0.26, 0.42), (0.03, 0, 0.3), iron, bevel=0.015)
    tb("bracket", [(0.05, 0, 0.12), (0.18, 0, 0.18), (0.25, 0, 0.36)], 0.025, iron, res=3)
    torus("ring", 0.08, 0.02, (0.23, 0, 0.42), iron, seg=10, mseg=4)
    cy("handle", 0.05, 0.55, (0.24, 0, 0.5), mat("wood", "#9a6440", 0.8), rot=(0, 0.18, 0), verts=8)
    lathe("cup", [(0.05, 0.0), (0.14, 0.12), (0.15, 0.16), (0.12, 0.15), (0, 0.13)], iron, segs=10, loc=(0.29, 0, 0.72), angle=40)
    flame = mat("flame", "#ff8a2a", 0.3, glow=2.5)
    core = mat("flameCore", "#ffe066", 0.3, glow=3.0)
    lathe("flameOuter", [(0, 0), (0.12, 0.04), (0.14, 0.12), (0.1, 0.25), (0.04, 0.4), (0, 0.46)], flame, segs=10, loc=(0.29, 0, 0.84),
          fn=lambda x, y, z, a, r: (x - 0.1 * (z / 0.46) ** 2, y, z))
    lathe("flameInner", [(0, 0), (0.07, 0.03), (0.08, 0.1), (0.05, 0.2), (0, 0.28)], core, segs=8, loc=(0.32, 0, 0.87))


# ---------------------------------------------------------------------------------------------
# Scenery: ocean / lagoon
# ---------------------------------------------------------------------------------------------

@model
def coral():
    pinkc = mat("coral", "#ff7a8a", 0.6)
    tip = mat("coralTip", "#ffb3bd", 0.5)
    gem("base", 0.45, (0, 0, 0.1), mat("rock", "#8e8aa6", 0.9), scale=(1.3, 1.1, 0.45), sub=1)
    branches = [
        [(0, 0, 0.1), (0.05, 0, 0.6), (-0.05, 0.05, 1.05), (0.02, 0.02, 1.4)],
        [(0.02, 0, 0.45), (0.3, 0.12, 0.7), (0.38, 0.18, 1.05)],
        [(0.0, 0.02, 0.35), (-0.3, 0.2, 0.6), (-0.42, 0.3, 0.95)],
        [(0.03, 0, 0.7), (0.2, -0.25, 0.9), (0.22, -0.35, 1.2)],
        [(-0.04, 0.03, 0.8), (-0.25, -0.1, 1.05), (-0.28, -0.2, 1.3)],
        [(0.3, 0.12, 0.72), (0.5, 0.0, 0.85), (0.6, -0.05, 1.0)],
    ]
    for i, pts in enumerate(branches):
        r = 0.1 if i == 0 else 0.07
        tb(f"branch{i}", pts, r, pinkc, radii=[1] + [0.85] * (len(pts) - 1), res=2, bres=1)
        orb(f"tip{i}", r * 1.05, pts[-1], tip, sub=2)


@model
def seaweed():
    kelp = [mat("kelp", "#3fbf7f", 0.7), mat("kelp2", "#5fd38f", 0.7)]
    bulb = mat("float", "#9ae07a", 0.6)
    for k, (h, ox, oy, ph, w) in enumerate(((2.6, 0, 0, 0, 0.16), (2.0, 0.28, 0.22, 1.5, 0.13), (1.5, -0.22, 0.2, 3.0, 0.12))):
        n = 9
        spine = [(ox + 0.2 * math.sin(i * 1.0 + ph) * i / n, oy + 0.06 * math.cos(i * 0.9 + ph), h * i / (n - 1)) for i in range(n)]
        widths = [w * (0.45 + 0.55 * math.sin(PI * min(1, 0.15 + i / (n - 1)))) for i in range(n)]
        side = lambda i, ph=ph: (math.sin(ph + i * 0.35), math.cos(ph + i * 0.35), 0)
        ribbon(f"blade{k}", spine, widths, side, kelp[k % 2], fold=0.03, solid=0.03,
               up=lambda i, ph=ph: (math.cos(ph + i * 0.35), -math.sin(ph + i * 0.35), 0))
        orb(f"float{k}", 0.09, spine[-1], bulb, sub=2)
    gem("rock", 0.3, (0.05, 0.1, 0.05), mat("rock", "#8e8aa6", 0.9), scale=(1.5, 1.3, 0.5), sub=1)


@model
def shell():
    """A scallop shell lying on the sand, hinge at the back, ribbed fan opening toward +X."""
    peach = mat("shell", "#ffb38a", 0.5)
    pinkr = mat("shellRib", "#ff8fa3", 0.5)
    verts, faces, fm = [], [], []
    na, nr, R = 19, 6, 0.62
    for j in range(nr):
        t = j / (nr - 1)
        rr = 0.05 + (R - 0.05) * t
        for i in range(na):
            th = (i / (na - 1) - 0.5) * math.radians(150)
            ridge = 0.05 * (i % 2) * t
            z = 0.24 * math.sin(PI * min(1.0, t * 0.9 + 0.05)) + ridge
            verts.append((rr * math.cos(th) * (1 + 0.06 * (i % 2) * t), rr * math.sin(th) * (1 + 0.06 * (i % 2) * t), z))
    for j in range(nr - 1):
        for i in range(na - 1):
            a0 = j * na + i
            faces.append((a0, a0 + 1, a0 + na + 1, a0 + na))
            fm.append((i // 2) % 2)
    o = mesh("shell", verts, faces, peach, solid=0.04)
    o.data.materials.append(pinkr)
    for poly, mi in zip(o.data.polygons, fm):
        poly.material_index = mi
    place(o, (-0.28, 0, 0.03), rot=(0, -0.22, 0))
    fan("hinge", (-0.32, 0, 0.08), [(-0.2, 0.2, 0.09), (-0.44, 0.15, 0.04), (-0.44, -0.15, 0.04), (-0.2, -0.2, 0.09)], peach, solid=0.04)
    orb("pearl", 0.09, (0.3, 0.42, 0.09), mat("pearl", "#fff6fb", 0.2), sub=2)


@model
def lighthouse():
    red = mat("red", "#ff4d5e", 0.6)
    white = mat("paint", "#fbfaf2", 0.6)
    gem("rocks", 1.0, (0, 0, 0.2), mat("rock", "#8e8aa6", 0.9), scale=(1.5, 1.4, 0.35), sub=1)
    zs = [0.25, 1.1, 1.95, 2.8, 3.55]
    for i in range(4):
        z0, z1 = zs[i], zs[i + 1]
        r0, r1 = 0.85 - z0 * 0.07, 0.85 - z1 * 0.07
        cy(f"band{i}", r0, z1 - z0, (0, 0, (z0 + z1) / 2), red if i % 2 == 0 else white, verts=14, r2=r1)
    bx("door", (0.14, 0.4, 0.7), (0.8, 0, 0.62), mat("door", "#3b6fd0", 0.6), bevel=0.02)
    bx("window0", (0.1, 0.22, 0.3), (0.66, 0, 2.3), mat("window", "#3b3355", 0.5), bevel=0.0)
    cy("gallery", 0.82, 0.12, (0, 0, 3.61), white, verts=14)
    torus("railing", 0.78, 0.03, (0, 0, 3.92), red, seg=14, mseg=4)
    for i in range(7):
        a = i / 7 * TAU
        cy(f"post{i}", 0.02, 0.3, (math.cos(a) * 0.78, math.sin(a) * 0.78, 3.8), red, verts=4)
    cy("lamp", 0.42, 0.62, (0, 0, 3.98), mat("light", "#fff2a8", 0.3, glow=2.5), verts=14)
    cy("roof", 0.58, 0.5, (0, 0, 4.54), red, verts=14, r2=0.05)
    orb("roofBall", 0.1, (0, 0, 4.84), red, sub=2)


# ---------------------------------------------------------------------------------------------
# Scenery: volcano
# ---------------------------------------------------------------------------------------------

@model
def volcano_rock():
    rockm = mat("rock", "#4a3f52", 0.95)
    lava = mat("lava", "#ff7a1a", 0.4, glow=2.5)
    E = (0.75, 0.6, 0.5)  # rock ellipsoid semi-axes, center at z = 0.4

    def surf(th, ph, lift=1.03):
        return (E[0] * math.cos(ph) * math.cos(th) * lift, E[1] * math.cos(ph) * math.sin(th) * lift, 0.4 + E[2] * math.sin(ph) * lift)
    gem("rock", 1.0, (0, 0, 0.4), rockm, scale=E, sub=2)
    gem("pebble", 0.3, (0.55, -0.55, 0.12), rockm, scale=(1, 0.9, 0.7), sub=1)
    cracks = [[(0.1, 0.9), (0.3, 0.6), (0.2, 0.35), (0.45, 0.1)], [(-0.6, 0.8), (-0.35, 0.55), (-0.5, 0.25), (-0.3, 0.0)],
              [(1.2, 0.7), (1.0, 0.4), (1.25, 0.15)], [(-1.5, 0.6), (-1.8, 0.35), (-1.6, 0.05)]]
    for i, c in enumerate(cracks):
        pts = []
        for (t0, p0), (t1, p1) in zip(c, c[1:]):
            for q in range(3):
                f = q / 3
                wig = 0.07 * (1 if q % 2 else -1)
                pts.append(surf(t0 + (t1 - t0) * f + wig, p0 + (p1 - p0) * f, 0.97))
        pts.append(surf(*c[-1], 0.97))
        tb(f"crack{i}", pts, 0.045, lava, res=1, bres=0)
    orb("lavaSpot", 0.08, surf(0.3, 0.6, 1.0), lava, sub=1)


@model
def charred_tree():
    bark = mat("bark", "#3b3040", 0.95)
    ember = mat("ember", "#ff7a1a", 0.4, glow=2.5)
    tb("trunk", [(0, 0, 0), (0.05, 0, 0.6), (-0.05, 0.02, 1.2), (0.02, 0, 1.75)], 0.22, bark, radii=[1.3, 1, 0.8, 0.55], res=2, bres=1)
    limbs = [[(0.0, 0, 1.0), (0.35, 0.1, 1.3), (0.55, 0.12, 1.65)], [(0, 0, 1.3), (-0.35, -0.15, 1.6), (-0.45, -0.2, 1.95)],
             [(0.02, 0, 1.7), (0.05, 0.2, 2.05), (0.12, 0.25, 2.3)], [(0.02, 0, 0.6), (-0.25, 0.3, 0.85), (-0.35, 0.4, 1.0)]]
    for i, pts in enumerate(limbs):
        tb(f"limb{i}", pts, 0.09, bark, radii=[1, 0.7, 0.35], res=2, bres=1)
        orb(f"emberTip{i}", 0.06, pts[-1], ember, sub=1)
    for i, (a, z) in enumerate(((0.3, 0.4), (2.4, 0.9), (4.2, 1.35))):
        tb(f"crack{i}", [(math.cos(a) * 0.235, math.sin(a) * 0.235, z), (math.cos(a + 0.15) * 0.22, math.sin(a + 0.15) * 0.22, z + 0.15),
                         (math.cos(a - 0.05) * 0.2, math.sin(a - 0.05) * 0.2, z + 0.3)], 0.025, ember, res=1, bres=1)
    for i in range(3):
        a = i / 3 * TAU + 0.5
        tb(f"root{i}", [(0, 0, 0.2), (math.cos(a) * 0.3, math.sin(a) * 0.3, 0.05), (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.0)], 0.07, bark, radii=[1, 0.8, 0.4], res=2, bres=1)


# ---------------------------------------------------------------------------------------------
# Scenery: candy
# ---------------------------------------------------------------------------------------------

@model
def lollipop_tree():
    candy = mat("candy", "#ff5d8f", 0.3)
    cy("stick", 0.07, 2.0, (0, 0, 1.0), WHITE(), verts=8)
    cy("disc", 0.85, 0.2, (0, 0, 2.62), candy, rot=(0, PI / 2, 0), verts=24, bevel=0.05)
    pts = []
    for i in range(34):
        t = i / 33
        a = t * TAU * 2.4
        r = 0.08 + t * 0.66
        pts.append((0, math.cos(a) * r, 2.62 + math.sin(a) * r))
    sweep("stripeSwirl", pts, 0.115, [WHITE()], sides=6)
    bow = mat("bow", "#7fd3ff", 0.5)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"bow{side}", 0.16, (0.02, s * 0.17, 1.68), bow, scale=(0.4, 1, 0.65), rot=(s * 0.3, 0, 0), sub=2)
    orb("bowKnot", 0.07, (0.03, 0, 1.68), bow, sub=1)


@model
def candy_cane():
    ctrl = [(0, 0, 0), (0, 0, 1.0), (0, 0, 1.85), (0.1, 0, 2.28), (0.42, 0, 2.48), (0.72, 0, 2.3), (0.8, 0, 2.0), (0.8, 0, 1.85)]
    pts = smooth_path(ctrl, 48)
    red = mat("red", "#ff3b4f", 0.35)
    # Twisted rings make every column of quads a helix: color columns for barber-pole stripes.
    sweep("cane", pts, 0.1, [WHITE(), red], sides=8, twist=TAU / 15, stripe=lambda i, j: (j // 2) % 2)


@model
def gumdrop():
    gum = mat("gum", "#8ee04f", 0.4)
    lathe("drop", [(0, 0), (0.42, 0), (0.44, 0.07), (0.4, 0.28), (0.3, 0.48), (0.16, 0.6), (0, 0.63)], gum, segs=16)
    sugar = mat("sugar", "#ffffff", 0.3)
    k = 0
    for ring, (rr, z) in enumerate(((0.43, 0.1), (0.38, 0.33), (0.27, 0.5), (0.1, 0.62))):
        n = (7, 6, 5, 2)[ring]
        for i in range(n):
            a = i / n * TAU + ring
            bx(f"dotSugar{k}", (0.045, 0.045, 0.045), (math.cos(a) * rr, math.sin(a) * rr, z), sugar, bevel=0.0, rot=(a, ring, a * 2))
            k += 1


@model
def cupcake():
    wrap = mat("wrapper", "#3fc7c7", 0.6)
    frost = mat("frosting", "#ffb3d9", 0.45)
    lathe("wrapper", [(0, 0), (0.36, 0), (0.48, 0.5), (0, 0.5)], wrap, segs=28, fn=lambda x, y, z, a, r: (x * (1 + 0.05 * math.cos(a * 14)), y * (1 + 0.05 * math.cos(a * 14)), z), angle=40)
    lathe("frosting", [(0.53, 0.47), (0.56, 0.58), (0.5, 0.68), (0.44, 0.7), (0.43, 0.8), (0.34, 0.9), (0.3, 0.92), (0.26, 1.0), (0.15, 1.08), (0.0, 1.12)], frost,
          segs=18, fn=lambda x, y, z, a, r: (x, y, z + 0.03 * math.sin(a + z * 12)))
    orb("cherry", 0.12, (0.0, 0, 1.2), mat("cherry", "#ff2d4f", 0.3), sub=2)
    tb("cherryStem", [(0, 0, 1.28), (-0.03, 0, 1.38), (-0.1, 0, 1.43)], 0.015, mat("stem", "#4cb857", 0.7), res=2, bres=0)
    cols = ["#ffd23f", "#4f9dff", "#4fcf5a", "#ffffff", "#9a6bff"]
    for i in range(9):
        a = i * 2.4
        rr = 0.18 + (i % 3) * 0.1
        z = 1.08 - rr * 0.55 + 0.02
        bx(f"dotSprinkle{i}", (0.1, 0.03, 0.03), (math.cos(a) * rr, math.sin(a) * rr, z), mat(f"spr{i % 5}", cols[i % 5], 0.5), bevel=0.0, rot=(0.3, 0, a))


# ---------------------------------------------------------------------------------------------
# Scenery: haunted attic
# ---------------------------------------------------------------------------------------------

@model
def attic_lamp():
    wood = mat("wood", "#6b4a3a", 0.8)
    cy("base", 0.28, 0.08, (0, 0, 0.04), wood, verts=12, bevel=0.02)
    cy("pole", 0.035, 1.45, (0, 0, 0.8), wood, verts=6)
    orb("knob", 0.07, (0, 0, 0.9), wood, sub=1)
    warm = mat("bulb", "#fff0b0", 0.3, glow=3.0)
    orb("bulb", 0.11, (0, 0, 1.47), warm, sub=2)
    shade = mat("shade", "#ffc766", 0.6, glow=0.9)
    lathe("shade", [(0.2, 1.84), (0.46, 1.43), (0.44, 1.42), (0.19, 1.82), (0, 1.84)], shade, segs=12, angle=40)
    fringe = mat("fringe", "#e0823d", 0.7)
    for i in range(10):
        a = i / 10 * TAU
        orb(f"dotFringe{i}", 0.04, (math.cos(a) * 0.45, math.sin(a) * 0.45, 1.38), fringe, sub=1)
    tb("pullChain", [(0.2, 0, 1.46), (0.21, 0, 1.3)], 0.008, mat("chain", "#d9b35a", 0.4), res=1, bres=0)
    orb("pullBead", 0.025, (0.21, 0, 1.28), mat("chain", "#d9b35a", 0.4), sub=1)


@model
def trunk():
    wood = mat("wood", "#9a5b35", 0.8)
    band = mat("brass", "#ffc94d", 0.35)
    bx("box", (0.66, 1.0, 0.5), (0, 0, 0.26), wood, bevel=0.03)
    arch("lid", 0.33, 1.0, (0, 0, 0.51), wood, segs=10)
    for i, y in enumerate((-0.32, 0.32)):
        bx(f"strap{i}", (0.68, 0.07, 0.5), (0, y, 0.26), band, bevel=0.0)
        arch(f"strapLid{i}", 0.345, 0.07, (0, y, 0.51), band, segs=10)
    bx("lock", (0.06, 0.16, 0.2), (0.34, 0, 0.5), band, bevel=0.015)
    bx("dotKeyhole", (0.02, 0.04, 0.08), (0.37, 0, 0.48), INK(), bevel=0.0)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"handle{side}", [(-0.08, s * 0.5, 0.35), (0, s * 0.56, 0.3), (0.08, s * 0.5, 0.35)], 0.02, band, res=2, bres=0)


@model
def rocking_chair():
    wood = mat("wood", "#b5763d", 0.8)
    for side, s in (("L", 1), ("R", -1)):
        y = s * 0.28
        tb(f"rocker{side}", [(0.6, y, 0.14), (0.3, y, 0.03), (0, y, 0.0), (-0.3, y, 0.03), (-0.62, y, 0.16)], 0.035, wood, res=2, bres=1)
        for k, x in enumerate((0.25, -0.25)):
            cy(f"leg{side}{k}", 0.03, 0.42, (x, y, 0.23), wood, verts=6)
        # Back posts lean back; arm rests.
        tb(f"backPost{side}", [(-0.25, y, 0.44), (-0.33, y, 0.9), (-0.4, y, 1.3)], 0.035, wood, res=2, bres=1)
        orb(f"postKnob{side}", 0.05, (-0.41, y, 1.33), wood, sub=1)
        tb(f"armRest{side}", [(-0.3, y, 0.72), (0.0, y * 1.08, 0.7), (0.28, y * 1.08, 0.66)], 0.03, wood, res=2, bres=1)
        cy(f"armPost{side}", 0.022, 0.24, (0.24, y * 1.05, 0.55), wood, verts=6)
    bx("seat", (0.58, 0.62, 0.06), (0, 0, 0.46), wood, bevel=0.02)
    orb("cushion", 0.3, (0.02, 0, 0.51), mat("cushion", "#e05a7a", 0.7), scale=(0.95, 1.0, 0.18), sub=2)
    for i in range(3):
        y = (i - 1) * 0.15
        tb(f"spindle{i}", [(-0.26, y, 0.48), (-0.35, y, 0.9), (-0.4, y, 1.18)], 0.02, wood, res=2, bres=0)
    tb("topRail", [(-0.4, 0.3, 1.2), (-0.43, 0.0, 1.26), (-0.4, -0.3, 1.2)], 0.045, wood, res=3, bres=1)


@model
def cobweb():
    """A flat corner web in the YZ plane (faces +X); the corner is at the origin, strands fan
    out toward +Y and +Z (rotate/flip it to fit any corner)."""
    silk = mat("silk", "#f4f5ff", 0.4)  # "stripe" names: silk draws without ink outlines
    R = 1.2
    spokes = [i / 4 * PI / 2 for i in range(5)]
    for i, a in enumerate(spokes):
        tb(f"stripeSpoke{i}", [(0, 0.02, 0.02), (0, math.cos(a) * R, math.sin(a) * R)], 0.016, silk, res=1, bres=0)
    for k, rr in enumerate((0.3, 0.55, 0.8, 1.05)):
        pts = []
        for i in range(len(spokes) - 1):
            a0, a1 = spokes[i], spokes[i + 1]
            pts.append((0, math.cos(a0) * rr, math.sin(a0) * rr))
            am = (a0 + a1) / 2
            pts.append((0, math.cos(am) * rr * 0.9, math.sin(am) * rr * 0.9))
        pts.append((0, math.cos(spokes[-1]) * rr, math.sin(spokes[-1]) * rr))
        tb(f"stripeThread{k}", pts, 0.014, silk, res=2, bres=0)
    tb("stripeDangle", [(0, 0.62, 0.62), (0.01, 0.62, 0.3)], 0.006, silk, res=1, bres=0)
    orb("spider", 0.06, (0.02, 0.62, 0.27), mat("spiderBody", "#5a4f7a", 0.6), sub=2)
    orb("spiderEyeDotL", 0.02, (0.07, 0.64, 0.28), WHITE(), sub=1)
    orb("spiderEyeDotR", 0.02, (0.07, 0.6, 0.28), WHITE(), sub=1)


# ---------------------------------------------------------------------------------------------
# Scenery: jungle
# ---------------------------------------------------------------------------------------------

def frond(name, base, direction, length, width, droop, material, n=6, fold=0.04, serrate=0.0, solid=0.025):
    """A leaf/frond ribbon from `base` heading along `direction` (xy), arching and drooping."""
    d = Vector((direction[0], direction[1], 0)).normalized()
    side = Vector((-d.y, d.x, 0))
    spine, widths = [], []
    for i in range(n):
        t = i / (n - 1)
        spine.append(tuple(Vector(base) + d * (length * t) + Vector((0, 0, length * 0.45 * t - droop * t * t))))
        w = width * math.sin(PI * min(1.0, 0.12 + t * 0.95))
        if serrate and 0 < i < n - 1:
            w *= 1.0 if i % 2 else (1 - serrate)
        widths.append(max(0.01, w))
    return ribbon(name, spine, widths, tuple(side), material, fold=fold, solid=solid)


@model
def palm():
    bark = mat("bark", "#a8743f", 0.9)
    bark2 = mat("bark2", "#8a5a30", 0.9)
    pts = smooth_path([(0, 0, 0), (0.15, 0, 1.2), (0.1, 0, 2.4), (0.45, 0, 3.6)], 20)
    radii = [0.24 - 0.1 * i / 19 for i in range(20)]
    sweep("trunk", pts, radii, [bark, bark2], sides=8, stripe=lambda i, j: (i // 2) % 2)
    top = tuple(pts[-1])
    leaf = mat("leaf", "#3fbf5f", 0.7)
    leaf2 = mat("leaf2", "#5fd36a", 0.7)
    for i in range(7):
        a = i / 7 * TAU + 0.3
        frond(f"frond{i}", top, (math.cos(a), math.sin(a)), 1.7, 0.3, 1.25, leaf if i % 2 else leaf2, n=5, fold=0.08)
    coco = mat("coconut", "#7a4e32", 0.8)
    for i in range(3):
        a = i / 3 * TAU
        orb(f"coconut{i}", 0.13, (top[0] + math.cos(a) * 0.16, top[1] + math.sin(a) * 0.16, top[2] - 0.12), coco, sub=2)


@model
def fern():
    leaf = mat("leaf", "#3faf5a", 0.7)
    leaf2 = mat("leaf2", "#56c46a", 0.7)
    for i in range(7):
        a = i / 7 * TAU
        frond(f"frond{i}", (0, 0, 0.05), (math.cos(a), math.sin(a)), 0.95, 0.14, 0.5, leaf if i % 2 else leaf2, n=9, fold=0.03, serrate=0.55)
    tb("fiddlehead", [(0, 0, 0.0), (0.02, 0.0, 0.35), (0.1, 0, 0.45), (0.13, 0, 0.38), (0.08, 0, 0.36)], 0.025, leaf2, res=2, bres=1)


@model
def big_leaf():
    stem = mat("stem", "#3f9a4a", 0.7)
    leafs = [mat("leaf", "#3fbf5f", 0.7), mat("leaf2", "#6ad86a", 0.7)]
    for i, (a, h, L) in enumerate(((0.3, 1.2, 1.5), (2.0, 0.9, 1.3), (3.9, 1.4, 1.4), (-1.3, 0.7, 1.2), (1.2, 1.6, 1.2))):
        d = (math.cos(a), math.sin(a))
        base = (d[0] * 0.3, d[1] * 0.3, h)
        tb(f"stem{i}", [(0, 0, 0), (d[0] * 0.08, d[1] * 0.08, h * 0.6), base], 0.04, stem, res=2, bres=1)
        frond(f"leaf{i}", base, d, L, 0.5, 1.0, leafs[i % 2], n=7, fold=0.14)


@model
def jungle_bell():
    """A golden bell hanging in a little wooden gate (also a shootable target)."""
    wood = mat("wood", "#8a5a3a", 0.85)
    leaf = mat("vine", "#3fbf5f", 0.7)
    for side, s in (("L", 1), ("R", -1)):
        bx(f"post{side}", (0.18, 0.18, 2.2), (0, s * 0.6, 1.1), wood, bevel=0.03)
        tb(f"vine{side}", [(0.1, s * 0.6, 0.1), (0.0, s * 0.7, 0.6), (-0.1, s * 0.6, 1.1), (0.0, s * 0.5, 1.6), (0.1, s * 0.6, 1.95)], 0.02, leaf, res=3, bres=0)
        for i, z in enumerate((0.6, 1.3)):
            orb(f"vineLeaf{side}{i}", 0.1, (0.05, s * (0.72 - i * 0.2), z), leaf, scale=(1, 1, 0.3), rot=(0.6 * s, 0.3, i), sub=1)
    bx("beam", (0.22, 1.6, 0.18), (0, 0, 2.1), wood, bevel=0.03)
    roof = mat("roof", "#4cb857", 0.7)
    for side, s in (("L", 1), ("R", -1)):
        bx(f"roof{side}", (0.5, 0.95, 0.06), (0, s * 0.42, 2.4), roof, bevel=0.02, rot=(-s * 0.45, 0, 0))
    tb("rope", [(0, 0, 2.02), (0, 0, 1.8)], 0.02, mat("rope", "#d9b37a", 0.8), res=1, bres=0)
    gold = mat("gold", "#ffc933", 0.3, glow=0.3)
    k = 1.35
    lathe("bell", [(0, 1.82), (0.12 * k, 1.8), (0.18 * k, 1.72), (0.21 * k, 1.5), (0.28 * k, 1.26), (0.36 * k, 1.14), (0.35 * k, 1.1), (0, 1.15)], gold, segs=14)
    torus("stripeBell", 0.3 * k, 0.025, (0, 0, 1.22), mat("goldDark", "#e0a020", 0.4), seg=14, mseg=3)
    orb("clapper", 0.09, (0, 0, 1.06), gold, sub=2)


# ---------------------------------------------------------------------------------------------
# Scenery: shoe box
# ---------------------------------------------------------------------------------------------

@model
def shoebox():
    card = mat("cardboard", "#d9a066", 0.9)
    lid = mat("lid", "#4d9dff", 0.6)
    bx("box", (2.0, 1.1, 0.7), (0, 0, 0.35), card, bevel=0.03)
    bx("lid", (2.08, 1.18, 0.2), (-0.03, 0.02, 0.78), lid, bevel=0.03, rot=(0, 0, 0.04))
    bx("stripeLid", (2.1, 0.1, 0.21), (-0.03, 0.02, 0.78), WHITE(), bevel=0.0, rot=(0, 0, 0.04))
    bx("dotLabel", (0.03, 0.5, 0.3), (1.0, 0, 0.36), WHITE(), bevel=0.0)
    bx("dotLabelLine", (0.035, 0.36, 0.04), (1.0, 0, 0.4), mat("labelInk", "#ff6b8a", 0.6), bevel=0.0)
    orb("tissue", 0.3, (0.75, -0.45, 0.72), mat("tissue", "#ffc2dc", 0.7), scale=(1.2, 0.9, 0.45), sub=2)


@model
def sneaker():
    red = mat("upper", "#ff4d5e", 0.6)
    sole = mat("sole", "#fbfaf2", 0.6)
    bx("sole", (1.5, 0.56, 0.16), (0, 0, 0.08), sole, bevel=0.06, bseg=2)
    bx("stripeTread", (1.52, 0.58, 0.04), (0, 0, 0.03), mat("tread", "#8e96b0", 0.7), bevel=0.0)
    orb("upper", 0.5, (-0.12, 0, 0.3), red, scale=(1.35, 0.52, 0.55), sub=3)
    orb("toeCap", 0.28, (0.48, 0, 0.18), sole, scale=(1.1, 0.95, 0.62), sub=2)
    orb("collar", 0.2, (-0.38, 0, 0.55), mat("inside", "#3a3f5c", 0.7), scale=(1.2, 0.9, 0.25), sub=2)
    orb("tongue", 0.18, (-0.15, 0, 0.6), red, scale=(1.1, 0.85, 0.35), rot=(0, -0.5, 0), sub=2)
    orb("heel", 0.12, (-0.78, 0, 0.3), sole, scale=(0.5, 1.4, 1.2), sub=2)
    orb("swoosh", 0.2, (-0.05, -0.23, 0.28), WHITE(), scale=(1.8, 0.2, 0.45), rot=(0, 0.25, 0), sub=1)
    orb("swooshL", 0.2, (-0.05, 0.23, 0.28), WHITE(), scale=(1.8, 0.2, 0.45), rot=(0, 0.25, 0), sub=1)
    for i in range(4):
        x = 0.25 - i * 0.13
        z = 0.47 + i * 0.045
        cy(f"stripeLace{i}", 0.02, 0.34, (x, 0, z), WHITE(), rot=(PI / 2, 0, 0), verts=6)


@model
def spool():
    wood = mat("wood", "#e8b77a", 0.8)
    thread = mat("thread", "#ff4d8a", 0.6)
    cy("flangeBottom", 0.46, 0.1, (0, 0, 0.05), wood, verts=16, bevel=0.02)
    cy("flangeTop", 0.46, 0.1, (0, 0, 0.85), wood, verts=16, bevel=0.02)
    prof = [(0.3, 0.1)]
    for i in range(7):
        prof += [(0.35 if i % 2 == 0 else 0.33, 0.14 + i * 0.09)]
    prof += [(0.3, 0.8)]
    lathe("threadBody", prof, thread, segs=16)
    cy("dotHole", 0.08, 0.02, (0, 0, 0.905), mat("hole", "#6b4a3a", 0.8), verts=10)
    tb("looseThread", [(0.34, 0.1, 0.5), (0.5, 0.2, 0.35), (0.55, 0.25, 0.1), (0.75, 0.3, 0.0)], 0.02, thread, res=3, bres=0)


# ---------------------------------------------------------------------------------------------
# Scenery: glasshouse
# ---------------------------------------------------------------------------------------------

def pot(name, material, r=0.3, h=0.42, rim=0.07, soil="#7a4e32"):
    lathe(name, [(0, 0), (r * 0.78, 0), (r, h - rim), (r * 1.12, h - rim), (r * 1.12, h), (r * 0.98, h), (r * 0.96, h - 0.04), (0, h - 0.04)], material, segs=16, angle=40)
    cy(f"{name}Soil", r * 0.97, 0.03, (0, 0, h - 0.035), mat("soil", soil, 0.9), verts=16)


@model
def potted_plant():
    pot("pot", mat("pot", "#4d9dff", 0.6))
    leafs = [mat("leaf", "#3fbf5f", 0.7), mat("leaf2", "#6ad86a", 0.7)]
    for i in range(7):
        a = i / 7 * TAU
        d = Vector((math.cos(a), math.sin(a), 0))
        side = (-d.y, d.x, 0)
        base = Vector((0, 0, 0.36)) + d * 0.05
        h = 0.7 + 0.18 * (i % 3)
        spine, widths = [], []
        for q in range(6):
            t = q / 5
            spine.append(tuple(base + d * (0.42 * t + 0.12 * t * t) * h + Vector((0, 0, (1.0 * t - 0.35 * t * t) * h))))
            widths.append(max(0.01, 0.13 * math.sin(PI * min(1.0, 0.12 + t * 0.95))))
        ribbon(f"leaf{i}", spine, widths, side, leafs[i % 2], fold=0.05, solid=0.025, up=tuple(d))
    tb("bloomStem", [(0, 0, 0.36), (0.03, 0, 0.7), (0.02, 0, 1.0)], 0.018, mat("stem", "#3f9a4a", 0.7), res=2, bres=0)
    orb("bloom", 0.08, (0.02, 0.0, 1.02), mat("bloom", "#ff6fae", 0.5), sub=2)


@model
def big_flower():
    stem = mat("stem", "#3f9a4a", 0.7)
    tb("stem", [(0, 0, 0), (0.1, 0, 1.0), (-0.05, 0, 1.9), (0.1, 0, 2.55)], 0.07, stem, res=3, bres=1)
    for i, (a, z) in enumerate(((0.5, 0.7), (3.4, 1.3))):
        frond(f"leaf{i}", (0.03, 0, z), (math.cos(a), math.sin(a)), 0.7, 0.2, 0.4, mat("leaf", "#4cb857", 0.7), n=5, fold=0.05)
    c = Vector((0.2, 0, 2.62))
    face = Vector((0.85, 0, 0.5)).normalized()  # the flower looks up and forward
    u = Vector((0, 1, 0))
    v = face.cross(u).normalized() * -1
    petal = mat("petal", "#ff6fae", 0.55)
    petal2 = mat("petal2", "#ff9ecb", 0.55)
    for i in range(9):
        a = i / 9 * TAU
        d = (u * math.cos(a) + v * math.sin(a))
        spine = [tuple(c + d * (0.12 + 0.62 * t) - face * (0.12 * t * t)) for t in (0, 0.33, 0.66, 1.0)]
        ribbon(f"petal{i}", spine, [0.08, 0.2, 0.19, 0.05], tuple(face.cross(d)), petal if i % 2 else petal2, fold=0.04, solid=0.03, up=tuple(face))
    orb("center", 0.22, tuple(c + face * 0.05), mat("center", "#ffd23f", 0.5), scale=(1, 1, 0.55), rot=track(face), sub=2)
    for i in range(6):
        a = i / 6 * TAU
        p = c + face * 0.14 + (u * math.cos(a) + v * math.sin(a)) * 0.11
        orb(f"dotSeed{i}", 0.03, tuple(p), mat("seed", "#e08a1a", 0.6), sub=1)


@model
def watering_can():
    green = mat("can", "#5fc2a8", 0.5)
    lathe("can", [(0, 0), (0.28, 0), (0.3, 0.05), (0.3, 0.42), (0.26, 0.5), (0.12, 0.54), (0, 0.54)], green, segs=16)
    tb("spout", [(0.2, 0, 0.12), (0.45, 0, 0.3), (0.62, 0, 0.55)], 0.045, green, radii=[1.3, 1, 0.9], res=3, bres=1)
    cy("rose", 0.1, 0.1, (0.66, 0, 0.6), mat("rose", "#ffd23f", 0.5), rot=(0, 0.8, 0), verts=10, r2=0.05)
    tb("handle", [(-0.26, 0, 0.38), (-0.25, 0, 0.72), (0.02, 0, 0.74), (0.08, 0, 0.52)], 0.035, green, res=3, bres=1)
    torus("stripeBand", 0.3, 0.02, (0, 0, 0.2), WHITE(), seg=16, mseg=4)
    orb("dotHeart", 0.06, (0.3, -0.03, 0.3), mat("heart", "#ff6fae", 0.5), scale=(0.3, 1, 1), sub=1)
    orb("dotHeart2", 0.06, (0.3, 0.03, 0.3), mat("heart", "#ff6fae", 0.5), scale=(0.3, 1, 1), sub=1)


@model
def butterfly():
    """Decorative butterfly, centered (like a flyer). wingL/wingR pivot at the body."""
    body = mat("body", "#5a4f7a", 0.6)
    tb("abdomen", [(0.12, 0, 0), (-0.1, 0, -0.01), (-0.3, 0, -0.03)], 0.05, body, radii=[1, 0.9, 0.4], res=3, bres=1)
    orb("head", 0.06, (0.17, 0, 0.01), body, sub=2)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"antenna{side}", [(0.2, s * 0.02, 0.05), (0.28, s * 0.07, 0.15), (0.33, s * 0.12, 0.2)], 0.008, body, res=2, bres=0)
        orb(f"antennaTip{side}", 0.022, (0.33, s * 0.12, 0.2), body, sub=1)
        wing = mat("wing", "#ff8ad0", 0.5)
        wing2 = mat("wing2", "#8fd0ff", 0.5)
        spot = mat("spot", "#fff27a", 0.5)
        fore = orb(f"forewing{side}", 0.24, (0.06, s * 0.24, 0.07), wing, scale=(0.75, 1, 0.08), rot=(s * 0.45, 0, -s * 0.35), sub=2)
        hind = orb(f"hindwing{side}", 0.17, (-0.1, s * 0.18, 0.03), wing2, scale=(0.9, 1, 0.08), rot=(s * 0.35, 0, s * 0.5), sub=2)
        s1 = orb(f"spotA{side}", 0.06, (0.08, s * 0.29, 0.12), spot, scale=(1, 1, 0.3), rot=(s * 0.45, 0, 0), sub=1)
        s2 = orb(f"spotB{side}", 0.04, (-0.12, s * 0.21, 0.07), spot, scale=(1, 1, 0.3), rot=(s * 0.35, 0, 0), sub=1)
        group(f"wing{side}", [fore, hind, s1, s2], loc=(0.0, s * 0.04, 0.02))


# ---------------------------------------------------------------------------------------------
# Scenery: ice
# ---------------------------------------------------------------------------------------------

@model
def snowy_pine():
    cy("trunk", 0.16, 0.8, (0, 0, 0.4), mat("bark", "#7a4e32", 0.9), verts=8)
    snow = mat("snow", "#f4faff", 0.6)
    for i, (r, z0, h, c) in enumerate(((1.25, 0.5, 1.4, "#2f9e6a"), (0.98, 1.3, 1.25, "#3bb57a"), (0.7, 2.05, 1.15, "#4bc98a"))):
        g = mat(f"pine{i}", c, 0.8)
        lathe(f"layer{i}", [(0, z0 + h), (r * 0.55, z0 + h * 0.45), (r, z0 + 0.05), (r * 0.85, z0), (0, z0 + 0.1)], g, segs=10,
              fn=lambda x, y, z, a, rr, z0=z0: (x, y, z - (0.06 * math.sin(a * 5) if z < z0 + 0.1 else 0)))
        lathe(f"snowCap{i}", [(0, z0 + h + 0.04), (r * 0.3, z0 + h * 0.72), (r * 0.52, z0 + h * 0.46)], snow, segs=10,
              fn=lambda x, y, z, a, rr, top=z0 + h: (x * 1.04, y * 1.04, z + (0.07 * math.sin(a * 5 + 1) if z < top - 0.2 else 0.02)))
    orb("snowTop", 0.12, (0, 0, 3.26), snow, sub=2)


@model
def ice_crystal():
    ice = mat("ice", "#9fe8ff", 0.1, glow=0.5)
    deep = mat("iceDeep", "#6fb8ff", 0.15, glow=0.5)
    spots = [(0, 0, 0, 1.9, 0.32, ice), (0.35, 0.25, -0.35, 1.2, 0.22, deep), (-0.3, 0.3, 0.4, 1.4, 0.24, deep),
             (0.15, -0.38, 0.3, 1.0, 0.2, ice), (-0.3, -0.25, -0.3, 0.8, 0.17, ice)]
    for i, (x, y, tilt, h, r, m) in enumerate(spots):
        body = cy(f"prism{i}", r, h * 0.75, (0, 0, h * 0.375), m, verts=6, angle=10)
        tip = cy(f"tip{i}", r, h * 0.25, (0, 0, h * 0.75 + h * 0.125), m, verts=6, r2=0.0, angle=10)
        g = group(f"crystal{i}", [body, tip], loc=(0, 0, 0))
        g.location = (x, y, 0)
        g.rotation_euler = (tilt * 0.5 * (1 if y > 0 else -1), tilt, i)
    orb("snowMound", 0.6, (0, 0, 0.0), mat("snow", "#f4faff", 0.6), scale=(1.3, 1.2, 0.35), sub=2)


@model
def igloo():
    snow = mat("snow", "#f4faff", 0.6)
    line = mat("iceLine", "#bcd8f0", 0.6)
    R = 1.4
    prof = [(R * math.cos(a), R * math.sin(a)) for a in [i / 7 * PI / 2 for i in range(7)]] + [(0, R)]
    lathe("dome", prof, snow, segs=18)
    for i, a in enumerate((0.35, 0.72, 1.08)):
        torus(f"stripeRow{i}", R * math.cos(a) + 0.01, 0.025, (0, 0, R * math.sin(a)), line, seg=18, mseg=3)
    arch("tunnel", 0.6, 0.9, (1.45, 0, 0), snow, segs=8, rot=(0, 0, PI / 2))
    arch("dotDoor", 0.42, 0.05, (1.9, 0, 0), mat("door", "#3b4a7a", 0.6), segs=8, rot=(0, 0, PI / 2))
    tb("stripeArch", [(1.9, math.cos(a) * 0.6, math.sin(a) * 0.6) for a in [i / 8 * PI for i in range(9)]], 0.03, line, res=2, bres=0)


# ---------------------------------------------------------------------------------------------
# Scenery: parade
# ---------------------------------------------------------------------------------------------

@model
def balloon():
    red = mat("balloon", "#ff4d5e", 0.3)
    lathe("balloon", [(0, 2.5), (0.3, 2.46), (0.5, 2.32), (0.58, 2.12), (0.56, 1.88), (0.44, 1.64), (0.24, 1.46), (0.08, 1.39), (0, 1.38)], red, segs=16)
    cy("knot", 0.06, 0.08, (0, 0, 1.35), red, verts=8, r2=0.02)
    orb("shine", 0.1, (0.3, -0.35, 2.25), WHITE(), scale=(0.5, 0.5, 1.2), rot=(0.5, 0, 0), sub=1)
    pts = [(0.05 * math.sin(i * 1.7), 0.04 * math.cos(i * 1.3), 1.34 - 1.2 * i / 6) for i in range(7)]
    tb("string", pts, 0.012, mat("string", "#fbfaf2", 0.6), res=2, bres=0)
    bx("weight", (0.22, 0.22, 0.18), (0, 0, 0.09), mat("gift", "#ffd23f", 0.5), bevel=0.02)
    bx("stripeRibbon", (0.23, 0.05, 0.19), (0, 0, 0.09), mat("ribbon", "#4f9dff", 0.5), bevel=0.0)


@model
def parade_drum():
    """A big parade bass drum standing on its rim; the skins face +X/-X."""
    red = mat("drum", "#ff4d5e", 0.5)
    gold = mat("gold", "#ffcc33", 0.35)
    skin = mat("skin", "#fbfaf2", 0.6)
    c, R, W = (0, 0, 0.72), 0.62, 0.5
    cy("shell", R, W, c, red, rot=(0, PI / 2, 0), verts=18)
    for i, x in enumerate((-W / 2, W / 2)):
        torus(f"rim{i}", R + 0.01, 0.045, (x, 0, c[2]), gold, rot=(0, PI / 2, 0), seg=18, mseg=4)
        cy(f"skin{i}", R - 0.03, 0.02, (x, 0, c[2]), skin, rot=(0, PI / 2, 0), verts=18)
    pts = []
    for i in range(13):
        a = i / 12 * TAU
        x = (W / 2 - 0.05) * (1 if i % 2 else -1)
        pts.append((x, math.cos(a) * (R + 0.015), c[2] + math.sin(a) * (R + 0.015)))
    tb("cords", pts, 0.015, WHITE(), res=2, bres=0)
    star_mesh("emblemStar", 0.3, 0.13, 0.04, (W / 2 + 0.03, 0, c[2]), gold)
    for side, s in (("L", 1), ("R", -1)):
        bx(f"foot{side}", (0.5, 0.12, 0.12), (0, s * 0.3, 0.06), mat("foot", "#3a3f5c", 0.6), bevel=0.02)
    stick = mat("stick", "#e8b77a", 0.7)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"stick{side}", [(-0.15, s * 0.28, 1.36), (0.0, s * 0.05, 1.4), (0.15, -s * 0.2, 1.44)], 0.02, stick, res=1, bres=0)
        orb(f"stickBall{side}", 0.05, (0.15, -s * 0.2, 1.44), WHITE(), sub=1)


@model
def flag_pole():
    """A tall pole with a waving rainbow flag."""
    cy("pole", 0.055, 4.0, (0, 0, 2.0), mat("pole", "#e8e8f5", 0.4), verts=8)
    orb("ball", 0.12, (0, 0, 4.07), mat("gold", "#ffcc33", 0.35), sub=2)
    bx("base", (0.4, 0.4, 0.2), (0, 0, 0.1), mat("base", "#8e96b0", 0.7), bevel=0.03)
    colors = ["#ff4d5e", "#ff9a2a", "#ffd23f", "#4fcf5a", "#4f9dff", "#9a6bff"]
    top, h = 3.85, 0.16
    for k, col in enumerate(colors):
        z0 = top - k * h
        spine = [(0.05 * math.sin(i * 1.2) * i / 5, -0.05 - i * 0.3, z0 - h / 2 - 0.02 * i) for i in range(6)]
        ribbon(f"flag{k}", spine, [h / 2 + 0.002] * 6, (0, 0, 1), mat(f"flag{k}", col, 0.6), solid=0.025, up=(1, 0, 0))


# ---------------------------------------------------------------------------------------------
# Scenery: clockwork
# ---------------------------------------------------------------------------------------------

def clock_face(prefix, x, z, r, sign=1):
    gold = mat("gold", "#ffcc33", 0.35)
    cy(f"{prefix}Face", r, 0.06, (x, 0, z), WHITE(), rot=(0, PI / 2, 0), verts=20)
    torus(f"{prefix}Rim", r, 0.05, (x + sign * 0.02, 0, z), gold, rot=(0, PI / 2, 0), seg=16, mseg=3)
    ink = INK()
    for i in range(4):
        a = i / 4 * TAU
        bx(f"{prefix}DotTick{i}", (0.02, 0.07, 0.07), (x + sign * 0.04, math.cos(a) * r * 0.78, z + math.sin(a) * r * 0.78), ink, bevel=0.0)
    bx(f"{prefix}HourHand", (0.03, 0.06, r * 0.5), (x + sign * 0.05, 0, z + r * 0.22), ink, bevel=0.0)
    bx(f"{prefix}MinuteHand", (0.03, r * 0.72, 0.05), (x + sign * 0.06, -sign * r * 0.3, z), ink, bevel=0.0)
    orb(f"{prefix}DotPin", 0.05, (x + sign * 0.07, 0, z), gold, sub=1)


@model
def clock_tower():
    cream = mat("wall", "#ffe9c7", 0.8)
    blue = mat("trim", "#6f7fe0", 0.6)
    bx("base", (1.8, 1.8, 0.4), (0, 0, 0.2), blue, bevel=0.04)
    bx("tower", (1.4, 1.4, 3.8), (0, 0, 2.3), cream, bevel=0.04)
    bx("housing", (1.65, 1.65, 1.35), (0, 0, 4.85), blue, bevel=0.05)
    clock_face("front", 0.83, 4.85, 0.55, 1)
    clock_face("back", -0.83, 4.85, 0.55, -1)
    cy("roof", 1.3, 1.1, (0, 0, 6.08), mat("roof", "#e0504f", 0.6), verts=4, r2=0.02, rot=(0, 0, PI / 4))
    orb("roofBall", 0.12, (0, 0, 6.66), mat("gold", "#ffcc33", 0.35), sub=2)
    bx("door", (0.1, 0.55, 0.9), (0.7, 0, 0.85), mat("door", "#8a5a3a", 0.8), bevel=0.02)
    dark = mat("window", "#3b3355", 0.6)
    for i, z in enumerate((2.3, 3.3)):
        bx(f"window{i}", (0.08, 0.3, 0.5), (0.7, 0, z), dark, bevel=0.0)


def gear_mesh(name, r_out, r_in, teeth, depth, material, tooth=0.14):
    """A flat gear ring in the YZ plane (axis along X), centered at the origin."""
    outer, inner = [], []
    n = teeth * 4
    for i in range(n):
        a = i / n * TAU
        k = i % 4
        rr = r_out + (tooth if k in (1, 2) else 0)
        da = (0.35 if k == 1 else -0.35 if k == 2 else 0) * TAU / n
        outer.append((math.cos(a + da) * rr, math.sin(a + da) * rr))
        inner.append((math.cos(a) * r_in, math.sin(a) * r_in))
    verts = []
    for x in (depth / 2, -depth / 2):
        verts += [(x, y, z) for y, z in outer] + [(x, y, z) for y, z in inner]
    F, B = 0, 2 * n
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((F + i, F + j, F + n + j, F + n + i))           # front face ring
        faces.append((B + i, B + n + i, B + n + j, B + j))           # back face ring
        faces.append((F + i, B + i, B + j, F + j))                   # outer wall with teeth
        faces.append((F + n + i, F + n + j, B + n + j, B + n + i))   # inner wall
    return mesh(name, verts, faces, material, angle=35)


@model
def big_gear():
    brass = mat("brass", "#e0a93b", 0.35)
    copper = mat("copper", "#d9774a", 0.45)
    R = 1.0
    g = gear_mesh("gear", R, R - 0.22, 12, 0.22, brass)
    place(g, (0, 0, R + 0.1))
    for i in range(3):
        a = i / 3 * PI
        bx(f"spoke{i}", (0.12, 0.14, 2 * (R - 0.15)), (0, 0, R + 0.1), brass, bevel=0.02, rot=(a, 0, 0))
    cy("hub", 0.24, 0.32, (0, 0, R + 0.1), copper, rot=(0, PI / 2, 0), verts=12, bevel=0.03)
    orb("dotBolt", 0.08, (0.17, 0, R + 0.1), brass, sub=1)
    bx("stand", (0.5, 0.9, 0.18), (0, 0, 0.09), mat("stand", "#6b6f80", 0.6), bevel=0.03)


@model
def bell():
    """Big brass bell. The ORIGIN IS THE HOOK at the top; the bell hangs down along -Z (~1.4 m)."""
    brass = mat("brass", "#ffc54d", 0.3)
    iron = mat("iron", "#4a4f63", 0.5)
    torus("hook", 0.09, 0.028, (0, 0, -0.09), iron, rot=(PI / 2, 0, 0), seg=12, mseg=4)
    cy("yoke", 0.12, 0.14, (0, 0, -0.24), iron, verts=10, bevel=0.02)
    prof = [(0, -0.3), (0.2, -0.31), (0.29, -0.42), (0.34, -0.7), (0.42, -1.0), (0.55, -1.18), (0.6, -1.25), (0.52, -1.25), (0.3, -1.12), (0, -1.08)]
    lathe("bellBody", prof, brass, segs=18)
    torus("stripeBand", 0.43, 0.025, (0, 0, -1.02), mat("brassDark", "#e09a2a", 0.4), seg=18, mseg=3)
    torus("stripeBand2", 0.33, 0.02, (0, 0, -0.62), mat("brassDark", "#e09a2a", 0.4), seg=18, mseg=3)
    tb("clapperRod", [(0, 0, -1.08), (0, 0, -1.3)], 0.03, iron, res=1, bres=0)
    orb("clapper", 0.1, (0, 0, -1.33), iron, sub=2)


# ---------------------------------------------------------------------------------------------
# Scenery: crystal cave
# ---------------------------------------------------------------------------------------------

@model
def cave_mushroom():
    stem = mat("stem", "#efe8ff", 0.7)
    cap = mat("cap", "#6ff0ff", 0.4, glow=1.5)
    cap2 = mat("cap2", "#c98bff", 0.4, glow=1.5)
    spot = mat("dot", "#ffffff", 0.3, glow=1.0)
    for k, (x, y, h, r, m) in enumerate(((0, 0, 0.8, 0.5, cap), (0.45, -0.3, 0.45, 0.28, cap2))):
        cy(f"stem{k}", r * 0.28, h, (x, y, h / 2), stem, verts=10, r2=r * 0.22)
        lathe(f"cap{k}", [(0, h + r * 0.7), (r * 0.55, h + r * 0.6), (r * 0.9, h + r * 0.3), (r, h + 0.02), (r * 0.8, h - 0.02), (0, h + 0.05)], m, segs=14, loc=(x, y, 0))
        for i in range(4):
            a = i / 4 * TAU + k
            orb(f"dotSpot{k}{i}", r * 0.12, (x + math.cos(a) * r * 0.6, y + math.sin(a) * r * 0.6, h + r * 0.48), spot, scale=(1, 1, 0.5), sub=1)


@model
def stalagmite():
    rockm = mat("rock", "#8a7fb0", 0.9)
    glowm = mat("crystal", "#7fe3f5", 0.2, glow=1.5)

    def lumpy(x, y, z, a, r):
        k = 1 + 0.1 * math.sin(3 * a + z * 5)
        return (x * k, y * k, z)
    prof = [(0, 0.0), (0.6, 0.0), (0.5, 0.35), (0.42, 0.7), (0.34, 1.05), (0.25, 1.4), (0.14, 1.75), (0.06, 1.98), (0, 2.05)]
    lathe("spire", prof, rockm, segs=10, fn=lumpy, angle=60)
    lathe("spireSmall", [(0, 0.0), (0.3, 0.0), (0.22, 0.4), (0.1, 0.8), (0, 0.92)], rockm, segs=8, loc=(0.5, 0.35, 0), fn=lumpy, angle=60)
    for i, (x, y, rz) in enumerate(((0.45, -0.3, 0.4), (-0.45, 0.25, -0.5))):
        c = cy(f"glowShard{i}", 0.09, 0.4, (x, y, 0.15), glowm, verts=6, r2=0.0, angle=10)
        c.rotation_euler = (rz, -rz * 0.6, 0)


# ---------------------------------------------------------------------------------------------
# Scenery: general targets
# ---------------------------------------------------------------------------------------------

@model
def lantern():
    """Post lantern with a glowing light (also a shootable target)."""
    iron = mat("iron", "#3a4556", 0.5)
    cy("post", 0.07, 2.0, (0, 0, 1.0), iron, verts=8)
    cy("foot", 0.2, 0.14, (0, 0, 0.07), iron, verts=8, bevel=0.02)
    bx("floor", (0.42, 0.42, 0.06), (0, 0, 2.02), iron, bevel=0.015)
    bx("glass", (0.32, 0.32, 0.42), (0, 0, 2.26), mat("light", "#ffe98a", 0.3, glow=2.5), bevel=0.0)
    for i in range(4):
        a = i / 4 * TAU + PI / 4
        bx(f"frame{i}", (0.04, 0.04, 0.46), (math.cos(a) * 0.22, math.sin(a) * 0.22, 2.26), iron, bevel=0.0)
    cy("roof", 0.34, 0.24, (0, 0, 2.6), iron, verts=4, r2=0.04, rot=(0, 0, PI / 4))
    torus("ring", 0.06, 0.018, (0, 0, 2.77), iron, rot=(PI / 2, 0, 0), seg=10, mseg=4)


@model
def seal_stamp():
    """A red wax postal seal on a wooden post (a target in the shoe box world); faces +X."""
    wood = mat("wood", "#b5763d", 0.8)
    wax = mat("wax", "#e0344f", 0.4)
    bx("post", (0.14, 0.14, 1.45), (0, 0, 0.72), wood, bevel=0.02)
    lathe("seal", [(0, 0.07), (0.44, 0.07), (0.48, 0.03), (0.48, -0.03), (0.44, -0.07), (0, -0.07)], wax, segs=24,
          loc=(0.12, 0, 1.55), rot=(0, PI / 2, 0), fn=lambda x, y, z, a, r: (x * (1 + 0.06 * math.sin(a * 9)), y * (1 + 0.06 * math.sin(a * 9)), z))
    torus("stripeRing", 0.33, 0.025, (0.2, 0, 1.55), mat("waxDark", "#b0233f", 0.5), rot=(0, PI / 2, 0), seg=20, mseg=3)
    star_mesh("emblemStar", 0.22, 0.1, 0.05, (0.2, 0, 1.55), mat("waxDark", "#b0233f", 0.5))
    rib = mat("ribbon", "#4d9dff", 0.6)
    for side, s in (("L", 1), ("R", -1)):
        ribbon(f"ribbon{side}", [(0.06, s * 0.1, 1.2), (0.07, s * 0.2, 0.95), (0.06, s * 0.26, 0.75)], [0.07, 0.07, 0.07], (0, 1, 0), rib, solid=0.02, up=(1, 0, 0))


if __name__ == "__main__":
    build(MODELS)
