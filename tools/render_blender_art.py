"""Render Rainbow Hero's paper-clay art with Blender 3.4+.

Run: blender -b -t 2 --python tools/render_blender_art.py
The PNGs are source renders; the game's WebP copies are made by tools/pack_art.sh.
"""

from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "blender-art" / "source"
OUT.mkdir(parents=True, exist_ok=True)

PALETTES = {
    "meadow": ("#80cdea", "#b8e9ed", "#75c68d", "#459c68"),
    "canyon": ("#e8aa88", "#ffd3a9", "#c98067", "#a75758"),
    "neon": ("#353257", "#52467b", "#ff58b0", "#53e4df"),
    "garden": ("#b2e4bd", "#e1f7c4", "#75c78d", "#ed83ad"),
    "crystal": ("#575b99", "#8587bc", "#79cbe0", "#b999e9"),
    "observatory": ("#323966", "#545385", "#f6c984", "#93b4ec"),
}

def rgb(value):
    value = value.lstrip("#")
    return tuple(((int(value[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4
                 if int(value[i:i+2], 16) / 255 > .04045
                 else int(value[i:i+2], 16) / 255 / 12.92
                 for i in (0, 2, 4))

def material(name, color, glow=0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*rgb(color), 1)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*rgb(color), 1)
        bsdf.inputs["Roughness"].default_value = .86
        if glow:
            bsdf.inputs["Emission"].default_value = (*rgb(color), 1)
            bsdf.inputs["Emission Strength"].default_value = glow
    return mat

def finish(obj, color, bevel=0):
    obj.data.materials.append(material(color, color))
    if bevel:
        mod = obj.modifiers.new("soft cardboard edges", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        obj.data.use_auto_smooth = True
        obj.modifiers.new("weighted normals", "WEIGHTED_NORMAL")
    return obj

def cube(name, loc, scale, color, bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, color, bevel)

def sphere(name, loc, scale, color):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.shade_smooth()
    return finish(obj, color)

def cylinder(name, loc, radius, depth, color, vertices=32, rotation=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = bpy.context.object
    obj.name = name
    if rotation:
        obj.rotation_euler = rotation
    return finish(obj, color, .025)

def cone(name, loc, radius, depth, color, vertices=24, rotation=None):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=.015,
                                    depth=depth, location=loc)
    obj = bpy.context.object
    obj.name = name
    if rotation:
        obj.rotation_euler = rotation
    return finish(obj, color)

def path(name, points, radius, color):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    poly = curve.splines.new("POLY")
    poly.points.add(len(points)-1)
    for p, xyz in zip(poly.points, points):
        p.co = (*xyz, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    return finish(obj, color)

def eyes(x=0, z=0, spread=.27, size=.14):
    for side in (-1, 1):
        sphere("eye white", (x + side*spread, -.6, z), (size, .06, size*1.18), "#fffdf7")
        sphere("pupil", (x + side*spread + .035, -.66, z-.015),
               (size*.42, .04, size*.57), "#20252b")

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)

def setup(width, height, scale=3.7, target=(0, 0, 0), dark=False):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_gtao = True
    scene.eevee.gtao_distance = 3
    scene.eevee.gtao_factor = 1.05
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.world.color = (.35, .35, .35)
    bpy.ops.object.camera_add(location=(0, -15, 3.3 if width == height else 5))
    camera = bpy.context.object
    direction = Vector(target) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = scale
    scene.camera = camera
    bpy.ops.object.light_add(type="AREA", location=(-4, -7, 8))
    lamp = bpy.context.object
    lamp.data.energy = 680 if not dark else 560
    lamp.data.size = 7
    bpy.ops.object.light_add(type="AREA", location=(5, 3, 5))
    rim = bpy.context.object
    rim.data.energy = 390
    rim.data.size = 6

def render(name, width=256, height=256, scale=3.7, dark=False):
    setup(width, height, scale, dark=dark)
    bpy.context.scene.render.filepath = str(OUT / f"{name}.png")
    bpy.ops.render.render(write_still=True)

def backdrop(name):
    clear_scene()
    a, b, c, d = PALETTES[name]
    # Relief-like paper hills and cutout landmarks. Empty sky stays transparent.
    for i, color in enumerate((a, b, c)):
        z = -1.45 + i*.42
        for j in range(7):
            x = -6 + j*2.05 + (i%2)*.8
            sphere("soft distant hill", (x, .65+i*.4, z),
                   (1.5, .23, .55 + ((j+i)%3)*.12), color)
    if name == "meadow":
        for x in (-5.1, -2.9, .8, 3.4, 5.2):
            cube("trunk", (x, .12, -.75), (.11,.17,.57), "#9b7563")
            for dx, dz, s in ((-.25,.17,.33),(.21,.35,.37),(0,.52,.42)):
                sphere("tree canopy", (x+dx,-.12,-.49+dz), (s,.18,s), d)
        for x in (-4.4, -1.7, 1.7, 4.4):
            sphere("paper cloud", (x,.9,1.2), (.7,.14,.23), "#f4faf3")
    elif name == "canyon":
        for x, h in ((-5,1.0),(-2.4,1.5),(.2,.9),(2.3,1.35),(5,1.1)):
            cube("mesa", (x,.2,-.62+h*.25), (.86,.4,h), d, .14)
            cube("mesa top", (x,.06,-.62+h*.77), (1.14,.45,.22), c, .08)
        for x in (-3.6, 3.7):
            cube("cactus stem", (x,-.2,-.36), (.16,.22,.75), "#5f9f71")
    elif name == "neon":
        for i in range(15):
            x = -5.8+i*.8
            h = .65 + (i*7%5)*.25
            cube("night tower", (x,.1,-.7+h/2), (.56,.5,h), a, .035)
            for row in range(int(h*3)):
                cube("lit window", (x,-.2,-.82+row*.28), (.21,.02,.085), d if i%2 else c, .01)
        for x in (-3.4, 2.7):
            path("neon loop", [(x+math.cos(t)*.48,-.35,.8+math.sin(t)*.48)
                 for t in [i*math.tau/28 for i in range(29)]], .035, d)
    elif name == "garden":
        for x in (-4.2,-1.5,1.5,4.3):
            path("flower stem", [(x,-.2,-.9),(x,-.2,-.1)], .055, d)
            for j in range(6):
                t = j*math.tau/6
                sphere("petal", (x+math.cos(t)*.25,-.3,-.02+math.sin(t)*.25),
                       (.23,.11,.15), d if j%2 else "#f4d684")
            sphere("flower center", (x,-.44,-.02), (.16,.09,.16), "#ffdc85")
        path("glasshouse arch", [(math.cos(t)*2.2,-.05,-.55+math.sin(t)*1.65)
             for t in [i*math.pi/32 for i in range(33)]], .09, "#80ba91")
    elif name == "crystal":
        for i, x in enumerate((-5.2,-3.5,-1.2,1,3.2,5.0)):
            h = .85+(i*7%4)*.28
            cone("faceted spire", (x,-.25,-.65+h/2), .42, h, d if i%2 else c, 5)
            cone("light facet", (x-.13,-.54,-.65+h/2), .14, h*.8, "#c7f3f5", 3)
        for x in (-3.0, 2.1):
            sphere("floating gem", (x,-.2,1), (.12,.13,.12), "#e4f8ff")
    elif name == "observatory":
        for x, z, r in ((-4,1.2,.57),(3.2,1.45,.38),(5,.85,.22)):
            sphere("planet", (x,-.12,z), (r,.16,r), d if r<.5 else c)
            path("orbit", [(x+math.cos(t)*r*1.42,-.33,z+math.sin(t)*r*.42)
                 for t in [i*math.tau/36 for i in range(37)]], .03, "#e4d8db")
        for x in (-5,-2,1,4):
            path("stargaze lines", [(x,-.1,-.1),(x+.4,-.1,.26),(x+.7,-.1,.1)],
                 .025, "#a9b9e4")
    render(f"backdrop-{name}", 960, 540, 7.1, dark=name in ("neon","crystal","observatory"))

def prop(name):
    clear_scene()
    if name == "tree":
        cube("warm trunk", (0,0,-.42), (.3,.38,1.25), "#a56b4a")
        for x,z,s,col in ((-.42,.5,.64,"#61bd67"),(.48,.58,.6,"#68c76c"),(0,.94,.7,"#79d477")):
            sphere("leaf pom", (x,-.08,z), (s,.34,s*.77), col)
        for x,z in ((-.5,.38),(.45,.72),(.05,1.16)):
            sphere("fruit", (x,-.43,z), (.1,.08,.1), "#ffca76")
    elif name == "cactus":
        cube("cactus", (0,0,0), (.38,.42,2), "#65bb7a", .18)
        for sign,z in ((-1,-.25),(1,.2)):
            cube("branch", (sign*.42,0,z), (.72,.37,.28), "#65bb7a", .12)
            cube("branch tip", (sign*.7,0,z+.28), (.24,.37,.64), "#65bb7a", .1)
        for x in (-.1,.1):
            path("rib", [(x,-.23,-.83),(x,-.23,.85)], .018, "#c6eeb2")
    elif name == "tower":
        cube("tower body", (0,0,-.14), (1.02,.5,2.5), "#2d2c50")
        for z in (-.82,-.35,.12,.59):
            for x in (-.28,.28):
                cube("glow window", (x,-.28,z), (.24,.04,.17),
                     "#58e5e1" if x<0 else "#ff77c1", .035)
        cube("neon cornice", (0,-.05,1.15), (1.15,.62,.18), "#ff77c1")
    elif name == "gem":
        for x,z,r,h,col in ((-.48,-.34,.37,1.35,"#9ae8f3"),(.12,-.08,.48,1.9,"#b19bf1"),(.55,-.42,.3,1.15,"#7bd0ee")):
            cone("crystal", (x,0,z), r,h,col,5)
            cone("facet", (x-r*.28,-.16,z), r*.28,h*.78,"#e2f8ff",3)
    elif name == "clock":
        cylinder("bronze rim", (0,0,0), 1.02,.22,"#ab6c56",48, (math.pi/2,0,0))
        cylinder("cream face", (0,-.18,0), .87,.08,"#ffebba",48,(math.pi/2,0,0))
        for i in range(12):
            t=i*math.tau/12
            sphere("hour", (math.sin(t)*.71,-.24,math.cos(t)*.71),(.045,.03,.045),"#674960")
        path("hand", [(0,-.28,0),(.39,-.28,.32)],.045,"#674960")
        path("hand", [(0,-.3,0),(-.07,-.3,.55)],.033,"#674960")
        sphere("pin", (0,-.32,0),(.08,.04,.08),"#674960")
    elif name == "telescope":
        cylinder("tube", (-.1,0,.42), .26,1.75,"#9b89c0",24,(0,math.pi/2-.3,0))
        cylinder("gold lens", (.78,-.03,.7), .31,.2,"#edcd8e",32,(0,math.pi/2-.3,0))
        cylinder("lens glass", (.88,-.04,.73), .23,.05,"#92d5e7",32,(0,math.pi/2-.3,0))
        path("tripod", [(0,0,.3),(0,0,-.55),(-.45,0,-1)],.075,"#7d6e9b")
        path("tripod", [(0,0,-.55),(.48,0,-1)],.075,"#7d6e9b")
    render(f"prop-{name}")

def enemy(name):
    clear_scene()
    if name == "slime":
        sphere("soft blob", (0,0,-.25), (1.05,.48,.65), "#555b6d")
        sphere("blob shine", (-.34,-.39,.04), (.32,.06,.1), "#92acaa")
        eyes(z=-.18, spread=.33, size=.17)
    elif name == "bee":
        for x in (-.58,.58):
            sphere("paper wing", (x,.18,.5), (.56,.22,.45), "#c6eaf0")
        sphere("body", (0,0,-.1), (.75,.42,.85), "#ffd45d")
        for z in (-.32,.03):
            cube("stripe", (0,-.41,z), (1.16,.06,.15), "#55435b", .04)
        cone("sting", (0,.1,-.94), .2,.36,"#55435b")
        eyes(z=.02, spread=.24, size=.12)
    elif name == "ghost":
        sphere("marshmallow ghost", (0,0,.12), (.83,.4,1.08), "#f7f2ff")
        for x in (-.58,0,.58):
            sphere("wispy hem", (x,0,-.75), (.31,.35,.28), "#ece5fc")
        eyes(z=.28, spread=.28, size=.16)
    elif name == "crab":
        sphere("shell", (0,0,-.12), (1,.45,.52), "#e96c62")
        for side in (-1,1):
            sphere("claw", (side*1.08,-.05,.03), (.32,.3,.31), "#f08b76")
            path("eye stalk", [(side*.34,-.23,.15),(side*.34,-.3,.66)],.065,"#9f4d5c")
            for dz in (-.1,.1):
                path("leg", [(side*.7,0,-.32),(side*1.12,0,-.55+dz)],.06,"#a24f56")
        eyes(z=.69, spread=.34, size=.12)
    elif name == "gear":
        cylinder("gear disc", (0,0,0), .83,.24,"#c88c64",16,(math.pi/2,0,0))
        for i in range(12):
            t=i*math.tau/12
            obj=cube("tooth", (math.sin(t)*.89,0,math.cos(t)*.89),(.25,.25,.38),"#d59c72",.035)
            obj.rotation_euler[1]=t
        cylinder("gear hub", (0,-.17,0), .38,.08,"#f3d29c",32,(math.pi/2,0,0))
        eyes(z=.09, spread=.25, size=.12)
    elif name == "shard":
        cone("big crystal", (0,0,0), .92,2.4,"#83d8ed",5)
        cone("facet", (-.2,-.2,-.06), .35,1.9,"#d7f7fb",3)
        eyes(z=-.42, spread=.27, size=.13)
    render(f"enemy-{name}")

def weapon(name):
    clear_scene()
    if name == "rainbow":
        for i,col in enumerate(("#eb5b69","#ffad61","#f8d97a","#74cb8c","#72b6ef","#aa86d7")):
            r=1.14-i*.13
            path("rainbow arc", [(math.cos(t)*r,-.08-i*.012,math.sin(t)*r-.42)
                 for t in [j*math.pi/28 for j in range(29)]], .07,col)
        for x in (-1.15,1.15): sphere("cloud",(x,0,-.43),(.3,.2,.16),"#fff8ea")
    elif name == "crayon":
        cylinder("red crayon", (0,0,-.25), .32,1.38,"#e85d65")
        cone("waxy tip", (0,0,.7), .3,.55,"#fa8d88")
        cylinder("wrapper", (0,-.04,-.38), .34,.26,"#fff1cc")
    elif name == "bubble":
        for x,z,r in ((0,0,.75),(-.64,.58,.29),(.7,-.57,.24)):
            path("bubble rim", [(x+math.cos(t)*r,-.04,z+math.sin(t)*r)
                 for t in [i*math.tau/40 for i in range(41)]], .055,"#82d3dc")
            sphere("bubble shine", (x-r*.3,-.08,z+r*.36),(.13,.03,.08),"#ffffff")
    elif name == "star":
        pts=[]
        for i in range(10):
            t=math.pi/2+i*math.pi/5
            r=1.1 if i%2==0 else .49
            pts.append((math.cos(t)*r,-.05,math.sin(t)*r))
        path("star edge", pts+[pts[0]], .19,"#ffd465")
        sphere("star center", (0,-.06,0),(.45,.14,.4),"#ffe89a")
    elif name == "rocket":
        cylinder("rocket body", (0,0,0), .36,1.35,"#f7eee3")
        cone("red nose", (0,0,.86), .37,.48,"#e96b75")
        cylinder("porthole", (0,-.35,.17), .18,.06,"#79c9df",24,(math.pi/2,0,0))
        for x in (-.42,.42): cube("fin", (x,0,-.65),(.35,.28,.56),"#e96b75")
        cone("flame", (0,0,-.95), .22,.65,"#ffca6c",rotation=(math.pi,0,0))
    elif name == "pizza":
        cylinder("pizza wheel", (0,0,0), .88,.22,"#df7653",40,(math.pi/2,0,0))
        cylinder("cheese", (0,-.15,0), .72,.05,"#f4c97c",40,(math.pi/2,0,0))
        for x,z in ((-.28,.28),(.36,.34),(-.09,-.43)):
            sphere("pepperoni", (x,-.22,z),(.16,.025,.15),"#c75e65")
    elif name == "lollipop":
        path("sugar stick", [(0,0,-1.15),(0,0,-.15)],.09,"#fff1db")
        sphere("candy", (0,0,.34),(.68,.28,.68),"#ec75a9")
        path("sugar swirl", [(math.cos(t)*r,-.29,.34+math.sin(t)*r)
             for r,t in [(j*.017,j*.28) for j in range(38)]],.055,"#fff2db")
    elif name == "horseshoe":
        path("lucky U", [(math.cos(t)*.8,0,-.35+math.sin(t)*.85)
             for t in [math.pi+i*math.pi/32 for i in range(33)]],.19,"#b2becb")
        for x in (-.8,.8): sphere("tip",(x,0,-.35),(.2,.2,.18),"#e6d899")
    render(f"weapon-{name}")

for name in PALETTES: backdrop(name)
for name in ("tree","cactus","tower","gem","clock","telescope"): prop(name)
for name in ("slime","bee","ghost","crab","gear","shard"): enemy(name)
for name in ("rainbow","crayon","bubble","star","rocket","pizza","lollipop","horseshoe"): weapon(name)
print(f"Rendered paper-clay art to {OUT}")
