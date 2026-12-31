#!/usr/bin/env python3
"""A KUK érme: recézett szélű, domború „K” (a felső szára egy levél, mint a Kuko jele), meleg aranybronz. Körbeforgó képkockák (félfordulat, a két oldala egyforma) és egy álló ikon.
Futtatás: python erme_blender.py KI_MAPPA [proba]   (bpy kell: pip install bpy); utána: erme_csomagol.py KI_MAPPA"""
import math
import sys
from pathlib import Path

import bpy
KI, PROBA = Path(sys.argv[1]), "proba" in sys.argv
KI.mkdir(exist_ok=True)
KOCKA = 24
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def szin(h):
    return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)) + (1,)


def anyag(nev, h, erdes):
    m = bpy.data.materials.new(nev)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = szin(h)
    b.inputs["Metallic"].default_value = 1
    b.inputs["Roughness"].default_value = erdes
    return m


PEREM, MEZO, JEL = anyag("perem", "#f6c877", .2), anyag("mezo", "#c98d45", .42), anyag("jel", "#fff0c4", .38)
forgo = bpy.data.objects.new("forgo", None)
sc.collection.objects.link(forgo)

# az érme teste: körbeforgatott keresztmetszet (sugár, magasság); a legkülső pontok recézettek
V, SZ = .115, 360
fel = [(0, V - .05), (.79, V - .05), (.82, V - .042), (.85, V - .008), (.875, V), (.94, V), (.975, V - .012), (.995, V - .04), (1, V - .06)]
prof = fel + [(r, -z) for r, z in reversed(fel)]
p, f, mi = [], [], []
for r, z in prof:
    for s in range(SZ):
        a = 2 * math.pi * s / SZ
        q = r - (.018 * (.5 + .5 * math.cos(a * 60)) if r == 1 else 0)
        p.append((q * math.cos(a), q * math.sin(a), z))
for i in range(len(prof) - 1):
    for s in range(SZ):
        f.append((i * SZ + s, (i + 1) * SZ + s, (i + 1) * SZ + (s + 1) % SZ, i * SZ + (s + 1) % SZ))
        mi.append(1 if i < 2 or i >= len(prof) - 3 else 0)
me = bpy.data.meshes.new("erme")
me.from_pydata(p, [], f)
me.materials.append(PEREM), me.materials.append(MEZO)
me.polygons.foreach_set("material_index", mi)
me.polygons.foreach_set("use_smooth", [True] * len(f))
me.validate()
test = bpy.data.objects.new("erme", me)
sc.collection.objects.link(test)
test.parent = forgo


def alak(pontok, mag, zart=True, vastag=.03):
    """pontok: Bezier (x, y, bal fogó, jobb fogó) → domború lap a mező fölött"""
    c = bpy.data.curves.new("jel", "CURVE")
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution, c.resolution_u = "2D", "BOTH", mag, vastag, 5, 24
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(pontok) - 1)
    for b, (x, y, bf, jf) in zip(s.bezier_points, pontok):
        b.co, b.handle_left, b.handle_right = (x, y, 0), (*bf, 0), (*jf, 0)
    s.use_cyclic_u = zart
    c.materials.append(JEL)
    return c


def rud(x0, y0, x1, y1, v):
    """lekerekített végű rúd"""
    h = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / h, (y1 - y0) / h
    nx, ny, k = -uy * v, ux * v, .5523 * v
    P = [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 + ux * v, y1 + uy * v), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny), (x0 - ux * v, y0 - uy * v)]
    kf = .5523
    return [(*P[0], (P[0][0] - ux * k, P[0][1] - uy * k), (P[0][0] + ux * .01, P[0][1] + uy * .01)), (*P[1], (P[1][0] - ux * .01, P[1][1] - uy * .01), (P[1][0] + ux * k, P[1][1] + uy * k)),
            (*P[2], (P[2][0] + nx * kf, P[2][1] + ny * kf), (P[2][0] - nx * kf, P[2][1] - ny * kf)), (*P[3], (P[3][0] + ux * k, P[3][1] + uy * k), (P[3][0] - ux * .01, P[3][1] - uy * .01)),
            (*P[4], (P[4][0] + ux * .01, P[4][1] + uy * .01), (P[4][0] - ux * k, P[4][1] - uy * k)), (*P[5], (P[5][0] - nx * kf, P[5][1] - ny * kf), (P[5][0] + nx * kf, P[5][1] + ny * kf))]


