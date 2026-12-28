"""Build Rainbow Hero's throwables, movement gear and power costumes in Blender (GLB export).

Run:  blender -b --python tools/blender_gear_models.py              (all models)
      blender -b --python tools/blender_gear_models.py -- weapon_star gear_jetpack

Output: assets/models/<name>.glb

  weapon_*  the thrown toy, centered on the origin, flying toward +X (<= 600 faces)
  gear_*    movement gear in HERO SPACE (origin at the hero's feet, facing +X) unless its
            docstring says otherwise (shoes: origin at the sole; copter: at the head center;
            web: at a hand)                                                 (<= 1500 faces)
  power_*   power costumes in hero space                                    (<= 2000 faces)

The hero (never modeled here): feet at the origin, facing +X, +Y is his left. Torso is a
capsule at z=0.84 (radius 0.27 in x, 0.30 in y, z 0.41..1.27), shoulders at z=1.07 y=+-0.30,
hands at about (0, +-0.36, 0.61), sneakers around z 0.02..0.15. His head is a flat drawing
that always faces the camera, centered at z=1.5 with radius ~0.5. Hats stay above z~1.95;
only the four FULL head covers (ninja, mech, flock, knight) enclose it.

Named parts the game animates are empties (groups) or meshes with fixed names; each model's
docstring lists them.

Fit check (dev only): GEAR_FIT=1 blender -b --python tools/blender_gear_models.py -- name
also writes assets/models/fit/<name>.glb with a stand-in hero body (preview it with
tools/models.html?m=fit/<name>). Delete assets/models/fit afterwards.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_models import *  # noqa: E402,F401,F403
import blender_models as _bm  # noqa: E402

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

MODELS = {}


def model(fn):
    MODELS[fn.__name__] = fn
    return fn


TAU = math.tau
PI = math.pi
RAINBOW = ["#ff4d4d", "#ff9f1c", "#ffdf3d", "#4cd964", "#3d8bff", "#9b5de5"]
HAND_L = (0.0, 0.36, 0.61)
HAND_R = (0.0, -0.36, 0.61)
HEAD = (0.0, 0.0, 1.5)


def rainbow_mats(prefix="rb", glow=0.0, rough=0.5):
    return [mat(f"{prefix}{i}", c, rough, glow=glow) for i, c in enumerate(RAINBOW)]


# ---------------------------------------------------------------------------------------------
# Low-poly geometry helpers (exact face counts; everything smooth-shaded like clay)
# ---------------------------------------------------------------------------------------------

def _mesh_obj(name, bm, mats, angle=None, bevel=0.0, segs=2, solid=0.0):
    mats = mats if isinstance(mats, (list, tuple)) else [mats]
    me = bpy.data.meshes.new(name)
    for m in mats:  # slots first: bmesh clamps material indices to the slot count
        me.materials.append(m)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segs
        b.limit_method = "ANGLE"
    for p in me.polygons:
        p.use_smooth = True
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(50 if bevel else 180)
    if solid:
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = solid
        s.offset = 0.0
        s.use_even_offset = True
        # keep bevel (if any) after solidify
        if bevel:
            o.modifiers.move(o.modifiers.find("solid"), 0)
    if angle is not None:
        o.data.auto_smooth_angle = math.radians(angle)
    return o


def surf(name, fn, nu, nv, mats, cyclic=True, caps=(False, False), face_mat=None, angle=None,
         solid=0.0, loc=(0, 0, 0), rot=(0, 0, 0), cap_mat=(0, 0), bevel=0.0):
    """Grid surface: fn(i, j) -> xyz for i in 0..nu(-1 if cyclic), j in 0..nv."""
    bm = bmesh.new()
    cols = nu if cyclic else nu + 1
    rows = [[bm.verts.new(fn(i, j)) for i in range(cols)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % cols
            f = bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
            if face_mat:
                f.material_index = face_mat(i, j)
    for k, (on, row) in enumerate(zip(caps, (rows[0], rows[-1]))):
        if on:
            f = bm.faces.new(list(reversed(row)) if k == 0 else row)
            f.material_index = cap_mat[k]
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _mesh_obj(name, bm, mats, angle=angle, solid=solid, bevel=bevel)
    return place(o, loc, rot)


def lathe(name, prof, mats, segs=12, loc=(0, 0, 0), rot=(0, 0, 0), face_mat=None, caps=(False, False),
          angle=None, rfn=None, phase=0.0, cap_mat=(0, 0), solid=0.0):
    """Surface of revolution around local Z. prof rows: (r, z) | (rx, ry, z) | (rx, ry, z, dx, dy).
    rfn(j, theta) -> radius factor (for ruffles/ribs). Point along +X with rot=(0, pi/2, 0)."""
    P = []
    for p in prof:
        if len(p) == 2:
            P.append((p[0], p[0], p[1], 0, 0))
        elif len(p) == 3:
            P.append((p[0], p[1], p[2], 0, 0))
        else:
            P.append(tuple(p))

    def fn(i, j):
        rx, ry, z, dx, dy = P[j]
        a = phase + i / segs * TAU
        k = rfn(j, a) if rfn else 1.0
        return (dx + rx * k * math.cos(a), dy + ry * k * math.sin(a), z)

    return surf(name, fn, segs, len(P) - 1, mats, face_mat=face_mat, caps=caps, angle=angle,
                loc=loc, rot=rot, cap_mat=cap_mat, solid=solid)


def bead(name, r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), segs=10, rings=7, angle=None):
    """Cheap UV sphere (segs*(rings-2)*2 + 2*segs triangles)."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=segs, ring_count=rings)
    o = finish(bpy.context.object, name, m)
    if angle is not None:
        o.data.auto_smooth_angle = math.radians(angle)
    return place(o, loc, rot, scale)


def pebble(name, r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), sub=1):
    """Tiny ico sphere (20 or 80 triangles) for dots, eyes and gems."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub)
    return place(finish(bpy.context.object, name, m), loc, rot, scale)


def frames(pts, normal0=None):
    n = len(pts)
    T = []
    for i in range(n):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, n - 1)]
        T.append((b - a).normalized())
    if normal0 is None:
        ref = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
        N = T[0].cross(ref).normalized()
    else:
        N = Vector(normal0)
        N = (N - T[0] * N.dot(T[0])).normalized()
    out = []
    for i in range(n):
        if i:
            N = (N - T[i] * N.dot(T[i])).normalized()
        out.append((T[i], N, T[i].cross(N)))
    return out


def sweep(name, pts, radius, mats, ring=8, caps=True, seg_mat=None, shape=None, sx=1.0, sy=1.0,
          normal0=None, closed=False, angle=None, twist=0.0):
    """Tube along a polyline. radius: number, list per point, or f(t). shape: custom closed 2D
    cross-section [(a, b)] (a along the frame normal, b along the binormal)."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    if closed:
        pts = pts + [pts[0]]
    fr = frames(pts, normal0)
    if closed:
        fr[0] = fr[-1] = frames([pts[-2], pts[0], pts[1]], fr[-2][1])[1]
    if callable(radius):
        R = [radius(i / (len(pts) - 1)) for i in range(len(pts))]
    elif isinstance(radius, (list, tuple)):
        R = list(radius) + ([radius[0]] if closed else [])
    else:
        R = [radius] * len(pts)
    shp = shape or [(math.cos(k / ring * TAU), math.sin(k / ring * TAU)) for k in range(ring)]
    nr = len(shp)

    def fn(i, j):
        T, N, B = fr[j]
        a, b = shp[i]
        if twist:
            c, s = math.cos(twist * j), math.sin(twist * j)
            a, b = a * c - b * s, a * s + b * c
        return pts[j] + (N * a * sx + B * b * sy) * R[j]

    fm = (lambda i, j: seg_mat(j)) if seg_mat else None
    cap_ok = caps and not closed
    return surf(name, fn, nr, len(pts) - 1, mats, face_mat=fm, angle=angle,
                caps=(cap_ok and R[0] > 1e-5, cap_ok and R[-1] > 1e-5))


def curve_pts(ctrl, n):
    """Catmull-Rom through control points -> n points."""
    P = [Vector(p) for p in ctrl]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    segs = len(ctrl) - 1
    for k in range(n):
        t = k / (n - 1) * segs
        i = min(int(t), segs - 1)
        u = t - i
        p0, p1, p2, p3 = P[i], P[i + 1], P[i + 2], P[i + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return [tuple(v) for v in out]


def slab(name, pts2d, depth, mats, origin=(0, 0, 0), u=(1, 0, 0), v=(0, 0, 1), bevel=0.0, segs=2,
         angle=None, side_mat=0):
    """Flat 2D shape (u, v coordinates) extruded `depth` along u x v, centered on its plane."""
    o, U, V = Vector(origin), Vector(u).normalized(), Vector(v).normalized()
    Nrm = U.cross(V).normalized() * depth / 2
    bm = bmesh.new()
    front = [bm.verts.new(o + U * a + V * b + Nrm) for a, b in pts2d]
    back = [bm.verts.new(o + U * a + V * b - Nrm) for a, b in pts2d]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(pts2d)
    for k in range(n):
        f = bm.faces.new((front[k], back[k], back[(k + 1) % n], front[(k + 1) % n]))
        f.material_index = side_mat
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _mesh_obj(name, bm, mats, angle=angle, bevel=bevel, segs=segs)


def star_pts(n=5, r1=0.3, r2=0.14, start=PI / 2, cx=0.0, cy=0.0):
    return [(cx + math.cos(start + k * PI / n) * (r1 if k % 2 == 0 else r2),
             cy + math.sin(start + k * PI / n) * (r1 if k % 2 == 0 else r2)) for k in range(2 * n)]


def ellipse_pts(cx, cy, rx, ry, n=16, rot=0.0, a0=0.0, a1=TAU):
    full = abs(a1 - a0 - TAU) < 1e-6
    cnt = n if full else n + 1
    out = []
    for k in range(cnt):
        a = a0 + (a1 - a0) * k / (n if full else n)
        x, y = rx * math.cos(a), ry * math.sin(a)
        out.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return out


def hull(pts):
    pts = sorted(set((round(x, 6), round(y, 6)) for x, y in pts))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def sparkle(name, size, loc, m, u=(0, 1, 0), v=(0, 0, 1), depth=0.02):
    """A little 4-point twinkle."""
    return slab(name, star_pts(4, size, size * 0.32), depth, m, origin=loc, u=u, v=v)


def ring_torus(name, R, r, m, nu=20, nv=8, loc=(0, 0, 0), rot=(0, 0, 0), Ry=None, rz=None, face_mat=None,
               wob=None):
    """Torus around local Z. Ry: elliptical major radius in y. rz: squash of the tube height."""
    Ry = R if Ry is None else Ry
    rz = r if rz is None else rz

    def fn(i, j):
        a = i / nu * TAU
        b = j / nv * TAU
        k = wob(a) if wob else 1.0
        rr = r * math.cos(b)
        return ((R + rr) * math.cos(a) * k, (Ry + rr) * math.sin(a) * k, rz * math.sin(b))
    # cyclic in both directions: build one extra row and weld it
    return surf(name, fn, nu, nv, m, face_mat=face_mat, loc=loc, rot=rot)


def torso_r(z, margin=0.0):
    """The hero's capsule torso radii (x, y) at height z."""
    if 0.68 <= z <= 1.0:
        f = 1.0
    else:
        d = z - 1.0 if z > 1.0 else 0.68 - z
        f = math.sqrt(max(0.0, 1 - (d / 0.27) ** 2))
    return 0.27 * f + margin, 0.30 * f + margin


def dot_eyes(prefix, x, z, spread, size, y0=0.0, m=None, shine=True, lookx=1.0):
    """Cheap cute eyes: ink dots with a white shine (no outlines)."""
    m = m or INK()
    parts = []
    for side, s in (("L", 1), ("R", -1)):
        parts.append(pebble(f"{prefix}Pupil{side}", size, (x, y0 + s * spread, z), m, scale=(0.6, 0.85, 1.15)))
        if shine:
            parts.append(pebble(f"{prefix}Shine{side}", size * 0.35, (x + size * 0.5 * lookx, y0 + s * spread + size * 0.25, z + size * 0.4), WHITE()))
    return parts


def rbox(name, size, loc, m, bevel=0.03, segs=2, rot=(0, 0, 0)):
    """Rounded box with a cheaper bevel than box()."""
    o = box(name, size, loc, m, bevel=bevel, rot=rot)
    if bevel:
        o.modifiers["bevel"].segments = segs
    return o


def tri_count():
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o in bpy.data.objects:
        if o.type == "MESH":
            me = o.evaluated_get(dg).to_mesh()
            me.calc_loop_triangles()
            n += len(me.loop_triangles)
            o.evaluated_get(dg).to_mesh_clear()
    return n


def check_enclosure(group_name, center=HEAD, radius=0.56, n=600):
    """Cast rays from the head center: every ray must hit the cover no closer than radius."""
    dg = bpy.context.evaluated_depsgraph_get()
    root = bpy.data.objects[group_name]
    verts, polys = [], []
    for o in bpy.data.objects:
        p, inside = o, False
        while p:
            if p == root:
                inside = True
            p = p.parent
        if not inside or o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        base = len(verts)
        verts += [ev.matrix_world @ v.co for v in me.vertices]
        polys += [[base + i for i in p.vertices] for p in me.polygons]
        ev.to_mesh_clear()
    tree = BVHTree.FromPolygons(verts, polys)
    c = Vector(center)
    miss, closest = 0, 9.0
    for k in range(n):
        zz = 1 - 2 * (k + 0.5) / n
        rr = math.sqrt(1 - zz * zz)
        a = k * 2.399963
        d = Vector((rr * math.cos(a), rr * math.sin(a), zz))
        hit = tree.ray_cast(c, d)
        if hit[0] is None:
            miss += 1
        else:
            closest = min(closest, hit[3])
    ok = miss == 0 and closest >= radius
    print(f"  enclosure {group_name}: misses={miss} closest={closest:.3f} -> {'OK' if ok else 'FAIL'}")
    return ok


# =============================================================================================
# Throwables: centered on the origin, flying toward +X
# =============================================================================================

@model
def weapon_rainbow():
    """Glowing rainbow arc facing +X (seen full from behind the hero) with cloud puffs."""
    mats = rainbow_mats("rb", glow=1.2, rough=0.4)
    n, W, t, Rm = 10, 0.15, 0.035, 0.2
    z0 = -0.08
    pts = [(0, math.cos(PI * k / n) * Rm, z0 + math.sin(PI * k / n) * Rm) for k in range(n + 1)]
    # cross-section: 6 bands across the front, 6 across the back
    shape = [(-W / 2 + W * k / 6, 1) for k in range(7)] + [(W / 2 - W * k / 6, -1) for k in range(7)]
    band = {i: 5 - i for i in range(6)}
    band.update({6: 0, 13: 5})
    band.update({7 + k: k for k in range(6)})
    fr = frames([Vector(p) for p in pts], (0, 1, 0))
    shp = [(a, b * t) for a, b in shape]

    def fn(i, j):
        T, N, B = fr[j]
        a, b = shp[i]
        return Vector(pts[j]) + N * a + B * b
    surf("rainbow", fn, len(shp), n, mats, face_mat=lambda i, j: band[i], caps=(True, True), cap_mat=(0, 0), angle=30)
    cloud = mat("cloud", "#ffffff", 0.6, glow=0.3)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"cloud{side}", 0.075, (0.0, s * Rm, z0 - 0.01), cloud, scale=(0.9, 1.2, 0.85), segs=8, rings=6)
        bead(f"cloudB{side}", 0.05, (0.0, s * (Rm + 0.07), z0 - 0.03), cloud, segs=6, rings=5)


@model
def weapon_crayon():
    """A chunky red crayon, tip toward +X."""
    body = mat("crayon", "#ff4d4d", 0.6)
    wrap = mat("wrapper", "#ff9a9a", 0.7)
    band = mat("wrapband", "#7a1f3d", 0.6)
    prof = [(0, -0.23), (0.04, -0.225), (0.056, -0.21), (0.057, -0.16), (0.066, -0.16), (0.066, -0.13),
            (0.066, -0.115), (0.066, 0.06), (0.066, 0.075), (0.066, 0.1), (0.057, 0.1), (0.057, 0.15),
            (0.02, 0.228), (0, 0.235)]
    lathe("crayon", prof, [body, wrap, band], segs=12, rot=(0, PI / 2, 0),
          face_mat=lambda i, j: {5: 2, 7: 2}.get(j, 1 if 4 <= j <= 8 else 0), angle=40)


@model
def weapon_bubble():
    """A see-through soap bubble with shines."""
    film = mat("bubble", "#b8ecff", 0.1, glow=0.3, alpha=0.5)
    bead("bubble", 0.2, (0, 0, 0), film, segs=16, rings=10)
    shine = mat("shine", "#ffffff", 0.2, glow=1.0)
    # a curved highlight on the upper left, seen from behind and the side
    ctrl = []
    for k in range(6):
        a = PI * (0.55 + 0.35 * k / 5)
        ctrl.append((-0.06, math.cos(a) * 0.17 + 0.02, math.sin(a) * 0.17))
    ctrl2 = []
    for k in range(6):
        a = PI * (0.55 + 0.35 * k / 5)
        ctrl2.append((math.cos(a) * 0.17 * 0.7, -0.07, math.sin(a) * 0.17))
    sweep("shineArc", ctrl, lambda t: 0.012 + 0.012 * math.sin(PI * t), shine, ring=5)
    sweep("shineArc2", ctrl2, lambda t: 0.012 + 0.012 * math.sin(PI * t), shine, ring=5)
    pebble("shineDot", 0.022, (0.1, -0.1, 0.1), shine)
    pebble("shineDot2", 0.022, (-0.1, 0.1, 0.1), shine)
    bead("bubbleMini", 0.05, (-0.2, 0.08, -0.14), film, segs=8, rings=6)


@model
def weapon_star():
    """Chunky glowing 5-point star, facing +X (flat in the YZ plane)."""
    gold = mat("star", "#ffd23f", 0.4, glow=1.0)
    slab("star", star_pts(5, 0.29, 0.135), 0.13, gold, u=(0, 1, 0), v=(0, 0, 1), bevel=0.035, segs=2)
    shine = mat("shine", "#ffffff", 0.3, glow=1.0)
    for s in (1, -1):
        pebble(f"shine{s}", 0.03, (s * 0.07, 0.06 * s, 0.1), shine, scale=(0.5, 1, 1))


