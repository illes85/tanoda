#!/usr/bin/env python3
"""A KUK érme: egyik oldalán ceruzás „K”, a másikon Lexi félprofilban, mellképként (Illés választása: 2B); egyetlen fémből vert, patinás dombormű. A magasságtérképeket az erme_mag.py készíti az app 3D modelljéből.
Futtatás: python erme_mag.py MAPPA && python erme_blender.py MAPPA KI_MAPPA [tól ig]   (bpy kell: pip install bpy); utána: erme_csomagol.py"""
import json
import math
import sys
LEP = 2
from pathlib import Path

import bpy
MAG, KI = Path(sys.argv[1]), Path(sys.argv[2])
KI.mkdir(exist_ok=True)
KOCKA = 48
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


import numpy as np
F0 = V - .05


def felulet(nev, fok):
    """egyetlen fémből vert dombormű: a magasságtérképből sűrű háló; a mélyedések patinásak"""
    h = np.load(str(MAG / f"{nev}.npy"))[::LEP, ::LEP]
    n = h.shape[0]
    y, x = np.mgrid[0:n, 0:n]
    x, y = (x + .5) / n * 2 - 1, 1 - (y + .5) / n * 2
    r = np.hypot(x, y)
    # gyöngysor és finoman szemcsés (homokfúvott) mező
    a = np.arctan2(y, x) * 60 / (2 * np.pi)
    d = np.hypot((a - np.round(a)) * 2 * np.pi / 60 * .768, r - .768)
    h = np.maximum(h, np.sqrt(np.clip(1 - (d / .022) ** 2, 0, 1)) * .018)
    sima = h.copy()
    for _ in range(3):
        for k in (3, 3):
            sima = (np.roll(sima, k, 0) + np.roll(sima, -k, 0) + np.roll(sima, k, 1) + np.roll(sima, -k, 1) + sima) / 5
    ure = np.clip((sima - h) * 110, 0, 1) + np.clip(.35 - h * 14, 0, .35)
    be = r < .825
    ix = -np.ones(h.shape, int)
    ix[be] = np.arange(be.sum())
    P = np.stack([x[be], y[be], F0 + .002 + h[be]], 1)
    q = be[:-1, :-1] & be[1:, :-1] & be[:-1, 1:] & be[1:, 1:]
    L = np.stack([ix[1:, :-1][q], ix[1:, 1:][q], ix[:-1, 1:][q], ix[:-1, :-1][q]], 1)
    me = bpy.data.meshes.new(nev)
    me.vertices.add(len(P)), me.vertices.foreach_set("co", P.astype("f4").ravel())
    me.loops.add(L.size), me.loops.foreach_set("vertex_index", L.astype("i4").ravel())
    me.polygons.add(len(L)), me.polygons.foreach_set("loop_start", np.arange(0, L.size, 4, dtype="i4"))
    me.polygons.foreach_set("use_smooth", [True] * len(L))
    me.update(calc_edges=True)
    c = me.color_attributes.new("ure", "FLOAT_COLOR", "POINT")
    u = np.clip(ure[be], 0, 1)
    c.data.foreach_set("color", np.stack([u, u, u, np.ones_like(u)], 1).astype("f4").ravel())
    me.materials.append(FEM)
    o = bpy.data.objects.new(nev, me)
    sc.collection.objects.link(o)
    o.parent, o.rotation_euler = forgo, (0, math.radians(fok), 0)


FEM = anyag("fem", "#f2c477", .3)
nt = FEM.node_tree
at, mx, rm = nt.nodes.new("ShaderNodeVertexColor"), nt.nodes.new("ShaderNodeMixRGB"), nt.nodes.new("ShaderNodeMapRange")
at.layer_name = "ure"
mx.inputs[1].default_value, mx.inputs[2].default_value = szin("#f6cb80"), szin("#7a4617")
nt.links.new(at.outputs[0], mx.inputs[0]), nt.links.new(mx.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
rm.inputs["To Min"].default_value, rm.inputs["To Max"].default_value = .27, .55
nt.links.new(at.outputs[0], rm.inputs[0]), nt.links.new(rm.outputs[0], nt.nodes["Principled BSDF"].inputs["Roughness"])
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
bg.inputs[1].default_value = .8


def lampa(hely, meret, ero, h="#ffffff"):
    d = bpy.data.lights.new("l", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", *meret, ero, szin(h)[:3]
    o = bpy.data.objects.new("l", d)
    sc.collection.objects.link(o)
    o.location = hely
    t = o.constraints.new("TRACK_TO")
    t.target, t.track_axis, t.up_axis = allo, "TRACK_NEGATIVE_Z", "UP_Y"


lampa((-2.6, -3.2, 3.4), (1.5, 1.5), 330, "#fff6e6")
lampa((.4, -5.6, -1.6), (3.4, 1.6), 45, "#fff4e0")   # szemből, alulról: a domború jel lapja fényes marad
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
r.threads_mode, r.threads = "FIXED", 2


def kep(nev, fok, meret):
    allo.rotation_euler = (0, 0, math.radians(fok))
    r.resolution_x = r.resolution_y = meret
    r.filepath = str(KI / nev)
    bpy.ops.render.render(write_still=True)


felulet("kB", 0), felulet("pB", 180)
tol, ig = map(int, sys.argv[3:5]) if len(sys.argv) > 4 else (0, KOCKA)
if tol == 0:
    kep("ikon.png", 12, 420)
for i in range(tol, ig):
    kep(f"f{i:02d}.png", 360 * i / KOCKA, 176)
print("KÉSZ")