# levél: a K felső szára, a tövétől (.-1) a hegyéig (jobbra fent), félbevágva az érnél, hogy az ér árnyéka is látszódjon
T, H = (-.14, -.03), (.5, .55)
felso = [(*T, (T[0] + .06, T[1] + .05), (T[0] - .06, T[1] + .33)), (*H, (H[0] - .34, H[1] + .03), (H[0] - .13, H[1] - .17))]
also = [(*T, (T[0] + .10, T[1] - .03), (T[0] + .2, T[1] + .13)), (*H, (H[0] - .16, H[1] - .22), (H[0] + .06, H[1] - .36))]
also = [(T[0] + .035, T[1] - .02, (T[0] + .32, T[1] - .1), (T[0] + .17, T[1] + .12)), (H[0] + .02, H[1] - .035, (H[0] - .13, H[1] - .19), (H[0] + .06, H[1] - .36))]
for old in (0, 1):
    fej = bpy.data.objects.new(f"oldal{old}", None)
    sc.collection.objects.link(fej)
    fej.parent = forgo
    fej.rotation_euler = (0, math.pi * old, 0)
    for c, mag in ((alak(rud(-.36, -.47, -.36, .47, .085), .02), 0), (alak(rud(-.1, -.13, .37, -.49, .08), .02), 0), (alak(felso, .02, vastag=.028), 0), (alak(also, .02, vastag=.028), 0)):
        o = bpy.data.objects.new("jel", c)
        sc.collection.objects.link(o)
        o.parent = fej
        o.location = (.0, 0, V - .05 + .016)
        o.scale = (1.16, 1.16, 1.3)

# az érme álljon szembe a kamerával: a lapja −Y felé néz; a forgás a függőleges tengely körül
allo = bpy.data.objects.new("allo", None)
sc.collection.objects.link(allo)
forgo.parent = allo
forgo.rotation_euler = (math.pi / 2, 0, 0)

# stúdiófény: nagy lágy lapok, amelyek a fémben tükröződnek
w = bpy.data.worlds.new("v")
sc.world = w
w.use_nodes = True
n, l = w.node_tree.nodes, w.node_tree.links
bg, tc, gr, mp = n["Background"], n.new("ShaderNodeTexCoord"), n.new("ShaderNodeValToRGB"), n.new("ShaderNodeSeparateXYZ")
l.new(tc.outputs["Generated"], mp.inputs[0]), l.new(mp.outputs[2], gr.inputs[0]), l.new(gr.outputs[0], bg.inputs[0])
gr.color_ramp.elements[0].color, gr.color_ramp.elements[1].color = szin("#6e5238"), szin("#fff6e6")
gr.color_ramp.elements[0].position, gr.color_ramp.elements[1].position = .25, .85
bg.inputs[1].default_value = 1.0


def lampa(hely, meret, ero, h="#ffffff"):
    d = bpy.data.lights.new("l", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", *meret, ero, szin(h)[:3]
    o = bpy.data.objects.new("l", d)
    sc.collection.objects.link(o)
    o.location = hely
    t = o.constraints.new("TRACK_TO")
    t.target, t.track_axis, t.up_axis = allo, "TRACK_NEGATIVE_Z", "UP_Y"


lampa((-2.6, -3.2, 3.4), (2.2, 2.2), 260, "#fff6e6")
lampa((.4, -5.6, -1.6), (3.4, 1.6), 120, "#fff4e0")   # szemből, alulról: a domború jel lapja fényes marad
lampa((3.6, -2.4, .6), (.7, 3), 90, "#ffe3bd")
lampa((-3.8, -1.2, -1), (.6, 2.6), 45, "#ffd2a0")
k = bpy.data.cameras.new("k")
ko = bpy.data.objects.new("k", k)
sc.collection.objects.link(ko)
k.type, k.ortho_scale = "ORTHO", 2.12
ko.location = (0, -6 * math.cos(.2), 6 * math.sin(.2))
t = ko.constraints.new("TRACK_TO")
t.target, t.track_axis, t.up_axis = allo, "TRACK_NEGATIVE_Z", "UP_Y"
sc.camera = ko
r = sc.render
r.engine, r.film_transparent, r.image_settings.file_format, r.image_settings.color_mode = "CYCLES", True, "PNG", "RGBA"
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 40, True, 5
sc.view_settings.view_transform = "Standard"
r.threads_mode, r.threads = "FIXED", 3


def kep(nev, fok, meret):
    allo.rotation_euler = (0, 0, math.radians(fok))
    r.resolution_x = r.resolution_y = meret
    r.filepath = str(KI / nev)
    bpy.ops.render.render(write_still=True)


kep("ikon.png", 22, 384)
for i in ((3, 9) if PROBA else range(KOCKA)):
    kep(f"f{i:02d}.png", 180 * i / KOCKA, 192)
print("KÉSZ")
