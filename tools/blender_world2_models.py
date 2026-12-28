"""Scenery and critters for the "Around the World" levels (Blender, GLB export).

Run:  blender -b --python tools/blender_world2_models.py              (all models)
      blender -b --python tools/blender_world2_models.py -- penguin cow (just these)

Same conventions as tools/blender_world_models.py (whose helpers this reuses): meters, facing +X,
+Y is left, standing on the ground at the origin; solid colours only (the game re-shades them as
cel/toon with ink outlines). Scenery <= ~900 faces (it's instanced), critters <= ~3000.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blender_world_models as W  # noqa: E402
from blender_world_models import *  # noqa: E402,F401,F403

MODELS = {}
TAU = math.tau
PI = math.pi


def model(fn):
    MODELS[fn.__name__] = fn
    return fn


def win(prefix, x, y, z, w, h, m_glass, m_frame, rot=(0, 0, 0)):
    """A window pane with a frame, flat on a wall facing +X (or rotated)."""
    bx(f"{prefix}Frame", (0.04, w + 0.08, h + 0.08), (x, y, z), m_frame, bevel=0.0, rot=rot)
    bx(f"{prefix}Glass", (0.05, w, h), (x + 0.01, y, z), m_glass, bevel=0.0, rot=rot)


# =============================================================================================
# Critters
# =============================================================================================

@model
def fish():
    """A little clownfish, centred on the origin, swimming toward +X."""
    orange = mat("fishOrange", "#ff8a1c", 0.5)
    white = mat("fishWhite", "#ffffff", 0.5)
    orb("body", 0.35, (0, 0, 0), orange, scale=(1.3, 0.55, 0.85), sub=3)
    for i, x in enumerate((0.2, -0.12)):
        torus(f"stripe{i}", 0.29 - abs(x) * 0.25, 0.05, (x, 0, 0), white, rot=(0, PI / 2, 0), seg=16, mseg=4)
    fan("tail", (-0.4, 0, 0), [(-0.72, 0, 0.3), (-0.62, 0, 0), (-0.72, 0, -0.3)], orange, solid=0.04)
    fan("finTop", (0.05, 0, 0.26), [(-0.1, 0, 0.45), (-0.25, 0, 0.3)], orange, solid=0.03)
    peepers(0.3, 0.08, 0.13, size=0.08, sub=2)


@model
def whale():
    """A big friendly blue whale (about 7 m), centred on its middle at the waterline."""
    blue = mat("whale", "#4a7fd0", 0.6)
    belly = mat("whaleBelly", "#d7e8ff", 0.6)
    lathe("body", [(0, -3.4), (0.5, -3.0), (1.0, -2.0), (1.35, -0.6), (1.4, 0.6), (1.2, 1.8), (0.8, 2.8), (0.35, 3.4), (0, 3.5)],
          blue, segs=16, rot=(0, PI / 2, 0), scale=(1, 1.0, 0.8))
    orb("belly", 1.2, (0.3, 0, -0.55), belly, scale=(2.2, 0.9, 0.35), sub=2)
    fan("flukeL", (-3.3, 0, 0.1), [(-4.4, 1.3, 0.5), (-4.1, 0.2, 0.2), (-4.2, 0, 0.25)], blue, solid=0.1)
    fan("flukeR", (-3.3, 0, 0.1), [(-4.2, 0, 0.25), (-4.1, -0.2, 0.2), (-4.4, -1.3, 0.5)], blue, solid=0.1)
    for side, s in (("L", 1), ("R", -1)):
        fan(f"flipper{side}", (1.0, s * 1.0, -0.5), [(0.2, s * 2.0, -0.9), (0.9, s * 1.9, -0.8), (1.5, s * 1.1, -0.55)], blue, solid=0.08)
    peepers(2.4, 0.3, 0.75, size=0.2, sub=2)
    grin(3.1, -0.2, 0.55, name="mouth", r=0.05)


@model
def penguin():
    """A round little penguin (about 0.9 m)."""
    ink = mat("penguin", "#2a2f3e", 0.5)
    white = mat("penguinBelly", "#ffffff", 0.6)
    orange = mat("beak", "#ffa22b", 0.5)
    orb("body", 0.38, (0, 0, 0.4), ink, scale=(0.95, 0.9, 1.15), sub=3)
    orb("belly", 0.33, (0.2, 0, 0.36), white, scale=(0.65, 0.95, 1.05), sub=3)
    orb("head", 0.26, (0.02, 0, 0.86), ink, sub=3)
    orb("face", 0.2, (0.16, 0, 0.84), white, scale=(0.65, 1.05, 0.85), sub=2)
    cy("beak", 0.07, 0.16, (0.3, 0, 0.83), orange, rot=(0, PI / 2, 0), verts=8, r2=0.0)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"flipper{side}", 0.18, (-0.02, s * 0.34, 0.45), ink, scale=(0.5, 0.25, 1.1), rot=(s * 0.35, 0, 0), sub=2)
        orb(f"foot{side}", 0.1, (0.1, s * 0.12, 0.03), orange, scale=(1.4, 0.8, 0.35), sub=1)
    peepers(0.2, 0.93, 0.08, size=0.055, sub=2)
    blush(0.2, 0.84, 0.13, size=0.04)


@model
def pigeon():
    grey = mat("pigeon", "#9aa3b5", 0.6)
    teal = mat("pigeonNeck", "#5fb6a8", 0.5)
    orb("body", 0.18, (0, 0, 0.2), grey, scale=(1.4, 0.9, 0.9), sub=2)
    orb("neck", 0.1, (0.17, 0, 0.3), teal, scale=(1, 1, 1.2), sub=2)
    orb("head", 0.09, (0.22, 0, 0.4), grey, sub=2)
    cy("beak", 0.025, 0.07, (0.31, 0, 0.39), mat("beakDark", "#3a3f4a", 0.5), rot=(0, PI / 2, 0), verts=6, r2=0.0)
    fan("tail", (-0.2, 0, 0.22), [(-0.38, 0.06, 0.26), (-0.38, -0.06, 0.26)], grey, solid=0.02)
    for side, s in (("L", 1), ("R", -1)):
        cy(f"leg{side}", 0.012, 0.12, (0.02, s * 0.05, 0.06), mat("leg", "#ff7a7a", 0.5), verts=5)
    peepers(0.28, 0.43, 0.05, size=0.025, sub=1)


@model
def camel():
    """A friendly camel (about 2.2 m tall)."""
    tan = mat("camel", "#d9a45f", 0.7)
    dark = mat("camelDark", "#a86f35", 0.7)
    orb("body", 0.7, (0, 0, 1.35), tan, scale=(1.45, 0.75, 0.7), sub=3)
    orb("hump", 0.45, (-0.1, 0, 1.85), tan, scale=(1.1, 0.8, 0.8), sub=2)
    tb("neck", [(0.85, 0, 1.45), (1.2, 0, 1.9), (1.3, 0, 2.3)], 0.2, tan, res=4)
    orb("head", 0.24, (1.45, 0, 2.35), tan, scale=(1.5, 0.8, 0.8), sub=2)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"ear{side}", 0.06, (1.3, s * 0.14, 2.52), dark, scale=(0.6, 0.6, 1.2), sub=1)
    for i, (x, y) in enumerate(((0.65, 0.3), (0.65, -0.3), (-0.65, 0.3), (-0.65, -0.3))):
        tb(f"leg{i}", [(x, y, 1.0), (x + 0.03, y, 0.5), (x, y, 0.05)], 0.1, tan, res=3)
        cy(f"hoof{i}", 0.12, 0.08, (x, y, 0.04), dark, verts=8)
    bx("blanket", (0.9, 1.1, 0.06), (0.1, 0, 1.78), mat("blanket", "#e8453c", 0.6), bevel=0.02)
    peepers(1.62, 2.43, 0.12, size=0.06, sub=2)
    grin(1.8, 2.25, 0.08)


@model
def cow():
    """A black and white cow with a pink nose (about 1.6 m tall)."""
    white = mat("cow", "#ffffff", 0.7)
    black = mat("cowSpot", "#2a2f36", 0.6)
    pink = mat("cowNose", "#ffb3c8", 0.6)
    orb("body", 0.6, (0, 0, 0.95), white, scale=(1.5, 0.85, 0.8), sub=3)
    for i, (x, y, z, r) in enumerate(((0.3, 0.45, 1.1, 0.25), (-0.4, -0.4, 1.0, 0.3), (-0.5, 0.4, 1.25, 0.2), (0.2, -0.46, 0.8, 0.18))):
        orb(f"spot{i}", r, (x, y, z), black, scale=(1, 0.35, 0.8), sub=2)
    orb("head", 0.33, (1.0, 0, 1.3), white, scale=(1.1, 0.9, 1), sub=3)
    orb("snout", 0.22, (1.28, 0, 1.18), pink, scale=(0.8, 1.1, 0.8), sub=2)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"nostril{side}", 0.035, (1.45, s * 0.08, 1.2), mat("nostril", "#c46a8a", 0.6), sub=1)
        cy(f"horn{side}", 0.05, 0.2, (0.95, s * 0.2, 1.62), mat("horn", "#fff1c9", 0.5), rot=(s * -0.5, 0, 0), verts=6, r2=0.015)
        orb(f"ear{side}", 0.1, (0.9, s * 0.35, 1.45), white, scale=(0.5, 1.2, 0.5), sub=1)
    for i, (x, y) in enumerate(((0.55, 0.3), (0.55, -0.3), (-0.6, 0.3), (-0.6, -0.3))):
        cy(f"leg{i}", 0.1, 0.6, (x, y, 0.35), white, verts=8)
        cy(f"hoof{i}", 0.11, 0.1, (x, y, 0.05), black, verts=8)
    cy("bell", 0.08, 0.14, (1.05, 0, 0.92), mat("cowbell", "#ffc72c", 0.3, glow=0.2), verts=8, r2=0.1)
    tb("tail", [(-0.85, 0, 1.1), (-1.0, 0, 0.9), (-1.0, 0, 0.6)], 0.03, white, res=3)
    peepers(1.15, 1.45, 0.14, size=0.07, sub=2)


@model
def pig():
    pink = mat("pig", "#ffb3c8", 0.6)
    dark = mat("pigDark", "#e27aa0", 0.6)
    orb("body", 0.45, (0, 0, 0.5), pink, scale=(1.3, 0.95, 0.9), sub=3)
    orb("head", 0.3, (0.55, 0, 0.62), pink, sub=3)
    cy("snout", 0.13, 0.12, (0.84, 0, 0.58), dark, rot=(0, PI / 2, 0), verts=12)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"nostril{side}", 0.025, (0.91, s * 0.04, 0.59), mat("nostril", "#a84f75", 0.6), sub=1)
        fan(f"ear{side}", (0.5, s * 0.15, 0.85), [(0.62, s * 0.3, 1.0), (0.42, s * 0.28, 0.98)], dark, solid=0.03)
    for i, (x, y) in enumerate(((0.3, 0.22), (0.3, -0.22), (-0.3, 0.22), (-0.3, -0.22))):
        cy(f"leg{i}", 0.08, 0.2, (x, y, 0.1), pink, verts=8)
    tb("tail", [(-0.55, 0, 0.6), (-0.65, 0.05, 0.7), (-0.6, -0.05, 0.75), (-0.66, 0, 0.8)], 0.02, dark, res=4)
    peepers(0.78, 0.75, 0.1, size=0.05, sub=2)


@model
def gull():
    """A seagull gliding (centred on the origin)."""
    white = mat("gull", "#ffffff", 0.6)
    grey = mat("gullWing", "#b5bdcc", 0.6)
    orb("body", 0.18, (0, 0, 0), white, scale=(1.6, 0.8, 0.8), sub=2)
    orb("head", 0.1, (0.28, 0, 0.06), white, sub=2)
    cy("beak", 0.03, 0.12, (0.4, 0, 0.05), mat("beak", "#ffc72c", 0.5), rot=(0, PI / 2, 0), verts=6, r2=0.0)
    for side, s in (("L", 1), ("R", -1)):
        fan(f"wing{side}", (0.05, s * 0.1, 0.05), [(0.1, s * 0.5, 0.15), (-0.05, s * 0.9, 0.05), (-0.2, s * 0.4, 0.05)], grey, solid=0.02)
    fan("tail", (-0.25, 0, 0), [(-0.45, 0.08, 0.02), (-0.45, -0.08, 0.02)], white, solid=0.02)
    peepers(0.34, 0.1, 0.05, size=0.025, sub=1)


@model
def starfish():
    star_mesh("star", 0.4, 0.17, 0.1, (0, 0, 0.05), mat("starfish", "#ff7a59", 0.6))
    for i in range(5):
        a = i / 5 * TAU + PI / 2
        orb(f"dot{i}", 0.03, (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.11), mat("starDot", "#ffe0c9", 0.6), sub=1)


# =============================================================================================
# Reef and sea
# =============================================================================================

@model
def sunken_ship():
    """A cartoon shipwreck lying on the sea floor, about 8 m long."""
    wood = mat("shipWood", "#8a5a36", 0.8)
    dark = mat("shipDark", "#5a3a22", 0.8)
    # A boat hull (pointed bow at +X) lying tipped over on the sand.
    orb("hull", 1.0, (0, 0, 0.8), wood, scale=(3.6, 1.4, 1.0), rot=(0.35, 0, 0), sub=2)
    bx("deck", (6.4, 2.2, 0.15), (0, -0.25, 1.55), dark, bevel=0.03, rot=(0.35, 0, 0))
    for i in range(3):
        bx(f"plank{i}", (6.6, 0.06, 0.08), (0, 1.3, 0.45 + i * 0.35), dark, bevel=0.0, rot=(0.35, 0, 0))
    cy("mast", 0.12, 4.5, (0.5, -0.9, 3.3), dark, verts=8, rot=(0.35, 0.1, 0))
    ribbon("sail", [(0.6, -1.2, 4.6), (0.75, -0.6, 3.8), (0.7, -0.8, 2.6)], [0.7, 0.9, 0.6], (1, 0, 0), mat("sail", "#e9dfc9", 0.8), solid=0.03)
    for i in range(3):
        cy(f"porthole{i}", 0.2, 0.06, (-1.5 + i * 1.5, 1.35, 0.95), mat("porthole", "#ffc72c", 0.4), rot=(PI / 2 - 0.35, 0, 0), verts=12)
    gem("rock", 0.8, (2.5, -1, 0.2), mat("rock", "#6b7a99", 0.9), scale=(1.5, 1.2, 0.6), sub=1)


@model
def treasure_chest():
    wood = mat("chestWood", "#a0663a", 0.7)
    gold = mat("chestGold", "#ffc72c", 0.3, glow=0.3)
    bx("box", (0.9, 1.2, 0.55), (0, 0, 0.28), wood, bevel=0.04)
    # The lid is tipped open at the back.
    bx("lid", (0.9, 1.22, 0.14), (-0.55, 0, 0.95), wood, bevel=0.04, rot=(0, -1.25, 0))
    for y in (-0.45, 0.45):
        bx(f"band{y}", (0.95, 0.06, 0.6), (0, y, 0.3), gold, bevel=0.0)
    bx("lock", (0.06, 0.18, 0.2), (0.46, 0, 0.5), gold, bevel=0.02)
    for i in range(7):
        orb(f"coin{i}", 0.09, (0.1 * math.cos(i), 0.4 * math.sin(i * 2.1), 0.64 + 0.04 * (i % 3)), gold, scale=(1, 1, 0.3), sub=1)


@model
def clam():
    """A giant clam, open, with a glowing pearl."""
    shell = mat("clam", "#ff9ec8", 0.5)
    inner = mat("clamInner", "#ffe3ef", 0.6)
    lathe("bottom", [(0, 0), (0.9, 0.05), (1.1, 0.3)], shell, segs=16, scale=(1, 1.1, 1), fn=lambda x, y, z, a, r: (x, y, z + 0.06 * math.sin(a * 8)))
    lathe("top", [(0, 0), (0.9, 0.05), (1.1, 0.3)], shell, segs=16, loc=(-0.35, 0, 0.45), rot=(0, -1.9, 0), scale=(1, 1.1, 1), fn=lambda x, y, z, a, r: (x, y, z + 0.06 * math.sin(a * 8)))
    orb("inside", 0.8, (0.05, 0, 0.2), inner, scale=(1, 1.1, 0.12), sub=2)
    orb("pearl", 0.3, (0.1, 0, 0.45), mat("pearl", "#ffffff", 0.2, glow=1.2), sub=3)


# =============================================================================================
# Venice
# =============================================================================================

def venice_house_body(name, color, floors=3, width=3.0, depth=3.0, roof="#c9553a"):
    wall = mat(f"{name}Wall", color, 0.8)
    trim = mat("trim", "#fbf3e2", 0.7)
    glass = mat("glass", "#3b4a7a", 0.4)
    shutter = mat("shutter", "#3f9a6a", 0.6)
    fh = 1.6
    H = floors * fh + 0.5
    bx("walls", (depth, width, H), (0, 0, H / 2), wall, bevel=0.04)
    bx("roof", (depth + 0.3, width + 0.3, 0.25), (0, 0, H + 0.12), mat("roofTile", roof, 0.8), bevel=0.05)
    for f in range(floors):
        z = 0.9 + f * fh
        bx(f"ledge{f}", (0.12, width + 0.05, 0.08), (depth / 2 + 0.03, 0, z - 0.55), trim, bevel=0.0)
        for i, y in enumerate((-width * 0.27, width * 0.27)):
            if f == 0 and i == 0:
                arch_door = bx("door", (0.1, 0.8, 1.25), (depth / 2 + 0.02, y, 0.62), mat("door", "#6b3a22", 0.7), bevel=0.02)
                continue
            win(f"win{f}{i}", depth / 2 + 0.02, y, z + 0.1, 0.55, 0.8, glass, trim)
            bx(f"shutterA{f}{i}", (0.04, 0.2, 0.85), (depth / 2 + 0.04, y - 0.4, z + 0.1), shutter, bevel=0.0)
            bx(f"shutterB{f}{i}", (0.04, 0.2, 0.85), (depth / 2 + 0.04, y + 0.4, z + 0.1), shutter, bevel=0.0)
        if f == 1:
            bx("flowerBox", (0.25, width * 0.7, 0.18), (depth / 2 + 0.12, 0, z - 0.35), mat("box", "#8a5a36", 0.8), bevel=0.02)
            for k in range(6):
                orb(f"flower{k}", 0.08, (depth / 2 + 0.2, -width * 0.3 + k * width * 0.12, z - 0.22), mat(f"fl{k % 3}", ["#ff4f7b", "#ffe14d", "#b76ef0"][k % 3], 0.5), sub=1)
    cy("chimney", 0.15, 0.6, (-depth * 0.25, width * 0.3, H + 0.5), wall, verts=8, r2=0.2)


@model
def venice_house():
    venice_house_body("vh", "#f4a05a")


@model
def venice_house2():
    venice_house_body("vh2", "#e8736a", floors=4, width=2.6, roof="#a8452e")


@model
def venice_house3():
    venice_house_body("vh3", "#f6d27a", floors=3, width=3.4, roof="#c9553a")


@model
def venice_pole():
    """A striped mooring pole with a gold cap, standing in the canal (about 4 m)."""
    for i in range(6):
        cy(f"band{i}", 0.13, 0.6, (0, 0, 0.3 + i * 0.6), mat(f"pole{i % 2}", ["#3b6fd0", "#ffffff"][i % 2], 0.6), verts=10)
    orb("cap", 0.18, (0, 0, 3.75), mat("gold", "#ffc72c", 0.3, glow=0.3), sub=2)


# =============================================================================================
# Antarctica
# =============================================================================================

@model
def iceberg():
    ice = mat("ice", "#eaf7ff", 0.4)
    blue = mat("iceBlue", "#a6dcff", 0.4)
    gem("berg", 2.0, (0, 0, 1.2), ice, scale=(1.4, 1.2, 1.3), sub=1)
    gem("peak", 1.1, (0.4, 0.3, 2.9), ice, scale=(0.9, 0.8, 1.4), sub=1)
    gem("side", 1.0, (-1.4, -0.6, 0.8), blue, scale=(1, 0.9, 0.9), sub=0)


# =============================================================================================
# Egypt
# =============================================================================================

@model
def pyramid():
    """A big stepped sandstone pyramid with a gold cap (about 12 m wide)."""
    sand = mat("sandstone", "#e8c27a", 0.9)
    edge = mat("sandEdge", "#d4a95f", 0.9)
    steps = 7
    for i in range(steps):
        w = 12 - i * 1.6
        bx(f"step{i}", (w, w, 1.0), (0, 0, 0.5 + i * 1.0), sand if i % 2 == 0 else edge, bevel=0.05)
    cy("cap", 1.0, 1.4, (0, 0, steps + 0.7), mat("gold", "#ffc72c", 0.3, glow=0.4), verts=4, r2=0.0, rot=(0, 0, PI / 4))
    bx("door", (0.2, 1.4, 2.0), (6.05, 0, 1.0), mat("doorway", "#3a2a1a", 0.9), bevel=0.0)


@model
def sphinx():
    """A friendly cartoon sphinx lying down, about 6 m long, facing +X."""
    sand = mat("sphinx", "#e3b96b", 0.9)
    stripe = mat("nemes", "#3b6fd0", 0.6)
    gold = mat("nemesGold", "#ffc72c", 0.4)
    bx("base", (6.0, 2.6, 0.5), (0, 0, 0.25), mat("plinth", "#d4a95f", 0.9), bevel=0.05)
    orb("body", 1.2, (-0.8, 0, 1.3), sand, scale=(2.0, 0.9, 0.75), sub=3)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"paw{side}", 0.4, (1.6, s * 0.7, 0.75), sand, scale=(2.2, 0.8, 0.6), sub=2)
    orb("head", 0.8, (1.3, 0, 2.5), sand, scale=(0.9, 0.85, 1.0), sub=3)
    for side, s in (("L", 1), ("R", -1)):
        fan(f"headdress{side}", (1.2, s * 0.55, 2.8), [(0.9, s * 1.1, 2.4), (1.0, s * 1.0, 1.7), (1.3, s * 0.7, 1.8)], stripe, solid=0.08)
    torus("band", 0.72, 0.08, (1.3, 0, 2.95), gold, seg=16, mseg=4)
    tb("tail", [(-2.6, 0.2, 0.9), (-3.0, 0.8, 0.7), (-2.6, 1.2, 0.6)], 0.1, sand, res=3)
    peepers(1.95, 2.6, 0.3, size=0.16, sub=2)
    grin(2.05, 2.15, 0.25)


@model
def obelisk():
    stone = mat("obelisk", "#d9b36a", 0.9)
    cy("shaft", 0.5, 6.0, (0, 0, 3.4), stone, verts=4, r2=0.38, rot=(0, 0, PI / 4))
    cy("tip", 0.38, 0.8, (0, 0, 6.8), mat("gold", "#ffc72c", 0.3, glow=0.4), verts=4, r2=0.0, rot=(0, 0, PI / 4))
    bx("base", (1.2, 1.2, 0.4), (0, 0, 0.2), mat("base", "#c49a54", 0.9), bevel=0.04)
    for i in range(4):
        orb(f"glyphDot{i}", 0.07, (0.4, 0, 1.6 + i * 1.0), mat("glyph", "#3b6fd0", 0.6), scale=(0.3, 1, 1), sub=1)


@model
def urn():
    clay = mat("urn", "#d9824a", 0.8)
    lathe("pot", [(0.15, 0), (0.3, 0.1), (0.42, 0.45), (0.35, 0.8), (0.2, 0.95), (0.25, 1.05), (0.22, 1.08)], clay, segs=14)
    torus("stripeBand", 0.41, 0.03, (0, 0, 0.5), mat("urnStripe", "#3b6fd0", 0.6), seg=14, mseg=3)


@model
def alp_peak():
    """A far-off snowy mountain peak for the skyline (about 20 m tall, 20 m across): craggy grey
    rock with a jagged snow cap."""
    rock = mat("peakRock", "#8f8fa0", 0.9)
    snow = mat("peakSnow", "#ffffff", 0.7)
    crag = lambda k: (lambda x, y, z, a, r: (x * (1 + 0.16 * math.sin(a * 3 + z * 0.3) + 0.09 * math.cos(a * 7 - z * 0.5)) * k,
                                             y * (1 + 0.16 * math.sin(a * 3 + z * 0.3) + 0.09 * math.cos(a * 7 - z * 0.5)) * k,
                                             z + (1.3 * math.sin(a * 6) + 0.6 * math.sin(a * 11) if z < 11.5 else 0)))
    lathe("peak", [(0, 0), (10, 0), (8.2, 4.5), (6.2, 9), (4.0, 13.5), (2.0, 17.5), (0.5, 19.6), (0, 20)], rock, segs=22, smooth=False, fn=crag(1.0))
    lathe("snowcap", [(4.6, 11), (4.1, 13.5), (2.1, 17.5), (0.55, 19.6), (0, 20.1)], snow, segs=22, smooth=False, fn=crag(1.05))


# =============================================================================================
# County fair and farm
# =============================================================================================

@model
def barn():
    """A red barn with white trim and a hayloft (about 7 m wide, facing +X)."""
    red = mat("barnRed", "#d8453c", 0.8)
    white = mat("barnTrim", "#ffffff", 0.7)
    roof = mat("barnRoof", "#6b4a3a", 0.8)
    bx("walls", (6.0, 7.0, 4.0), (0, 0, 2.0), red, bevel=0.05)
    for side, s in (("L", 1), ("R", -1)):
        bx(f"roof{side}", (6.4, 4.3, 0.2), (0, s * 1.8, 5.2), roof, bevel=0.03, rot=(-s * 0.58, 0, 0))
    mesh("gable", [(3.01, -3.5, 4.0), (3.01, 3.5, 4.0), (3.01, 0, 6.3), (-3.01, -3.5, 4.0), (-3.01, 3.5, 4.0), (-3.01, 0, 6.3)],
         [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], red, smooth=False)
    bx("door", (0.1, 2.6, 3.0), (3.03, 0, 1.5), red, bevel=0.0)
    for a in (0.86, -0.86):
        bx(f"doorX{a}", (0.12, 0.15, 3.7), (3.06, 0, 1.5), white, bevel=0.0, rot=(a, 0, 0))
    bx("doorFrame", (0.12, 2.8, 0.15), (3.06, 0, 3.0), white, bevel=0.0)
    bx("loft", (0.1, 1.2, 1.0), (3.03, 0, 4.7), mat("loft", "#3a2a1a", 0.8), bevel=0.0)
    for x in (-3.02, 3.02):
        for z in (0.05, 3.95):
            bx(f"trim{x}{z}", (0.1, 7.05, 0.15), (x, 0, z), white, bevel=0.0)


@model
def windmill():
    """A farm windmill tower (the blades are `windmill_blades`, mounted at (0.4, 0, 6.2))."""
    wood = mat("millWood", "#c98a4b", 0.8)
    for i, (x, y) in enumerate(((0.8, 0.8), (0.8, -0.8), (-0.8, 0.8), (-0.8, -0.8))):
        tb(f"leg{i}", [(x, y, 0), (x * 0.3, y * 0.3, 6.0)], 0.07, wood, res=2)
    for z in (1.5, 3.2, 4.8):
        k = 1 - z / 6.0 * 0.7
        for i, (a, b) in enumerate((((0.8, 0.8), (0.8, -0.8)), ((0.8, -0.8), (-0.8, -0.8)), ((-0.8, -0.8), (-0.8, 0.8)), ((-0.8, 0.8), (0.8, 0.8)))):
            tb(f"brace{z}{i}", [(a[0] * k, a[1] * k, z), (b[0] * k, b[1] * k, z)], 0.04, wood, res=2)
    bx("box", (0.7, 0.5, 0.5), (0.1, 0, 6.2), mat("millRed", "#d8453c", 0.7), bevel=0.05)
    fan("vane", (-0.2, 0, 6.2), [(-1.3, 0, 6.6), (-1.3, 0, 5.8)], mat("vane", "#ffffff", 0.7), solid=0.04)


@model
def windmill_blades():
    """Windmill blades, centred on the hub, spinning around the X axis."""
    white = mat("blade", "#ffffff", 0.7)
    red = mat("bladeTip", "#d8453c", 0.7)
    cy("hub", 0.2, 0.2, (0, 0, 0), mat("hub", "#3a3f4a", 0.6), rot=(0, PI / 2, 0), verts=10)
    for i in range(8):
        a = i / 8 * TAU
        bx(f"blade{i}", (0.03, 0.35, 1.8), (0, math.cos(a) * 1.1, math.sin(a) * 1.1), white if i % 2 else red, bevel=0.0, rot=(-a + PI / 2, 0, 0))


@model
def haybale():
    hay = mat("hay", "#f2c46d", 0.9)
    cy("bale", 0.8, 1.1, (0, 0, 0.8), hay, rot=(PI / 2, 0, 0), verts=14, bevel=0.06)
    for side, s in (("L", 1), ("R", -1)):
        torus(f"swirl{side}", 0.4, 0.04, (0, s * 0.56, 0.8), mat("hayDark", "#d9a24a", 0.9), rot=(PI / 2, 0, 0), seg=12, mseg=3)


@model
def corn():
    """A tall corn stalk with a cob and floppy leaves (about 2.4 m)."""
    green = mat("stalk", "#5cc65a", 0.7)
    tb("stalk", [(0, 0, 0), (0.05, 0, 1.2), (0, 0, 2.4)], 0.05, green, res=3)
    for i, (z, a) in enumerate(((0.6, 0.0), (1.0, 2.2), (1.4, 4.1), (1.8, 1.0))):
        c, s = math.cos(a), math.sin(a)
        ribbon(f"leaf{i}", [(0, 0, z), (c * 0.4, s * 0.4, z + 0.25), (c * 0.75, s * 0.75, z + 0.05)], [0.08, 0.12, 0.03], (-s, c, 0), green, solid=0.015)
    orb("cob", 0.12, (0.12, 0, 1.4), mat("cob", "#ffd23f", 0.6), scale=(0.9, 0.9, 2.2), sub=2)
    ribbon("husk", [(0.1, 0, 1.15), (0.2, 0, 1.4), (0.14, 0, 1.65)], [0.06, 0.12, 0.04], (0, 1, 0), green, solid=0.015)
    ribbon("tassel", [(0, 0, 2.35), (0.1, 0, 2.6), (0.2, 0, 2.55)], [0.02, 0.05, 0.01], (0, 1, 0), mat("tassel", "#f2c46d", 0.8), solid=0.01)


@model
def pumpkin():
    orange = mat("pumpkin", "#ff8a1c", 0.6)
    lathe("pumpkin", [(0, 0.02), (0.35, 0.05), (0.55, 0.3), (0.5, 0.55), (0.25, 0.68), (0, 0.66)], orange, segs=16,
          fn=lambda x, y, z, a, r: (x * (1 + 0.08 * math.cos(a * 8)), y * (1 + 0.08 * math.cos(a * 8)), z))
    tb("stem", [(0, 0, 0.62), (0.03, 0, 0.8), (0.08, 0, 0.86)], 0.05, mat("stem", "#5cc65a", 0.7), res=2)


@model
def sunflower():
    stem = mat("sfStem", "#4db35a", 0.7)
    tb("stem", [(0, 0, 0), (0.05, 0, 1.0), (0, 0, 1.9)], 0.05, stem, res=3)
    ribbon("leaf", [(0, 0, 0.8), (0.25, 0.1, 0.95), (0.45, 0.2, 0.85)], [0.05, 0.15, 0.03], (0, 1, 0), stem, solid=0.015)
    cy("face", 0.26, 0.1, (0.05, 0, 2.0), mat("seeds", "#6b3a22", 0.8), rot=(0, PI / 2, 0), verts=14)
    for i in range(12):
        a = i / 12 * TAU
        orb(f"petal{i}", 0.13, (0.02, math.cos(a) * 0.38, 2.0 + math.sin(a) * 0.38), mat("petal", "#ffd23f", 0.6), scale=(0.25, 0.5, 1.1), rot=(-a + PI / 2, 0, 0), sub=1)
    peepers(0.12, 2.06, 0.08, size=0.05, sub=2)
    grin(0.12, 1.92, 0.08)


# =============================================================================================
# Swiss Alps
# =============================================================================================

@model
def chalet():
    """A Swiss chalet: wooden walls, a deep snowy roof and red geranium boxes (facing +X)."""
    wood = mat("chaletWood", "#b0703a", 0.8)
    dark = mat("chaletDark", "#6b3a22", 0.8)
    snow = mat("roofSnow", "#f4faff", 0.6)
    base = mat("chaletStone", "#b5b0c6", 0.9)
    bx("base", (4.4, 5.4, 1.2), (0, 0, 0.6), base, bevel=0.04)
    bx("walls", (4.2, 5.2, 2.6), (0, 0, 2.5), wood, bevel=0.04)
    for side, s in (("L", 1), ("R", -1)):
        bx(f"roof{side}", (5.2, 3.4, 0.25), (0, s * 1.45, 4.6), dark, bevel=0.03, rot=(-s * 0.55, 0, 0))
        bx(f"snow{side}", (5.2, 3.3, 0.18), (0, s * 1.43, 4.8), snow, bevel=0.05, rot=(-s * 0.55, 0, 0))
    mesh("gable", [(2.11, -2.6, 3.8), (2.11, 2.6, 3.8), (2.11, 0, 5.4), (-2.11, -2.6, 3.8), (-2.11, 2.6, 3.8), (-2.11, 0, 5.4)],
         [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], wood, smooth=False)
    bx("balcony", (0.8, 5.4, 0.12), (2.5, 0, 2.6), dark, bevel=0.0)
    for i in range(9):
        bx(f"rail{i}", (0.06, 0.08, 0.6), (2.85, -2.6 + i * 0.65, 2.95), dark, bevel=0.0)
    bx("railTop", (0.1, 5.4, 0.08), (2.85, 0, 3.25), dark, bevel=0.0)
    glass = mat("glass", "#3b4a7a", 0.4)
    trim = mat("trim", "#ffffff", 0.7)
    for i, y in enumerate((-1.4, 1.4)):
        win(f"win{i}", 2.11, y, 2.0, 0.8, 0.9, glass, trim)
        bx(f"geranium{i}", (0.25, 1.0, 0.2), (2.25, y, 1.45), dark, bevel=0.02)
        for k in range(4):
            orb(f"flower{i}{k}", 0.09, (2.3, y - 0.35 + k * 0.23, 1.62), mat("geranium", "#ff3b3b", 0.5), sub=1)
    bx("door", (0.1, 1.0, 1.8), (2.12, 0, 1.9), dark, bevel=0.02)
    bx("heartDot", (0.05, 0.25, 0.22), (2.2, 0, 3.8), mat("heart", "#ff3b3b", 0.5), bevel=0.05)


@model
def swiss_flag():
    cy("pole", 0.06, 4.0, (0, 0, 2.0), mat("flagPole", "#e8eef6", 0.4), verts=8)
    orb("knob", 0.1, (0, 0, 4.05), mat("gold", "#ffc72c", 0.3), sub=1)
    bx("flag", (0.04, 1.2, 1.2), (0, 0.66, 3.4), mat("flagRed", "#ff3b3b", 0.6), bevel=0.0)
    bx("crossA", (0.06, 0.7, 0.22), (0, 0.66, 3.4), mat("cross", "#ffffff", 0.6), bevel=0.0)
    bx("crossB", (0.06, 0.22, 0.7), (0, 0.66, 3.4), mat("cross", "#ffffff", 0.6), bevel=0.0)


# =============================================================================================
# Giant's kitchen (everything is huge: the hero is the size of a cereal piece)
# =============================================================================================

@model
def cereal_box():
    """A giant cereal box (8 m tall) with a rainbow cereal-bowl picture on the front."""
    bx("box", (2.4, 6.0, 8.0), (0, 0, 4.0), mat("cerealBox", "#ff5e5e", 0.7), bevel=0.08)
    bx("panel", (0.05, 5.0, 3.6), (1.22, 0, 3.4), mat("panel", "#ffe14d", 0.6), bevel=0.0)
    cy("bowl", 1.4, 0.2, (1.27, 0, 3.0), mat("bowl", "#4aa8ff", 0.6), rot=(0, PI / 2, 0), verts=16)
    for i, c in enumerate(["#ff5e5e", "#ffa53a", "#62d66b", "#b76ef0", "#ffe14d"]):
        torus(f"ring{i}", 0.25, 0.1, (1.33, -0.9 + i * 0.45, 3.5 + (i % 2) * 0.3), mat(f"cer{i}", c, 0.6), rot=(0, PI / 2, 0), seg=10, mseg=4)
    bx("stripe", (0.05, 6.0, 0.8), (1.22, 0, 6.6), mat("title", "#ffffff", 0.6), bevel=0.0)
    star_mesh("starDot", 0.5, 0.22, 0.08, (1.25, 1.8, 6.6), mat("star", "#ffe14d", 0.5), rot=(0, PI / 2, 0))
    # Yellow side panels with a wavy stripe, so it looks like a cereal box from the side too.
    for side, sgn in (("L", 1), ("R", -1)):
        bx(f"side{side}", (2.0, 0.05, 6.6), (0, sgn * 3.02, 4.0), mat("sidePanel", "#ffe14d", 0.6), bevel=0.0)
        for i, c in enumerate(["#62d66b", "#4aa8ff", "#b76ef0"]):
            bx(f"sideStripe{side}{i}", (2.0, 0.06, 0.3), (0, sgn * 3.04, 2.2 + i * 1.6), mat(f"sideStripe{i}", c, 0.6), bevel=0.0)


@model
def milk_carton():
    """A giant gable-top milk carton (about 8 m tall): a peaked top with the sealed fin along it,
    a blue band round the middle, and a label on the front (+X): a white milk drop and cow spots."""
    white = mat("carton", "#ffffff", 0.7)
    blue = mat("cartonBlue", "#4aa8ff", 0.6)
    dark = mat("cowSpot", "#2a2f36", 0.6)
    bx("carton", (3.0, 3.0, 6.0), (0, 0, 3.0), white, bevel=0.06)
    # The peaked top: two roof panels meeting at a ridge, with triangular ends.
    w, h0, h1 = 1.5, 6.0, 7.5
    mesh("gable", [(-w, -w, h0), (w, -w, h0), (w, w, h0), (-w, w, h0), (-w, 0, h1), (w, 0, h1)],
         [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], white, smooth=False)
    bx("fin", (3.0, 0.14, 0.55), (0, 0, h1 + 0.2), white, bevel=0.03)
    cy("spout", 0.28, 0.25, (1.3, -0.45, 6.9), blue, rot=(0.6, 0, 0), verts=10)
    bx("band", (3.06, 3.06, 1.6), (0, 0, 2.2), blue, bevel=0.0)
    bx("topBand", (3.06, 3.06, 0.35), (0, 0, 5.6), blue, bevel=0.0)
    # The label: a white milk drop on the blue band, and cow spots above it.
    orb("drop", 0.55, (1.55, 0, 2.15), white, scale=(0.15, 1, 1.1), sub=2)
    cone("dropTip", 0.4, 0.6, (1.55, 0, 2.95), white, verts=10)
    for i, (y, z, r) in enumerate(((0.6, 4.2, 0.45), (-0.7, 3.6, 0.35), (-0.3, 4.8, 0.25), (0.9, 3.3, 0.22))):
        cy(f"spot{i}", r, 0.06, (1.52, y, z), dark, rot=(0, PI / 2, 0), verts=10)
        cy(f"spotSide{i}", r, 0.06, (-z * 0.1 + 0.2, 1.52, z - 0.2), dark, rot=(PI / 2, 0, 0), verts=10)


@model
def mug():
    """A giant mug (4 m tall), open at the top."""
    m = mat("mug", "#4aa8ff", 0.5)
    lathe("cup", [(0, 0.05), (1.7, 0.05), (1.8, 0.4), (1.8, 4.0), (1.62, 4.0), (1.62, 0.3), (0, 0.3)], m, segs=18)
    torus("handle", 0.9, 0.22, (0, 1.9, 2.1), m, rot=(PI / 2, 0, 0), seg=14, mseg=6)
    torus("stripeRing", 1.82, 0.05, (0, 0, 3.0), mat("mugStripe", "#ffffff", 0.6), seg=18, mseg=3)


@model
def apple():
    lathe("apple", [(0, 0.05), (0.55, 0.15), (0.8, 0.6), (0.7, 1.15), (0.35, 1.3), (0, 1.2)], mat("apple", "#ff4d4d", 0.4), segs=16)
    tb("stem", [(0, 0, 1.15), (0.05, 0, 1.45)], 0.05, mat("stem", "#6b3a22", 0.8), res=2)
    ribbon("leaf", [(0.03, 0, 1.4), (0.25, 0.05, 1.5), (0.45, 0.05, 1.45)], [0.03, 0.1, 0.02], (0, 1, 0), mat("leaf", "#5cc65a", 0.6), solid=0.02)
    orb("shine", 0.15, (0.45, 0.35, 0.95), mat("shine", "#ffffff", 0.2), scale=(0.3, 0.6, 0.9), sub=1)


@model
def salt_shaker():
    lathe("glass", [(0, 0), (0.9, 0), (1.0, 0.2), (1.0, 2.6), (0.9, 2.8)], mat("saltGlass", "#e8f6ff", 0.2), segs=14)
    lathe("cap", [(0.9, 2.75), (0.95, 2.9), (0.8, 3.3), (0, 3.4)], mat("saltCap", "#c9d1dd", 0.3), segs=14)
    for i in range(5):
        a = i / 5 * TAU
        orb(f"hole{i}", 0.06, (math.cos(a) * 0.35, math.sin(a) * 0.35, 3.37), INK(), scale=(1, 1, 0.3), sub=1)


# =============================================================================================
# Sky kingdom
# =============================================================================================

@model
def cloud_castle():
    """A little white castle with pink roofs for the sky kingdom (about 5 m tall)."""
    white = mat("castleWhite", "#fbf9ff", 0.6)
    pink = mat("castlePink", "#ff9ec8", 0.5)
    bx("keep", (2.6, 2.6, 3.0), (0, 0, 1.5), white, bevel=0.05)
    for i, (x, y) in enumerate(((1.4, 1.4), (1.4, -1.4), (-1.4, 1.4), (-1.4, -1.4))):
        cy(f"tower{i}", 0.6, 3.8, (x, y, 1.9), white, verts=12)
        cy(f"roof{i}", 0.75, 1.3, (x, y, 4.45), pink, verts=12, r2=0.0)
        tb(f"flagpole{i}", [(x, y, 5.1), (x, y, 5.7)], 0.02, INK(), res=2)
        fan(f"flag{i}", (x, y, 5.65), [(x + 0.4, y, 5.55), (x, y, 5.45)], mat("flag", "#ffe14d", 0.5), solid=0.02)
    cy("roofMain", 1.6, 1.6, (0, 0, 3.8), pink, verts=4, r2=0.0, rot=(0, 0, PI / 4))
    bx("door", (0.1, 0.9, 1.4), (1.31, 0, 0.7), mat("castleDoor", "#b76ef0", 0.6), bevel=0.02)


@model
def alp_peak():
    """A far-off snowy mountain peak for the skyline (about 20 m tall, 20 m across): craggy grey
    rock with a jagged snow cap."""
    rock = mat("peakRock", "#8f8fa0", 0.9)
    snow = mat("peakSnow", "#ffffff", 0.7)
    crag = lambda k: (lambda x, y, z, a, r: (x * (1 + 0.16 * math.sin(a * 3 + z * 0.3) + 0.09 * math.cos(a * 7 - z * 0.5)) * k,
                                             y * (1 + 0.16 * math.sin(a * 3 + z * 0.3) + 0.09 * math.cos(a * 7 - z * 0.5)) * k,
                                             z + (1.3 * math.sin(a * 6) + 0.6 * math.sin(a * 11) if z < 11.5 else 0)))
    lathe("peak", [(0, 0), (10, 0), (8.2, 4.5), (6.2, 9), (4.0, 13.5), (2.0, 17.5), (0.5, 19.6), (0, 20)], rock, segs=22, smooth=False, fn=crag(1.0))
    lathe("snowcap", [(4.6, 11), (4.1, 13.5), (2.1, 17.5), (0.55, 19.6), (0, 20.1)], snow, segs=22, smooth=False, fn=crag(1.05))


# =============================================================================================
# County fair: the scarecrow boss and his crows
# =============================================================================================

@model
def crow():
    """A cheeky black crow (an enemy): wings are groups wingL / wingR that flap."""
    black = mat("body", "#2e2b3a", 0.5)
    sheen = mat("sheen", "#4b4f8f", 0.4)
    orb("torso", 0.28, (0, 0, 0), black, scale=(1.3, 0.95, 0.95), subsurf=1)
    orb("head", 0.2, (0.3, 0, 0.18), black, sub=2)
    orb("chest", 0.17, (0.2, 0, -0.06), sheen, scale=(0.8, 1, 0.9))
    cone("beak", 0.08, 0.26, (0.55, 0, 0.16), mat("beak", "#ffb400", 0.5), rot=(0, PI / 2, 0), verts=10)
    peepers(0.43, 0.26, 0.09, 0.07)
    brows(0.46, 0.33, 0.09, width=0.06, tilt=0.03, r=0.015)
    for i, a in enumerate((-0.35, 0, 0.35)):
        ribbon(f"tail{i}", [(-0.3, 0, 0), (-0.5, a * 0.3, 0.02), (-0.7, a * 0.5, 0.05)], [0.07, 0.08, 0.05], (0, 1, 0), black, solid=0.02)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"foot{side}", 0.04, (0.02, s * 0.1, -0.28), mat("feet", "#ffb400", 0.5), sub=1)
        rim = [(0.15, 0.0, 0.05), (0.18, 0.3, 0.12), (0.1, 0.6, 0.12), (0.0, 0.8, 0.05), (-0.12, 0.72, 0.0),
               (-0.2, 0.55, -0.02), (-0.25, 0.35, -0.02), (-0.2, 0.1, -0.02)]
        mem = fan(f"feathers{side}", (0, s * 0.22, 0.02), [(x, s * (0.22 + u), z) for x, u, z in rim], black, solid=0.03)
        tip = fan(f"tips{side}", (-0.05, s * 0.7, 0.02), [(0.0, s * 0.8, 0.05), (-0.1, s * 0.95, 0.02), (-0.2, s * 0.85, -0.01), (-0.12, s * 0.72, 0.0)], sheen, solid=0.03)
        group(f"wing{side}", [mem, tip], loc=(0, s * 0.22, 0.05))


@model
def boss_scarecrow():
    """The Scarecrow King of the county fair: a burlap-sack head with a stitched grin, a straw
    hat with a crow on it, a patched plaid shirt, overalls, straw tufts everywhere, hopping on
    his post. The arms (armL / armR, held straight out) flap."""
    pole = mat("pole", "#8a5a36", 0.8)
    burlap = mat("burlap", "#e0c48a", 0.9)
    stitch = mat("stitch", "#5a3a22", 0.8)
    straw = mat("straw", "#f2c94c", 0.8)
    plaid = mat("plaid", "#d8453c", 0.7)
    check = mat("check", "#8a1f2a", 0.7)
    denim = mat("denim", "#3b6fd0", 0.7)
    patch = mat("patch", "#ffd23f", 0.7)
    hatm = mat("hat", "#c9954a", 0.8)
    band = mat("band", "#7b4fe0", 0.6)
    # The post he hops on.
    cy("post", 0.16, 2.4, (0, 0, 1.2), pole, verts=10)
    # Overalls (the lower body) and the plaid shirt (the chest).
    lathe("overalls", [(0.0, 1.9), (0.62, 1.95), (0.78, 2.3), (0.8, 2.8), (0.74, 3.0), (0.0, 3.0)], denim, segs=18)
    lathe("shirt", [(0.0, 2.95), (0.8, 2.95), (0.82, 3.4), (0.72, 3.85), (0.4, 4.05), (0.0, 4.05)], plaid, segs=18)
    for i, z in enumerate((3.1, 3.45, 3.8)):
        torus(f"plaidBand{i}", 0.8 - (z - 3.1) * 0.12, 0.035, (0, 0, z), check, seg=24, mseg=4)
    for i in range(6):
        a = i / 6 * TAU
        bx(f"plaidLine{i}", (0.05, 0.05, 1.0), (math.cos(a) * 0.79, math.sin(a) * 0.79, 3.45), check, bevel=0.0, rot=(0, 0, a))
    # The bib and straps of the overalls, with a patch and two buttons.
    bx("bib", (0.1, 0.8, 0.75), (0.76, 0, 3.15), denim, bevel=0.03)
    bx("bibPatch", (0.05, 0.3, 0.28), (0.82, 0.18, 3.1), patch, bevel=0.0, rot=(0.2, 0, 0))
    for side, s in (("L", 1), ("R", -1)):
        tb(f"strap{side}", [(0.78, s * 0.33, 3.5), (0.45, s * 0.4, 3.95), (-0.3, s * 0.38, 3.9), (-0.72, s * 0.33, 3.4)], 0.07, denim, res=3)
        orb(f"button{side}", 0.07, (0.83, s * 0.3, 3.48), patch, sub=1)
    # Straw poking out at the waist and the neck.
    for i in range(14):
        a = i / 14 * TAU
        cone(f"strawWaist{i}", 0.07, 0.45, (math.cos(a) * 0.72, math.sin(a) * 0.72, 1.85), straw, rot=(math.sin(a) * 2.6, -math.cos(a) * 2.6, 0), verts=5)
    for i in range(10):
        a = i / 10 * TAU
        cone(f"strawNeck{i}", 0.05, 0.3, (math.cos(a) * 0.35, math.sin(a) * 0.35, 4.1), straw, rot=(-math.sin(a) * 1.0, math.cos(a) * 1.0, 0), verts=5)
    # The sack head, tied at the neck, with button eyes, a stitched grin and cross-stitches.
    C = (0, 0, 4.75)
    orb("sack", 0.72, C, burlap, scale=(0.95, 1, 1.05), subsurf=1)
    torus("tie", 0.36, 0.06, (0, 0, 4.12), stitch, seg=18, mseg=5)
    peepers(0.62, 4.95, 0.26, 0.17)
    brows(0.66, 5.22, 0.28, width=0.13, tilt=0.06, r=0.035)
    grin(0.68, 4.55, 0.32, r=0.035, material=stitch)
    for i in range(5):
        y = -0.28 + i * 0.14
        bx(f"grinStitch{i}", (0.03, 0.02, 0.16), (0.69, y, 4.52 - 0.05 * math.cos(y * 4)), stitch, bevel=0.0)
    blush(0.6, 4.7, 0.42, 0.09, color="#ff8a7a")
    # A floppy straw hat with a purple band, a patch, and a crow perched on the brim.
    lathe("hatBrim", [(0.0, 5.38), (1.15, 5.34), (1.2, 5.38), (0.0, 5.44)], hatm, segs=20,
          fn=lambda x, y, z, a, r: (x, y, z - 0.08 * math.cos(a * 2) * (r / 1.2)))
    lathe("hatTop", [(0.0, 5.4), (0.58, 5.4), (0.55, 5.9), (0.42, 6.05), (0.0, 6.02)], hatm, segs=16)
    lathe("hatBand", [(0.585, 5.42), (0.595, 5.42), (0.58, 5.6), (0.57, 5.6)], band, segs=16)
    bx("hatPatch", (0.04, 0.22, 0.2), (0.56, -0.2, 5.75), patch, bevel=0.0, rot=(0, -0.1, -0.35))
    for i in range(8):
        a = i / 8 * TAU + 0.2
        cone(f"hatStraw{i}", 0.04, 0.3, (math.cos(a) * 0.62, math.sin(a) * 0.62, 5.3), straw, rot=(0, 2.8, a), verts=4)
    black = mat("crow", "#2e2b3a", 0.5)
    orb("crowBody", 0.2, (-0.3, 0.8, 5.55), black, scale=(1.3, 0.9, 0.9))
    orb("crowHead", 0.14, (-0.08, 0.8, 5.72), black, sub=2)
    cone("crowBeak", 0.05, 0.18, (0.1, 0.8, 5.71), mat("crowBeak", "#ffb400", 0.5), rot=(0, PI / 2, 0), verts=8)
    peepers(0.03, 5.76, 0.06, 0.04, y0=0.8, prefix="crowEye", sub=2)
    # Arms straight out like a scarecrow: plaid sleeves with a patch, straw for hands.
    for side, s in (("L", 1), ("R", -1)):
        sh = (0, s * 0.7, 3.7)
        parts = [tb(f"sleeve{side}", [sh, (0, s * 1.4, 3.72), (0, s * 2.1, 3.7)], 0.24, plaid, res=3)]
        for j, y in enumerate((1.1, 1.6)):
            parts.append(torus(f"cuffBand{side}{j}", 0.245, 0.03, (0, s * y, 3.71), check, rot=(PI / 2, 0, 0), seg=16, mseg=4))
        parts.append(bx(f"elbowPatch{side}", (0.3, 0.3, 0.05), (0, s * 1.5, 3.95), patch, bevel=0.0))
        for i in range(7):
            a = i / 7 * TAU
            parts.append(cone(f"hand{side}{i}", 0.07, 0.55, (math.cos(a) * 0.12, s * 2.3, 3.7 + math.sin(a) * 0.12), straw,
                              rot=(-s * PI / 2 + math.sin(a) * 0.5, 0, math.cos(a) * 0.5 * s), verts=5))
        group(f"arm{side}", parts, loc=sh)


# =============================================================================================
# Jungle Crayon Rapids: critters, a crocodile to ride, the temple
# =============================================================================================

@model
def monkey():
    """A cheeky little monkey sitting up (about 0.9 m tall), with a curly tail."""
    fur = mat("fur", "#8a5a36", 0.8)
    face = mat("face", "#f0c89a", 0.6)
    orb("body", 0.28, (0, 0, 0.32), fur, scale=(0.9, 1, 1.15), subsurf=1)
    orb("belly", 0.2, (0.12, 0, 0.3), face, scale=(0.6, 0.9, 1.1))
    orb("head", 0.24, (0.04, 0, 0.72), fur, subsurf=1)
    orb("muzzle", 0.15, (0.2, 0, 0.64), face, scale=(0.75, 1.15, 0.75))
    orb("mask", 0.13, (0.17, 0, 0.79), face, scale=(0.55, 1.35, 0.65))
    for side, s in (("L", 1), ("R", -1)):
        orb(f"ear{side}", 0.1, (0.0, s * 0.25, 0.76), fur, scale=(0.5, 1, 1))
        orb(f"earIn{side}", 0.06, (0.03, s * 0.27, 0.76), face, scale=(0.4, 1, 1))
        tb(f"arm{side}", [(0.05, s * 0.22, 0.5), (0.18, s * 0.3, 0.3), (0.24, s * 0.18, 0.12)], 0.06, fur, res=3)
        orb(f"hand{side}", 0.07, (0.25, s * 0.16, 0.1), face)
        tb(f"leg{side}", [(0.0, s * 0.16, 0.15), (0.2, s * 0.22, 0.08), (0.28, s * 0.15, 0.03)], 0.075, fur, res=3)
        orb(f"foot{side}", 0.08, (0.31, s * 0.15, 0.03), face, scale=(1.3, 0.8, 0.5))
    peepers(0.26, 0.8, 0.075, size=0.065)
    grin(0.33, 0.62, 0.07)
    tb("tail", [(-0.22, 0, 0.15), (-0.45, 0, 0.08), (-0.6, 0, 0.3), (-0.52, 0, 0.55), (-0.38, 0, 0.5), (-0.4, 0, 0.4)], 0.035, fur, res=4)


@model
def parrot():
    """A scarlet macaw flying with its wings spread (about 1.4 m across), centred on its body."""
    red = mat("red", "#e8352c", 0.5)
    yellow = mat("yellow", "#ffd23f", 0.5)
    blue = mat("blue", "#2f7de0", 0.5)
    cheek = mat("cheek", "#fff4e8", 0.6)
    orb("body", 0.16, (0, 0, 0), red, scale=(1.6, 0.9, 0.9), subsurf=1)
    orb("head", 0.12, (0.26, 0, 0.06), red, subsurf=1)
    orb("cheekPatch", 0.07, (0.31, 0, 0.05), cheek, scale=(0.8, 1.45, 0.9))
    cone("beak", 0.065, 0.16, (0.4, 0, 0.0), mat("beak", "#3a3f4a", 0.5), rot=(0, PI / 2 + 0.6, 0), verts=8)
    peepers(0.33, 0.11, 0.075, size=0.04, sub=2)
    for i, (c, w) in enumerate(((red, 0.05), (blue, 0.045), (yellow, 0.035))):
        ribbon(f"tail{i}", [(-0.18, 0, 0), (-0.5, (i - 1) * 0.05, -0.02), (-0.85, (i - 1) * 0.1, -0.04)], [w, w, 0.02], (0, 1, 0), c, solid=0.015)
    for side, s in (("L", 1), ("R", -1)):
        fan(f"wingIn{side}", (0.0, s * 0.1, 0.03), [(0.12, s * 0.1, 0.03), (0.1, s * 0.34, 0.06), (-0.08, s * 0.36, 0.06), (-0.14, s * 0.12, 0.03)], red, solid=0.03)
        fan(f"wingMid{side}", (-0.01, s * 0.44, 0.07), [(0.1, s * 0.33, 0.06), (0.06, s * 0.55, 0.08), (-0.12, s * 0.56, 0.08), (-0.09, s * 0.34, 0.06)], yellow, solid=0.03, closed=True)
        fan(f"wingTip{side}", (-0.04, s * 0.64, 0.08), [(0.06, s * 0.54, 0.08), (0.02, s * 0.74, 0.08), (-0.12, s * 0.8, 0.07), (-0.2, s * 0.68, 0.07), (-0.12, s * 0.54, 0.08)], blue, solid=0.03, closed=True)


@model
def croc():
    """A friendly crocodile floating in the river, about 7 m nose to tail, for hopping across on.
    Its flat back is at z = 0 (the game stands you on it), the rest is below; facing +X."""
    green = mat("croc", "#4f9a4a", 0.7)
    dark = mat("crocDark", "#3b7a3a", 0.7)
    belly = mat("crocBelly", "#c9e08a", 0.7)
    tooth = WHITE()
    lathe("body", [(0, -3.6), (0.14, -3.0), (0.32, -2.0), (0.58, -0.8), (0.72, 0.3), (0.64, 1.2), (0.46, 1.8), (0.33, 2.4),
                   (0.24, 3.0), (0.12, 3.35), (0, 3.4)], green, segs=14, rot=(0, PI / 2, 0), scale=(0.5, 1, 1), loc=(0, 0, -0.36))
    orb("belly", 0.6, (0, 0, -0.6), belly, scale=(3.2, 1.05, 0.28))
    # Bumpy scutes down the back and tail.
    for i in range(10):
        x = -3.0 + i * 0.44
        for s in (1, -1):
            gem(f"scute{i}{'LR'[s < 0]}", 0.09 - max(0, -x - 1.5) * 0.02, (x, s * 0.2 * max(0.35, 1 - max(0, -x - 0.5) / 3), -0.02), dark, scale=(1.3, 1, 0.8))
    # Eyes on bumps on top of the head, nostrils at the end of the snout, a toothy smile.
    for side, s in (("L", 1), ("R", -1)):
        orb(f"eyeBump{side}", 0.16, (1.55, s * 0.24, 0.0), green, scale=(1.1, 1, 0.9))
        orb(f"nostril{side}", 0.05, (3.18, s * 0.07, -0.2), dark)
        for j in range(5):
            cone(f"tooth{side}{j}", 0.04, 0.12, (2.05 + j * 0.24, s * (0.27 - j * 0.03), -0.47), tooth, rot=(PI, 0, 0), verts=5)
        tb(f"smile{side}", [(1.7, s * 0.4, -0.38), (2.3, s * 0.3, -0.42), (3.0, s * 0.18, -0.4)], 0.02, INK(), res=3, bres=0)
        for k, x in enumerate((1.0, -1.3)):
            tb(f"leg{side}{k}", [(x, s * 0.55, -0.45), (x + 0.15, s * 0.95, -0.55), (x + 0.3, s * 1.05, -0.62)], 0.12, green, res=2)
            orb(f"foot{side}{k}", 0.13, (x + 0.35, s * 1.08, -0.64), green, scale=(1.3, 1, 0.45))
    peepers(1.62, 0.16, 0.24, size=0.1)


@model
def hippo():
    """A happy hippo peeking out of the water: its head, cut off at the waterline (origin)."""
    skin = mat("hippo", "#9c8fc9", 0.7)
    pink = mat("hippoPink", "#ff9fc0", 0.6)
    orb("head", 0.7, (0, 0, -0.2), skin, scale=(1.1, 1, 0.75), subsurf=1)
    orb("muzzle", 0.55, (0.62, 0, -0.18), skin, scale=(0.8, 1.2, 0.62), subsurf=1)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"ear{side}", 0.13, (-0.25, s * 0.5, 0.36), skin, scale=(0.6, 1, 1.2))
        orb(f"earIn{side}", 0.08, (-0.2, s * 0.51, 0.37), pink, scale=(0.4, 0.8, 1))
        orb(f"nostril{side}", 0.07, (1.02, s * 0.2, 0.12), mat("nostril", "#5a4f82", 0.6), scale=(0.6, 1, 0.5))
    peepers(0.3, 0.38, 0.28, size=0.13)
    blush(0.78, 0.0, 0.5, size=0.1)


@model
def frog():
    """A little blue poison-dart frog sitting on its haunches (about 0.35 m)."""
    blue = mat("frog", "#2fa8e0", 0.5)
    spots = mat("frogSpots", "#23272e", 0.5)
    orb("body", 0.18, (0, 0, 0.15), blue, scale=(1.2, 1, 0.8), subsurf=1)
    orb("head", 0.14, (0.14, 0, 0.24), blue, scale=(1, 1.15, 0.75), subsurf=1)
    for i, (x, y) in enumerate(((-0.1, 0.07), (0.0, -0.09), (-0.14, -0.06), (-0.04, 0.12))):
        orb(f"spot{i}", 0.04, (x, y, 0.285), spots, scale=(1, 1, 0.35))
    for side, s in (("L", 1), ("R", -1)):
        orb(f"eyeBulge{side}", 0.07, (0.18, s * 0.1, 0.32), blue)
        orb(f"thigh{side}", 0.09, (-0.08, s * 0.16, 0.08), blue, scale=(1.4, 0.8, 0.8))
        tb(f"frontLeg{side}", [(0.12, s * 0.1, 0.14), (0.17, s * 0.13, 0.05)], 0.035, blue, res=2)
        orb(f"toe{side}", 0.05, (0.19, s * 0.14, 0.025), blue, scale=(1.3, 1, 0.4))
        orb(f"backFoot{side}", 0.06, (0.02, s * 0.2, 0.02), blue, scale=(1.6, 0.9, 0.35))
    peepers(0.22, 0.34, 0.1, size=0.05, sub=2)
    grin(0.27, 0.2, 0.08)


@model
def temple():
    """A stepped jungle temple (about 14 m square, 11 m tall): four mossy tiers, a stairway up the
    front (+X) and a little shrine on top with a carved face over its doorway."""
    stone = mat("stone", "#a9a28a", 0.9)
    stone2 = mat("stone2", "#8f8872", 0.9)
    moss = mat("moss", "#5fae4f", 0.8)
    dark = mat("doorway", "#2e2b26", 0.9)
    z = 0.0
    for i, (w, h) in enumerate(((14, 2.4), (11, 2.2), (8.2, 2.0), (5.8, 1.8))):
        bx(f"tier{i}", (w, w, h), (0, 0, z + h / 2), stone if i % 2 == 0 else stone2, bevel=0.1)
        bx(f"moss{i}", (w + 0.06, w + 0.06, 0.25), (0, 0, z + h - 0.1), moss, bevel=0.05)
        z += h
    # The stairway up the front: a solid flight from the ground to the top tier.
    for j in range(16):
        top = (j + 1) * 0.525
        bx(f"step{j}", (0.46, 2.6, top), (10.1 - j * 0.46, 0, top / 2), stone2, bevel=0.03)
    # The shrine on top.
    bx("shrine", (3.6, 3.6, 2.4), (0, 0, z + 1.2), stone, bevel=0.08)
    bx("shrineRoof", (4.2, 4.2, 0.5), (0, 0, z + 2.65), moss, bevel=0.08)
    bx("shrineDoor", (0.1, 1.2, 1.5), (1.81, 0, z + 0.75), dark, bevel=0.0)
    bx("faceBrow", (0.25, 2.0, 0.25), (1.9, 0, z + 1.95), stone2, bevel=0.05)
    for side, s in (("L", 1), ("R", -1)):
        orb(f"faceEye{side}", 0.18, (1.86, s * 0.55, z + 1.7), stone2, scale=(0.5, 1, 1))
    # Vines hanging down the tiers.
    for k, (y, top, L) in enumerate(((-5.5, 2.4, 2.0), (4.2, 4.6, 3.2), (-2.8, 6.6, 2.5), (6.6, 2.4, 1.8), (2.0, 8.4, 2.0))):
        x = {0: 7.02, 1: 5.52, 2: 4.12, 3: 7.02, 4: 2.92}[k]
        tb(f"vine{k}", [(x + 0.05, y, top), (x + 0.12, y + 0.15, top - L / 2), (x + 0.05, y - 0.1, top - L)], 0.05, moss, res=3, bres=0)


@model
def stone_head():
    """A big carved stone head with a happy face and a mossy top (about 2.4 m tall), facing +X."""
    stone = mat("stone", "#a9a28a", 0.9)
    stone2 = mat("stone2", "#8f8872", 0.9)
    moss = mat("moss", "#5fae4f", 0.8)
    lathe("head", [(0, 0), (1.0, 0), (1.05, 0.8), (1.0, 1.7), (0.8, 2.2), (0, 2.35)], stone, segs=12, scale=(0.85, 1, 1), smooth=False)
    lathe("mossCap", [(0.84, 2.0), (0.62, 2.3), (0, 2.42)], moss, segs=12, scale=(0.86, 1.02, 1), smooth=False)
    orb("nose", 0.18, (0.9, 0, 1.2), stone2, scale=(0.9, 0.9, 1.2), sub=1)
    for side, s in (("L", 1), ("R", -1)):
        tb(f"brow{side}", [(0.84, s * 0.2, 1.72), (0.87, s * 0.4, 1.78), (0.84, s * 0.6, 1.72)], 0.05, stone2, res=3, bres=1)
        orb(f"eye{side}", 0.19, (0.82, s * 0.4, 1.5), mat("eyeStone", "#f2ecd6", 0.8), scale=(0.5, 1, 1), sub=2)
        orb(f"pupil{side}", 0.1, (0.9, s * 0.38, 1.48), INK(), scale=(0.5, 1, 1), sub=2)
        orb(f"ear{side}", 0.25, (0.05, s * 0.98, 1.2), stone2, scale=(0.5, 0.4, 1.2), sub=1)
    grin(0.92, 0.9, 0.42, r=0.06, material=INK(), depth=0.45)
    blush(0.74, 1.1, 0.52, size=0.12, color="#e0a08a")


# =============================================================================================
# Buc-ee's Christmas
# =============================================================================================

@model
def buc_beaver():
    """A big friendly cartoon beaver mascot (about 2 m tall) in a red cap, waving: brown body,
    cream belly and muzzle, big eyes, a black nose, two buck teeth, a flat tail behind. The
    waving arm is group `armR` (pivot at the shoulder)."""
    brown = mat("fur", "#9a6234", 0.8)
    cream = mat("belly", "#f6dfb4", 0.7)
    red = mat("cap", "#e3262a", 0.5)
    white = WHITE()
    lathe("body", [(0, 0.2), (0.42, 0.25), (0.55, 0.6), (0.52, 1.0), (0.4, 1.25), (0.3, 1.35), (0, 1.38)], brown, segs=16)
    orb("bellyPatch", 0.4, (0.36, 0, 0.72), cream, scale=(0.5, 0.95, 1.2), subsurf=1)
    orb("head", 0.46, (0.05, 0, 1.68), brown, scale=(1.0, 1.05, 0.95), subsurf=1)
    orb("muzzle", 0.26, (0.38, 0, 1.56), cream, scale=(0.75, 1.15, 0.8), subsurf=1)
    orb("nose", 0.09, (0.58, 0, 1.66), INK(), scale=(0.9, 1.3, 0.8))
    for side, sgn in (("L", 1), ("R", -1)):
        bx(f"tooth{side}", (0.03, 0.075, 0.12), (0.55, sgn * 0.042, 1.42), white, bevel=0.012)
        orb(f"ear{side}", 0.11, (-0.02, sgn * 0.4, 2.02), brown, scale=(0.5, 1, 1))
        orb(f"earIn{side}", 0.065, (0.01, sgn * 0.41, 2.02), cream, scale=(0.4, 0.9, 0.9))
        orb(f"foot{side}", 0.16, (0.12, sgn * 0.22, 0.08), brown, scale=(1.6, 0.9, 0.5))
    peepers(0.4, 1.82, 0.16, size=0.12)
    brows(0.44, 1.98, 0.17, width=0.08, tilt=-0.02, r=0.022)
    grin(0.5, 1.52, 0.16, r=0.022, depth=0.4)
    blush(0.42, 1.62, 0.28, size=0.06)
    # The red cap with a bill out front.
    lathe("capDome", [(0.42, 1.98), (0.4, 2.08), (0.32, 2.2), (0.18, 2.27), (0, 2.29)], red, segs=16)
    fan("capBill", (0.3, 0, 2.01), [(0.33, 0.28, 2.0), (0.62, 0.22, 1.98), (0.72, 0, 1.97), (0.62, -0.22, 1.98), (0.33, -0.28, 2.0)], red, solid=0.03)
    orb("capButton", 0.04, (0, 0, 2.3), red)
    # Arms: one on the hip, one waving.
    tb("armL", [(0.05, 0.48, 1.15), (0.2, 0.62, 0.95), (0.3, 0.42, 0.8)], 0.09, brown, res=3)
    orb("handL", 0.1, (0.3, 0.4, 0.78), brown)
    wave = [tb("armRUp", [(0.05, -0.48, 1.15), (0.15, -0.72, 1.4), (0.2, -0.78, 1.72)], 0.09, brown, res=3),
            orb("handR", 0.11, (0.2, -0.78, 1.8), brown)]
    group("armR", wave, loc=(0.05, -0.48, 1.15))
    # The flat tail behind, with its criss-cross.
    lines = mat("tailLines", "#6e4423", 0.8)
    fan("tail", (-0.4, 0, 0.35), [(-0.45, 0.28, 0.32), (-0.85, 0.32, 0.12), (-1.1, 0.22, 0.04), (-1.15, 0, 0.02), (-1.1, -0.22, 0.04), (-0.85, -0.32, 0.12), (-0.45, -0.28, 0.32)],
        brown, solid=0.06, closed=True)
    for k in range(3):
        x = -0.6 - k * 0.17
        tb(f"tailStripeA{k}", [(x, -0.2, 0.25 - k * 0.07), (x - 0.1, 0.2, 0.2 - k * 0.07)], 0.012, lines, res=1, bres=0)
        tb(f"tailStripeB{k}", [(x, 0.2, 0.25 - k * 0.07), (x - 0.1, -0.2, 0.2 - k * 0.07)], 0.012, lines, res=1, bres=0)


if __name__ == "__main__":
    build(MODELS)