@model
def weapon_confetti():
    """Party popper cone (mouth toward +X) bursting with confetti and streamers."""
    pink = mat("popper", "#ff6fb5", 0.5)
    yel = mat("popper2", "#ffdf3d", 0.5)
    gold = mat("rim", "#ffb31c", 0.4)
    prof = [(0, -0.25), (0.03, -0.24)] + [(0.03 + (0.12 - 0.03) * k / 5, -0.24 + 0.3 * k / 5) for k in range(1, 6)] + [(0.105, 0.06), (0, 0.055)]
    lathe("popper", prof, [pink, yel, gold], segs=12, rot=(0, PI / 2, 0),
          face_mat=lambda i, j: 2 if j >= 6 else ((i // 2 + j) % 2), angle=35)
    rnd = random.Random(3)
    cols = [mat(f"conf{i}", c, 0.5, glow=0.4) for i, c in enumerate(RAINBOW)]
    for k in range(14):
        a = rnd.uniform(0, TAU)
        rr = rnd.uniform(0.02, 0.16)
        x = rnd.uniform(0.09, 0.26)
        o = box(f"confettiDot{k}", (0.035, 0.035, 0.008), (x, math.cos(a) * rr, math.sin(a) * rr), cols[k % 6], bevel=0)
        o.rotation_euler = (rnd.uniform(0, 3), rnd.uniform(0, 3), rnd.uniform(0, 3))
    for k, (c, ph) in enumerate(((cols[4], 0.0), (cols[3], 2.5))):
        pts = [(0.07 + 0.2 * t, math.cos(ph + t * 9) * 0.04 * (1 + t) + (0.05 if k else -0.05) * t,
                math.sin(ph + t * 9) * 0.04 * (1 + t) + 0.07 * t) for t in [q / 10 for q in range(11)]]
        sweep(f"streamerStripe{k}", pts, 0.011, c, ring=4)


@model
def weapon_banana():
    """A curved banana, tip toward +X."""
    yel = mat("banana", "#ffdc3a", 0.55)
    brown = mat("stem", "#8a6a2c", 0.8)
    ctrl = [(-0.24, 0, 0.08), (-0.12, 0, -0.04), (0.02, 0, -0.08), (0.14, 0, -0.05), (0.24, 0, 0.05)]
    pts = curve_pts(ctrl, 12)
    rad = lambda t: 0.018 + 0.052 * math.sin(PI * min(1, max(0, (t - 0.02) / 0.96))) ** 0.7  # noqa: E731
    sweep("banana", pts, rad, yel, ring=8, sy=0.88)
    sweep("bananaStem", [(-0.235, 0, 0.075), (-0.27, 0, 0.1), (-0.29, 0, 0.13)], 0.017, brown, ring=6)
    pebble("bananaTip", 0.02, (0.245, 0, 0.055), brown, sub=1)


@model
def weapon_rocket():
    """Toy doodle rocket with fins and a little flame, nose toward +X."""
    white = mat("hull", "#f6f7ff", 0.5)
    red = mat("nose", "#ff4d4d", 0.45)
    blue = mat("window", "#46b7ff", 0.2)
    grey = mat("nozzle", "#8a93a6", 0.5)
    flame = mat("flame", "#ffa21c", 0.4, glow=2.0)
    flame2 = mat("flameCore", "#ffe45c", 0.4, glow=2.0)
    prof = [(0.05, -0.17), (0.075, -0.165), (0.085, -0.13), (0.087, -0.06), (0.087, 0.05), (0.082, 0.09),
            (0.068, 0.14), (0.045, 0.18), (0.018, 0.205), (0, 0.21)]
    lathe("hull", prof, [white, red], segs=10, rot=(0, PI / 2, 0), face_mat=lambda i, j: 1 if j >= 5 or j == 1 else 0)
    lathe("nozzle", [(0.05, -0.16), (0.06, -0.2), (0.052, -0.21), (0.03, -0.2)], grey, segs=10, rot=(0, PI / 2, 0))
    lathe("flame", [(0.045, 0), (0.05, -0.05), (0.035, -0.1), (0.012, -0.15), (0, -0.16)], [flame2, flame], segs=8,
          loc=(-0.2, 0, 0), rot=(0, PI / 2, 0), face_mat=lambda i, j: 0 if j < 2 else 1)
    for k in range(3):
        a = PI / 2 + k * TAU / 3
        u = Vector((0, math.cos(a), math.sin(a)))
        slab(f"fin{k}", [(-0.17, 0.06), (-0.04, 0.06), (-0.13, 0.155), (-0.2, 0.16)], 0.022, red,
             u=(1, 0, 0), v=tuple(u), bevel=0.007, segs=1)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"window{side}", 0.036, (0.02, s * 0.08, 0.0), blue, scale=(1, 0.4, 1), segs=8, rings=5)
        pebble(f"windowShine{side}", 0.011, (0.03, s * 0.095, 0.015), WHITE())


@model
def weapon_vortex():
    """Two glowing spiral arms swirling into a bright center (facing +X)."""
    mats = [mat("swirlA", "#b36bff", 0.4, glow=1.4), mat("swirlB", "#3ee0e8", 0.4, glow=1.4)]
    for k in range(2):
        pts = []
        for q in range(22):
            t = q / 21
            a = k * PI + t * 1.6 * TAU
            r = 0.26 * (1 - t) + 0.03
            pts.append((-0.05 + 0.1 * t, math.cos(a) * r, math.sin(a) * r))
        sweep(f"swirl{k}", pts, lambda t: 0.04 * (1 - t) + 0.014, mats[k], ring=5)
    bead("core", 0.055, (0.06, 0, 0), mat("core", "#ffffff", 0.3, glow=2.0), segs=8, rings=6)


@model
def weapon_chicken():
    """A round cartoon chicken (a ball with a beak), facing +X."""
    white = mat("feathers", "#ffffff", 0.6)
    orange = mat("beak", "#ffa21c", 0.4)
    red = mat("comb", "#ff4d4d", 0.5)
    bead("body", 0.17, (0, 0, 0), white, scale=(1.05, 0.95, 1.0), segs=12, rings=8)
    cone("beak", 0.045, 0.09, (0.19, 0, 0.0), orange, rot=(0, PI / 2, 0), verts=8)
    comb = [(-0.07, 0), (-0.08, 0.04), (-0.05, 0.07), (-0.02, 0.05), (0.0, 0.085), (0.03, 0.055), (0.06, 0.075), (0.08, 0.04), (0.07, 0)]
    slab("comb", comb, 0.03, red, origin=(0.02, 0, 0.145), bevel=0.012, segs=1)
    pebble("wattle", 0.028, (0.17, 0, -0.06), red, scale=(0.8, 0.8, 1.3))
    dot_eyes("eye", 0.15, 0.06, 0.06, 0.022)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"wing{side}", 0.07, (-0.02, s * 0.155, -0.02), white, scale=(1.2, 0.45, 0.8), rot=(s * 0.3, 0.3, 0), segs=8, rings=5)
        sweep(f"leg{side}", [(0.0, s * 0.06, -0.15), (0.02, s * 0.065, -0.21)], 0.013, orange, ring=5)
    tail = [(0.0, 0.0), (-0.07, 0.06), (-0.05, 0.0), (-0.09, 0.02), (-0.04, -0.04)]
    slab("tail", tail, 0.04, white, origin=(-0.14, 0, 0.06))


@model
def weapon_lightning():
    """A glowing zigzag lightning bolt pointing +X (flat in the XZ plane)."""
    gold = mat("bolt", "#ffe23a", 0.3, glow=1.6)
    pts = [(-0.06, 0.26), (0.08, 0.26), (0.02, 0.06), (0.10, 0.06), (-0.06, -0.29), (-0.01, -0.03), (-0.09, -0.03)]
    # u (across) -> Z, v (along) -> -X so the point is at +X
    slab("bolt", pts, 0.085, gold, origin=(0.015, 0, 0.0), u=(0, 0, 1), v=(-1, 0, 0), bevel=0.022, segs=2)


@model
def weapon_ducks():
    """A yellow rubber duck facing +X."""
    yel = mat("duck", "#ffd83a", 0.4)
    orange = mat("beak", "#ff9a1c", 0.4)
    bead("body", 0.15, (-0.02, 0, -0.05), yel, scale=(1.3, 1.0, 0.78), segs=10, rings=8)
    bead("head", 0.095, (0.1, 0, 0.1), yel, segs=10, rings=7)
    bead("beak", 0.05, (0.2, 0, 0.08), orange, scale=(1.3, 1.0, 0.45), segs=8, rings=6)
    cone("tail", 0.05, 0.1, (-0.2, 0, 0.02), yel, rot=(0, -0.9, 0), verts=8)
    dot_eyes("eye", 0.175, 0.13, 0.045, 0.018)
    for s, side in ((1, "L"), (-1, "R")):
        pebble(f"wing{side}", 0.06, (-0.04, s * 0.13, -0.02), yel, scale=(1.4, 0.5, 0.8), sub=2)


@model
def weapon_unicorn():
    """A pearly unicorn horn wrapped in a rainbow spiral, tip toward +X."""
    pearl = mat("horn", "#fff3fb", 0.35, glow=0.3)
    gold = mat("hornBase", "#ffc72c", 0.35, glow=0.3)
    L0, L1, r0 = -0.22, 0.25, 0.075
    rcone = lambda h: r0 * (1 - (h - L0) / (L1 - L0)) ** 0.9  # noqa: E731
    prof = [(0, L0 - 0.02), (r0 * 1.12, L0 - 0.015), (r0 * 1.12, L0 + 0.02)] + \
           [(rcone(L0 + (L1 - L0) * k / 6) + 0.004, L0 + (L1 - L0) * k / 6) for k in range(1, 6)] + [(0.008, L1 - 0.01), (0, L1)]
    lathe("horn", prof, [pearl, gold], segs=10, rot=(0, PI / 2, 0), face_mat=lambda i, j: 1 if j <= 1 else 0)
    mats = rainbow_mats("uni", glow=0.8)
    pts = []
    N = 30
    for q in range(N):
        t = q / (N - 1)
        h = L0 + 0.03 + (L1 - L0 - 0.09) * t
        a = t * 2.4 * TAU
        r = rcone(h) + 0.006
        pts.append((h, math.cos(a) * r, math.sin(a) * r))
    sweep("spiral", pts, lambda t: 0.015 * (1 - t) + 0.007, mats, ring=4, seg_mat=lambda j: min(5, j * 6 // (N - 1)))
    sh = mat("shine", "#ffffff", 0.3, glow=1.5)
    sparkle("shineA", 0.05, (0.1, 0.1, 0.12), sh)
    sparkle("shineB", 0.035, (-0.12, -0.1, 0.12), sh)


@model
def weapon_meteor():
    """A purple crayon rock with a flaming tail streaming toward -X."""
    rockm = mat("rock", "#8e6cf0", 0.8)
    spot = mat("rockSpot", "#b89cff", 0.8)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.14, subdivisions=2)
    r = bpy.context.object
    rnd = random.Random(7)
    for v in r.data.vertices:
        v.co *= rnd.uniform(0.88, 1.08)
    finish(r, "rock", rockm)
    r.data.auto_smooth_angle = math.radians(60)
    place(r, (0.12, 0, 0), scale=(1.05, 1, 0.95))
    for k, (y, z) in enumerate(((0.06, 0.07), (-0.07, 0.03), (0.02, -0.08))):
        pebble(f"craterSpot{k}", 0.03, (0.23, y, z), spot, scale=(0.4, 1, 1), sub=1)
    fl = [mat("flameRed", "#ff5a3d", 0.4, glow=1.8), mat("flameOrange", "#ffa21c", 0.4, glow=1.8), mat("flameYellow", "#ffe45c", 0.4, glow=1.8)]
    lathe("flame", [(0.0, 0.02), (0.1, 0.0), (0.12, -0.06), (0.1, -0.15), (0.06, -0.24), (0.02, -0.31), (0, -0.33)],
          fl, segs=10, loc=(0.1, 0, 0), rot=(0, PI / 2, 0), face_mat=lambda i, j: 2 if j < 2 else (1 if j < 4 else 0))
    for k, (y, z, c) in enumerate(((0.08, 0.06, 2), (-0.07, -0.05, 1))):
        pts = [(0.04 - 0.3 * t, y * (1 + 0.6 * t) + 0.02 * math.sin(t * 7), z * (1 + 0.4 * t)) for t in [q / 7 for q in range(8)]]
        sweep(f"flameTongue{k}", pts, lambda t: 0.035 * (1 - t) + 0.004, fl[c], ring=6)


@model
def weapon_tornado():
    """A stacked scribble swirl tornado (wide top, point at the bottom)."""
    mats = [mat("windA", "#b9c6ff", 0.5, glow=0.3), mat("windB", "#8fd3ff", 0.5, glow=0.3), mat("windC", "#e9f2ff", 0.5, glow=0.3)]
    N = 46
    pts = []
    for q in range(N):
        t = q / (N - 1)
        a = t * 4.6 * TAU
        R = 0.025 + 0.2 * t ** 1.15
        pts.append((math.cos(a) * R + 0.02 * math.sin(t * 9), math.sin(a) * R, -0.26 + 0.52 * t))
    sweep("tornado", pts, lambda t: 0.022 + 0.02 * t, mats, ring=5, seg_mat=lambda j: (j // 5) % 3)


@model
def weapon_disco():
    """A mirror disco ball with colored glinting tiles and a hanger loop."""
    tiles = [mat("mirror", "#dfe5ef", 0.2), mat("mirror2", "#aab5c8", 0.25), mat("glintPink", "#ff6fd8", 0.2, glow=1.5),
             mat("glintCyan", "#3ee0e8", 0.2, glow=1.5), mat("glintYellow", "#ffe45c", 0.2, glow=1.5)]
    bead("disco", 0.19, (0, 0, 0), tiles[0], segs=14, rings=9, angle=5)
    o = bpy.data.objects["disco"]
    for m in tiles[1:]:
        o.data.materials.append(m)
    rnd = random.Random(5)
    for p in o.data.polygons:
        r = rnd.random()
        p.material_index = 2 + rnd.randrange(3) if r < 0.16 else (1 if r < 0.5 else 0)
    cyl("cap", 0.03, 0.035, (0, 0, 0.2), mat("capm", "#8a93a6", 0.4), verts=10, bevel=0)
    ring_torus("hanger", 0.03, 0.009, mat("capm", "#8a93a6", 0.4), nu=10, nv=4, loc=(0, 0, 0.245), rot=(PI / 2, 0, 0))
    sh = mat("shine", "#ffffff", 0.3, glow=2.0)
    sparkle("shineA", 0.06, (0.05, -0.2, 0.14), sh, u=(1, 0, 0))
    sparkle("shineB", 0.045, (-0.05, 0.2, -0.12), sh, u=(1, 0, 0))


@model
def weapon_firework():
    """Firework tube rocket: striped tube, cone cap toward +X, stick and spark behind."""
    red = mat("tube", "#ff4d4d", 0.5)
    white = mat("tubeStripe", "#ffffff", 0.5)
    yel = mat("cap", "#ffdf3d", 0.45)
    prof = [(0, -0.14), (0.06, -0.14), (0.062, -0.1), (0.062, -0.07), (0.062, -0.04), (0.062, 0.04), (0.062, 0.07),
            (0.062, 0.1), (0.075, 0.105), (0.02, 0.215), (0, 0.22)]
    lathe("tube", prof, [red, white, yel], segs=10, rot=(0, PI / 2, 0),
          face_mat=lambda i, j: 2 if j >= 7 else (1 if j in (2, 5) else 0), angle=40)
    stick = mat("stick", "#c98b4a", 0.8)
    sweep("stick", [(-0.1, 0, -0.07), (-0.34, 0, -0.07)], 0.012, stick, ring=6)
    sweep("fuse", [(-0.14, 0, 0), (-0.17, 0, 0.01), (-0.19, 0, 0.03)], 0.008, mat("fuse", "#5b4a3a", 0.8), ring=4)
    sparkle("shineSpark", 0.05, (-0.2, 0, 0.04), mat("spark", "#ffe45c", 0.3, glow=2.5), u=(0, 1, 0))
    starm = mat("starSticker", "#ffdf3d", 0.4, glow=0.4)
    for s, side in ((1, "L"), (-1, "R")):
        slab(f"starDot{side}", star_pts(5, 0.035, 0.016), 0.01, starm, origin=(0.0, s * 0.063, 0.0), u=(1, 0, 0), v=(0, 0, 1))


@model
def weapon_gumball():
    """A glossy pink gumball."""
    bead("gumball", 0.17, (0, 0, 0), mat("gum", "#ff4fa0", 0.2), segs=14, rings=10)
    sh = mat("shine", "#ffffff", 0.2, glow=0.8)
    bead("shine", 0.045, (0.02, -0.1, 0.11), sh, scale=(1, 0.5, 0.7), rot=(0.7, 0, 0), segs=8, rings=6)
    pebble("shineDot", 0.018, (0.06, -0.14, 0.05), sh)


@model
def weapon_melon():
    """A half-moon watermelon slice facing +X: green rind, white band, red flesh, seeds."""
    rind = mat("rind", "#3fbf5a", 0.6)
    pale = mat("pith", "#f4ffe0", 0.6)
    flesh = mat("flesh", "#ff4d6d", 0.5)
    seed = mat("seed", "#3a2a2a", 0.4)
    top = 0.08

    def half(r, n=12):
        return [(math.cos(PI + PI * k / n) * r, top + math.sin(PI + PI * k / n) * r) for k in range(n + 1)]
    slab("rind", half(0.23, 10), 0.1, rind, u=(0, 1, 0), v=(0, 0, 1), bevel=0.02, segs=2)
    slab("pith", half(0.205, 10), 0.115, pale, u=(0, 1, 0), v=(0, 0, 1))
    slab("flesh", [(x, y + 0.001) for x, y in half(0.185, 10)], 0.13, flesh, u=(0, 1, 0), v=(0, 0, 1))
    for s in (1, -1):
        for k, (y, z) in enumerate(((-0.09, -0.0), (0.0, -0.05), (0.09, 0.0), (-0.035, 0.035), (0.045, 0.03))):
            pebble(f"seedDot{s}{k}", 0.014, (s * 0.066, y, z), seed, scale=(0.5, 0.7, 1.2))


@model
def weapon_piano():
    """A friendly purple eighth note (music note) with little eyes, facing +X."""
    purple = mat("note", "#8f5bff", 0.4, glow=0.5)
    bead("noteHead", 0.1, (0, -0.07, -0.13), purple, scale=(0.75, 1.3, 0.95), rot=(0.45, 0, 0), segs=10, rings=7)
    sweep("stem", [(0, 0.03, -0.12), (0, 0.03, 0.2)], 0.022, purple, ring=6)
    flag = curve_pts([(0, 0.03, 0.2), (0, 0.1, 0.14), (0, 0.15, 0.05), (0, 0.11, -0.03)], 8)
    sweep("flag", flag, lambda t: 0.035 * (1 - t) + 0.014, purple, ring=6, sx=0.6)
    for s, side in ((1, "F"), (-1, "B")):
        for e, dy in (("L", 0.035), ("R", -0.035)):
            pebble(f"eyePupil{side}{e}", 0.017, (s * 0.075, -0.07 + dy * (1 if s > 0 else -1) * -1, -0.1), INK(), scale=(0.5, 0.8, 1.2))
        sweep(f"mouth{side}", [(s * 0.08, -0.1, -0.15), (s * 0.085, -0.07, -0.165), (s * 0.08, -0.04, -0.15)], 0.007, INK(), ring=4)


@model
def weapon_yoyo():
    """A red yo-yo rolling toward +X with its string and finger loop trailing behind."""
    red = mat("yoyo", "#ff4d4d", 0.35)
    yel = mat("yoyoFace", "#ffdf3d", 0.4)
    axle = mat("axle", "#ffffff", 0.5)
    prof = [(0, -0.095), (0.12, -0.095), (0.155, -0.08), (0.162, -0.04), (0.14, -0.014), (0.028, -0.012),
            (0.028, 0.012), (0.14, 0.014), (0.162, 0.04), (0.155, 0.08), (0.12, 0.095), (0, 0.095)]
    lathe("yoyo", prof, [red, yel, axle], segs=14, loc=(0.07, 0, 0), rot=(-PI / 2, 0, 0),
          face_mat=lambda i, j: 1 if j in (0, 10) else (2 if j == 5 else 0), angle=45)
    string = mat("string", "#ffffff", 0.6)
    pts = curve_pts([(0.07, 0, 0.03), (0.0, 0, 0.07), (-0.12, 0, 0.1), (-0.24, 0, 0.1)], 8)
    sweep("string", pts, 0.009, string, ring=4)
    ring_torus("loop", 0.028, 0.009, string, nu=10, nv=4, loc=(-0.265, 0, 0.1), rot=(PI / 2, 0, 0))


@model
def weapon_paint():
    """A glossy paint drop (round end toward +X) with little droplets trailing."""
    paint = mat("paint", "#ff3fa4", 0.2)
    prof = [(0, 0.14), (0.07, 0.125), (0.11, 0.075), (0.12, 0.0), (0.1, -0.07), (0.065, -0.14), (0.03, -0.2), (0, -0.25)]
    lathe("drop", prof, paint, segs=12, rot=(0, PI / 2, 0), rfn=lambda j, a: 1 + 0.05 * math.sin(3 * a) * (j in (2, 3, 4)))
    bead("drip", 0.035, (-0.29, 0.03, -0.02), paint, segs=8, rings=6)
    bead("drip2", 0.022, (-0.34, -0.03, 0.02), paint, segs=8, rings=6)
    sh = mat("shine", "#ffffff", 0.2, glow=0.8)
    bead("shine", 0.035, (0.06, -0.05, 0.085), sh, scale=(1.3, 0.6, 0.7), segs=8, rings=6)


def sneaker(prefix, upper, sole, toe=None, lace=None, length=1.0, z0=0.0, x0=0.0, high=False, rainbow=None,
            segs=14, laces=True, collar=None, lining=None):
    """A chunky cartoon sneaker, toe toward +X, sole bottom at z0. rainbow: list of 6 mats for the upper."""
    L = length
    toe = toe or sole
    lace = lace or WHITE()
    lining = lining or INK()
    sole_rows = [(0.15, 0.078, 0.0, 0.012), (0.16, 0.086, 0.012, 0.012), (0.162, 0.088, 0.04, 0.012), (0.156, 0.084, 0.052, 0.01)]
    lathe(f"{prefix}sole", [(0, 0, z0, 0.012 * L, 0)] +
          [(rx * L, ry * L, z0 + z * L, dx * L, 0) for rx, ry, z, dx in sole_rows] + [(0, 0, z0 + 0.052 * L, 0.01 * L, 0)],
          [sole], segs=segs, angle=50)
    rows = [(0.152, 0.082, 0.05, 0.004), (0.15, 0.08, 0.085, -0.002), (0.132, 0.074, 0.115, -0.02), (0.1, 0.066, 0.14, -0.045),
            (0.07, 0.06, 0.158, -0.06)]
    if high:
        rows = rows[:-1] + [(0.075, 0.064, 0.17, -0.055), (0.072, 0.066, 0.22, -0.055), (0.072, 0.066, 0.27, -0.055)]
    top = rows[-1]
    rows = rows + [(top[0] * 0.72, top[1] * 0.62, top[2] - 0.005, top[3] - 0.004)]
    mats = [upper, toe, lining] + (rainbow or [])
    nrow = len(rows) - 1

    def fm(i, j):
        a = i / segs * TAU
        if j == nrow - 1:
            return 2
        if rainbow and not high:
            return 3 + min(5, j * 6 // (nrow - 1))
        if rainbow:
            return 3 + min(5, j)
        if j == 0 and math.cos(a) > 0.55:
            return 1
        return 0
    lathe(f"{prefix}upper", [(rx * L, ry * L, z0 + z * L, dx * L, 0) for rx, ry, z, dx in rows], mats, segs=segs,
          face_mat=fm, caps=(False, True), cap_mat=(0, 2), angle=60)
    parts = []
    if laces:
        for k, (x, z) in enumerate(((0.075, 0.126), (0.04, 0.146), (0.005, 0.16))):
            parts.append(sweep(f"{prefix}laceStripe{k}", [(x0 + (x - 0.01) * L, 0.045 * L, z0 + (z - 0.012) * L), (x0 + x * L, 0, z0 + (z + 0.004) * L),
                                                    (x0 + (x - 0.01) * L, -0.045 * L, z0 + (z - 0.012) * L)], 0.011 * L, lace, ring=5))
    if x0:
        for n in (f"{prefix}sole", f"{prefix}upper"):
            bpy.data.objects[n].location.x += x0
    return parts


@model
def weapon_sneaker():
    """A red sneaker like the hero's, toe toward +X, centered."""
    sneaker("", mat("upper", "#ff4d4d", 0.5), WHITE(), toe=WHITE(), length=1.25, z0=-0.1, segs=12)


@model
def weapon_plane():
    """A folded paper plane with a blue doodle stripe, nose toward +X."""
    paper = mat("paper", "#ffffff", 0.7)
    blue = mat("doodle", "#3d8bff", 0.5)
    bm = bmesh.new()
    V = [bm.verts.new(p) for p in ((0.25, 0, 0.01), (-0.22, 0, 0.03), (-0.24, 0.21, 0.07), (-0.24, -0.21, 0.07),
                                   (-0.22, 0, -0.07), (-0.2, 0.035, 0.03), (-0.2, -0.035, 0.03))]
    for f in ((0, 5, 2), (0, 3, 6), (0, 1, 5), (0, 6, 1), (0, 4, 1)):
        bm.faces.new([V[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _mesh_obj("plane", bm, paper, angle=15, solid=0.012)
    for s, side in ((1, "L"), (-1, "R")):
        bm = bmesh.new()
        a = Vector((0.25, 0, 0.01))
        b = Vector((-0.24, s * 0.21, 0.07))
        c = Vector((-0.2, s * 0.035, 0.03))
        p1, p2 = a.lerp(b, 0.62), a.lerp(c, 0.62)
        q1, q2 = a.lerp(b, 0.78), a.lerp(c, 0.78)
        up = Vector((0, 0, 0.009))
        vs = [bm.verts.new(p + up) for p in (p1, q1, q2, p2)]
        bm.faces.new(vs)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        _mesh_obj(f"stripe{side}", bm, blue, angle=15, solid=0.006)


@model
def weapon_pop():
    """A three-flavor ice pop on a stick, top toward +X (flat face to the sides)."""
    cols = [mat("popBlue", "#5fc6ff", 0.35), mat("popYellow", "#ffdf3d", 0.35), mat("popPink", "#ff5a8a", 0.35)]
    w = 0.08
    slab("pop0", [(-0.07, -w), (0.04, -w), (0.04, w), (-0.07, w)], 0.075, cols[0], u=(1, 0, 0), v=(0, 0, 1), bevel=0.022)
    slab("pop1", [(0.04, -w), (0.13, -w), (0.13, w), (0.04, w)], 0.075, cols[1], u=(1, 0, 0), v=(0, 0, 1), bevel=0.022)
    top = [(0.13, w)] + [(0.16 + 0.08 * math.sin(PI * k / 8), w * math.cos(PI * k / 8)) for k in range(0, 9)] + [(0.13, -w)]
    slab("pop2", top, 0.075, cols[2], u=(1, 0, 0), v=(0, 0, 1), bevel=0.022)
    slab("stick", [(-0.24, -0.022), (-0.06, -0.022), (-0.06, 0.022), (-0.24, 0.022)], 0.02, mat("stick", "#e8b77a", 0.8),
         u=(1, 0, 0), v=(0, 0, 1), bevel=0.009, segs=2)
    drip = mat("popPink", "#ff5a8a", 0.35)
    bead("drip", 0.02, (0.13, -0.0, -0.085), drip, scale=(1, 1, 1.4), segs=8, rings=6)


@model
def weapon_horseshoe():
    """A lucky gold horseshoe, open end up, facing +X (flat in the YZ plane)."""
    gold = mat("gold", "#ffc72c", 0.3, glow=0.5)
    R = 0.16
    pts = [(0, math.cos(a) * R, 0.02 + math.sin(a) * R) for a in [math.radians(125 + 290 * k / 19) for k in range(20)]]
    sweep("horseshoe", pts, 0.042, gold, ring=8, sx=1.25, sy=0.75, normal0=(0, 0, 1))
    dark = mat("nail", "#9a6a10", 0.5)
    for s in (1, -1):
        for k, ang in enumerate((200, 240, 300, 340)):
            a = math.radians(ang)
            pebble(f"nailDot{s}{k}", 0.012, (s * 0.032, math.cos(a) * R, 0.02 + math.sin(a) * R), dark, scale=(0.5, 1, 1))
    sparkle("shine", 0.045, (0.0, 0.14, 0.2), mat("shine", "#ffffff", 0.3, glow=2.0))


@model
def weapon_pizza():
    """A toy pizza-cutter wheel (pizza printed on both faces) rolling toward +X; red handle behind."""
    cheese = mat("cheese", "#ffd65c", 0.6)
    crust = mat("crust", "#e39a45", 0.7)
    steel = mat("wheel", "#d5dbe6", 0.25)
    prof = [(0, -0.03), (0.1, -0.03), (0.118, -0.025), (0.13, -0.013), (0.136, 0), (0.13, 0.013), (0.118, 0.025), (0.1, 0.03), (0, 0.03)]
    lathe("wheel", prof, [cheese, crust, steel], segs=14, loc=(0.06, 0, 0), rot=(-PI / 2, 0, 0),
          face_mat=lambda i, j: 0 if j in (0, 7) else (1 if j in (1, 6) else 2), angle=40)
    pep = mat("pepperoni", "#e8453c", 0.5)
    for s in (1, -1):
        for k, (x, z) in enumerate(((0.05, 0.045), (-0.045, 0.035), (0.0, -0.06))):
            pebble(f"pepperoniDot{s}{k}", 0.022, (0.06 + x, s * 0.031, z), pep, scale=(1, 0.25, 1))
    red = mat("handle", "#ff4d4d", 0.45)
    for s, side in ((1, "L"), (-1, "R")):
        sweep(f"fork{side}", [(0.06, s * 0.042, 0), (-0.05, s * 0.042, 0.04), (-0.1, s * 0.03, 0.055)], 0.013, steel, ring=5, sx=1.0, sy=0.6)
    cyl("hub", 0.022, 0.1, (0.06, 0, 0), red, rot=(PI / 2, 0, 0), verts=10, bevel=0)
    sweep("handle", curve_pts([(-0.09, 0, 0.05), (-0.2, 0, 0.09), (-0.31, 0, 0.12)], 6), lambda t: 0.034 + 0.006 * math.sin(PI * t), red, ring=8)


@model
def weapon_glitter():
    """A glitter pouch tied with a gold ribbon, with sparkles around it."""
    pouch = mat("pouch", "#b86bff", 0.5)
    ruffle = mat("ruffle", "#ff7ccf", 0.5)
    prof = [(0, -0.2), (0.1, -0.185), (0.15, -0.11), (0.155, -0.02), (0.1, 0.06), (0.042, 0.095), (0.045, 0.12), (0.095, 0.175),
            (0.085, 0.19), (0, 0.16)]
    lathe("pouch", prof, [pouch, ruffle], segs=12, face_mat=lambda i, j: 1 if j >= 6 else 0,
          rfn=lambda j, a: 1 + (0.18 * math.cos(6 * a) if j in (7, 8) else 0))
    ring_torus("ribbon", 0.05, 0.017, mat("ribbon", "#ffc72c", 0.35, glow=0.4), nu=12, nv=5, loc=(0, 0, 0.1))
    glit = [mat("glitA", "#ffffff", 0.2, glow=2.0), mat("glitB", "#ffe45c", 0.2, glow=2.0), mat("glitC", "#7ff3ff", 0.2, glow=2.0)]
    rnd = random.Random(11)
    for k in range(7):
        a = rnd.uniform(-1.2, 1.2) + (0 if k % 2 else PI)
        z = rnd.uniform(-0.15, 0.02)
        r = 0.155 - abs(z + 0.06) * 0.35
        pebble(f"glitterDot{k}", 0.014, (math.cos(a) * r, math.sin(a) * r, z), glit[k % 3], sub=1)
    for k, (p, s) in enumerate((((0.05, -0.2, 0.2), 0.05), ((-0.04, 0.22, 0.08), 0.04), ((0.08, -0.22, -0.1), 0.035), ((0.0, 0.18, -0.2), 0.03))):
        sparkle(f"shine{k}", s, p, glit[(k * 2) % 3], u=(1, 0, 0) if k % 2 else (0, 1, 0))


@model
def weapon_feather():
    """A rainbow feather drifting tip-first toward +X."""
    mats = rainbow_mats("fea", glow=0.2, rough=0.6)
    L0, L1 = -0.22, 0.25
    nu, nv = 4, 10

    def fn(i, j):
        t = j / nv
        x = L0 + (L1 - L0) * t
        w = (0.1 if i >= nu / 2 else 0.08) * math.sin(PI * min(1, t * 1.05 + 0.02)) ** 0.8
        c = (i / nu) * 2 - 1
        spine = 0.05 * math.sin(PI * t)
        return (x, 0.03 * c * c - 0.02 * t, spine + c * w)
    surf("vane", fn, nu, nv, mats, cyclic=False, face_mat=lambda i, j: 5 - min(5, j * 6 // nv), solid=0.014, angle=60)
    quill = [(L0 - 0.08, -0.01, -0.03)] + [(L0 + (L1 - L0) * t, -0.01 - 0.02 * t, 0.05 * math.sin(PI * t)) for t in (0.0, 0.25, 0.5, 0.75, 0.97)]
    sweep("quill", curve_pts(quill, 10), lambda t: 0.012 * (1 - t) + 0.003, WHITE(), ring=5)


@model
def weapon_lollipop():
    """A rainbow swirl lollipop, candy toward +X and the stick trailing behind (flat in XZ)."""
    mats = rainbow_mats("lol", glow=0.3, rough=0.35)
    N = 34
    pts = []
    for q in range(N):
        t = q / (N - 1)
        a = t * 2.9 * TAU
        r = 0.02 + 0.15 * t
        pts.append((0.08 + math.cos(a) * r, 0, math.sin(a) * r))
    sweep("candy", pts, 0.042, mats, ring=6, sy=0.8, seg_mat=lambda j: min(5, j * 6 // (N - 1)), normal0=(0, 1, 0))
    sweep("stick", [(-0.09, 0, 0), (-0.33, 0, 0)], 0.016, WHITE(), ring=8)


# =============================================================================================
# Shared costume pieces
# =============================================================================================

def straps(prefix, m, y=0.17, back_x=-0.33, low_z=0.95):
    """Two backpack straps over the shoulders."""
    for s, side in ((1, "L"), (-1, "R")):
        ctrl = [(back_x, s * y, low_z), (-0.27, s * y, 1.17), (-0.08, s * y, 1.255), (0.12, s * y, 1.215),
                (0.245, s * y, 1.07), (0.29, s * y, 0.9), (0.28, s * y, 0.74)]
        sweep(f"{prefix}strap{side}", curve_pts(ctrl, 10), 0.028, m, ring=6, sx=1.0, sy=0.5, normal0=(0, 1, 0))


def cape_sheet(name, mats, top_z=1.18, bot_z=0.32, r_top=0.3, r_bot=0.46, span_top=80, span_bot=64, nu=12, nv=8,
               face_mat=None, hem=None, thick=0.028, wave=0.03):
    """A cloth sheet hanging behind the hero from the shoulders."""
    def pt(i, j):
        u, v = i / nu, j / nv
        span = math.radians(span_top + (span_bot - span_top) * v)
        th = (u * 2 - 1) * span
        R = r_top + (r_bot - r_top) * v ** 0.8
        z = top_z + (bot_z - top_z) * v
        if hem and j == nv:
            z += hem(u)
        w = wave * math.sin(th * 4) * v
        return (-R * math.cos(th) - w, R * math.sin(th) * 1.08, z)
    o = surf(name, pt, nu, nv, mats, cyclic=False, face_mat=face_mat, solid=thick, angle=70)
    return o, pt


def wing_plane(side, pivot=(-0.3, 0.07, 1.0), back=0.5, lean=0.2):
    s = 1 if side == "L" else -1
    o = Vector((pivot[0], s * pivot[1], pivot[2]))
    u = Vector((-math.sin(back), s * math.cos(back), 0)).normalized()
    v = Vector((-math.sin(lean), 0, math.cos(lean))).normalized()
    v = (v - u * v.dot(u)).normalized()
    return o, u, v


def lobe(root, cx, cy, rx, ry, rot, n=14):
    return hull([root[0], root[1]] + ellipse_pts(cx, cy, rx, ry, n, math.radians(rot)))


def shrink(pts, k, c=None):
    if c is None:
        c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    return [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in pts]


def scallops(base, n_bumps, depth, center, samples=6):
    """Points along a polyline with rounded bumps pushed away from `center`."""
    B = [Vector((x, y)) for x, y in base]
    seglen = [(B[k + 1] - B[k]).length for k in range(len(B) - 1)]
    total = sum(seglen)
    out = []
    N = n_bumps * samples
    for q in range(N + 1):
        d = total * q / N
        k = 0
        while k < len(seglen) - 1 and d > seglen[k]:
            d -= seglen[k]
            k += 1
        p = B[k].lerp(B[k + 1], min(1, d / seglen[k]))
        away = (p - Vector(center)).normalized()
        bump = abs(math.sin(PI * n_bumps * q / N))
        out.append(tuple(p + away * depth * bump))
    return out


def wing_slab(name, pts, depth, mats, side, bevel=0.012, **kw):
    o, u, v = wing_plane(side, **kw)
    if side == "R":
        pts = [(a, b) for a, b in pts]
    return slab(name, pts, depth, mats, origin=tuple(o), u=tuple(u), v=tuple(v), bevel=bevel, segs=1)


def wing_group(side, parts, pivot=(-0.3, 0.07, 1.0)):
    s = 1 if side == "L" else -1
    return group(f"wing{side}", parts, loc=(pivot[0], s * pivot[1], pivot[2]))


def rim(name, pts2d, side, r, m, **kw):
    o, u, v = wing_plane(side, **kw)
    P = [tuple(o + u * a + v * b) for a, b in pts2d]
    return sweep(name, P, r, m, ring=5, closed=True, normal0=tuple(u.cross(v)))


# =============================================================================================
# Movement gear
# =============================================================================================

@model
def gear_trampoline():
    """Trampoline pack on the back (hero space). Rainbow-padded hoop, bouncy mat (group `mat`,
    pivot at the mat center (-0.47, 0, 0.9)), little springs and shoulder straps."""
    c = Vector((-0.45, 0, 0.9))
    pads = rainbow_mats("pad", rough=0.5)
    ring_torus("hoop", 0.3, 0.05, pads, nu=24, nv=8, loc=tuple(c), rot=(0, PI / 2, 0), face_mat=lambda i, j: (i // 4) % 6)
    matm = mat("mat", "#2f3f9e", 0.6)
    m1 = lathe("matSheet", [(0, -0.018), (0.22, -0.018), (0.235, 0), (0.22, 0.018), (0, 0.018)], matm, segs=16,
               loc=(c.x - 0.02, 0, c.z), rot=(0, PI / 2, 0), angle=40)
    st = slab("matStar", star_pts(5, 0.1, 0.045), 0.03, mat("matStar", "#ffdf3d", 0.4, glow=0.5),
              origin=(c.x - 0.04, 0, c.z), u=(0, 1, 0), v=(0, 0, 1), bevel=0.008, segs=1)
    group("mat", [m1, st], loc=(c.x - 0.02, 0, c.z))
    steel = mat("spring", "#c9d1dd", 0.3)
    for k in range(6):
        a = k / 6 * TAU + PI / 6
        pts = []
        for q in range(10):
            t = q / 9
            r = 0.225 + 0.055 * t
            aa = a + 0.05 * math.sin(t * 5 * TAU)
            pts.append((c.x - 0.02 + 0.018 * math.cos(t * 4 * TAU), math.cos(aa) * r, c.z + math.sin(aa) * r))
        sweep(f"spring{k}", pts, 0.01, steel, ring=4)
    blue = mat("frame", "#3d8bff", 0.45)
    for s, side in ((1, "L"), (-1, "R")):
        sweep(f"strut{side}", [(-0.26, s * 0.12, 0.9), (c.x + 0.02, s * 0.2, 0.9)], 0.03, blue, ring=6)
    straps("", blue)


@model
def gear_jetpack():
    """Two red/white rocket tanks on the back (hero space). Nozzles point down; the flames are
    meshes `flameL` (+Y) / `flameR` (-Y) with their origin at the nozzle exit (z=0.56) so the
    game can scale them (they extend down to z~0.3)."""
    red = mat("tank", "#ff4d4d", 0.4)
    white = mat("tankWhite", "#ffffff", 0.45)
    grey = mat("nozzle", "#8a93a6", 0.4)
    plate = mat("plate", "#e6ebf5", 0.5)
    fl = [mat("flameCore", "#fff27a", 0.3, glow=2.5), mat("flame", "#ffa21c", 0.3, glow=2.5), mat("flameTip", "#ff5a3d", 0.3, glow=2.5)]
    rbox("backplate", (0.08, 0.34, 0.46), (-0.3, 0, 0.92), plate, bevel=0.035)
    prof = [(0, 1.27), (0.06, 1.25), (0.1, 1.19), (0.11, 1.12), (0.11, 1.06), (0.11, 0.84), (0.11, 0.78), (0.1, 0.67), (0.075, 0.64)]
    for s, side in ((1, "L"), (-1, "R")):
        y = s * 0.13
        lathe(f"tank{side}", prof, [red, white], segs=12, loc=(-0.43, y, 0), face_mat=lambda i, j: 1 if j in (3, 5) else 0)
        lathe(f"nozzle{side}", [(0.07, 0.645), (0.06, 0.62), (0.075, 0.575), (0.085, 0.56), (0.05, 0.575)], grey, segs=12, loc=(-0.43, y, 0))
        f = lathe(f"flame{side}", [(0.065, 0.0), (0.075, -0.05), (0.062, -0.13), (0.035, -0.21), (0, -0.26)], fl, segs=10,
                  face_mat=lambda i, j: min(2, j), loc=(-0.43, y, 0.56))
        f.name = f"flame{side}"
        slab(f"fin{side}", [(0, 0), (0.12, -0.02), (0.12, -0.14), (0, -0.08)], 0.025, red,
             origin=(-0.43, y + s * 0.1, 0.8), u=(0, s, 0), v=(0, 0, 1), bevel=0.008, segs=1)
        pebble(f"tankShineDot{side}", 0.02, (-0.36, y - 0.03, 1.15), mat("shine", "#ffffff", 0.2, glow=0.6), sub=1)
    rbox("bridge", (0.06, 0.2, 0.08), (-0.43, 0, 1.05), grey, bevel=0.02, segs=1)
    straps("", mat("strap", "#3a4556", 0.5))


@model
def gear_balloon():
    """A bundle of 4 balloons on strings tied at the back (hero space). Group `balloons` holds
    balloons + strings and pivots at the tie point (-0.3, 0, 1.15); balloon tops reach z~3.45."""
    tie = Vector((-0.3, 0, 1.15))
    cols = ["#ff4d4d", "#ffdf3d", "#3d8bff", "#4cd964"]
    spots = [(-0.55, 0.22, 3.12), (-0.72, -0.14, 3.2), (-0.38, -0.2, 2.92), (-0.62, 0.02, 2.82)]
    parts = []
    string = mat("string", "#ffffff", 0.6)
    prof = [(0, -0.29), (0.05, -0.27), (0.13, -0.2), (0.19, -0.1), (0.21, 0.0), (0.2, 0.09), (0.16, 0.17), (0.09, 0.22), (0, 0.235)]
    for k, (c, p) in enumerate(zip(cols, spots)):
        m = mat(f"balloon{k}", c, 0.25)
        parts.append(lathe(f"balloon{k}", prof, m, segs=12, loc=p))
        parts.append(cone(f"knot{k}", 0.035, 0.05, (p[0], p[1], p[2] - 0.3), m, verts=8, r2=0.0))
        parts.append(pebble(f"balloonShine{k}", 0.035, (p[0] + 0.1, p[1] - 0.1, p[2] + 0.1), mat("shine", "#ffffff", 0.2, glow=0.6),
                            scale=(0.6, 0.6, 1.2), sub=1))
        bot = Vector((p[0], p[1], p[2] - 0.32))
        mid = tie.lerp(bot, 0.5) + Vector((-0.06, 0.04 * (k - 1.5), 0))
        parts.append(sweep(f"string{k}", curve_pts([tuple(tie), tuple(mid), tuple(bot)], 7), 0.008, string, ring=4))
    parts.append(bead("tie", 0.035, tuple(tie), mat("tie", "#ff6fb5", 0.5), segs=8, rings=6))
    group("balloons", parts, loc=tuple(tie))


@model
def gear_wings():
    """Folded paper wings (accordion fans) on the back. Groups `wingL` / `wingR` pivot at the
    back (-0.3, +-0.07, 1.0)."""
    paper = mat("paper", "#ffffff", 0.7)
    blue = mat("paperBlue", "#cfe8ff", 0.7)
    edge = mat("crayonEdge", "#ff6fb5", 0.5)
    for side in ("L", "R"):
        o, u, v = wing_plane(side, back=0.55, lean=0.25)
        n = u.cross(v).normalized()
        nu = 8

        def fn(i, j, o=o, u=u, v=v, n=n):
            phi = math.radians(-30 + 105 * i / nu)
            R = 0.07 if j == 0 else 0.42 + 0.22 * (i / nu)
            fold = (0.045 if i % 2 else -0.045) * (R / 0.6)
            return tuple(o + u * (R * math.cos(phi)) + v * (R * math.sin(phi)) + n * fold)
        w = surf(f"paper{side}", fn, nu, 1, [paper, blue], cyclic=False, face_mat=lambda i, j: i % 2, solid=0.012, angle=20)
        tip = [fn(i, 1) for i in range(nu + 1)]
        e = sweep(f"edge{side}", tip, 0.014, edge, ring=4)
        wing_group(side, [w, e])


@model
def gear_butterfly():
    """Butterfly wings on the back: pink/yellow upper and purple/cyan lower lobes with spots.
    Groups `wingL` / `wingR` pivot at (-0.3, +-0.07, 1.0)."""
    up_m, up_in = mat("wingUpper", "#ff6fb5", 0.5), mat("wingUpperIn", "#ffdf3d", 0.5)
    lo_m, lo_in = mat("wingLower", "#9b5de5", 0.5), mat("wingLowerIn", "#3ee0e8", 0.5)
    dotm = mat("spot", "#ffffff", 0.5)
    root = ((0.0, 0.035), (0.0, -0.035))
    upper = [(a * 1.18, b * 1.18) for a, b in lobe(root, 0.3, 0.24, 0.27, 0.2, 35)]
    lower = [(a * 1.18, b * 1.18) for a, b in lobe(root, 0.2, -0.16, 0.17, 0.13, -35)]
    for side in ("L", "R"):
        parts = [wing_slab(f"upper{side}", upper, 0.03, up_m, side),
                 wing_slab(f"upperIn{side}", shrink(upper, 0.6, (0.39, 0.32)), 0.042, up_in, side, bevel=0.01),
                 wing_slab(f"lower{side}", lower, 0.03, lo_m, side),
                 wing_slab(f"lowerIn{side}", shrink(lower, 0.55, (0.26, -0.2)), 0.042, lo_in, side, bevel=0.01)]
        for k, (a, b, r) in enumerate(((0.5, 0.4, 0.05), (0.33, 0.24, 0.04), (0.28, -0.21, 0.035))):
            parts.append(wing_slab(f"spot{side}{k}", ellipse_pts(a, b, r, r, 8), 0.052, dotm, side, bevel=0))
        wing_group(side, parts)
    bead("body", 0.05, (-0.3, 0, 1.0), mat("bugBody", "#3a2f5c", 0.5), scale=(0.8, 0.8, 2.4), segs=8, rings=6)


@model
def gear_angel():
    """Fluffy white angel wings with scalloped feathers. Groups `wingL` / `wingR` pivot at
    (-0.3, +-0.07, 1.0)."""
    white = mat("feather", "#ffffff", 0.6, glow=0.15)
    cream = mat("featherCream", "#fff1c9", 0.6, glow=0.15)
    top = curve_pts([(0.0, 0.06), (0.15, 0.24), (0.36, 0.38), (0.62, 0.46)], 8)
    under = scallops([(0.62, 0.46), (0.56, 0.2), (0.42, -0.06), (0.22, -0.2), (0.02, -0.08)], 5, 0.05, (0.25, 0.2))
    primary = top + under[1:-1]
    top2 = curve_pts([(0.0, 0.07), (0.12, 0.22), (0.3, 0.33)], 5)
    under2 = scallops([(0.3, 0.33), (0.26, 0.14), (0.14, 0.02), (0.02, -0.02)], 3, 0.04, (0.12, 0.2))
    covert = top2 + under2[1:-1]
    for side in ("L", "R"):
        wing_group(side, [wing_slab(f"feathers{side}", primary, 0.05, white, side, bevel=0.018),
                          wing_slab(f"covert{side}", covert, 0.075, cream, side, bevel=0.02)])


@model
def gear_batwings():
    """Cute lavender bat wings with purple finger bones. Groups `wingL` / `wingR` pivot at
    (-0.3, +-0.07, 1.0)."""
    memb = mat("membrane", "#b58cf5", 0.55)
    bone = mat("bone", "#6a3fc0", 0.5)
    K = 1.3
    wrist, tips = (0.3 * K, 0.34 * K), [(0.62 * K, 0.26 * K), (0.56 * K, 0.02 * K), (0.38 * K, -0.14 * K)]

    def dip(a, b, k=0.3):
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        c = (mid[0] + (wrist[0] - mid[0]) * k, mid[1] + (wrist[1] - mid[1]) * k)
        return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1])
                for t in (0.2, 0.4, 0.6, 0.8)]
    pts = [(0.0, 0.06), (0.14 * K, 0.24 * K), wrist, tips[0]]
    pts += dip(tips[0], tips[1]) + [tips[1]] + dip(tips[1], tips[2]) + [tips[2]] + dip(tips[2], (0.02, -0.1), 0.2) + [(0.02, -0.1)]
    for side in ("L", "R"):
        o, u, v = wing_plane(side)
        W = lambda a, b: tuple(o + u * a + v * b)  # noqa: E731
        parts = [wing_slab(f"membrane{side}", pts, 0.03, memb, side)]
        parts.append(sweep(f"arm{side}", [W(0.0, 0.04), W(0.15 * K, 0.26 * K), W(*wrist)], 0.024, bone, ring=6))
        for k, t in enumerate(tips):
            parts.append(sweep(f"finger{side}{k}", [W(*wrist), W(*t)], lambda q: 0.02 * (1 - q) + 0.008, bone, ring=5))
        parts.append(pebble(f"thumb{side}", 0.035, W(wrist[0] + 0.01, wrist[1] + 0.045), bone, sub=1))
        wing_group(side, parts)


@model
def gear_fairy():
    """See-through pink fairy wings with glowing rims and sparkles. Groups `wingL` / `wingR`
    pivot at (-0.3, +-0.07, 1.0)."""
    film = mat("fairyFilm", "#ffb3e6", 0.2, glow=0.6, alpha=0.55)
    film2 = mat("fairyFilm2", "#b3f0ff", 0.2, glow=0.6, alpha=0.55)
    rimm = mat("fairyRim", "#ff6fd8", 0.3, glow=0.8)
    rim2 = mat("fairyRim2", "#3ec8ff", 0.3, glow=0.8)
    root = ((0.0, 0.025), (0.0, -0.025))
    upper = lobe(root, 0.34, 0.38, 0.39, 0.16, 52, n=16)
    lower = lobe(root, 0.24, -0.16, 0.24, 0.105, -38, n=12)
    sp = mat("sparkle", "#ffffff", 0.2, glow=2.0)
    for side in ("L", "R"):
        o, u, v = wing_plane(side, back=0.6)
        parts = [wing_slab(f"upperFilm{side}", upper, 0.016, film, side, bevel=0, back=0.6),
                 wing_slab(f"lowerFilm{side}", lower, 0.016, film2, side, bevel=0, back=0.6),
                 rim(f"upperRim{side}", upper, side, 0.012, rimm, back=0.6),
                 rim(f"lowerRim{side}", lower, side, 0.012, rim2, back=0.6)]
        for k, (a, b) in enumerate(((0.45, 0.52), (0.25, 0.25), (0.28, -0.18))):
            parts.append(pebble(f"sparkleDot{side}{k}", 0.018, tuple(o + u * a + v * b), sp, sub=1))
        wing_group(side, parts)


@model
def gear_dragonfly():
    """Two pairs of long see-through dragonfly wings with teal rims and a vein. Groups `wingL` /
    `wingR` pivot at (-0.3, +-0.07, 1.0)."""
    film = mat("dfFilm", "#a8fff0", 0.2, glow=0.5, alpha=0.5)
    rimm = mat("dfRim", "#1fb8a0", 0.35, glow=0.4)
    root = ((0.0, 0.02), (0.0, -0.02))
    wings = [lobe(root, 0.43, 0.13, 0.44, 0.09, 16, n=16), lobe(root, 0.38, -0.09, 0.39, 0.08, -14, n=16)]
    for side in ("L", "R"):
        o, u, v = wing_plane(side, back=0.35, lean=0.1)
        kw = dict(back=0.35, lean=0.1)
        parts = []
        for k, w in enumerate(wings):
            parts.append(wing_slab(f"film{side}{k}", w, 0.014, film, side, bevel=0, **kw))
            parts.append(rim(f"rim{side}{k}", w, side, 0.011, rimm, **kw))
            a = math.radians(16 if k == 0 else -14)
            L = 0.78 if k == 0 else 0.7
            parts.append(sweep(f"vein{side}{k}", [tuple(o + u * 0.02 + v * (0.01 if k == 0 else -0.01)),
                                                   tuple(o + u * (L * math.cos(a) * 0.9) + v * (L * math.sin(a) * 0.9))], 0.008, rimm, ring=4))
        wing_group(side, parts)


@model
def gear_pogo():
    """Pogo stick the hero stands on (hero space): pole in front of him at x=0.34, handlebar at
    z~1.0, foot pegs under the sneakers with their top at z=0, spring + rubber tip below the
    ground down to z=-0.5 (lift the hero while bouncing). Group `spring` (coil, plunger and tip)
    pivots at the bottom of the tube (0.34, 0, -0.08)."""
    yel = mat("pole", "#ffd23f", 0.4)
    blue = mat("grip", "#3d8bff", 0.45)
    red = mat("spring", "#ff4d4d", 0.35)
    steel = mat("steel", "#c9d1dd", 0.3)
    dark = mat("rubber", "#3a3f4f", 0.8)
    X = 0.34
    lathe("pole", [(0, 1.0), (0.04, 0.995), (0.04, 0.0), (0.05, -0.02), (0.05, -0.08), (0, -0.08)], yel, segs=12, loc=(X, 0, 0), angle=50)
    sweep("handlebar", curve_pts([(X - 0.04, 0.3, 1.02), (X + 0.02, 0.15, 1.0), (X + 0.03, 0, 1.0), (X + 0.02, -0.15, 1.0), (X - 0.04, -0.3, 1.02)], 9),
          0.028, yel, ring=8)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"grip{side}", 0.05, (X - 0.05, s * 0.33, 1.025), blue, scale=(1, 1.9, 1), rot=(0, 0, s * 0.35), segs=10, rings=7)
        rbox(f"peg{side}", (0.36, 0.13, 0.05), (0.15, s * 0.13, -0.025), blue, bevel=0.018)
    rbox("pegBar", (0.08, 0.36, 0.05), (X - 0.02, 0, -0.03), yel, bevel=0.018)
    pebble("cap", 0.05, (X, 0, 1.02), red, sub=2)
    coil = []
    for q in range(41):
        t = q / 40
        a = t * 5 * TAU
        coil.append((X + math.cos(a) * 0.058, math.sin(a) * 0.058, -0.1 - 0.3 * t))
    parts = [sweep("coil", coil, 0.014, red, ring=5),
             sweep("plunger", [(X, 0, -0.08), (X, 0, -0.44)], 0.022, steel, ring=8),
             bead("tip", 0.06, (X, 0, -0.45), dark, scale=(1, 1, 0.8), segs=10, rings=6)]
    group("spring", parts, loc=(X, 0, -0.08))


@model
def gear_skates():
    """ONE rocket skate that clips under a sneaker: origin = top of the plate, where the hero's
    sole rests (centered under the foot, toe +X). Wheels reach z=-0.13, so lift the hero ~0.13.
    The rocket's flame is mesh `flame` (origin at its nozzle, points -X) for scaling."""
    plate = mat("plate", "#3ee0e8", 0.4)
    wheel = mat("wheel", "#ffdf3d", 0.45)
    hub = mat("hub", "#ffffff", 0.5)
    red = mat("rocket", "#ff4d4d", 0.4)
    grey = mat("truck", "#8a93a6", 0.4)
    fl = [mat("flameCore", "#fff27a", 0.3, glow=2.5), mat("flame", "#ffa21c", 0.3, glow=2.5)]
    rbox("plate", (0.36, 0.17, 0.045), (0, 0, -0.0225), plate, bevel=0.018)
    for k, x in enumerate((0.11, -0.11)):
        rbox(f"truck{k}", (0.05, 0.12, 0.04), (x, 0, -0.06), grey, bevel=0.012, segs=1)
        for s in (1, -1):
            lathe(f"wheel{k}{s}", [(0, -0.022), (0.035, -0.022), (0.045, -0.01), (0.045, 0.01), (0.035, 0.022), (0, 0.022)],
                  [wheel, hub], segs=12, loc=(x, s * 0.07, -0.085), rot=(PI / 2, 0, 0), face_mat=lambda i, j: 1 if j in (0, 4) else 0)
    sweep("strap", curve_pts([(0.09, 0.095, 0.0), (0.09, 0.092, 0.1), (0.09, 0.0, 0.158), (0.09, -0.092, 0.1), (0.09, -0.095, 0.0)], 9),
          0.022, mat("strap", "#ff6fb5", 0.5), ring=6, sx=0.5, normal0=(1, 0, 0))
    lathe("rocket", [(0, 0.0), (0.03, 0.005), (0.045, 0.03), (0.047, 0.1), (0.04, 0.12), (0.03, 0.125)], red, segs=10,
          loc=(-0.13, 0, 0.06), rot=(0, -PI / 2, 0))
    lathe("rocketNozzle", [(0.03, 0.12), (0.04, 0.155), (0.028, 0.15)], grey, segs=10, loc=(-0.13, 0, 0.06), rot=(0, -PI / 2, 0))
    f = lathe("flame", [(0.035, 0), (0.04, -0.03), (0.028, -0.08), (0.012, -0.12), (0, -0.135)], fl, segs=8,
              face_mat=lambda i, j: 0 if j < 2 else 1, loc=(-0.285, 0, 0.06), rot=(0, PI / 2, 0))
    f.name = "flame"
    rbox("rocketMount", (0.08, 0.05, 0.05), (-0.15, 0, 0.025), grey, bevel=0.012, segs=1)


@model
def gear_copter():
    """Propeller beanie. Origin at the HEAD CENTER (attach to the head pivot, z=1.5 in hero
    space). Rainbow cap from local z=0.4 up to 0.69, propeller group `prop` spins about Z with its
    pivot at (0, 0, 0.8)."""
    panels = rainbow_mats("panel", rough=0.5)
    prof = [(0.31, 0.4), (0.31, 0.45), (0.3, 0.5), (0.27, 0.57), (0.21, 0.63), (0.12, 0.675), (0, 0.69)]
    lathe("cap", prof, panels + [mat("band", "#ffffff", 0.5)], segs=18, face_mat=lambda i, j: 6 if j == 0 else (i // 3) % 6, angle=60)
    slab("bill", ellipse_pts(0, 0, 0.3, 0.2, 10, a0=-PI / 2, a1=PI / 2), 0.03, mat("bill", "#3d8bff", 0.45),
         origin=(0.18, 0, 0.42), u=(math.cos(0.18), 0, -math.sin(0.18)), v=(0, 1, 0), bevel=0.012, segs=1)
    cyl("stem", 0.018, 0.14, (0, 0, 0.74), mat("stem", "#c9d1dd", 0.3), verts=8, bevel=0)
    hubm = mat("hub", "#ff4d4d", 0.4)
    hubo = bead("hub", 0.04, (0, 0, 0.8), hubm, segs=10, rings=6)
    blades = []
    for s, c in ((1, "#ffdf3d"), (-1, "#ff4d4d")):
        m = mat(f"blade{s}", c, 0.45)
        blades.append(slab(f"blade{'A' if s > 0 else 'B'}", ellipse_pts(0, s * 0.25, 0.075, 0.22, 12), 0.024, m,
                           origin=(0, 0, 0.8), u=(1, 0, s * 0.3), v=(0, 1, 0), bevel=0.01, segs=1))
    group("prop", [hubo] + blades, loc=(0, 0, 0.8))


@model
def gear_web():
    """Web-shooter wrist cuff. Origin at a HAND center (hand radius ~0.085; the arm goes up +Z).
    Cuff around the wrist at z 0.09..0.18, shooter nozzle on the +X side pointing down past the
    hand, with a glowing web blob `webTip` at the nozzle."""
    red = mat("cuff", "#ff4d4d", 0.4)
    blue = mat("cuffStripe", "#3d8bff", 0.4)
    ring_torus("cuff", 0.07, 0.034, [red, blue], nu=16, nv=8, loc=(0, 0, 0.135), rz=0.05, face_mat=lambda i, j: 1 if j in (0, 7) else 0)
    rbox("shooter", (0.05, 0.06, 0.08), (0.11, 0, 0.13), mat("shooter", "#5b6573", 0.4), bevel=0.015)
    cone("nozzle", 0.02, 0.05, (0.115, 0, 0.07), mat("nozzleTip", "#c9d1dd", 0.3), rot=(PI, 0, 0), verts=8, r2=0.01)
    pebble("webTip", 0.024, (0.115, 0, 0.035), mat("web", "#ffffff", 0.3, glow=1.5), sub=2)
    pebble("buttonDot", 0.018, (0.14, 0, 0.15), mat("button", "#ffffff", 0.3, glow=0.5), scale=(0.5, 1, 1))


@model
def gear_flight():
    """Superhero cape (red with a big yellow star) on the back. Group `cape` pivots at the
    shoulders (-0.08, 0, 1.18)."""
    red = mat("cape", "#ff3b3b", 0.55)
    gold = mat("capeGold", "#ffd23f", 0.4, glow=0.3)
    sheet, pt = cape_sheet("capeSheet", red, bot_z=0.38, hem=lambda u: 0.035 * math.sin(u * PI * 4))
    collar = sweep("collar", [pt(i, 0) for i in range(13)], 0.032, gold, ring=6)
    th_x = pt(6, 4)
    star = slab("capeStar", star_pts(5, 0.2, 0.09), 0.035, gold, origin=(th_x[0] - 0.025, 0, th_x[2] + 0.04), u=(0, -1, 0), v=(0, 0, 1),
                bevel=0.01, segs=1)
    clasps = [pebble(f"clasp{s}", 0.035, (pt(0 if s > 0 else 12, 0)[0] + 0.02, pt(0 if s > 0 else 12, 0)[1], 1.18), gold, sub=2) for s in (-1, 1)]
    group("cape", [sheet, collar, star] + clasps, loc=(-0.08, 0, 1.18))


@model
def gear_springs():
    """ONE spring shoe: a sneaker riding on a big coil. Origin at the bottom of the base pad
    (ground). Group `spring` (the coil) pivots at z=0.03 (its bottom); the sneaker sits on top
    of it at z=0.2."""
    red = mat("upper", "#ff4d4d", 0.5)
    sneaker("", red, WHITE(), toe=WHITE(), z0=0.2)
    lathe("pad", [(0, 0), (0.1, 0), (0.11, 0.015), (0.1, 0.035), (0, 0.035)], mat("pad", "#5b6573", 0.5), segs=14, angle=40)
    lathe("topPlate", [(0, 0.18), (0.1, 0.18), (0.11, 0.192), (0.1, 0.205), (0, 0.205)], mat("pad", "#5b6573", 0.5), segs=14, angle=40)
    coil = []
    for q in range(57):
        t = q / 56
        a = t * 4.5 * TAU
        coil.append((math.cos(a) * 0.075, math.sin(a) * 0.075, 0.045 + 0.13 * t))
    c = sweep("coil", coil, 0.017, mat("coil", "#ffd23f", 0.3), ring=6)
    group("spring", [c], loc=(0, 0, 0.03))


@model
def gear_moonboots():
    """ONE chunky silver moon boot (origin at the sole bottom, centered, toe +X) with a padded
    shaft, blue cuff and a glowing star badge on each side."""
    silver = mat("boot", "#dfe6f0", 0.35)
    sole = mat("bootSole", "#8f96b8", 0.6)
    cuff = mat("bootCuff", "#3d8bff", 0.45)
    ink = mat("bootInside", "#2b2f4a", 0.6)
    rows = [(0, 0, 0.0, 0.01), (0.17, 0.1, 0.0, 0.01), (0.185, 0.112, 0.02, 0.01), (0.185, 0.112, 0.06, 0.01), (0.176, 0.106, 0.078, 0.01),
            (0.18, 0.11, 0.1, 0.0), (0.18, 0.112, 0.13, -0.005), (0.155, 0.105, 0.17, -0.03), (0.12, 0.1, 0.205, -0.05),
            (0.108, 0.1, 0.24, -0.055), (0.114, 0.104, 0.27, -0.055), (0.108, 0.1, 0.3, -0.055), (0.118, 0.108, 0.33, -0.055),
            (0.12, 0.11, 0.37, -0.055), (0.1, 0.09, 0.375, -0.055)]
    lathe("boot", [(rx, ry, z, dx, 0) for rx, ry, z, dx in rows], [silver, sole, cuff, ink], segs=16, caps=(False, True), cap_mat=(0, 3),
          face_mat=lambda i, j: 1 if j <= 3 else (2 if j >= 11 else 0), angle=55)
    gold = mat("badge", "#ffdf3d", 0.3, glow=0.8)
    for s, side in ((1, "L"), (-1, "R")):
        slab(f"badgeDot{side}", star_pts(5, 0.05, 0.022), 0.02, gold, origin=(0.03, s * 0.113, 0.1), u=(1, 0, 0), v=(0, 0, 1), bevel=0.005, segs=1)
    ring_torus("strap", 0.112, 0.02, cuff, nu=16, nv=6, loc=(-0.055, 0, 0.255), Ry=0.102)


@model
def gear_hover():
    """ONE hover sneaker (origin at its sole bottom, centered, toe +X) with a glowing cyan
    hover disc `hoverDisc` just under the sole (z -0.055..-0.015)."""
    upper = mat("upper", "#ffffff", 0.45)
    cyan = mat("hoverTrim", "#3ee0e8", 0.35, glow=0.6)
    sneaker("", upper, cyan, toe=cyan, lace=mat("lace", "#3d8bff", 0.5))
    disc = mat("hoverDisc", "#3ee0e8", 0.3, glow=2.0)
    lathe("hoverDisc", [(0, -0.055), (0.13, 0.13 * 0.6, -0.055), (0.2, 0.12, -0.04), (0.19, 0.115, -0.02), (0, 0, -0.015)], disc, segs=18,
          angle=40)
    ring_torus("hoverRingStripe", 0.215, 0.012, mat("hoverRing", "#b8fbff", 0.3, glow=2.5), nu=20, nv=5, loc=(0, 0, -0.037), Ry=0.135)


@model
def gear_bunny():
    """ONE fluffy pink bunny slipper (origin at the sole bottom, centered, toe +X) with ears,
    eyes, nose and a pom-pom tail."""
    fluff = mat("fluff", "#ffd3ec", 0.9)
    pink = mat("fluffPink", "#ff8cc6", 0.7)
    rows = [(0, 0, 0.0, 0.0), (0.155, 0.085, 0.0, 0.0), (0.165, 0.09, 0.02, 0.0), (0.172, 0.098, 0.06, 0.0), (0.16, 0.094, 0.11, -0.01),
            (0.12, 0.08, 0.15, -0.03), (0.075, 0.062, 0.17, -0.05), (0.055, 0.045, 0.165, -0.055)]
    lathe("slipper", [(rx, ry, z, dx, 0) for rx, ry, z, dx in rows], [fluff, pink, INK()], segs=14, caps=(False, True), cap_mat=(0, 2),
          face_mat=lambda i, j: 1 if j <= 1 else 0, angle=70)
    bead("face", 0.075, (0.1, 0, 0.1), fluff, scale=(0.9, 1.05, 0.9), segs=10, rings=7)
    dot_eyes("eye", 0.16, 0.128, 0.038, 0.018)
    pebble("noseDot", 0.018, (0.175, 0, 0.1), pink, sub=1)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"ear{side}", 0.05, (0.06, s * 0.04, 0.25), fluff, scale=(0.45, 0.75, 1.8), rot=(-s * 0.25, -0.2, 0), segs=8, rings=6)
        bead(f"earIn{side}", 0.034, (0.078, s * 0.042, 0.245), pink, scale=(0.3, 0.6, 1.7), rot=(-s * 0.25, -0.2, 0), segs=8, rings=6)
        for k in (1, -1):
            sweep(f"whiskerStripe{side}{k}", [(0.172, s * 0.025, 0.095), (0.175, s * 0.08, 0.095 + 0.015 * k)], 0.005, INK(), ring=4)
    bead("tail", 0.045, (-0.16, 0, 0.1), mat("pom", "#ffffff", 0.9), segs=8, rings=6)


@model
def gear_dash():
    """ONE rainbow-striped speed sneaker (origin at the sole bottom, centered, toe +X) with a
    glowing sole and a lightning bolt on each side."""
    sole = mat("dashSole", "#ffffff", 0.45, glow=0.2)
    sneaker("", mat("upper", "#ff4d4d", 0.45), sole, toe=sole, rainbow=rainbow_mats("dash", rough=0.45), lace=WHITE())
    bolt = mat("bolt", "#ffe23a", 0.3, glow=1.2)
    pts = [(-0.06, 0.26), (0.08, 0.26), (0.02, 0.06), (0.10, 0.06), (-0.06, -0.29), (-0.01, -0.03), (-0.09, -0.03)]
    for s, side in ((1, "L"), (-1, "R")):
        slab(f"boltStripe{side}", [(a * 0.16, b * 0.16) for a, b in pts], 0.015, bolt, origin=(-0.02, s * 0.081, 0.085),
             u=(0, 0, 1), v=(-1, 0, 0), bevel=0.004, segs=1)
    ring_torus("dashGlowStripe", 0.158, 0.012, mat("dashRing", "#ffe23a", 0.3, glow=1.5), nu=20, nv=5, loc=(0.012, 0, 0.012), Ry=0.086)


@model
def gear_shoes():
    """ONE glittery 'invisible' high-top (origin at the sole bottom, centered, toe +X): see-through
    light blue (alpha 0.6) with opaque white laces, a glowing rim and sparkles."""
    ghost = mat("ghost", "#bfe8ff", 0.2, glow=0.3, alpha=0.6)
    ghost2 = mat("ghostSole", "#e8f7ff", 0.2, glow=0.3, alpha=0.6)
    sneaker("", ghost, ghost2, toe=ghost2, high=True, lining=mat("ghostIn", "#8fcfff", 0.3, alpha=0.6))
    ring_torus("rimGlowStripe", 0.158, 0.009, mat("rim", "#ffffff", 0.3, glow=1.2), nu=20, nv=4, loc=(0.012, 0, 0.05), Ry=0.086)
    ring_torus("collarGlowStripe", 0.07, 0.009, mat("rim", "#ffffff", 0.3, glow=1.2), nu=14, nv=4, loc=(-0.058, 0, 0.268), Ry=0.064)
    sp = [mat("glitterW", "#ffffff", 0.2, glow=2.0), mat("glitterP", "#ffb3f0", 0.2, glow=2.0), mat("glitterC", "#8ff3ff", 0.2, glow=2.0)]
    rnd = random.Random(4)
    for k in range(10):
        a = rnd.uniform(0, TAU)
        z = rnd.uniform(0.07, 0.25)
        cx = -0.055 if z > 0.15 else -0.01
        rx = 0.075 if z > 0.15 else 0.14
        ry = 0.068 if z > 0.15 else 0.078
        sparkle(f"shine{k}", 0.022, (cx + math.cos(a) * rx, math.sin(a) * ry, z), sp[k % 3], u=(-math.sin(a), math.cos(a), 0), depth=0.012)


# =============================================================================================
# Power costumes (hero space)
# =============================================================================================

def torso_shell(name, mats, z0, z1, rows, margin=0.035, segs=16, face_mat=None, extra=None, rfn=None, flare=0.0):
    """A garment hugging the torso capsule from z0 (bottom) to z1 (top)."""
    prof = []
    for j in range(rows + 1):
        z = z0 + (z1 - z0) * j / rows
        zz = max(z, 0.6)
        rx, ry = torso_r(zz, margin + (extra(j) if extra else 0.0))
        fl = max(0.0, 0.6 - z) * flare
        prof.append((rx + fl, ry + fl, z))
    return lathe(name, prof, mats, segs=segs, face_mat=face_mat, rfn=rfn, angle=70)


def on_sphere(c, r, az, el):
    return (c[0] + r * math.cos(el) * math.cos(az), c[1] + r * math.cos(el) * math.sin(az), c[2] + r * math.sin(el))


def sphere_patch(name, m, c, r, az0, az1, el0, el1, nu=10, nv=3, thick=0.02):
    def fn(i, j):
        return on_sphere(c, r, az0 + (az1 - az0) * i / nu, el0 + (el1 - el0) * j / nv)
    return surf(name, fn, nu, nv, m, cyclic=False, solid=thick, angle=70)


def ribbon_tails(prefix, start, m, direction=(-1, 0, 0), spread=0.12, length=0.35, droop=0.3):
    out = []
    d = Vector(direction).normalized()
    for k, s in enumerate((1, -1)):
        p0 = Vector(start)
        side = Vector((0, 0, 1)).cross(d).normalized() * s * spread
        ctrl = [p0, p0 + d * length * 0.4 + side * 0.4 + Vector((0, 0, -droop * 0.3)),
                p0 + d * length * 0.8 + side + Vector((0, 0, -droop * 0.7)), p0 + d * length + side * 1.2 + Vector((0, 0, -droop))]
        out.append(sweep(f"{prefix}Tail{k}", curve_pts([tuple(v) for v in ctrl], 7), lambda t: 0.035 * (1 - 0.4 * t), m, ring=6,
                         sx=0.45, sy=1.6, normal0=tuple(d)))
    return out


@model
def power_ninja():
    """Ninja wrap. FULL head hood (group `hood`, pivot at the head center (0, 0, 1.5)): navy
    sphere r=0.62 with a peach eye band, big friendly eyes, a red headband and tails tied at the
    back. Plus a red belt with a front knot."""
    navy = mat("hood", "#2e3354", 0.6)
    peach = mat("eyeBand", "#ffd9b8", 0.7)
    red = mat("headband", "#ff3b5c", 0.45)
    parts = [bead("hoodShell", 0.62, HEAD, navy, segs=20, rings=14)]
    parts.append(sphere_patch("eyeBand", peach, HEAD, 0.625, -0.95, 0.95, -0.06, 0.28, nu=12, nv=3))
    for s, side in ((1, "L"), (-1, "R")):
        p = on_sphere(HEAD, 0.635, s * 0.3, 0.11)
        parts.append(bead(f"eye{side}", 0.07, p, INK(), scale=(0.35, 0.75, 1.1), rot=(0, 0, s * 0.3), segs=8, rings=6))
        q = on_sphere(HEAD, 0.66, s * 0.3 + 0.05, 0.14)
        parts.append(pebble(f"eyeShine{side}", 0.022, q, WHITE(), sub=1))
        b0, b1 = on_sphere(HEAD, 0.64, s * 0.14, 0.235), on_sphere(HEAD, 0.64, s * 0.46, 0.26)
        parts.append(sweep(f"brow{side}", [b0, b1], 0.018, navy, ring=5))
    zb = 1.82
    Rb = math.sqrt(0.62 ** 2 - (zb - 1.5) ** 2) + 0.01
    parts.append(ring_torus("headband", Rb, 0.05, red, nu=18, nv=6, loc=(0, 0, zb)))
    parts.append(bead("knot", 0.075, (-Rb - 0.02, 0, zb), red, segs=8, rings=6))
    parts += ribbon_tails("band", (-Rb - 0.05, 0, zb), red, spread=0.1, length=0.42, droop=0.32)
    parts.append(slab("plate", ellipse_pts(0, 0, 0.1, 0.06, 10), 0.03, mat("plate", "#c9d1dd", 0.3), origin=(Rb + 0.03, 0, zb),
                      u=(0, 1, 0), v=(0, 0, 1), bevel=0.01, segs=1))
    group("hood", parts, loc=HEAD)
    zb = 0.62
    rx, ry = torso_r(zb, 0.02)
    ring_torus("belt", rx, 0.045, red, nu=16, nv=6, loc=(0, 0, zb), Ry=ry)
    bead("beltKnot", 0.06, (rx + 0.03, 0, zb), red, segs=8, rings=6)
    for k, s in enumerate((1, -1)):
        sweep(f"beltTail{k}", curve_pts([(rx + 0.04, 0, zb - 0.02), (rx + 0.07, s * 0.05, zb - 0.12), (rx + 0.06, s * 0.08, zb - 0.24)], 6),
              lambda t: 0.03 * (1 - 0.3 * t), red, ring=6, sx=0.5, sy=1.4, normal0=(1, 0, 0))


@model
def power_mech():
    """Robot mech suit: chunky orange chest armor with a glowing core, blue shoulder pads, hip
    ring, and a FULL helmet (group `helmet`, pivot at the head center) with a glowing visor
    stripe, robot eyes, ear discs and an antenna."""
    orange = mat("armor", "#ff9f1c", 0.4)
    blue = mat("armorBlue", "#3d8bff", 0.4)
    grey = mat("armorGrey", "#8a93a6", 0.45)
    white = mat("helmet", "#eef2f8", 0.35)
    cyan = mat("visor", "#3ee0e8", 0.2, glow=1.8)
    rbox("chest", (0.68, 0.76, 0.56), (0.0, 0, 0.93), orange, bevel=0.12, segs=2)
    torso_shell("hips", grey, 0.47, 0.66, 2, margin=0.045, segs=14)
    lathe("core", [(0, 0.03), (0.1, 0.03), (0.11, 0.0), (0, 0.0)], grey, segs=14, loc=(0.335, 0.0, 0.8), rot=(0, PI / 2, 0))
    lathe("coreLight", [(0, 0.05), (0.075, 0.035), (0.075, 0.0)], cyan, segs=14, loc=(0.335, 0.0, 0.8), rot=(0, PI / 2, 0))
    for k, y in enumerate((-0.2, 0.2)):
        rbox(f"ventStripe{k}", (0.03, 0.05, 0.12), (0.34, y, 0.78), mat("vent", "#2b2f4a", 0.6), bevel=0.01, segs=1)
    for s, side in ((1, "L"), (-1, "R")):
        lathe(f"pad{side}", [(0, 0.17), (0.09, 0.15), (0.15, 0.09), (0.18, 0.0), (0.19, -0.02), (0, -0.02)], [blue, mat("padRim", "#ffdf3d", 0.4)],
              segs=14, loc=(0, s * 0.55, 1.0), rot=(-s * 0.7, 0, 0), face_mat=lambda i, j: 1 if j >= 3 else 0, angle=50)
    prof = [(0, 0.88), (0.32, 0.89), (0.52, 0.98), (0.62, 1.12), (0.655, 1.3), (0.665, 1.5), (0.655, 1.7), (0.62, 1.87), (0.52, 2.0),
            (0.32, 2.09), (0, 2.11)]
    parts = [lathe("helmetShell", prof, [white, orange], segs=16, face_mat=lambda i, j: 1 if j >= 8 else 0, angle=40)]
    parts.append(sphere_patch("visor", cyan, HEAD, 0.675, -1.0, 1.0, -0.02, 0.2, nu=12, nv=2, thick=0.03))
    for s, side in ((1, "L"), (-1, "R")):
        parts.append(bead(f"eye{side}", 0.06, on_sphere(HEAD, 0.69, s * 0.28, 0.09), mat("robotEye", "#ffffff", 0.2, glow=2.0),
                          scale=(0.4, 0.8, 1.0), rot=(0, 0, s * 0.28), segs=8, rings=6))
        parts.append(lathe(f"ear{side}", [(0, 0.06), (0.1, 0.06), (0.13, 0.03), (0.13, 0.0), (0, 0.0)], [grey], segs=14,
                           loc=(0, s * 0.64, 1.5), rot=(-s * PI / 2, 0, 0)))
        parts.append(pebble(f"earBolt{side}", 0.045, (0, s * 0.71, 1.5), orange, sub=2))
    parts.append(sweep("antenna", [(0, 0, 2.1), (-0.03, 0, 2.3)], 0.018, grey, ring=6))
    parts.append(pebble("antennaTip", 0.05, (-0.035, 0, 2.33), mat("antennaGlow", "#ff4d4d", 0.3, glow=2.0), sub=2))
    group("helmet", parts, loc=HEAD)


@model
def power_wizard():
    """Wizard: tall floppy starry hat on top of the head (brim at z~1.96), a starry cape (group
    `cape`, pivot at the shoulders), and a star wand in the right hand (group `wand`, pivot at the
    right hand (0, -0.36, 0.61), pointing +X)."""
    hatm = mat("hat", "#5b46e6", 0.5)
    gold = mat("hatBand", "#ffd23f", 0.35, glow=0.4)
    starm = mat("hatStar", "#ffdf3d", 0.3, glow=0.8)
    ring_torus("brim", 0.36, 0.17, hatm, nu=20, nv=6, loc=(0, 0, 1.97), rz=0.035)
    rows = []
    for j in range(11):
        t = j / 10
        rows.append((0.27 * (1 - t) ** 1.05 + 0.004, 0.27 * (1 - t) ** 1.05 + 0.004, 1.97 + 0.86 * t - 0.25 * max(0, t - 0.6) ** 2,
                     -0.34 * t ** 2.4, 0))
    lathe("cone", rows, hatm, segs=14, angle=60)
    ring_torus("band", 0.255, 0.03, gold, nu=16, nv=5, loc=(0, 0, 2.02))

    def cone_pt(t, a, out=0.012):
        z = 1.97 + 0.86 * t - 0.25 * max(0, t - 0.6) ** 2
        r = 0.27 * (1 - t) ** 1.05 + out
        return Vector((-0.34 * t ** 2.4 + r * math.cos(a), r * math.sin(a), z)), Vector((math.cos(a), math.sin(a), 0.32)).normalized()
    for k, (t, a, sz) in enumerate(((0.22, 0.1, 0.06), (0.42, -0.9, 0.05), (0.3, 1.2, 0.045), (0.58, 0.6, 0.04), (0.2, 2.6, 0.05), (0.35, -2.3, 0.05))):
        p, n = cone_pt(t, a)
        u = Vector((-math.sin(a), math.cos(a), 0))
        v = n.cross(u).normalized()
        slab(f"starDot{k}", star_pts(5, sz, sz * 0.45), 0.02, starm, origin=tuple(p), u=tuple(u), v=tuple(-v))
    cape = mat("cape", "#4f3fd6", 0.55)
    sheet, pt = cape_sheet("capeSheet", cape, bot_z=0.4, hem=lambda u: 0.03 * math.sin(u * PI * 5))
    parts = [sheet, sweep("collar", [pt(i, 0) for i in range(13)], 0.03, gold, ring=6)]
    for k, (i, j, sz) in enumerate(((6, 3, 0.07), (3, 5, 0.05), (9, 6, 0.055), (5, 7, 0.045), (8, 2, 0.04))):
        p = Vector(pt(i, j))
        n = Vector((p.x, p.y, 0)).normalized()
        parts.append(slab(f"capeStarDot{k}", star_pts(5, sz, sz * 0.45), 0.02, starm, origin=tuple(p + n * 0.02),
                          u=tuple(Vector((0, 0, 1)).cross(n).normalized()), v=(0, 0, 1)))
    group("cape", parts, loc=(-0.08, 0, 1.18))
    h = Vector(HAND_R)
    wand = [sweep("wandStick", [tuple(h + Vector((-0.08, 0, -0.03))), tuple(h + Vector((0.3, 0, 0.12)))], 0.022,
                  [mat("wandStick", "#3a2f5c", 0.5)], ring=6),
            sweep("wandTip", [tuple(h + Vector((0.3, 0, 0.12))), tuple(h + Vector((0.36, 0, 0.144)))], 0.022, WHITE(), ring=6),
            slab("wandStar", star_pts(5, 0.085, 0.038), 0.035, mat("wandStar", "#ffdf3d", 0.3, glow=1.5),
                 origin=tuple(h + Vector((0.4, 0, 0.16))), u=(0, 1, 0), v=(0, 0, 1), bevel=0.01, segs=1)]
    for k, d in enumerate(((0.47, 0.09, 0.26), (0.5, -0.1, 0.1))):
        wand.append(sparkle(f"wandShine{k}", 0.035, tuple(h + Vector(d)), mat("sparkle", "#ffffff", 0.3, glow=2.0)))
    group("wand", wand, loc=HAND_R)


@model
def power_dragon():
    """Little dragon: a green cap with eyes, two horns and spikes on top of the head (above
    z~1.93, never over the face), small wings `wingL` / `wingR` (pivot (-0.3, +-0.07, 1.0)) and a
    tail with spikes (group `tail`, pivot at the lower back (-0.25, 0, 0.6))."""
    green = mat("dragon", "#4cc864", 0.5)
    dark = mat("dragonDark", "#2f9e4f", 0.5)
    cream = mat("horn", "#fff1c9", 0.5)
    orange = mat("spike", "#ff9f1c", 0.45)
    lathe("cap", [(0.27, 1.93), (0.27, 1.99), (0.24, 2.07), (0.17, 2.14), (0.08, 2.18), (0, 2.19)], green, segs=16)
    bead("snout", 0.13, (0.2, 0, 2.0), green, scale=(1.0, 1.1, 0.6), segs=10, rings=7)
    for s, side in ((1, "L"), (-1, "R")):
        pebble(f"nostrilDot{side}", 0.015, (0.32, s * 0.05, 2.03), dark, sub=1)
        bead(f"eyeWhite{side}", 0.055, (0.15, s * 0.1, 2.12), WHITE(), segs=8, rings=6)
        pebble(f"eyePupil{side}", 0.03, (0.19, s * 0.105, 2.125), INK(), sub=1)
        sweep(f"horn{side}", curve_pts([(-0.02, s * 0.15, 2.1), (-0.08, s * 0.21, 2.28), (-0.2, s * 0.26, 2.4)], 7),
              lambda t: 0.055 * (1 - t) + 0.006, cream, ring=8)
    for k, (x, z, a) in enumerate(((-0.06, 2.17, -0.4), (-0.17, 2.12, -0.8), (-0.25, 2.01, -1.2))):
        cone(f"capSpike{k}", 0.045, 0.1, (x, 0, z + 0.03), orange, rot=(0, a, 0), verts=8)
    memb = mat("membrane", "#a8f0a0", 0.55)
    K = 0.95
    wrist, tips = (0.3 * K, 0.34 * K), [(0.6 * K, 0.24 * K), (0.52 * K, 0.02 * K), (0.34 * K, -0.12 * K)]
    pts = [(0.0, 0.06), (0.14 * K, 0.24 * K), wrist] + tips + [(0.02, -0.08)]
    for side in ("L", "R"):
        o, u, v = wing_plane(side)
        W = lambda a, b: tuple(o + u * a + v * b)  # noqa: E731
        parts = [wing_slab(f"membrane{side}", pts, 0.03, memb, side)]
        parts.append(sweep(f"arm{side}", [W(0.0, 0.04), W(0.14 * K, 0.25 * K), W(*wrist)], 0.024, dark, ring=6))
        for k, t in enumerate(tips):
            parts.append(sweep(f"finger{side}{k}", [W(*wrist), W(*t)], lambda q: 0.02 * (1 - q) + 0.008, dark, ring=5))
        wing_group(side, parts)
    ctrl = [(-0.24, 0, 0.62), (-0.42, 0, 0.45), (-0.62, 0.02, 0.26), (-0.85, 0.08, 0.16), (-1.05, 0.16, 0.2), (-1.18, 0.22, 0.3)]
    path = curve_pts(ctrl, 14)
    tparts = [sweep("tailBody", path, lambda t: 0.12 * (1 - t) + 0.025, green, ring=10)]
    for k in range(5):
        t = 0.1 + 0.17 * k
        idx = int(t * 13)
        p = Vector(path[idx])
        r = 0.12 * (1 - t) + 0.025
        tparts.append(cone(f"tailSpike{k}", 0.05 * (1 - 0.5 * t), 0.12 * (1 - 0.4 * t), (p.x, p.y, p.z + r + 0.03), orange,
                           rot=(0, -0.5, 0), verts=8))
    end = Vector(path[-1])
    d = (end - Vector(path[-2])).normalized()
    tip = [(0.0, 0.0), (0.08, 0.1), (0.2, 0.0), (0.08, -0.1)]
    tparts.append(slab("tailTip", tip, 0.04, orange, origin=tuple(end - d * 0.02), u=tuple(d), v=(0, 0, 1), bevel=0.015, segs=1))
    group("tail", tparts, loc=(-0.25, 0, 0.6))


@model
def power_pirate():
    """Pirate: navy tricorn hat on top of the head (z 1.93..2.3) with gold trim, an open red coat
    over the torso with gold buttons, gold epaulettes, and a parrot perched on the left
    epaulette, just outside the head drawing's outline (group `parrot`, pivot at its feet
    (-0.03, 0.47, 1.16))."""
    navy = mat("hat", "#3b3563", 0.5)
    gold = mat("gold", "#ffc72c", 0.35, glow=0.3)
    red = mat("coat", "#e8453c", 0.55)
    lathe("crown", [(0.25, 1.92), (0.26, 2.05), (0.24, 2.16), (0.17, 2.23), (0, 2.26)], navy, segs=14)

    def brim(i, j):
        a = i / 20 * TAU
        R0 = 0.24
        R1 = 0.46 + 0.1 * math.cos(3 * a)
        f = j / 2
        r = R0 + (R1 - R0) * f
        lift = f ** 1.6 * (0.1 + 0.12 * (1 - math.cos(3 * a)) / 2)
        return (r * math.cos(a), r * math.sin(a), 1.95 + lift)
    surf("brim", brim, 20, 2, navy, solid=0.03, angle=70)
    sweep("brimStripe", [brim(i, 2) for i in range(20)], 0.02, gold, ring=4, closed=True, normal0=(0, 0, 1))
    slab("badgeDot", star_pts(5, 0.07, 0.032), 0.02, gold, origin=(0.262, 0, 2.08), u=(0, 1, 0), v=(0, 0, 1))
    th0 = math.radians(32)

    def coat(i, j):
        th = th0 + (TAU - 2 * th0) * i / 12
        z = 1.2 - 0.88 * j / 6
        rx, ry = torso_r(max(z, 0.66), 0.045)
        fl = max(0.0, 0.66 - z) * 0.45
        return ((rx + fl) * math.cos(th), (ry + fl) * math.sin(th), z)
    surf("coat", coat, 12, 6, red, cyclic=False, solid=0.028, angle=70)
    for s in (1, -1):
        sweep(f"lapelStripe{s}", [coat(0 if s > 0 else 12, j) for j in range(7)], 0.018, gold, ring=4)
        for k, z in enumerate((1.0, 0.86, 0.72)):
            rx, ry = torso_r(z, 0.07)
            pebble(f"buttonDot{s}{k}", 0.026, (rx * math.cos(th0 + 0.12), s * ry * math.sin(th0 + 0.12), z), gold, sub=1)
        bead(f"epaulette{s}", 0.1, (-0.02, s * 0.36, 1.13), gold, scale=(1.1, 1.5, 0.35), segs=8, rings=6)
    rx, ry = torso_r(0.66, 0.07)
    ring_torus("belt", rx, 0.035, mat("belt", "#5b3a26", 0.6), nu=16, nv=4, loc=(0, 0, 0.66), Ry=ry)
    rbox("buckle", (0.03, 0.1, 0.08), (rx + 0.03, 0, 0.66), gold, bevel=0.012, segs=1)
    base = Vector((-0.03, 0.47, 1.16))
    pg = mat("parrot", "#3ccf5a", 0.45)
    K = 1.3
    P = lambda x, y, z: tuple(base + Vector((x, y, z)) * 1 + Vector((x, y, z)) * (K - 1))  # noqa: E731
    parts = [bead("parrotBody", 0.075 * K, P(0, 0, 0.11), pg, scale=(0.95, 0.85, 1.35), rot=(0, 0.2, 0), segs=8, rings=6),
             bead("parrotHead", 0.06 * K, P(0.035, 0, 0.23), pg, segs=8, rings=6),
             sweep("parrotBeak", curve_pts([P(0.08, 0, 0.245), P(0.12, 0, 0.225), P(0.125, 0, 0.19)], 5), lambda t: 0.034 * (1 - t) + 0.008,
                   mat("parrotBeak", "#ffc72c", 0.4), ring=6)]
    for s, side in ((1, "L"), (-1, "R")):
        parts.append(pebble(f"parrotPupil{side}", 0.017, P(0.07, s * 0.037, 0.25), INK(), sub=1))
        parts.append(bead(f"parrotWing{side}", 0.05 * K, P(-0.015, s * 0.06, 0.1), mat("parrotWing", "#3d8bff", 0.45), scale=(1.3, 0.45, 1.2),
                          rot=(0, 0.4, 0), segs=8, rings=6))
        parts.append(pebble(f"parrotFoot{side}", 0.022, P(0.01, s * 0.03, 0.01), mat("parrotFoot", "#ff9f1c", 0.5), sub=1))
    for k, (c, dy) in enumerate((("#3d8bff", 0.02), ("#ff4d4d", -0.02))):
        parts.append(sweep(f"parrotTail{k}", [P(-0.05, dy, 0.03), P(-0.12, dy * 2, -0.08), P(-0.16, dy * 2.5, -0.14)],
                           lambda t: 0.028 * (1 - t) + 0.01, mat(f"parrotTail{k}", c, 0.45), ring=4, sx=0.5, sy=1.4, normal0=(0, 1, 0)))
    group("parrot", parts, loc=tuple(base))


def donut(prefix, frost_color, sprinkle_seed):
    dough = mat("dough", "#e3a35f", 0.7)
    frost = mat(f"frost{prefix}", frost_color, 0.35)
    parts = [ring_torus(f"{prefix}Dough", 0.1, 0.055, dough, nu=14, nv=8)]
    R, r = 0.1, 0.059

    def fn(i, j):
        a = i / 14 * TAU
        drip = 0.25 * max(0, math.sin(3 * a + 1)) ** 2
        b = -0.35 - drip + (PI + 0.7 + 2 * drip) * j / 4
        return ((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))
    parts.append(surf(f"{prefix}Frosting", fn, 14, 4, frost, angle=80))
    rnd = random.Random(sprinkle_seed)
    cols = [mat(f"sprinkle{i}", c, 0.4) for i, c in enumerate(("#ffffff", "#ffdf3d", "#3d8bff", "#4cd964", "#ff4d4d"))]
    for k in range(8):
        a = rnd.uniform(0, TAU)
        b = rnd.uniform(0.9, 2.2)
        p = ((R + 0.064 * math.cos(b)) * math.cos(a), (R + 0.064 * math.cos(b)) * math.sin(a), 0.064 * math.sin(b))
        parts.append(rbox(f"{prefix}SprinkleDot{k}", (0.03, 0.01, 0.01), p, cols[k % 5], bevel=0, rot=(0, 0, rnd.uniform(0, 3))))
    return parts


@model
def power_donut():
    """Three frosted donuts orbiting at waist height (group `ring`, pivot (0, 0, 0.8); spin it
    about Z). Each donut is an empty `donut0..2` tilted so its frosting faces outward."""
    frosts = ("#ff7cc8", "#8fd3ff", "#ffe066")
    holders = []
    for k in range(3):
        parts = donut(f"d{k}", frosts[k], 10 + k)
        e = bpy.data.objects.new(f"donut{k}", None)
        bpy.context.collection.objects.link(e)
        a = k / 3 * TAU
        e.location = (math.cos(a) * 0.62, math.sin(a) * 0.62, 0.8)
        e.rotation_euler = (0, 0, 0)
        e.rotation_mode = "XYZ"
        # frosting (+Z) tilted toward the outside and up
        d = Vector((math.cos(a), math.sin(a), 1.1)).normalized()
        e.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        e.scale = (1.3, 1.3, 1.3)
        for o in parts:
            o.parent = e
        holders.append(e)
    group("ring", holders, loc=(0, 0, 0.8))


@model
def power_super():
    """Superhero: a red cape with a gold collar and hem (group `cape`, pivot at the shoulders
    (-0.08, 0, 1.18)) and a yellow shield emblem with a red star on the chest."""
    red = mat("cape", "#ff3b3b", 0.55)
    gold = mat("gold", "#ffd23f", 0.4, glow=0.3)
    sheet, pt = cape_sheet("capeSheet", red, bot_z=0.36, hem=lambda u: 0.03 * math.sin(u * PI * 6), nu=12, nv=8)
    parts = [sheet, sweep("collar", [pt(i, 0) for i in range(13)], 0.034, gold, ring=6),
             sweep("hemStripe", [pt(i, 8) for i in range(13)], 0.02, gold, ring=5)]
    group("cape", parts, loc=(-0.08, 0, 1.18))
    shield = [(-0.15, 0.11), (0.15, 0.11), (0.155, 0.0), (0.0, -0.17), (-0.155, 0.0)]
    slab("emblem", shield, 0.035, gold, origin=(0.275, 0, 0.95), u=(0, 1, 0), v=(0, 0, 1), bevel=0.015, segs=2)
    slab("emblemStar", star_pts(5, 0.085, 0.038, cy=0.0), 0.05, mat("emblemStar", "#ff3b3b", 0.45), origin=(0.28, 0, 0.955),
         u=(0, 1, 0), v=(0, 0, 1), bevel=0.008, segs=1)


def big_fist(prefix, hand, side, color):
    s = 1 if side == "L" else -1
    h = Vector(hand)
    skin = mat(f"{prefix}Skin", color, 0.5)
    dark = mat(f"{prefix}Dark", "#2f9e4f", 0.55)
    P = lambda x, y, z: tuple(h + Vector((x, y * s, z)))  # noqa: E731
    parts = [bead(f"{prefix}{side}Palm", 0.2, P(0.03, 0.0, -0.06), skin, scale=(1.05, 0.9, 1.0), segs=12, rings=9)]
    for k in range(4):
        parts.append(bead(f"{prefix}{side}Knuckle{k}", 0.07, P(0.19, -0.11 + 0.075 * k, 0.0 - 0.01 * abs(k - 1.5)), skin, segs=8, rings=6))
    parts.append(bead(f"{prefix}{side}Thumb", 0.075, P(0.13, -0.15, -0.1), skin, scale=(1.3, 0.9, 0.9), rot=(0, 0, -s * 0.5), segs=8, rings=6))
    parts.append(ring_torus(f"{prefix}{side}Cuff", 0.12, 0.045, dark, nu=16, nv=6, loc=P(0.0, 0.0, 0.13)))
    return parts


@model
def power_smash():
    """Giant green fists on both hands: groups `fistL` / `fistR`, pivots at the hands
    (0, +-0.36, 0.61); knuckles face +X."""
    for side, hand in (("L", HAND_L), ("R", HAND_R)):
        group(f"fist{side}", big_fist("fist", hand, side, "#5ad35a"), loc=hand)


@model
def power_disco():
    """A glowing gold disco crown on top of the head (z 1.93..2.45): five points tipped with
    mini mirror balls, colored gems, arches and a disco ball on top."""
    gold = mat("crown", "#ffc72c", 0.3, glow=0.5)

    def band(i, j):
        a = i / 30 * TAU
        r = 0.27 + 0.02 * j
        z = [1.93, 2.03, 2.12 + 0.14 * max(0.0, math.cos(5 * a)) ** 3][j]
        return (r * math.cos(a), r * math.sin(a), z)
    surf("crownBand", band, 30, 2, gold, solid=0.035, angle=60)
    tiles = [mat("mirror", "#dfe5ef", 0.2), mat("mirror2", "#aab5c8", 0.25), mat("glintPink", "#ff6fd8", 0.2, glow=1.5),
             mat("glintCyan", "#3ee0e8", 0.2, glow=1.5)]
    rnd = random.Random(2)

    def disco_ball(name, r, loc, segs=8, rings=6):
        o = bead(name, r, loc, tiles[0], segs=segs, rings=rings, angle=5)
        for m in tiles[1:]:
            o.data.materials.append(m)
        for p in o.data.polygons:
            q = rnd.random()
            p.material_index = 2 + rnd.randrange(2) if q < 0.2 else (1 if q < 0.55 else 0)
        return o
    for k in range(5):
        a = k / 5 * TAU
        disco_ball(f"miniBall{k}", 0.045, (0.31 * math.cos(a), 0.31 * math.sin(a), 2.3))
        a2 = a + TAU / 10
        pebble(f"gem{k}", 0.035, (0.3 * math.cos(a2), 0.3 * math.sin(a2), 2.03), mat(f"gem{k}", RAINBOW[(k * 2) % 6], 0.2, glow=1.2),
               scale=(1, 1, 1.3), sub=1)
    for k in range(2):
        a = k * PI / 2
        pts = [(0.29 * math.cos(t) * math.cos(a), 0.29 * math.cos(t) * math.sin(a), 2.08 + 0.26 * math.sin(t)) for t in [PI * q / 10 for q in range(11)]]
        sweep(f"arch{k}", pts, 0.022, gold, ring=6)
    disco_ball("discoBall", 0.1, (0, 0, 2.42), segs=12, rings=8)
    sh = mat("shine", "#ffffff", 0.3, glow=2.0)
    sparkle("shineA", 0.07, (0.15, -0.3, 2.45), sh, u=(1, 0, 0))
    sparkle("shineB", 0.05, (-0.1, 0.32, 2.2), sh, u=(1, 0, 0))


@model
def power_flock():
    """Chicken suit: FULL chicken-head hood (group `hood`, pivot at the head center) with big
    eyes, beak, comb and wattle; a feathery tail fan at the back; and feather wing flaps on the
    arms (groups `wingL` / `wingR`, pivot at the shoulders (0, +-0.30, 1.07), hanging down)."""
    white = mat("feathers", "#ffffff", 0.6)
    cream = mat("feathersCream", "#fff1c9", 0.6)
    red = mat("comb", "#ff4d4d", 0.5)
    orange = mat("beak", "#ffa21c", 0.4)
    parts = [bead("hoodShell", 0.62, HEAD, white, segs=18, rings=12)]
    for s, side in ((1, "L"), (-1, "R")):
        parts.append(bead(f"eyeWhite{side}", 0.12, on_sphere(HEAD, 0.64, s * 0.32, 0.18), WHITE(), scale=(0.6, 1, 1.15), rot=(0, 0, s * 0.32),
                          segs=10, rings=7))
        parts.append(pebble(f"eyePupil{side}", 0.06, on_sphere(HEAD, 0.715, s * 0.3, 0.17), INK(), scale=(0.6, 1, 1.2), sub=1))
        parts.append(pebble(f"eyeShine{side}", 0.02, on_sphere(HEAD, 0.76, s * 0.28 + 0.05, 0.21), WHITE(), sub=1))
        parts.append(pebble(f"cheekSpot{side}", 0.07, on_sphere(HEAD, 0.6, s * 0.62, -0.1), mat("cheek", "#ffb3c7", 0.6), scale=(0.4, 1, 0.7),
                            rot=(0, 0, s * 0.62), sub=1))
    parts.append(lathe("beak", [(0.15, 0.1, 0.0), (0.12, 0.085, 0.09), (0.06, 0.05, 0.17), (0, 0, 0.21)], orange, segs=10,
                       loc=(0.56, 0, 1.44), rot=(0, PI / 2 + 0.1, 0)))
    parts.append(sweep("beakMouth", [on_sphere((0.0, 0, 1.44), 0.72, -0.12, -0.0), (0.74, 0, 1.43), on_sphere((0.0, 0, 1.44), 0.72, 0.12, 0.0)],
                       0.008, mat("beakLine", "#c96a10", 0.5), ring=4))
    comb = [(-0.2, 0), (-0.22, 0.1), (-0.14, 0.17), (-0.08, 0.12), (-0.02, 0.21), (0.05, 0.13), (0.12, 0.18), (0.18, 0.1), (0.17, 0)]
    parts.append(slab("comb", comb, 0.07, red, origin=(0.05, 0, 2.08), bevel=0.025, segs=1))
    parts.append(bead("wattle", 0.06, (0.62, 0, 1.28), red, scale=(0.8, 0.8, 1.4), segs=8, rings=6))
    group("hood", parts, loc=HEAD)
    fan = [(0.0, 0.0)] + scallops([(-0.38, 0.16), (-0.16, 0.5), (0.16, 0.5), (0.38, 0.16)], 5, 0.07, (0.0, 0.0), samples=4)
    tv = tuple(Vector((-0.8, 0, 1)).normalized())
    slab("tailFeathers", fan, 0.06, white, origin=(-0.32, 0, 0.62), u=(0, 1, 0), v=tv, bevel=0.02, segs=1)
    slab("tailFeathersIn", [(x * 0.6, y * 0.6) for x, y in fan], 0.08, cream, origin=(-0.33, 0, 0.62), u=(0, 1, 0), v=tv)
    flap = [(0.0, 0.05), (0.1, 0.05)] + scallops([(0.12, 0.0), (0.06, -0.3), (-0.08, -0.42), (-0.2, -0.3)], 4, 0.04, (-0.02, -0.12), samples=4) + [(-0.18, 0.0)]
    for s, side in ((1, "L"), (-1, "R")):
        sh = Vector((0, s * 0.30, 1.07))
        w = slab(f"flap{side}", flap, 0.04, white, origin=tuple(sh + Vector((-0.02, s * 0.1, 0))), u=(1, 0, 0), v=(0, 0, 1), bevel=0.015, segs=1)
        group(f"wing{side}", [w], loc=tuple(sh))


@model
def power_knight():
    """Knight: silver chest plate with gold trim and star, pauldrons, a FULL knight helmet
    (group `helmet`, pivot at the head center) with a visor slit, face ridge and a rainbow plume,
    and a striped toy lance with a round tip in the right hand (group `lance`, pivot at the
    right hand (0, -0.36, 0.61), pointing +X, ~1.7 m long)."""
    silver = mat("steel", "#cfd8e6", 0.3)
    gold = mat("trim", "#ffc72c", 0.35, glow=0.2)
    dark = mat("slit", "#23272e", 0.5)
    torso_shell("chestPlate", [silver, gold], 0.6, 1.2, 6, margin=0.04, segs=16, face_mat=lambda i, j: 1 if j in (0, 5) else 0)
    slab("chestStarDot", star_pts(5, 0.09, 0.04), 0.02, gold, origin=(0.315, 0, 0.93), u=(0, 1, 0), v=(0, 0, 1))
    for s, side in ((1, "L"), (-1, "R")):
        lathe(f"pauldron{side}", [(0, 0.15), (0.1, 0.13), (0.16, 0.07), (0.18, 0.0), (0.17, -0.03), (0, -0.03)], [silver, gold], segs=12,
              loc=(0, s * 0.36, 1.1), rot=(-s * 0.55, 0, 0), face_mat=lambda i, j: 1 if j == 3 else 0, angle=50)
    prof = [(0, 0.87), (0.33, 0.88), (0.53, 0.97), (0.63, 1.12), (0.66, 1.3), (0.665, 1.5), (0.655, 1.7), (0.6, 1.9), (0.48, 2.04),
            (0.28, 2.12), (0, 2.14)]
    shiny = mat("helmetSteel", "#e3ecf8", 0.25)
    parts = [lathe("helmetShell", prof, [shiny, gold], segs=18, angle=50, face_mat=lambda i, j: 1 if j == 1 else 0)]
    parts.append(sphere_patch("visorSlit", dark, HEAD, 0.664, -0.62, 0.62, 0.1, 0.17, nu=10, nv=1, thick=0.03))
    parts.append(sweep("faceRidge", [on_sphere(HEAD, 0.672, 0, e) for e in (-0.9, -0.5, -0.1, 0.3, 0.7, 1.05)], 0.028, gold, ring=6))
    for k, (az, el) in enumerate(((-0.35, -0.2), (-0.25, -0.3), (-0.45, -0.3), (0.35, -0.2), (0.25, -0.3), (0.45, -0.3))):
        parts.append(pebble(f"ventDot{k}", 0.018, on_sphere(HEAD, 0.66, az, el), dark, sub=1))
    parts.append(cyl("plumeHolder", 0.05, 0.08, (-0.02, 0, 2.15), gold, verts=10, bevel=0))
    for k, (c, dy) in enumerate((("#ff4d4d", 0.0), ("#ffdf3d", 0.07), ("#3d8bff", -0.07))):
        path = curve_pts([(-0.02, dy * 0.3, 2.17), (-0.1, dy, 2.42), (-0.35, dy * 1.3, 2.45), (-0.55, dy * 1.5, 2.25)], 9)
        parts.append(sweep(f"plume{k}", path, lambda t: 0.06 * math.sin(PI * (0.15 + 0.85 * t)) + 0.015, mat(f"plume{k}", c, 0.5), ring=8))
    group("helmet", parts, loc=HEAD)
    red = mat("lanceRed", "#ff4d4d", 0.45)
    white = mat("lanceWhite", "#ffffff", 0.5)
    wood = mat("grip", "#a8683a", 0.7)
    prof = [(0, -0.36), (0.035, -0.355), (0.035, -0.04), (0.15, -0.0), (0.13, 0.05), (0.075, 0.1)]
    for k in range(9):
        t = (k + 1) / 9
        prof.append((0.07 * (1 - t) + 0.028 * t, 0.1 + 1.12 * t))
    prof += [(0.05, 1.26), (0.055, 1.3), (0.04, 1.34), (0, 1.355)]
    L = lathe("lanceShaft", prof, [wood, gold, red, white], segs=12, loc=HAND_R, rot=(0, PI / 2, 0), angle=40,
              face_mat=lambda i, j: 0 if j < 2 else (1 if j < 5 else (1 if j >= 14 else 2 + ((i // 2 + j) % 2))))
    group("lance", [L], loc=HAND_R)


@model
def power_chef():
    """Chef: tall puffy white chef hat on top of the head (z 1.93..2.55), a white double-breasted
    chef's jacket wrapping the whole torso (reads from every side, unlike an apron) with two rows
    of buttons, a red neckerchief with a knot at the front, and a ladle in the right hand (group
    `ladle`, pivot at the right hand)."""
    white = mat("chefWhite", "#ffffff", 0.7)
    lathe("hatBand", [(0.25, 1.92), (0.26, 2.0), (0.27, 2.1), (0.265, 2.13)], white, segs=16, rfn=lambda j, a: 1 + 0.03 * math.cos(12 * a))
    for k in range(5):
        a = k / 5 * TAU
        bead(f"puff{k}", 0.17, (0.13 * math.cos(a), 0.13 * math.sin(a), 2.26), white, segs=9, rings=6)
    bead("puffTop", 0.2, (0, 0, 2.38), white, segs=12, rings=8)
    # The jacket, flaring a little at the hem, with a soft fold line down the front.
    torso_shell("jacket", white, 0.42, 1.2, 9, margin=0.045, segs=16, flare=0.12)
    rx, ry = torso_r(0.6, 0.05)
    ring_torus("jacketHem", rx + 0.02, 0.028, mat("jacketTrim", "#e9edf3", 0.7), nu=16, nv=4, loc=(0, 0, 0.44), Ry=ry + 0.02)
    button = mat("chefButton", "#2a2f36", 0.4)
    for k, z in enumerate((1.02, 0.86, 0.7)):
        rxz, _ = torso_r(z, 0.05)
        for s in (1, -1):
            pebble(f"button{k}{'L' if s > 0 else 'R'}", 0.026, (rxz + 0.005, s * 0.085, z), button, sub=1)
    # Red neckerchief around the collar, knotted at the front with two little tails.
    red = mat("neckerchief", "#ff3b3b", 0.6)
    rn, rny = torso_r(1.2, 0.07)
    ring_torus("neckerchief", rn, 0.055, red, nu=14, nv=5, loc=(0, 0, 1.21), Ry=rny)
    bead("kerchiefKnot", 0.06, (rn + 0.04, 0, 1.19), red, segs=8, rings=6)
    for s in (1, -1):
        sweep(f"kerchiefTail{'L' if s > 0 else 'R'}", curve_pts([(rn + 0.05, s * 0.02, 1.17), (rn + 0.08, s * 0.06, 1.09), (rn + 0.07, s * 0.08, 1.02)], 6),
              lambda t: 0.03 * (1 - 0.5 * t), red, ring=5)
    steel = mat("ladle", "#cfd8e6", 0.25)
    h = Vector(HAND_R)
    parts = [sweep("ladleHandle", curve_pts([tuple(h + Vector((-0.12, 0, 0.0))), tuple(h + Vector((0.1, 0, 0.04))),
                                             tuple(h + Vector((0.3, 0, 0.1)))], 6), 0.02, steel, ring=6)]
    parts.append(lathe("ladleBowl", [(0, -0.085), (0.05, -0.07), (0.08, -0.035), (0.09, 0.0), (0.078, 0.004), (0.068, -0.025), (0.045, -0.055), (0, -0.068)],
                       steel, segs=12, loc=tuple(h + Vector((0.37, 0, 0.12))), angle=50))
    parts.append(ring_torus("ladleHook", 0.03, 0.012, steel, nu=10, nv=4, loc=tuple(h + Vector((-0.14, 0, 0.01))), rot=(PI / 2, 0, 0)))
    group("ladle", parts, loc=HAND_R)


@model
def power_snow():
    """Cozy snow gear: a puffy quilted blue coat with white fur trim, pink earmuffs on the sides
    of the head (at y=+-0.53, z=1.55, joined by a band over the top), and a striped scarf."""
    blue = mat("coat", "#4fa3ff", 0.6)
    fur = mat("fur", "#ffffff", 0.9)
    torso_shell("coat", blue, 0.38, 1.16, 12, margin=0.05, segs=18, flare=0.25, extra=lambda j: 0.022 * (j % 2))
    rx, ry = torso_r(0.6, 0.06)
    ring_torus("hemFur", rx + 0.055, 0.05, fur, nu=18, nv=6, loc=(0, 0, 0.38), Ry=ry + 0.055)
    rx2, ry2 = torso_r(1.14, 0.05)
    rbox("zipStripe", (0.02, 0.025, 0.62), (0.325, 0, 0.8), mat("zip", "#ffdf3d", 0.4), bevel=0, segs=1)
    for k, z in enumerate((0.98, 0.8, 0.62)):
        pebble(f"toggleDot{k}", 0.025, (0.335, 0.05, z), mat("toggle", "#ffdf3d", 0.4), scale=(0.6, 1.6, 0.8), sub=1)
    pink = mat("muff", "#ff8cc6", 0.9)
    for s, side in ((1, "L"), (-1, "R")):
        bead(f"earmuff{side}", 0.12, (0, s * 0.53, 1.55), pink, scale=(0.95, 0.7, 1.0), segs=10, rings=8)
    arc = [(0, math.cos(a) * 0.53, 1.55 + math.sin(a) * 0.5) for a in [0.25 + (PI - 0.5) * q / 12 for q in range(13)]]
    sweep("earmuffBand", arc, 0.028, mat("muffBand", "#9b5de5", 0.5), ring=6)
    red = mat("scarf", "#ff4d4d", 0.7)
    wh = mat("scarfStripe", "#ffffff", 0.7)
    rx3, ry3 = torso_r(1.2, 0.07)
    ring_torus("scarf", rx3, 0.075, [red, wh], nu=16, nv=6, loc=(0, 0, 1.21), Ry=ry3, face_mat=lambda i, j: (i // 2) % 2)
    tail = curve_pts([(rx3 + 0.02, 0.1, 1.17), (rx3 + 0.08, 0.14, 1.0), (rx3 + 0.09, 0.17, 0.8)], 7)
    sweep("scarfTail", tail, 0.035, [red, wh], ring=6, sx=0.6, sy=2.2, seg_mat=lambda j: (j // 2) % 2, normal0=(1, 0, 0))


@model
def power_bee():
    """Bee suit: a yellow/dark striped vest over the torso, antennae on a band over the top of the
    head, and small see-through wings `wingL` / `wingR` (pivot (-0.3, +-0.07, 1.0))."""
    yel = mat("beeYellow", "#ffd23f", 0.5)
    dark = mat("beeDark", "#2b2b3a", 0.5)
    torso_shell("vest", [yel, dark], 0.46, 1.18, 8, margin=0.035, segs=16, face_mat=lambda i, j: (j // 2) % 2 if j < 7 else 0)
    arc = [(0, math.cos(a) * 0.38, 1.82 + math.sin(a) * 0.2) for a in [0.2 + (PI - 0.4) * q / 10 for q in range(11)]]
    sweep("antennaBand", arc, 0.028, dark, ring=6)
    for s, side in ((1, "L"), (-1, "R")):
        sweep(f"antenna{side}", curve_pts([(0, s * 0.14, 2.0), (0.06, s * 0.22, 2.22), (0.15, s * 0.3, 2.33)], 6), 0.02, dark, ring=6)
        bead(f"antennaTip{side}", 0.06, (0.16, s * 0.31, 2.35), yel, segs=8, rings=6)
    film = mat("beeWing", "#e4f6ff", 0.2, glow=0.4, alpha=0.6)
    rimm = mat("beeWingRim", "#ffffff", 0.3, glow=0.6)
    root = ((0.0, 0.025), (0.0, -0.025))
    upper = lobe(root, 0.24, 0.2, 0.26, 0.12, 40, n=14)
    lower = lobe(root, 0.17, -0.07, 0.16, 0.08, -25, n=10)
    for side in ("L", "R"):
        wing_group(side, [wing_slab(f"upperFilm{side}", upper, 0.016, film, side, bevel=0),
                          wing_slab(f"lowerFilm{side}", lower, 0.016, film, side, bevel=0),
                          rim(f"upperRim{side}", upper, side, 0.013, rimm), rim(f"lowerRim{side}", lower, side, 0.013, rimm)])


@model
def power_phoenix():
    """Phoenix: a glowing flame cloak from the shoulders (group `cloak`, pivot at the shoulders
    (-0.08, 0, 1.18)) with a pointy flame hem shading red -> orange -> yellow, and flame
    feathers rising from the shoulders."""
    fl = [mat("flameRed", "#ff3d2e", 0.4, glow=0.9), mat("flameOrange", "#ff8a1c", 0.4, glow=0.9), mat("flameYellow", "#ffd23f", 0.4, glow=0.9)]
    nu = 14
    sheet, pt = cape_sheet("cloakSheet", fl, bot_z=0.42, nu=nu, nv=8, span_bot=70, r_bot=0.5,
                           hem=lambda u: -0.2 if round(u * nu) % 2 == 0 else 0.06, face_mat=lambda i, j: 0 if j < 3 else (1 if j < 6 else 2))
    parts = [sheet, sweep("collar", [pt(i, 0) for i in range(nu + 1)], 0.035, fl[2], ring=6)]
    for k, i in enumerate((2, 4, 7, 10, 12)):
        p = Vector(pt(i, 0))
        out = Vector((p.x, p.y, 0)).normalized()
        h = 0.3 if k == 2 else 0.24
        ctrl = [p, p + out * 0.05 + Vector((0, 0, h * 0.5)), p + out * 0.1 + Vector((0, 0, h))]
        parts.append(sweep(f"flame{k}", curve_pts([tuple(c) for c in ctrl], 6), lambda t: 0.06 * (1 - t) + 0.004, fl[1 if k % 2 else 2], ring=6))
    group("cloak", parts, loc=(-0.08, 0, 1.18))


def glove(prefix, hand, side):
    s = 1 if side == "L" else -1
    h = Vector(hand)
    red = mat("glove", "#ff3b3b", 0.35)
    white = mat("gloveCuff", "#ffffff", 0.5)
    P = lambda x, y, z: tuple(h + Vector((x, y * s, z)))  # noqa: E731
    parts = [bead(f"{prefix}{side}Mitt", 0.16, P(0.05, 0, -0.05), red, scale=(1.25, 0.95, 1.1), segs=12, rings=9),
             bead(f"{prefix}{side}Thumb", 0.07, P(0.1, -0.12, 0.02), red, scale=(1.3, 0.9, 0.9), rot=(0, -0.3, -s * 0.4), segs=10, rings=7),
             lathe(f"{prefix}{side}Cuff", [(0, 0.04), (0.1, 0.04), (0.11, 0.08), (0.105, 0.19), (0.09, 0.21), (0, 0.21)], white, segs=14,
                   loc=P(0.0, 0.0, 0.02), angle=50)]
    for k in range(3):
        parts.append(sweep(f"{prefix}{side}LaceStripe{k}", [P(0.1, -0.035, 0.1 + 0.035 * k), P(0.112, 0.0, 0.11 + 0.035 * k), P(0.1, 0.035, 0.1 + 0.035 * k)],
                           0.009, red, ring=4))
    return parts


@model
def power_boxer():
    """Boxer: big red gloves (groups `gloveL` / `gloveR`, pivots at the hands (0, +-0.36, 0.61),
    punching side +X) and a red/white headband ring around the TOP of the head at z=1.88 (above
    the eyes, never over the face) with tails tied at the back."""
    for side, hand in (("L", HAND_L), ("R", HAND_R)):
        group(f"glove{side}", glove("glove", hand, side), loc=hand)
    red = mat("headband", "#ff3b3b", 0.45)
    wh = mat("headbandStripe", "#ffffff", 0.5)
    ring_torus("headband", 0.37, 0.05, [red, wh], nu=22, nv=6, loc=(0, 0, 1.88), Ry=0.39, rz=0.06, face_mat=lambda i, j: 1 if j in (0,) else 0)
    bead("knot", 0.07, (-0.4, 0, 1.88), red, segs=8, rings=6)
    ribbon_tails("band", (-0.43, 0, 1.88), red, spread=0.1, length=0.36, droop=0.3)


# =============================================================================================
# Pack 2: five new toys and five new power suits
# =============================================================================================

@model
def weapon_frisbee():
    """A rainbow flying disc, lying flat (spins about the vertical axis)."""
    white = mat("disc", "#ffffff", 0.4)
    lathe("disc", [(0, 0.028), (0.12, 0.03), (0.2, 0.022), (0.235, 0.004), (0.232, -0.018), (0.21, -0.022), (0.2, -0.008), (0, -0.004)],
          white, segs=18, angle=50)
    for k, c in enumerate(RAINBOW[::2]):
        ring_torus(f"band{k}", 0.19 - k * 0.055, 0.016, mat(f"band{k}", c, 0.4, glow=0.15), nu=14, nv=3, loc=(0, 0, 0.03), rz=0.006)


@model
def weapon_waterballoon():
    """A wobbly blue water balloon, knot trailing behind (-X)."""
    blue = mat("balloon", "#39a9ff", 0.15)
    prof = [(0, 0.2), (0.09, 0.18), (0.155, 0.1), (0.172, 0.0), (0.16, -0.09), (0.11, -0.16), (0.045, -0.2), (0.022, -0.225)]
    lathe("balloon", prof, blue, segs=14, rot=(0, PI / 2, 0), angle=60)
    bead("knot", 0.032, (-0.245, 0, 0), blue, scale=(1.3, 1, 1), segs=8, rings=6)
    pebble("shineDot", 0.035, (0.05, 0.07, 0.12), mat("shine", "#ffffff", 0.2, glow=1.2), scale=(1, 0.6, 1.4))
    for k, (x, y, z) in enumerate(((0.2, -0.05, 0.1), (0.17, 0.09, -0.08))):
        pebble(f"dropDot{k}", 0.022, (x, y, z), mat("drop", "#bfefff", 0.2, glow=0.5), scale=(1, 1, 1.4))


@model
def weapon_beachball():
    """A striped beach ball."""
    cols = ["#ff4d4d", "#ffffff", "#3d8bff", "#ffffff", "#ffdf3d", "#ffffff"]
    mats = [mat(f"panel{k}", c, 0.35) for k, c in enumerate(cols)]
    prof = [(0.22 * math.sin(PI * j / 8), -0.22 * math.cos(PI * j / 8)) for j in range(9)]
    lathe("ball", prof, mats, segs=18, face_mat=lambda i, j: (i // 3) % 6, angle=60)
    for s in (1, -1):
        cyl(f"cap{s}", 0.045, 0.02, (0, 0, s * 0.215), WHITE(), verts=12, bevel=0)
    pebble("shineDot", 0.04, (0.1, 0.1, 0.13), mat("shine", "#ffffff", 0.2, glow=1.0), scale=(1, 0.5, 1.3))


@model
def weapon_train():
    """A little toy steam engine driving toward +X."""
    red = mat("boiler", "#ff4d4d", 0.4)
    blue = mat("cab", "#3d8bff", 0.4)
    ink = INK()
    gold = mat("trim", "#ffc72c", 0.35, glow=0.2)
    cyl("boiler", 0.1, 0.3, (0.07, 0, 0.12), red, rot=(0, PI / 2, 0), verts=10, bevel=0)
    cyl("smokebox", 0.105, 0.05, (0.23, 0, 0.12), ink, rot=(0, PI / 2, 0), verts=10, bevel=0)
    rbox("cab", (0.16, 0.2, 0.2), (-0.14, 0, 0.16), blue, bevel=0.015, segs=1)
    rbox("roof", (0.2, 0.24, 0.035), (-0.14, 0, 0.275), red, bevel=0, segs=1)
    for s in (1, -1):
        rbox(f"windowDot{s}", (0.07, 0.01, 0.06), (-0.14, s * 0.101, 0.2), mat("window", "#bfefff", 0.2, glow=0.4), bevel=0.005, segs=1)
    cyl("chimney", 0.035, 0.1, (0.17, 0, 0.26), ink, verts=8, bevel=0, r2=0.05)
    cyl("dome", 0.04, 0.03, (0.05, 0, 0.235), gold, verts=8, bevel=0)
    rbox("base", (0.46, 0.18, 0.04), (0.0, 0, 0.03), ink, bevel=0, segs=1)
    for k, (x, r) in enumerate(((0.16, 0.06), (0.02, 0.06), (-0.15, 0.075))):
        for s, side in ((1, "L"), (-1, "R")):
            cyl(f"wheel{k}{side}", r, 0.03, (x, s * 0.1, 0.06), gold, rot=(PI / 2, 0, 0), verts=8, bevel=0)
    slab("cowcatcher", [(0, 0), (0.09, 0), (0, 0.08)], 0.17, mat("catcher", "#ffdf3d", 0.4), origin=(0.24, 0, 0.02),
         u=(1, 0, 0), v=(0, 0, 1))
    pebble("headlampDot", 0.03, (0.26, 0, 0.19), mat("lamp", "#fff6b0", 0.2, glow=1.5))


@model
def weapon_jackbox():
    """A jack-in-the-box. Groups: `lid` (hinged at the back top edge) and `jack` (spring and
    clown head, pivot at the top of the box, packed down inside until it springs)."""
    cols = [mat("boxRed", "#ff4d4d", 0.5), mat("boxYellow", "#ffdf3d", 0.5), mat("boxBlue", "#3d8bff", 0.5), mat("boxGreen", "#4cd964", 0.5)]
    for k, (x, y, rz) in enumerate(((0.141, 0, 0), (0, 0.141, PI / 2), (-0.141, 0, PI), (0, -0.141, -PI / 2))):
        slab(f"side{k}", [(-0.14, -0.14), (0.14, -0.14), (0.14, 0.14), (-0.14, 0.14)], 0.02, cols[k],
             origin=(x, y, 0), u=(-math.sin(rz), math.cos(rz), 0), v=(0, 0, 1))
    slab("bottom", [(-0.15, -0.15), (0.15, -0.15), (0.15, 0.15), (-0.15, 0.15)], 0.02, cols[1], origin=(0, 0, -0.14), u=(1, 0, 0), v=(0, 1, 0))
    for k, (x, y) in enumerate(((0.152, 0), (-0.152, 0))):
        slab(f"starDot{k}", star_pts(5, 0.07, 0.03), 0.012, mat("boxStar", "#ffffff", 0.4), origin=(x, y, 0),
             u=(-y / 0.152, x / 0.152, 0), v=(0, 0, 1))
    lid = [slab("lidTop", [(0, -0.155), (0.31, -0.155), (0.31, 0.155), (0, 0.155)], 0.025, cols[2], origin=(-0.155, 0, 0.152), u=(1, 0, 0), v=(0, 1, 0))]
    group("lid", lid, loc=(-0.155, 0, 0.152))
    # The crank on the side.
    sweep("crank", [(0, -0.15, 0.02), (0, -0.2, 0.02), (0.05, -0.2, 0.06)], 0.012, mat("crank", "#c9d1dd", 0.3), ring=5)
    helix = [(0.045 * math.cos(t * 1.1), 0.045 * math.sin(t * 1.1), 0.12 + t * 0.0144) for t in range(0, 21)]
    jack = [sweep("spring", helix, 0.01, mat("spring", "#c9d1dd", 0.25), ring=3)]
    top = 0.12 + 20 * 0.0144
    jack.append(bead("clownHead", 0.1, (0, 0, top + 0.08), WHITE(), segs=10, rings=7))
    jack.append(pebble("clownNose", 0.032, (0.1, 0, top + 0.08), mat("nose", "#ff4d4d", 0.3)))
    for s in (1, -1):
        jack.append(pebble(f"clownEye{s}", 0.018, (0.088, s * 0.04, top + 0.12), INK(), scale=(0.6, 1, 1.3)))
        jack.append(pebble(f"clownHair{s}", 0.055, (-0.01, s * 0.1, top + 0.1), mat("hair", "#ff9f1c", 0.6)))
    jack.append(sweep("clownSmile", [(0.085, -0.045, top + 0.04), (0.098, 0, top + 0.025), (0.085, 0.045, top + 0.04)], 0.011, mat("smile", "#ff4d4d", 0.4), ring=4))
    jack.append(cone("clownHat", 0.07, 0.14, (0, 0, top + 0.22), mat("hat", "#9b5de5", 0.4), verts=8))
    jack.append(pebble("hatPomDot", 0.025, (0, 0, top + 0.3), mat("pom", "#ffdf3d", 0.4)))
    group("jack", jack, loc=(0, 0, 0.12))


@model
def power_artist():
    """Paint Pal: a red beret tipped on top of the head (z 1.95..2.12), a paint-splattered smock,
    a giant paintbrush in the right hand (group `brush`, pivot at the right hand, pointing +X)
    and a paint palette in the left (group `palette`, pivot at the left hand)."""
    red = mat("beret", "#e8453c", 0.7)
    # Sits up on the crown of the hair (the drawing's hair reaches ~z 2.02), tipped to one side.
    lathe("beret", [(0, 0.1), (0.2, 0.092), (0.34, 0.055), (0.4, 0.008), (0.35, -0.03), (0.24, -0.02), (0, -0.01)], red, segs=18,
          loc=(-0.02, 0.0, 2.1), rot=(0.3, -0.12, 0), angle=60)
    pebble("beretStem", 0.035, (-0.03, 0.03, 2.21), red, scale=(1, 1, 1.5))
    cream = mat("smock", "#fff5df", 0.8)
    torso_shell("smock", cream, 0.36, 1.2, 10, margin=0.045, segs=16, flare=0.3)
    rnd = random.Random(7)
    splat = [mat(f"splat{k}", c, 0.5) for k, c in enumerate(RAINBOW)]
    for k in range(9):
        a = rnd.uniform(-1.4, 1.4)
        z = rnd.uniform(0.5, 1.12)
        rx, ry = torso_r(max(z, 0.62), 0.06 + max(0, 0.6 - z) * 0.3)
        pebble(f"splatDot{k}", 0.035 + rnd.random() * 0.02, (rx * math.cos(a), ry * math.sin(a), z), splat[k % 6], scale=(0.35, 1.2, 1.0),
               rot=(0, 0, a))
    rx, ry = torso_r(1.18, 0.07)
    for s in (1, -1):
        bead(f"bowLoop{s}", 0.055, (rx + 0.02, s * 0.06, 1.18), mat("bow", "#3d8bff", 0.5), scale=(0.5, 1.2, 0.8), segs=8, rings=6)
    h = Vector(HAND_R)
    wood = mat("brushHandle", "#b0703a", 0.6)
    brush = [sweep("brushHandle", [tuple(h + Vector((-0.12, 0, -0.03))), tuple(h + Vector((0.33, 0, 0.1)))], lambda t: 0.018 + 0.01 * t, wood, ring=6),
             cyl("ferrule", 0.034, 0.09, tuple(h + Vector((0.37, 0, 0.113))), mat("ferrule", "#c9d1dd", 0.25), rot=(0, PI / 2 - 0.28, 0), verts=10, bevel=0)]
    tip = h + Vector((0.49, 0, 0.145))
    brush.append(bead("bristles", 0.06, tuple(tip), mat("bristles", "#f2d7a0", 0.8), scale=(1.8, 1, 1), rot=(0, -0.28, 0), segs=10, rings=7))
    brush.append(bead("paintTip", 0.05, tuple(h + Vector((0.56, 0, 0.162))), mat("paintTip", "#ff4fa3", 0.3, glow=0.3), scale=(1.1, 0.95, 0.95), segs=10, rings=7))
    group("brush", brush, loc=HAND_R)
    hl = Vector(HAND_L)
    pal = [slab("paletteBoard", ellipse_pts(0.06, 0, 0.16, 0.12, 16), 0.02, mat("palette", "#d79a5b", 0.6), origin=tuple(hl + Vector((0.04, 0.02, 0.0))),
                u=(1, 0, 0), v=(0, 1, 0))]
    for k, (x, y) in enumerate(((0.14, 0.05), (0.16, -0.04), (0.08, 0.09), (0.05, -0.08), (0.18, 0.0))):
        pal.append(pebble(f"paletteDot{k}", 0.028, tuple(hl + Vector((x, y + 0.02, 0.018))), splat[k], scale=(1, 1, 0.45)))
    group("palette", pal, loc=HAND_L)


@model
def power_cowboy():
    """Cowboy: a brown cowboy hat on top of the head (z 1.93..2.3), a leather vest with a gold
    sheriff star, a red neck bandana, and a coiled lasso in the right hand (group `lasso`,
    pivot at the right hand)."""
    brown = mat("hat", "#9a5b2c", 0.6)
    band = mat("hatBand", "#3b2a1c", 0.6)
    lathe("crown", [(0.24, 1.93), (0.25, 2.06), (0.235, 2.19), (0.19, 2.25), (0.1, 2.22), (0, 2.24)], brown, segs=16,
          rfn=lambda j, a: 1 - (0.12 if j >= 4 and abs(math.cos(a)) > 0.8 else 0))
    ring_torus("band", 0.245, 0.03, band, nu=14, nv=3, loc=(0, 0, 1.97))

    def brim(i, j):
        a = i / 22 * TAU
        r = 0.24 + 0.24 * j / 2
        side = abs(math.sin(a))
        return (r * math.cos(a), r * math.sin(a) * 1.05, 1.93 + (j / 2) ** 1.8 * 0.2 * side ** 2 - 0.02 * (j / 2) * abs(math.cos(a)))
    surf("brim", brim, 22, 2, brown, solid=0.03, angle=70)
    leather = mat("vest", "#7a4a26", 0.7)
    th0 = math.radians(40)

    def vest(i, j):
        th = th0 + (TAU - 2 * th0) * i / 12
        z = 1.2 - 0.62 * j / 5
        rx, ry = torso_r(max(z, 0.66), 0.045)
        return (rx * math.cos(th), ry * math.sin(th), z)
    surf("vest", vest, 12, 5, leather, cyclic=False, solid=0.028, angle=70)
    # A shiny gold six-point deputy badge on the left chest: ball tips and a raised centre.
    gold = mat("badge", "#ffc72c", 0.15, glow=0.5)
    goldHi = mat("badgeCenter", "#ffe27a", 0.12, glow=0.7)
    a, bz, br = 0.62, 0.88, 0.125
    rx, ry = torso_r(bz, 0.075)
    O = Vector((rx * math.cos(a), ry * math.sin(a), bz))
    U, V, N = Vector((-math.sin(a), math.cos(a), 0)), Vector((0, 0, 1)), Vector((math.cos(a), math.sin(a), 0))
    slab("deputyStar", star_pts(6, br, br * 0.56), 0.024, gold, origin=tuple(O), u=tuple(U), v=tuple(V), bevel=0.006, segs=1)
    for k in range(6):
        t = PI / 2 + k * PI / 3
        pebble(f"badgeTipDot{k}", 0.024, tuple(O + U * (math.cos(t) * br) + V * (math.sin(t) * br) + N * 0.006), gold, sub=1)
    slab("badgeCenter", ellipse_pts(0, 0, br * 0.36, br * 0.36, 12), 0.018, goldHi, origin=tuple(O + N * 0.016), u=tuple(U), v=tuple(V))
    sparkle("badgeShine", 0.035, tuple(O + U * 0.06 + V * 0.075 + N * 0.03), mat("shine", "#ffffff", 0.2, glow=2.0), u=tuple(U), v=tuple(V))
    # Leather belt with a big shiny gold buckle.
    beltM = mat("belt", "#3b2414", 0.55)
    bx, by = torso_r(0.6, 0.055)
    ring_torus("belt", bx, 0.035, beltM, nu=16, nv=4, loc=(0, 0, 0.6), Ry=by, rz=0.045)
    B = Vector((bx + 0.03, 0, 0.6))
    slab("buckle", ellipse_pts(0, 0, 0.1, 0.07, 14), 0.028, gold, origin=tuple(B), u=(0, 1, 0), v=(0, 0, 1), bevel=0.008, segs=1)
    slab("buckleInset", ellipse_pts(0, 0, 0.075, 0.048, 14), 0.012, goldHi, origin=tuple(B + Vector((0.018, 0, 0))), u=(0, 1, 0), v=(0, 0, 1))
    slab("buckleStar", star_pts(5, 0.034, 0.015), 0.01, mat("buckleSilver", "#e8eef6", 0.15, glow=0.4), origin=tuple(B + Vector((0.026, 0, 0))), u=(0, 1, 0), v=(0, 0, 1))
    sparkle("buckleShine", 0.028, tuple(B + Vector((0.035, 0.05, 0.035))), mat("shine", "#ffffff", 0.2, glow=2.0))
    # Cowboy boots: groups `bootL` / `bootR`, pivots at the shoe centres (0.06, +-0.13, 0.08).
    for side in ("L", "R"):
        group(f"boot{side}", cowboy_boot(side), loc=(0.06, (0.13 if side == "L" else -0.13), 0.08))
    red = mat("bandana", "#e8453c", 0.7)
    rn, rny = torso_r(1.2, 0.07)
    ring_torus("bandana", rn, 0.05, red, nu=12, nv=4, loc=(0, 0, 1.21), Ry=rny)
    slab("bandanaTip", [(-0.08, 0), (0.08, 0), (0, -0.12)], 0.02, red, origin=(rn + 0.035, 0, 1.2), u=(0, 1, 0), v=(0.25, 0, 1))
    rope = mat("rope", "#e0b36a", 0.8)
    h = Vector(HAND_R)
    lasso = []
    for k in range(3):
        lasso.append(ring_torus(f"coil{k}", 0.14 - k * 0.012, 0.014, rope, nu=16, nv=4, loc=tuple(h + Vector((0.06, -0.02 - k * 0.015, -0.05))),
                                rot=(PI / 2, 0, 0.1 * k)))
    lasso.append(sweep("tail", curve_pts([tuple(h + Vector((0.18, -0.03, -0.12))), tuple(h + Vector((0.24, -0.05, -0.25))), tuple(h + Vector((0.2, -0.04, -0.35)))], 6),
                       0.013, rope, ring=4))
    group("lasso", lasso, loc=HAND_R)


def cowboy_boot(side):
    """A proper cowboy boot around one foot (origin = the sneaker's centre, 0.08 above the
    ground): a slim pointed toe that turns up a little, a tall angled heel that tips the foot
    forward, and a tall flared caramel shaft up to just under the knee with a V-dipped top, pull
    tabs, cream stitching swirls, and a silver star spur at the back."""
    s = 1 if side == "L" else -1
    c = Vector((0.06, s * 0.13, 0.08))
    P = lambda x, y, z: tuple(c + Vector((x, y * s, z)))  # noqa: E731
    foot = mat("bootFoot", "#5a3218", 0.4)
    shaftM = mat("bootShaft", "#b56a2a", 0.45)
    dark = mat("bootSole", "#2e1a0c", 0.5)
    stitch = mat("bootStitch", "#ffe3a3", 0.35, glow=0.35)
    silver = mat("spur", "#e8eef6", 0.12, glow=0.45)
    X0, X1 = -0.12, 0.27  # heel end .. toe tip

    def prof(t):
        """Width, height and bottom of the foot at t (0 heel .. 1 toe)."""
        w = 0.068 * (1 - 0.9 * t ** 3) + 0.006
        h = 0.085 * (1 - t) ** 0.7 + 0.018
        zb = -0.012 + (-0.058 + 0.012) * min(1, t * 1.8) + 0.035 * max(0, t - 0.75) ** 2 * 16 * 0.25
        return w, h, zb

    def foot_pt(i, j):
        t = j / 9
        w, h, zb = prof(t)
        th = i / 12 * TAU
        return P(X0 + (X1 - X0) * t, w * math.cos(th), zb + h / 2 + h / 2 * math.sin(th))
    parts = [surf(f"boot{side}Foot", foot_pt, 12, 9, foot, caps=(True, True), angle=60)]
    outline = [((X0 + (X1 - X0) * (j / 10)), prof(j / 10)[0] + 0.008) for j in range(11)]
    sole_pts = [(x, y) for x, y in outline] + [(x, -y) for x, y in reversed(outline)]
    parts.append(slab(f"boot{side}Sole", sole_pts, 0.018, dark, origin=P(0, 0, -0.068), u=(1, 0, 0), v=(0, s, 0)))
    # Tall, angled heel under the back of the foot.
    parts.append(slab(f"boot{side}Heel", [(-0.125, -0.012), (-0.035, -0.012), (-0.06, -0.08), (-0.115, -0.08)], 0.1, dark,
                      origin=P(0, 0, 0), u=(1, 0, 0), v=(0, 0, 1)))
    # The shaft: a flared tube from the ankle up to just under the knee, dipping at front and back.
    cx = -0.03

    def shaft_pt(i, j):
        a = i / 12 * TAU
        top = 0.29 + 0.07 * math.sin(a) ** 2
        z = -0.005 + (top + 0.005) * j / 4
        r = 0.072 + 0.04 * (j / 4) ** 1.3
        return P(cx + r * math.cos(a), r * math.sin(a), z)
    parts.append(surf(f"boot{side}Shaft", shaft_pt, 12, 4, shaftM, solid=0.012, angle=60))
    for k, sgn in enumerate((1, -1)):
        top = 0.36
        parts.append(slab(f"boot{side}Tab{k}", [(-0.025, 0), (0.025, 0), (0.02, 0.055), (-0.02, 0.055)], 0.012, dark,
                          origin=P(cx, sgn * 0.112, top - 0.01), u=(1, 0, 0), v=(0, 0, 1)))
        # Stitching swirl on each side of the shaft.
        pts = []
        for q in range(8):
            z = 0.05 + q * 0.035
            r = 0.072 + 0.04 * ((z + 0.005) / 0.3) ** 1.3 + 0.004
            ang = sgn * (PI / 2 + 0.5 * math.sin(q * 1.2))
            pts.append(P(cx + r * math.cos(ang), r * math.sin(ang), z))
        parts.append(sweep(f"boot{side}Stitch{k}", pts, 0.009, stitch, ring=3))
    # A stitched toe cap line over the front of the foot.
    toe = [P(0.13, -prof(0.64)[0] * 0.95, prof(0.64)[2] + prof(0.64)[1] * 0.5), P(0.16, 0, prof(0.72)[2] + prof(0.72)[1] + 0.004),
           P(0.13, prof(0.64)[0] * 0.95, prof(0.64)[2] + prof(0.64)[1] * 0.5)]
    parts.append(sweep(f"boot{side}ToeStitch", curve_pts(toe, 6), 0.007, stitch, ring=3))
    # Silver spur: a band round the back of the heel and a star rowel.
    parts.append(sweep(f"boot{side}SpurArm", [P(-0.1, -0.075, 0.0), P(-0.145, 0, 0.0), P(-0.1, 0.075, 0.0)], 0.011, silver, ring=3))
    parts.append(slab(f"boot{side}SpurStar", star_pts(6, 0.05, 0.02), 0.014, silver, origin=P(-0.195, 0, -0.005), u=(1, 0, 0), v=(0, 0, 1)))
    return parts


@model
def power_magician():
    """Magician: a tall black top hat with a red band on top of the head (z 1.94..2.45), a black
    cape with a high red collar (group `cape`, pivot at the shoulders), a red bow tie, and a
    black-and-white magic wand in the right hand (group `wand`, pivot at the right hand, +X)."""
    black = mat("hat", "#25222c", 0.45)
    red = mat("hatBand", "#e8453c", 0.5)
    lathe("hat", [(0.2, 1.95), (0.21, 2.1), (0.22, 2.3), (0.225, 2.42), (0.2, 2.45), (0, 2.45)], black, segs=16, angle=40)
    ring_torus("brim", 0.3, 0.06, black, nu=20, nv=5, loc=(0, 0, 1.955), rz=0.018)
    ring_torus("hatBand", 0.212, 0.035, red, nu=16, nv=4, loc=(0, 0, 2.02), rz=0.03)
    cape = mat("cape", "#25222c", 0.55)
    sheet, pt = cape_sheet("capeSheet", cape, bot_z=0.36, hem=lambda u: 0.04 * abs(math.sin(u * PI * 3)))
    lining = mat("lining", "#e8453c", 0.5)
    parts = [sheet, sweep("collar", [pt(i, 0) for i in range(13)], 0.045, lining, ring=6, sx=1.0, sy=2.2)]
    group("cape", parts, loc=(-0.08, 0, 1.18))
    rx, ry = torso_r(1.18, 0.07)
    for s in (1, -1):
        bead(f"bowTie{s}", 0.06, (rx + 0.02, s * 0.065, 1.18), red, scale=(0.5, 1.2, 0.8), segs=8, rings=6)
    pebble("bowKnot", 0.028, (rx + 0.04, 0, 1.18), red)
    h = Vector(HAND_R)
    wand = [sweep("wandStick", [tuple(h + Vector((-0.06, 0, -0.02))), tuple(h + Vector((0.3, 0, 0.1)))], 0.02, INK(), ring=6),
            sweep("wandTip", [tuple(h + Vector((0.3, 0, 0.1))), tuple(h + Vector((0.37, 0, 0.123)))], 0.021, WHITE(), ring=6),
            sweep("wandEnd", [tuple(h + Vector((-0.12, 0, -0.04))), tuple(h + Vector((-0.06, 0, -0.02)))], 0.021, WHITE(), ring=6)]
    wand.append(sparkle("wandShine", 0.035, tuple(h + Vector((0.44, 0, 0.16))), mat("sparkle", "#ffffff", 0.3, glow=2.0)))
    group("wand", wand, loc=HAND_R)


@model
def power_rocker():
    """Rock Star: a black jacket with silver studs and zip, rainbow wristbands, and a star-shaped
    electric guitar slung across the front (group `guitar`, pivot at its body centre
    (0.36, -0.12, 0.66); the neck points up toward the left shoulder)."""
    black = mat("jacket", "#2a2833", 0.55)
    silver = mat("stud", "#d5dbe6", 0.25)
    torso_shell("jacket", black, 0.46, 1.2, 9, margin=0.045, segs=16)
    rbox("zipStripe", (0.02, 0.025, 0.66), (torso_r(0.85, 0.05)[0], 0, 0.84), silver, bevel=0, segs=1)
    for s in (1, -1):
        for k, z in enumerate((1.1, 0.98)):
            rx, ry = torso_r(z, 0.05)
            pebble(f"studDot{s}{k}", 0.022, (rx * math.cos(0.55), s * ry * math.sin(0.55), z), silver, sub=1)
    for s, hand in ((1, HAND_L), (-1, HAND_R)):
        ring_torus(f"wristband{s}", 0.075, 0.03, rainbow_mats(f"wb{s}"), nu=12, nv=4, loc=tuple(Vector(hand) + Vector((0, 0, 0.1))), face_mat=lambda i, j: i % 6)
    c = Vector((0.36, -0.12, 0.66))
    t = 0.75
    U, V = Vector((0, math.cos(t), math.sin(t))), Vector((0, -math.sin(t), math.cos(t)))
    G = lambda a, b, d=0.0: tuple(c + U * a + V * b + Vector((d, 0, 0)))  # noqa: E731
    red = mat("guitar", "#ff3b5c", 0.35)
    gold = mat("guitarTrim", "#ffc72c", 0.3, glow=0.3)
    parts = [slab("guitarBody", star_pts(5, 0.24, 0.13, start=PI / 2 + 0.3), 0.07, red, origin=tuple(c), u=tuple(U), v=tuple(V), bevel=0.012, segs=1),
             slab("pickguard", star_pts(5, 0.12, 0.065, start=PI / 2 + 0.3), 0.012, gold, origin=G(0, 0, 0.04), u=tuple(U), v=tuple(V))]
    parts.append(sweep("neck", [G(0.12, 0, 0.0), G(0.62, 0, 0.0)], 0.032, mat("neck", "#8a5a36", 0.6), ring=4, sy=0.5, normal0=(1, 0, 0)))
    parts.append(slab("headstock", [(-0.05, -0.045), (0.08, -0.06), (0.1, 0.06), (-0.05, 0.045)], 0.035, red, origin=G(0.68, 0, 0), u=tuple(U), v=tuple(V)))
    for k in range(3):
        parts.append(sweep(f"string{k}", [G(-0.05, -0.02 + 0.02 * k, 0.045), G(0.64, -0.015 + 0.015 * k, 0.03)], 0.004, silver, ring=3))
    for k in range(3):
        parts.append(pebble(f"knobDot{k}", 0.02, G(-0.1 + 0.03 * k, -0.08, 0.045), gold, sub=1))
    parts.append(sweep("strap", curve_pts([G(-0.2, 0, -0.02), (-0.05, -0.28, 0.9), (-0.2, 0.05, 1.25), (0.1, 0.28, 1.22), G(0.55, 0.05, -0.02)], 12),
                       0.022, mat("strap", "#3d8bff", 0.6), ring=4, sx=0.5, sy=1.4))
    group("guitar", parts, loc=tuple(c))


@model
def power_shark():
    """Shark: a grey shark suit with a white belly, a dorsal fin standing on top of the head
    (z 1.93..2.4, never over the face), gill stripes, little side fins, and a tail fin at the
    lower back (group `tail`, pivot (-0.28, 0, 0.62))."""
    grey = mat("shark", "#7f95ad", 0.55)
    white = mat("belly", "#f3f6fa", 0.7)
    torso_shell("suit", [grey, white], 0.4, 1.22, 10, margin=0.04, segs=16, face_mat=lambda i, j: 1 if (i <= 2 or i >= 14) and j < 9 else 0)
    # The fin is drawn broadside to +X: head gear turns to face the camera like the drawing, so this
    # way it always shows its shark-fin outline.
    fin = [(0.26, 0), (-0.16, 0), (-0.1, 0.08), (0.02, 0.26), (0.16, 0.44), (0.18, 0.3), (0.2, 0.12)]
    slab("dorsalFin", fin, 0.06, grey, origin=(0.0, 0, 1.96), u=(0, 1, 0), v=(0, 0, 1), bevel=0.015, segs=1)
    slab("finTip", [(0.14, 0.34), (0.16, 0.44), (0.18, 0.3)], 0.07, WHITE(), origin=(0.0, 0, 1.96), u=(0, 1, 0), v=(0, 0, 1))
    for s in (1, -1):
        for k in range(3):
            rx, ry = torso_r(1.05 - k * 0.07, 0.05)
            a = s * 1.25
            sweep(f"gill{s}{k}", [(rx * math.cos(a - 0.15), ry * math.sin(a - 0.15) * 1.0, 1.1 - k * 0.07), (rx * math.cos(a + 0.12), ry * math.sin(a + 0.12), 1.02 - k * 0.07)],
                  0.012, mat("gill", "#4f6278", 0.6), ring=4)
        slab(f"sideFin{s}", [(0, 0), (0.18, -0.02), (0.05, -0.2)], 0.035, grey, origin=(0.02, s * 0.33, 0.95), u=(1, 0, 0), v=(0, s * 0.35, -1), bevel=0.01, segs=1)
    tail = [sweep("tailStalk", curve_pts([(-0.26, 0, 0.62), (-0.42, 0, 0.55), (-0.55, 0, 0.5)], 6), lambda t: 0.08 * (1 - t) + 0.03, grey, ring=8)]
    tail.append(slab("tailFin", [(0, 0), (-0.1, 0.22), (-0.2, 0.26), (-0.12, 0.02), (-0.2, -0.18), (-0.1, -0.15)], 0.04, grey,
                     origin=(-0.55, 0, 0.5), u=(1, 0, 0), v=(0, 0, 1), bevel=0.012, segs=1))
    group("tail", tail, loc=(-0.28, 0, 0.62))


# =============================================================================================
# Buc-ee's Christmas elf: the suit, the Beaver Nuggets toy and the beaver-tail gear
# =============================================================================================

def beaver_tail_parts(prefix, root, size=1.0, droop=0.45):
    """A flat brown beaver tail with a criss-cross pattern, hanging back and down from `root`."""
    brown = mat(f"{prefix}Tail", "#8a5a30", 0.7)
    lines = mat(f"{prefix}TailLines", "#5e3a1c", 0.7)
    R = Vector(root)
    d = Vector((-math.cos(droop), 0, -math.sin(droop)))   # pointing back and down
    U, V = Vector((0, 1, 0)), d
    L, W = 0.34 * size, 0.13 * size
    outline = [(W * math.sin(PI * k / 16) * (0.75 + 0.25 * math.sin(PI * k / 16)) * (1 if a == 0 else -1), L * k / 16)
               for a in (0, 1) for k in (range(17) if a == 0 else range(16, -1, -1))]
    pts = [(x, y) for x, y in outline]
    parts = [slab(f"{prefix}TailPaddle", pts, 0.035 * size, brown, origin=tuple(R), u=tuple(U), v=tuple(V), bevel=0.008, segs=1)]
    N = U.cross(V).normalized()
    for k in range(4):
        for sgn in (1, -1):
            a = Vector((sgn * -W * 0.7, 0, 0)); b = Vector((sgn * W * 0.7, 0, 0))
            y0, y1 = L * (0.18 + k * 0.17), L * (0.33 + k * 0.17)
            for side in (1, -1):
                p0 = R + U * (-W * 0.62 * sgn) + V * y0 + N * side * 0.019 * size
                p1 = R + U * (W * 0.62 * sgn) + V * y1 + N * side * 0.019 * size
                parts.append(sweep(f"{prefix}TailStripe{k}{'ab'[sgn > 0]}{'fb'[side > 0]}", [tuple(p0), tuple(p1)], 0.007 * size, lines, ring=3))
    return parts


@model
def power_bucees():
    """Buc-ee's Christmas elf: a green fleece elf jacket with a fluffy white collar, a black belt
    with a gold buckle, a round Buc-ee badge, red-and-white striped pyjama legs with bare feet
    (groups `bootL` / `bootR`, pivots at the shoe centres) and a flat beaver tail on the back
    (group `tail`, pivot at the back of the belt). The hood is drawn round the head drawing by
    the game itself (src/game/costume.js), so it always lines up with the face."""
    green = mat("jacket", "#3fb04a", 0.8)
    greenDk = mat("jacketDark", "#2f8f3a", 0.8)
    white = mat("fluff", "#fbf7ee", 0.95)
    torso_shell("jacket", green, 0.4, 1.235, 7, margin=0.04, segs=18, flare=0.32)
    # The zip down the front.
    zp = [(torso_r(z, 0.05)[0] + 0.004, 0, z) for z in (1.2, 1.0, 0.8, 0.6, 0.45)]
    sweep("zipStripe", zp, 0.012, greenDk, ring=4)
    # Fluffy white collar: a fat ring round the neck with puffy bumps.
    rn, rny = torso_r(1.2, 0.07)
    ring_torus("collar", rn, 0.075, white, nu=18, nv=5, loc=(0, 0, 1.2), Ry=rny)
    for k in range(12):
        a = k / 12 * TAU
        bead(f"collarPuff{k}", 0.06, (math.cos(a) * (rn + 0.05), math.sin(a) * (rny + 0.05), 1.2 + 0.02 * math.sin(a * 3)), white, segs=7, rings=5)
    # The belt and its big gold buckle.
    beltM = mat("belt", "#1e1e24", 0.4)
    gold = mat("buckle", "#e7c04a", 0.2, glow=0.35)
    bx_, by_ = torso_r(0.6, 0.06)
    ring_torus("belt", bx_, 0.04, beltM, nu=18, nv=4, loc=(0, 0, 0.6), Ry=by_, rz=0.05)
    B = Vector((bx_ + 0.035, 0, 0.6))
    for sgn in (1, -1):
        slab(f"buckle{sgn}", [(-0.055, -0.06), (0.055, -0.06), (0.055, 0.06), (-0.055, 0.06)], 0.02, gold,
             origin=tuple(B + Vector((0, sgn * 0.065, 0))), u=(0, 1, 0), v=(0, 0, 1), bevel=0.006, segs=1)
        slab(f"buckleHole{sgn}", [(-0.03, -0.035), (0.03, -0.035), (0.03, 0.035), (-0.03, 0.035)], 0.012, beltM,
             origin=tuple(B + Vector((0.012, sgn * 0.065, 0))), u=(0, 1, 0), v=(0, 0, 1))
    # The round Buc-ee badge on the left chest: red ring, yellow middle, a little beaver face.
    a, bz = 0.55, 0.95
    rx, ry = torso_r(bz, 0.065)
    O = Vector((rx * math.cos(a), ry * math.sin(a), bz))
    U, V, N = Vector((-math.sin(a), math.cos(a), 0)), Vector((0, 0, 1)), Vector((math.cos(a), math.sin(a), 0))
    slab("badge", ellipse_pts(0, 0, 0.075, 0.075, 16), 0.016, mat("badgeWhite", "#ffffff", 0.5), origin=tuple(O), u=tuple(U), v=tuple(V))
    slab("badgeRingDot", ellipse_pts(0, 0, 0.062, 0.062, 16), 0.018, mat("badgeRed", "#e8302a", 0.5), origin=tuple(O + N * 0.004), u=tuple(U), v=tuple(V))
    slab("badgeFaceDot", ellipse_pts(0, 0, 0.044, 0.044, 14), 0.02, mat("badgeYellow", "#ffd23f", 0.5), origin=tuple(O + N * 0.008), u=tuple(U), v=tuple(V))
    slab("badgeBeaverDot", ellipse_pts(0, -0.004, 0.025, 0.028, 10), 0.022, mat("badgeBrown", "#8a5a30", 0.6), origin=tuple(O + N * 0.012), u=tuple(U), v=tuple(V))
    # The beaver tail on the back, swishing (group `tail`).
    group("tail", beaver_tail_parts("suit", (-0.31, 0, 0.6), 1.0, 0.95), loc=(-0.31, 0, 0.6))
    # Striped pyjama legs and bare feet: groups `bootL` / `bootR` (they move with the legs).
    red = mat("stripeRed", "#e8302a", 0.85)
    whiteP = mat("pants", "#fbf3ee", 0.9)
    skin = mat("feet", "#ffcfb3", 0.6)
    toe = mat("toenailDot", "#ff8fa3", 0.4)
    for side in ("L", "R"):
        sgn = 1 if side == "L" else -1
        c = (0.0, sgn * 0.13, 0.0)
        # Candy-cane stripes winding round the leg.
        prof_ = [(0.09 + 0.012 * k / 10, 0.15 + 0.39 * k / 10) for k in range(11)]
        parts = [lathe(f"pant{side}", prof_, [whiteP, red], segs=16, loc=c,
                       face_mat=lambda i, j, sg=sgn: 1 if ((j * 2 + i * sg) // 3) % 2 else 0, angle=60)]
        parts.append(ring_torus(f"cuff{side}", 0.09, 0.03, red, nu=12, nv=4, loc=(0, sgn * 0.13, 0.15)))
        parts.append(bead(f"foot{side}", 0.075, (0.07, sgn * 0.13, 0.045), skin, scale=(1.9, 0.95, 0.62), segs=10, rings=7))
        for k in range(5):
            ty = sgn * 0.13 + (k - 2) * 0.026 * sgn
            parts.append(pebble(f"toe{side}{k}", 0.022 - abs(k - 2) * 0.002, (0.205 - abs(k - 2) * 0.012, ty, 0.04), skin, sub=1))
        parts.append(pebble(f"toenailDot{side}", 0.01, (0.226, sgn * 0.13 + 0.052 * sgn, 0.05), toe, sub=1))
        group(f"boot{side}", parts, loc=(0.06, sgn * 0.13, 0.08))


@model
def weapon_nuggets():
    """A bag of Beaver Nuggets: a yellow crinkle bag with a red band, a crimped top and a round
    beaver badge on both faces; flies toward +X."""
    yellow = mat("bag", "#ffd23f", 0.5)
    red = mat("bagBand", "#e8302a", 0.5)
    brown = mat("bagBeaver", "#8a5a30", 0.6)
    rbox("bagBody", (0.12, 0.3, 0.38), (0, 0, 0), yellow, bevel=0.04, segs=2)
    rbox("bagBandTop", (0.125, 0.305, 0.07), (0, 0, 0.13), red, bevel=0.015, segs=1)
    slab("bagCrimp", [(-0.15 + k * 0.03, 0.19 + (0.03 if k % 2 else 0)) for k in range(11)] + [(0.15, 0.17), (-0.15, 0.17)], 0.05, red,
         origin=(0, 0, 0), u=(0, 1, 0), v=(0, 0, 1))
    for s in (1, -1):
        O = (0, s * 0.153, -0.04)
        slab(f"bagLogo{s}", ellipse_pts(0, 0, 0.085, 0.085, 14), 0.008, red, origin=O, u=(1, 0, 0), v=(0, 0, 1))
        slab(f"bagLogoIn{s}", ellipse_pts(0, 0, 0.06, 0.06, 14), 0.01, mat("bagLogoYellow", "#fff3b0", 0.5), origin=(0, s * 0.157, -0.04), u=(1, 0, 0), v=(0, 0, 1))
        slab(f"bagLogoBeaverDot{s}", ellipse_pts(0, 0, 0.035, 0.04, 10), 0.012, brown, origin=(0, s * 0.161, -0.045), u=(1, 0, 0), v=(0, 0, 1))
        for k in range(3):
            pebble(f"bagNugget{s}{k}", 0.022, (-0.03 + k * 0.03, s * 0.158, -0.13), mat("nugget", "#d9922e", 0.5), sub=1)


@model
def gear_beavertail():
    """Beaver Tail Bounce: a big flat beaver tail on a belt round the hero's middle (group `tail`,
    pivot at the back of the belt); he bounces off it."""
    beltM = mat("tailBelt", "#7a4a26", 0.5)
    bx_, by_ = torso_r(0.55, 0.07)
    ring_torus("tailBeltRing", bx_, 0.035, beltM, nu=16, nv=4, loc=(0, 0, 0.55), Ry=by_, rz=0.045)
    slab("tailBuckle", [(-0.05, -0.04), (0.05, -0.04), (0.05, 0.04), (-0.05, 0.04)], 0.02, mat("tailBuckleGold", "#e7c04a", 0.2, glow=0.3),
         origin=(bx_ + 0.03, 0, 0.55), u=(0, 1, 0), v=(0, 0, 1), bevel=0.005, segs=1)
    group("tail", beaver_tail_parts("gear", (-0.3, 0, 0.5), 1.35, 1.05), loc=(-0.3, 0, 0.5))


# =============================================================================================
# Build / fit check
# =============================================================================================

# Where the stand-in body goes relative to a model's own origin (for GEAR_FIT previews).
FIT_OFFSET = {
    "gear_copter": (0, 0, 1.5),
    "gear_web": HAND_R,
    "gear_skates": (0.06, -0.13, 0.0),
    "gear_springs": (0.06, -0.13, 0.0),
    "gear_moonboots": (0.06, -0.13, 0.0),
    "gear_hover": (0.06, -0.13, 0.0),
    "gear_bunny": (0.06, -0.13, 0.0),
    "gear_dash": (0.06, -0.13, 0.0),
    "gear_shoes": (0.06, -0.13, 0.0),
}


def mannequin(face_view=True):
    """Stand-in hero body (fit previews only; never exported to the real models)."""
    grey = mat("fitBody", "#c9cfdb", 0.8)
    shirt = rainbow_mats("fitShirt", rough=0.8)
    ink = mat("fitInk", "#23272e", 0.5)
    prof = []
    for k in range(7):
        a = -PI / 2 + PI / 2 * k / 6
        prof.append((0.27 * math.cos(a), 0.30 * math.cos(a), 0.68 + 0.27 * math.sin(a)))
    for k in range(7):
        a = PI / 2 * k / 6
        prof.append((0.27 * math.cos(a), 0.30 * math.cos(a), 1.0 + 0.27 * math.sin(a)))
    lathe("fit_torso", prof, shirt, segs=16, face_mat=lambda i, j: min(5, (13 - j) * 6 // 13))
    for s in (1, -1):
        sweep(f"fit_arm{s}", [(0, s * 0.30, 1.07), (0, s * 0.36, 0.61)], 0.05, ink, ring=6)
        bead(f"fit_hand{s}", 0.085, (0, s * 0.36, 0.61), ink)
        sweep(f"fit_leg{s}", [(0, s * 0.13, 0.52), (0, s * 0.13, 0.1)], 0.055, ink, ring=6)
        box(f"fit_shoe{s}", (0.3, 0.17, 0.14), (0.06, s * 0.13, 0.08), mat("fitShoe", "#e8453c", 0.6), bevel=0.04)
    del grey


def head_card():
    """Head drawing stand-in: a disc facing +X with eyes, in group `fitHeadCard` (a preview can
    billboard it toward the camera like the game does)."""
    skin = mat("fitHead", "#ffe6c7", 0.8)
    parts = [slab("fit_head", ellipse_pts(0, 0, 0.5, 0.5, 24), 0.02, skin, origin=HEAD, u=(0, 1, 0), v=(0, 0, 1))]
    for s in (1, -1):
        parts.append(slab(f"fit_eye{s}", ellipse_pts(0, 0, 0.06, 0.09, 10), 0.02, mat("fitInk", "#23272e", 0.5),
                          origin=(0.02, 0.17 * s, 1.58), u=(0, 1, 0), v=(0, 0, 1)))
    group("fitHeadCard", parts, loc=HEAD)


def export_to(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_texcoords=False, export_normals=True, export_materials="EXPORT",
        export_extras=False, export_animations=False)


def fit_export(name):
    off = Vector(FIT_OFFSET.get(name, (0, 0, 0)))
    for o in [o for o in bpy.data.objects if o.parent is None]:
        o.location = Vector(o.location) + off
    mannequin()
    if name in FIT_OFFSET and name not in ("gear_copter", "gear_web"):
        bpy.data.objects.remove(bpy.data.objects["fit_shoe-1"])  # the gear replaces that sneaker
    head_card()
    export_to(OUT / "fit" / f"{name}.glb")


LIMITS = {"weapon": 600, "gear": 1500, "power": 2000}
# The cowboy also carries a pair of boots (normally a separate gear piece), so he gets more room.
LIMITS_BY_NAME = {"power_cowboy": 3600, "power_bucees": 3600}
FULL = {"power_ninja": "hood", "power_mech": "helmet", "power_flock": "hood", "power_knight": "helmet"}


def run(models, argv=None):
    argv = sys.argv if argv is None else argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    fit = os.environ.get("GEAR_FIT") == "1"
    report = []
    for name in args or list(models):
        reset()
        _bm._mats.clear()
        models[name]()
        clash = [o.name for o in bpy.data.objects if "." in o.name]
        if clash:
            print(f"  WARNING {name}: auto-renamed objects (name clash): {clash}")
        tris = tri_count()
        lim = LIMITS_BY_NAME.get(name, LIMITS[name.split("_")[0]])
        extra = ""
        if name in FULL:
            extra = " enclosure " + ("OK" if check_enclosure(FULL[name]) else "FAIL")
        export(name)
        report.append(f"{name}: {tris} tris (limit {lim}){' OVER' if tris > lim else ''}{extra}")
        if fit:
            fit_export(name)
    print("\n".join(["", "==== summary ===="] + report))


if __name__ == "__main__":
    run(MODELS)
