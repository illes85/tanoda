#!/usr/bin/env python3
"""Lexi szobája: az üres szoba (falszínenként) és minden bútor külön, átlátszó rétegként, azonos kamerával és fénnyel, a saját árnyékával.
A képkeret minden irányban TAG-szor szélesebb a látottnál, hogy legyen hová oldalra nézni; a mélységet külön méri ki (melyseg.npz), ebből lesz a telefonon valódi térhatás (web/szoba3d.js).
Futtatás (Blender Python-csomagjával):  python szoba_blender.py KIMENET [méret] [minta] [darab,darab…]     (a méret a látott kereté)
Mélység, pár másodperc:                 python szoba_blender.py KIMENET melyseg"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

KI = Path(sys.argv[1]); MELY = sys.argv[2:3] == ["melyseg"]; MERET = int(sys.argv[2]) if len(sys.argv) > 2 and not MELY else 540; TAG = 1.3; MINTA = int(sys.argv[3]) if len(sys.argv) > 3 else 32
CSAK = sys.argv[4].split(",") if len(sys.argv) > 4 else None
KI.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
R = random.Random(4)


# ---------------------------------------------------------------- anyagok
def lin(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)


def anyag(szin, rough=0.6, sheen=0.0, domb=0.0, lepk=60, metal=0.0, folt=0.0, coat=0.0, feny=0.0, fa=False, kep=None, szott=0.0):
    m = bpy.data.materials.new("a"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]; b.inputs["Base Color"].default_value = lin(szin); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal; b.inputs["Sheen Weight"].default_value = sheen; b.inputs["Sheen Roughness"].default_value = 0.45; b.inputs["Coat Weight"].default_value = coat
    ko = n.new("ShaderNodeTexCoord"); alap = None
    if kep:
        t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(str(kep)); l.new(ko.outputs["UV"], t.inputs["Vector"]); l.new(t.outputs["Color"], b.inputs["Base Color"])
    if fa:   # faerezet: hosszában nyújtott zaj
        mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = fa if isinstance(fa, tuple) else (1.2, 14, 14); l.new(ko.outputs["Object"], mp.inputs["Vector"])
        z = n.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 2.2; z.inputs["Detail"].default_value = 8; z.inputs["Distortion"].default_value = 0.8; l.new(mp.outputs["Vector"], z.inputs["Vector"])
        r = n.new("ShaderNodeValToRGB"); c = lin(szin); r.color_ramp.elements[0].position = 0.32; r.color_ramp.elements[1].position = 0.72
        r.color_ramp.elements[0].color = tuple(x * 0.62 for x in c[:3]) + (1,); r.color_ramp.elements[1].color = tuple(min(1, x * 1.18) for x in c[:3]) + (1,)
        l.new(z.outputs["Fac"], r.inputs["Fac"]); l.new(r.outputs["Color"], b.inputs["Base Color"]); alap = z
    if folt:   # finom színfoltosság, hogy ne legyen műanyagszerű
        z = n.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 3.5; z.inputs["Detail"].default_value = 6; l.new(ko.outputs["Object"], z.inputs["Vector"])
        h = n.new("ShaderNodeHueSaturation"); h.inputs["Color"].default_value = lin(szin); k = n.new("ShaderNodeMapRange"); k.inputs["To Min"].default_value = 1 - folt; k.inputs["To Max"].default_value = 1 + folt
        l.new(z.outputs["Fac"], k.inputs["Value"]); l.new(k.outputs["Result"], h.inputs["Value"]); l.new(h.outputs["Color"], b.inputs["Base Color"])
    if domb:
        if szott:
            t = n.new("ShaderNodeTexChecker"); t.inputs["Scale"].default_value = szott; l.new(ko.outputs["Object"], t.inputs["Vector"]); ki = t.outputs["Fac"]
        else:
            t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = lepk; t.inputs["Detail"].default_value = 5; l.new(ko.outputs["Object"], t.inputs["Vector"]); ki = t.outputs["Fac"]
        d = n.new("ShaderNodeBump"); d.inputs["Strength"].default_value = domb; d.inputs["Distance"].default_value = 0.01; l.new(ki, d.inputs["Height"]); l.new(d.outputs["Normal"], b.inputs["Normal"])
    elif fa and alap:
        d = n.new("ShaderNodeBump"); d.inputs["Strength"].default_value = 0.15; d.inputs["Distance"].default_value = 0.01; l.new(alap.outputs["Fac"], d.inputs["Height"]); l.new(d.outputs["Normal"], b.inputs["Normal"])
    if feny:
        b.inputs["Emission Color"].default_value = lin(szin); b.inputs["Emission Strength"].default_value = feny
    return m


# ---------------------------------------------------------------- formák
CSOP = None


def be(o, m=None, sima=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if sima and o.type == "MESH":
        for p in o.data.polygons: p.use_smooth = True
    for c in list(o.users_collection): c.objects.unlink(o)
    CSOP.objects.link(o); return o


def doboz(x, y, z, sx, sy, sz, m, r=0.015, rot=(0, 0, 0), osz=0, seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if r: b = o.modifiers.new("b", "BEVEL"); b.width = r; b.segments = seg; b.limit_method = "NONE"
    if osz: q = o.modifiers.new("s", "SUBSURF"); q.levels = q.render_levels = osz
    return be(o, m, bool(r))


def henger(x, y, z, r, h, m, r2=None, rot=(0, 0, 0), perem=0.008, n=48):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z), rotation=rot); o = bpy.context.object
    if perem: b = o.modifiers.new("b", "BEVEL"); b.width = perem; b.segments = 3; b.limit_method = "ANGLE"
    be(o, m); o.modifiers.new("w", "WEIGHTED_NORMAL"); return o


def gomb(x, y, z, r, m, sk=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=r, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = sk; return be(o, m)


def forgas(prof, m, x=0, y=0, z=0, n=64):   # esztergált forma: [(sugár, magasság)…]
    v, f = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [(r * math.cos(a), r * math.sin(a), h) for r, h in prof]
    k = len(prof)
    for i in range(n):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % n) * k + j; f.append((a, b, b + 1, a + 1))
    d = bpy.data.meshes.new("f"); d.from_pydata(v, [], f); d.update(); o = bpy.data.objects.new("f", d); o.location = (x, y, z); S.collection.objects.link(o); return be(o, m)


def cso(pontok, r, m, zart=False):
    c = bpy.data.curves.new("c", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 5; s = c.splines.new("NURBS"); s.points.add(len(pontok) - 1)
    for p, q in zip(s.points, pontok): p.co = (*q, 1)
    s.use_endpoint_u = True; s.use_cyclic_u = zart; s.order_u = min(4, len(pontok)); s.resolution_u = 12
    o = bpy.data.objects.new("c", c); S.collection.objects.link(o); o.data.materials.append(m)
    for k in list(o.users_collection): k.objects.unlink(o)
    CSOP.objects.link(o); return o


def lap(x, y, z, w, h, m, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (w, h, 1); return be(o, m)


def parna(x, y, z, sx, sy, sz, m, rot=(0, 0, 0)):   # puha, felfújt párna
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("b", "BEVEL"); b.width = min(sx, sy, sz) * 0.42; b.segments = 6; b.limit_method = "NONE"; q = o.modifiers.new("s", "SUBSURF"); q.levels = q.render_levels = 1; return be(o, m)


def csoport(nev):
    global CSOP
    CSOP = bpy.data.collections.new(nev); S.collection.children.link(CSOP); return CSOP


HF = 2.0   # a hátsó fal helye (y)
# ---------------------------------------------------------------- a szoba
FALAK = {"alap": "#e9dcc6", "zsalya": "#9fb19a", "ejkek": "#34495f", "terrakotta": "#c98663"}
szoba = csoport("szoba")
mfal = anyag(FALAK["alap"], 0.92, domb=0.12, lepk=38, folt=0.03); mfeher = anyag("#f4eee2", 0.55, domb=0.03, lepk=30)
AX, AZ, AW, AH = -1.12, 1.82, 1.16, 1.42   # ablaknyílás közepe és mérete
bal, jobb, al, fel = AX - AW / 2, AX + AW / 2, AZ - AH / 2, AZ + AH / 2
for x0, x1, z0, z1 in [(-5, bal, 0, 5.4), (jobb, 5, 0, 5.4), (bal, jobb, 0, al), (bal, jobb, fel, 5.4)]:
    doboz((x0 + x1) / 2, HF + 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, mfal, 0)
doboz(0, HF - 0.018, 0.09, 10, 0.036, 0.18, mfeher, 0.01); doboz(0, HF - 0.03, 0.022, 10, 0.05, 0.044, mfeher, 0.01)            # szegélyléc
doboz(0, HF - 0.02, 0.93, 10, 0.045, 0.05, mfeher, 0.012); doboz(0, HF - 0.006, 0.55, 10, 0.012, 0.74, mfeher, 0)               # lambéria
for i in range(-6, 7):
    x = i * 0.72 + 0.1
    for a, b, c, d in [(x, 0.84, 0.6, 0.025), (x, 0.26, 0.6, 0.025)]: doboz(a, HF - 0.018, b, c, 0.022, d, mfeher, 0.006)
    for s in (-1, 1): doboz(x + s * 0.2875, HF - 0.018, 0.55, 0.025, 0.022, 0.6, mfeher, 0.006)
padlofa = [anyag(c, 0.62, fa=(1.0, 16, 16)) for c in ("#b98a5c", "#a97b4f", "#c2946a", "#b08258")]
y = HF
i = 0
while y > -4.5:   # hajópadló
    x = -5 + (i * 1.37) % 1.9 - 1.9
    while x < 5:
        h = 1.9; o = doboz(x + h / 2, y - 0.105, -0.02, h - 0.004, 0.206, 0.04, padlofa[R.randrange(4)], 0.003, seg=2); x += h
    y -= 0.21; i += 1
# ablak: keret, osztók, párkány, karnis, függöny
for x, z, w, h in [(AX, fel + 0.03, AW + 0.2, 0.11), (AX, al - 0.02, AW + 0.2, 0.09), (bal - 0.045, AZ, 0.11, AH + 0.06), (jobb + 0.045, AZ, 0.11, AH + 0.06)]: doboz(x, HF - 0.02, z, w, 0.07, h, mfeher, 0.012)
for x, z, w, h in [(AX, AZ, 0.05, AH), (AX, AZ + 0.2, AW, 0.04), (bal + 0.025, AZ, 0.05, AH), (jobb - 0.025, AZ, 0.05, AH), (AX, fel - 0.025, AW, 0.05), (AX, al + 0.025, AW, 0.05)]: doboz(x, HF + 0.07, z, w, 0.05, h, mfeher, 0.008)
doboz(AX, HF - 0.09, al - 0.045, AW + 0.3, 0.22, 0.045, mfeher, 0.012)
mrez = anyag("#b08a4c", 0.32, metal=0.9)
henger(AX, HF - 0.14, fel + 0.2, 0.016, AW + 0.72, mrez, rot=(0, math.pi / 2, 0))
for s in (-1, 1): gomb(AX + s * (AW / 2 + 0.38), HF - 0.14, fel + 0.2, 0.036, mrez)
mfugg = anyag("#e8dcc8", 0.9, sheen=0.5, domb=0.18, szott=260)


def fuggony(kx, w, also):
    n, k = 90, 24; v, f = [], []
    for j in range(k + 1):
        t = j / k; z = fel + 0.19 - t * (fel + 0.19 - also); ossze = 1 - 0.42 * math.exp(-((t - 0.62) / 0.16) ** 2)   # derékban összefogva
        for q in range(n + 1):
            u = q / n - 0.5; v.append((kx + u * w * ossze, HF - 0.14 + 0.045 * math.sin(q / n * math.pi * 13 + t) * (0.75 + 0.25 * t) * (0.6 + 0.4 * ossze), z))
    for j in range(k):
        for q in range(n): a = j * (n + 1) + q; f.append((a, a + 1, a + n + 2, a + n + 1))
    d = bpy.data.meshes.new("fu"); d.from_pydata(v, [], f); o = bpy.data.objects.new("fu", d); S.collection.objects.link(o); so = o.modifiers.new("s", "SOLIDIFY"); so.thickness = 0.006; be(o, mfugg)
    cso([(kx + math.cos(a) * w * 0.31, HF - 0.14 - math.sin(a) * 0.075, fel + 0.19 - 0.62 * (fel + 0.19 - also) + 0.02 * math.cos(a)) for a in [math.pi * 2 * i / 10 for i in range(11)]], 0.013, anyag("#a5673f", 0.8, domb=0.3, lepk=120))


fuggony(bal - 0.17, 0.46, 0.2); fuggony(jobb + 0.17, 0.46, 0.2)

# ---------------------------------------------------------------- bútorok
DARAB = {}


def darab(f): DARAB[f.__name__] = f; return f


FA = lambda c="#a8743f", ir=(14, 14, 1.4): anyag(c, 0.45, fa=ir, coat=0.15)


def rojt(x, y, dx, dy, m):
    cso([(x, y, 0.02), (x + dx * 0.5 + R.uniform(-.006, .006), y + dy * 0.5 + R.uniform(-.006, .006), 0.016), (x + dx + R.uniform(-.012, .012), y + dy + R.uniform(-.012, .012), 0.008)], 0.0055, m)


@darab
def kerekszonyeg():
    cx, cy, r = 0, 0.15, 1.42
    szin = ["#efe4d0", "#efe4d0", "#7f9a86", "#efe4d0", "#c4835a", "#efe4d0", "#efe4d0", "#7f9a86", "#3f5a56"]
    m = {c: anyag(c, 0.95, sheen=0.5, domb=0.5, lepk=180, folt=0.06) for c in set(szin)}; db = 36
    for i in range(db):   # körbevarrt gyapjúfonat
        rr = r * (i + 0.6) / db; bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=r / db * 0.62, major_segments=128, minor_segments=8, location=(cx, cy, 0.014)); be(bpy.context.object, m[szin[i * len(szin) // db]]).scale.z = 0.85


@darab
def csikosszonyeg():
    w, h, cy = 2.9, 1.75, 0.15; sav = ["#8f4b34", "#e9dcc2", "#c98f4a", "#e9dcc2", "#2f5058", "#e9dcc2", "#8f4b34", "#d9b98a", "#8f4b34", "#e9dcc2", "#2f5058", "#e9dcc2", "#c98f4a", "#e9dcc2", "#8f4b34"]
    sz = [1.6, .5, 1, .35, 1.5, .35, .8, 2.2, .8, .35, 1.5, .35, 1, .5, 1.6]; t = sum(sz); x = -w / 2; m = {c: anyag(c, 0.95, sheen=0.3, domb=0.5, szott=150) for c in set(sav)}
    for c, q in zip(sav, sz):
        b = q / t * w; doboz(x + b / 2, cy, 0.012, b + 0.004, h, 0.022, m[c], 0.004, seg=2)
        if q > 1.4:
            for j in range(11): doboz(x + b / 2, cy - h / 2 + (j + .5) * h / 11, 0.0245, min(b * .42, h / 11 * .66), min(b * .42, h / 11 * .66), 0.004, m["#e9dcc2" if c != "#d9b98a" else "#8f4b34"], 0, rot=(0, 0, math.pi / 4))
        x += b
    mr = anyag("#e9dcc2", 0.95)
    for s in (-1, 1):
        for j in range(44): rojt(s * w / 2, cy - h / 2 + (j + .5) * h / 44, s * 0.11, 0, mr)


@darab
def allolampa():
    x, y = 0.72, 1.55; m = anyag("#b08a4c", 0.28, metal=0.95)
    forgas([(0, 0), (0.17, 0), (0.17, 0.018), (0.155, 0.03), (0.03, 0.045), (0.013, 0.07), (0.013, 1.42), (0, 1.42)], m, x, y)
    forgas([(0.235, 0), (0.15, 0.27)], anyag("#f3e3c2", 0.85, domb=0.25, szott=170, feny=0.55), x, y, 1.33); forgas([(0.231, 0.003), (0.147, 0.267)], anyag("#fff0d0", 0.9, feny=1.4), x, y, 1.33)
    for r, z in ((0.236, 1.33), (0.151, 1.6)): bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.0065, major_segments=64, location=(x, y, z)); be(bpy.context.object, anyag("#c9ab7c", 0.8))
    cso([(x + 0.07, y - 0.07, 1.36), (x + 0.07, y - 0.075, 1.25), (x + 0.07, y - 0.07, 1.17)], 0.003, m); gomb(x + 0.07, y - 0.07, 1.16, 0.012, m)


@darab
def fenyfuzer():
    vez = anyag("#4a4038", 0.7); iz = anyag("#ffc46a", 0.4, feny=1.7); fog = anyag("#3a322b", 0.5); szog = [-3.95, -2.55, -1.12, 0.3, 1.6, 2.6, 3.9]
    for a, b in zip(szog, szog[1:]):
        p = [(a + (b - a) * t, HF - 0.05, 3.06 - 0.2 * 4 * t * (1 - t)) for t in [i / 10 for i in range(11)]]; cso(p, 0.005, vez)
        for i in range(1, 10, 2): x, y, z = p[i]; henger(x, y, z - 0.018, 0.011, 0.035, fog, perem=0); gomb(x, y - .004, z - 0.058, 0.024, iz, (1, 1, 1.35))


def level(m, hely, irany, hossz, szel, lelog, hasit=0):   # hajló levél; hasit: könnyezőpálma bevágásai
    n, k = 18, 8; v, f = [], []; d = Vector(irany).normalized(); ol = d.cross(Vector((0, 0, 1))).normalized(); fo = ol.cross(d).normalized()
    for i in range(n + 1):
        t = i / n; b = szel * (math.sin(math.pi * min(1, t * 0.93 + 0.1)) ** 0.75 if t < 1 else 0)
        for j in range(-k, k + 1):
            u = j / k; vag = 1.0
            if hasit and abs(u) > 0.34 and 0.16 < t < 0.92: vag = 1 - hasit * max(0, math.sin(t * math.pi * 11)) ** 3 * (abs(u) - 0.34) / 0.66
            p = Vector(hely) + d * hossz * (t - 0.06 * abs(u) * (1 - t)) + ol * (u * b * vag) + fo * (-lelog * t * t * hossz - 0.16 * u * u * b + 0.02 * hossz * math.sin(t * 9) * abs(u)); v.append(p)
    w = 2 * k + 1
    for i in range(n):
        for j in range(w - 1): a = i * w + j; f.append((a, a + 1, a + w + 1, a + w))
    me = bpy.data.meshes.new("l"); me.from_pydata(v, [], f); o = bpy.data.objects.new("l", me); S.collection.objects.link(o); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.004; q = o.modifiers.new("q", "SUBSURF"); q.levels = q.render_levels = 1
    return be(o, m)


def cserep(x, y, r, h, szin):
    m = anyag(szin, 0.6, domb=0.08, lepk=40, folt=0.05); forgas([(0, 0), (r * .7, 0), (r * .76, .02), (r * .98, h * .86), (r * 1.04, h * .88), (r * 1.04, h), (r * .95, h), (r * .9, h * .85), (0, h * .85)], m, x, y); henger(x, y, h * .86, r * .9, 0.02, anyag("#3b2b20", 1, domb=1, lepk=50))


@darab
def monstera():
    x, y = -2.05, 1.38; cserep(x, y, 0.2, 0.36, "#d8cbb8"); zold = [anyag(c, 0.38, coat=0.2, folt=0.12) for c in ("#2f6b46", "#3b7d4f", "#275a3d")]; sz = anyag("#4f7d46", 0.5)
    for a, h, tav, hossz, i in [(100, 1.36, .1, .44, 0), (200, 1.16, .22, .42, 1), (-20, 1.2, .2, .42, 2), (-75, 1.0, .24, .46, 0), (-130, .92, .26, .42, 1), (40, 1.02, .22, .38, 1), (-40, .72, .3, .38, 0), (-160, .66, .28, .34, 2), (-100, .6, .3, .34, 1)]:
        a = math.radians(a); vx, vy = math.cos(a), math.sin(a); veg = (x + vx * tav, y + vy * tav, h)
        cso([(x + vx * .03, y + vy * .03, .3), (x + vx * tav * .35, y + vy * tav * .35, h * .75), veg], 0.0095, sz); level(zold[i], veg, (vx, vy, .28), hossz, hossz * .46, .55, .85)


@darab
def citromfa():
    x, y = -2.03, 1.38; cserep(x, y, 0.21, 0.34, "#b5694a"); tor = FA("#7a5a3c", (10, 10, 2)); cso([(x, y, .28), (x + .02, y, .6), (x - .01, y, .95), (x, y, 1.15)], 0.024, tor); r = random.Random(8)
    zold = [anyag(c, 0.42, coat=0.15) for c in ("#3f7a43", "#4d8a4b", "#336a3b")]; sarga = anyag("#f0c23f", 0.42, domb=0.15, lepk=70, coat=0.2); feh = anyag("#fff7ea", 0.6)
    for i in range(230):
        a, b = r.uniform(0, 2 * math.pi), math.acos(r.uniform(-.85, 1)); q = .37 * r.uniform(.55, 1) ; d = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b)))
        level(zold[i % 3], Vector((x, y, 1.32)) + d * q, (d.x + r.uniform(-.5, .5), d.y + r.uniform(-.5, .5), d.z * .6 + r.uniform(-.2, .3)), .15, .036, .35)
    for a, z, q in [(-95, 1.2, .37), (-50, 1.36, .39), (-130, 1.42, .38), (-75, 1.55, .33), (-20, 1.18, .36), (-155, 1.15, .36), (-105, 1.02, .24)]:
        a = math.radians(a); gomb(x + math.cos(a) * q, y + math.sin(a) * q, z, .047, sarga, (1, 1, 1.22))


KSZ = ["#7c3f33", "#2f5058", "#c98f4a", "#5b7256", "#e3d5ba", "#3d4a63", "#a5603f", "#8a8f7a", "#d3b07a", "#4f3a44"]


def konyvsor(x0, x1, y, z, hmax, r, mely=.17):
    x = x0
    while x < x1 - .025:
        b = r.uniform(.022, .048); h = hmax * r.uniform(.68, .95); m = anyag(r.choice(KSZ), .62, domb=.08, lepk=120); dol = r.random() < .08 and x + .08 < x1
        doboz(x + b / 2 + (.03 if dol else 0), y + r.uniform(0, .012), z + h / 2, b, mely, h, m, .004, rot=(0, .13 if dol else 0, 0), seg=2)
        if r.random() < .6: doboz(x + b / 2, y - mely / 2 + r.uniform(0, .006), z + h * .8, b * .96, .006, .012, mrez, 0)
        x += b + .002 + (.05 if dol else 0)


@darab
def konyvespolc():
    x, y, w, d, h = 1.72, HF - .19, 1.18, .3, 2.06; m = FA("#9a6a3e", (12, 12, 1.2)); r = random.Random(11); mh = anyag("#7d5531", .6, fa=(12, 12, 1.2))
    for s in (-1, 1): doboz(x + s * (w / 2 - .018), y, h / 2, .036, d, h, m, .006)
    doboz(x, y + d / 2 - .01, h / 2, w - .04, .015, h - .04, mh, 0); szintek = [.09, .5, .89, 1.28, 1.67, h - .018]
    for z in szintek: doboz(x, y, z, w - .06 if z < 2 else w + .05, d + (.03 if z > 2 else 0), .034, m, .006)
    doboz(x, y - d / 2 + .02, .04, w - .06, .02, .07, m, .003); b, j = x - w / 2 + .05, x + w / 2 - .05
    konyvsor(b, j, y, szintek[0] + .017, .37, r); konyvsor(b, b + .62, y, szintek[1] + .017, .35, r); konyvsor(b + .42, j, y, szintek[2] + .017, .35, r); konyvsor(b, b + .5, y, szintek[3] + .017, .35, r); konyvsor(b + .34, j - .2, y, szintek[4] + .017, .33, r)
    for i, c in enumerate(("#c98f4a", "#2f5058", "#e3d5ba")): doboz(b + .87, y, szintek[1] + .035 + i * .036, .26 - i * .03, .18, .034, anyag(c, .6), .004, rot=(0, 0, .1 * i))
    forgas([(0, 0), (.06, 0), (.085, .07), (.07, .15), (.03, .2), (.036, .235), (.028, .235), (0, .19)], anyag("#c9d3cb", .25, coat=.6), b + .87, y - .02, szintek[1] + .125)
    forgas([(0, 0), (.055, 0), (.07, .03), (.075, .13), (.066, .13), (0, .1)], anyag("#b5694a", .75), b + .16, y - .02, szintek[2] + .017); z = anyag("#5b8a5e", .5)
    for i in range(16): a = i * 2.4; level(z, (b + .16, y - .02, szintek[2] + .12), (math.cos(a), math.sin(a), .9 - i * .05), .17, .012, .7)
    m2 = anyag("#e9e0cf", .55, domb=.05)   # kis dínófigura
    gomb(b + .77, y - .02, szintek[3] + .095, .075, m2, (1.35, .75, .85)); cso([(b + .85, y - .02, szintek[3] + .11), (b + .92, y - .02, szintek[3] + .19), (b + .93, y - .02, szintek[3] + .265)], .02, m2); gomb(b + .95, y - .02, szintek[3] + .275, .03, m2, (1.4, .9, .85)); cso([(b + .7, y - .02, szintek[3] + .1), (b + .62, y - .02, szintek[3] + .06), (b + .55, y - .02, szintek[3] + .07)], .014, m2)
    for q in (.72, .82):
        for s in (-1, 1): henger(b + q, y - .02 + s * .035, szintek[3] + .045, .017, .07, m2)
    forgas([(0, 0), (.05, 0), (.05, .01), (.012, .02), (.012, .03), (.042, .05), (.05, .11), (.038, .17), (.034, .17), (0, .12)], anyag("#c98f4a", .3, metal=.7), b + .13, y - .03, szintek[4] + .017)
    for i, c in enumerate(("#3d4a63", "#a5603f")): doboz(j - .1, y, szintek[4] + .034 + i * .034, .17, .19, .032, anyag(c, .6), .004)


def fotelt(szin, bor):
    x, y, f = -1.42, .98, math.radians(24); g = bpy.data.objects.new("g", None); CSOP.objects.link(g); m = anyag(szin, .42, domb=.35, lepk=55, coat=.12, folt=.1) if bor else anyag(szin, .95, sheen=.7, domb=.35, szott=170, folt=.04); lab = FA("#7a4f2d")
    db = [parna(0, .02, .34, .74, .66, .2, m), parna(0, -.03, .475, .62, .62, .15, m), parna(0, .31, .7, .74, .2, .66, m, (-.17, 0, 0)), parna(0, .2, .72, .56, .14, .46, m, (-.17, 0, 0))]
    for s in (-1, 1): db += [parna(s * .39, -.02, .47, .16, .7, .36, m)] + [henger(s * .31, q, .115, .016, .24, lab, .028, rot=(0.12 if q < 0 else -.12, s * -.1, 0)) for q in (-.26, .28)]
    if bor:
        r = anyag("#5d3420", .5)
        for a in range(3):
            for b in range(2): db.append(gomb(-.17 + a * .17, .125 + b * .035, .64 + b * .2, .013, r))
    else: db.append(parna(.13, .06, .69, .36, .13, .36, anyag("#c98f4a", .9, sheen=.6, domb=.4, szott=140), (-.3, .32, .1)))
    for o in db: o.parent = g
    g.location = (x, y, 0); g.rotation_euler = (0, 0, f)


@darab
def zoldfotel(): fotelt("#7d957f", False)


@darab
def borfotel(): fotelt("#a5663b", True)


def keret(x, z, w, h, kep, szin="#8a5f38"):
    m = FA(szin, (9, 9, 9)); pp = anyag("#f6f0e3", .9)
    for s in (-1, 1): doboz(x + s * w / 2, HF - .02, z, .035, .035, h + .035, m, .006); doboz(x, HF - .021, z + s * h / 2, w + .035, .035, .035, m, .006)   # egy hajszállal előrébb: ha két lap egy síkban van, fekete folt lesz
    lap(x, HF - .012, z, w, h, pp); lap(x, HF - .014, z, w - .13, h - .13, anyag("#ffffff", .8, kep=kep))


KEPEK = Path(__file__).with_name("szoba_kepek")


@darab
def tajkep(): keret(.47, 2.02, .78, .6, KEPEK / "taj.png")


@darab
def csillagterkep(): keret(.47, 2.02, .66, .84, KEPEK / "csillag.png", "#b08a4c")


@darab
def dinonyomat(): keret(.47, 2.02, .8, .62, KEPEK / "dino.png", "#4a3426")


@darab
def teasasztal():
    x, y = 1.5, .62; m = FA("#a8743f", (1.4, 14, 14)); forgas([(0, 0), (.31, 0), (.32, .012), (.31, .028), (0, .028)], m, x, y, .5)
    for i in range(3): a = i * 2.094 + .5; henger(x + math.cos(a) * .2, y + math.sin(a) * .2, .25, .012, .51, m, .02, rot=(-math.sin(a) * .16, math.cos(a) * .16, 0))
    for i, (c, w) in enumerate((("#2f5058", .25), ("#e3d5ba", .23), ("#a5603f", .21))): doboz(x - .1, y + .07, .546 + i * .036, w, .17, .034, anyag(c, .6), .005, rot=(0, 0, .3 - i * .22)); doboz(x - .1, y + .067, .546 + i * .036, w - .006, .17, .024, anyag("#f4ecd9", .9), 0, rot=(0, 0, .3 - i * .22))
    b = anyag("#dfe6df", .22, coat=.7); forgas([(0, 0), (.075, 0), (.085, .008), (.02, .01), (0, .01)], b, x + .12, y - .09, .53); forgas([(0, .01), (.03, .012), (.045, .035), (.05, .075), (.046, .075), (.04, .035), (0, .02)], b, x + .12, y - .09, .53); henger(x + .12, y - .09, .59, .043, .004, anyag("#8a4a1f", .15), perem=0)
    bpy.ops.mesh.primitive_torus_add(major_radius=.021, minor_radius=.005, location=(x + .177, y - .09, .57), rotation=(math.pi / 2, 0, 0)); be(bpy.context.object, b)
    forgas([(0, 0), (.035, 0), (.04, .01), (.04, .085), (.035, .085), (.034, .07), (0, .07)], anyag("#cfd8cf", .15, coat=.8), x + .02, y + .2, .53); gomb(x + .02, y + .2, .628, .011, anyag("#ffce6b", .3, feny=7), (1, 1, 1.9))


@darab
def tavcso():
    x, y = 1.52, .62; m = anyag("#b08a4c", .28, metal=.95); f = FA("#8a5a32"); s = anyag("#26343c", .4, coat=.3); h = Vector((x, y, .98)); d = Vector((-.34, .3, .42)).normalized(); q = d.to_track_quat("Z", "Y").to_euler()
    for i in range(3): a = i * 2.094 + .5; v = Vector((x + math.cos(a) * .33, y + math.sin(a) * .33, 0)); cso([v, h], .017, f)
    gomb(*h, .045, m); k = h + Vector((0, 0, .06))
    for t, r, l, mm in [(.08, .05, .62, s), (.42, .062, .1, m), (-.25, .054, .05, m), (-.33, .034, .13, m), (-.41, .026, .05, s)]: p = k + d * t; henger(*p, r, l, mm, rot=q)
    p = k + d * .472; henger(*p, .052, .004, anyag("#9fc4d8", .05, coat=1), rot=q, perem=0); p = k + d * -.1 + Vector((0, 0, .085)); henger(*p, .014, .24, m, rot=q)


# ---------------------------------------------------------------- fény, kamera, kép
def fenykep():
    w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.82, .88, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .38

    def ter(hely, cel, ero, meret, szin):
        l = bpy.data.lights.new("l", "AREA"); l.energy, l.size, l.color = ero, meret, szin; o = bpy.data.objects.new("l", l); o.location = hely; o.rotation_euler = (Vector(cel) - Vector(hely)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)
    ter((-4.2, -2.6, 4.6), (0, 1, .9), 330, 3.4, (1, .9, .77)); ter((4.5, -4, 3), (0, 1, 1), 85, 4, (.78, .87, 1)); ter((AX, HF + .9, AZ + .5), (AX + .7, 0, 0), 60, 1.2, (1, .95, .85))
    c = bpy.data.cameras.new("c"); c.angle = 2 * math.atan(TAG * math.tan(math.radians(15.5))); o = bpy.data.objects.new("c", c); o.location = (0, -7.4, 1.95); o.rotation_euler = (Vector((0, .6, 1.3)) - o.location).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o); S.camera = o
    S.render.engine = "CYCLES"; S.cycles.samples = MINTA; S.cycles.use_denoising = True; S.cycles.denoiser = "OPENIMAGEDENOISE"; S.cycles.max_bounces = 6; S.render.use_persistent_data = True
    S.render.resolution_x = S.render.resolution_y = round(MERET * TAG); S.render.film_transparent = True; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"
    S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = .35


def melyseg(nevek=None, n=360):   # sugarakkal méri ki, milyen messze van a kamera síkjától az, ami a kép egyes pontjain látszik (0: semmi)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); M = S.camera.matrix_world; o = M.translation; t = TAG * math.tan(math.radians(15.5)); ki = np.zeros((n, n), "f4")
    k = S.render; a = (0, n, 0, n) if nevek is None else (int(k.border_min_x * n), int(k.border_max_x * n) + 1, int((1 - k.border_max_y) * n), int((1 - k.border_min_y) * n) + 1)
    for j in range(a[2], min(n, a[3])):
        for i in range(a[0], min(n, a[1])):
            d = M.to_3x3() @ Vector((((i + .5) / n * 2 - 1) * t, (1 - (j + .5) / n * 2) * t, -1)); ok, h, _, _, ob, _ = S.ray_cast(dg, o, d.normalized())
            if ok and (nevek is None or ob.name in nevek): ki[j, i] = (h - o).length / d.length
    return ki


def ment(nev): S.render.filepath = str(KI / f"{nev}.png"); bpy.ops.render.render(write_still=True); print("KÉSZ", nev, flush=True)


def keretbe(cs):   # csak a darab környékét számolja (árnyékráhagyással)
    from bpy_extras.object_utils import world_to_camera_view as wk
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); X, Y = [], []
    for o in cs.objects:
        if o.type == "EMPTY": continue
        for b in o.evaluated_get(dg).bound_box: p = wk(S, S.camera, o.matrix_world @ Vector(b)); X.append(p.x); Y.append(p.y)
    r = S.render; r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = max(0, min(X) - .16), min(1, max(X) + .22), max(0, min(Y) - .1), min(1, max(Y) + .1)


fenykep()
if MELY:
    ki = {"fal": melyseg(n=200)}
    for nev, f in DARAB.items():
        R.seed(nev); cs = csoport(nev); f(); keretbe(cs); ki[nev] = melyseg({o.name for o in cs.objects})
        for o in list(cs.objects): bpy.data.objects.remove(o)
        print("MÉLYSÉG", nev, int((ki[nev] > 0).sum()), round(float(ki[nev][ki[nev] > 0].min()), 2), round(float(ki[nev].max()), 2), flush=True)
    np.savez_compressed(KI / "melyseg.npz", **ki); sys.exit()
for nev, szin in FALAK.items():
    if CSAK and "fal_" + nev not in CSAK: continue
    n = mfal.node_tree.nodes; next(x for x in n if x.type == "HUE_SAT").inputs["Color"].default_value = lin(szin); ment("fal_" + nev)
for o in szoba.objects: o.is_shadow_catcher = True
for nev, f in DARAB.items():
    if CSAK and nev not in CSAK: continue
    R.seed(nev); cs = csoport(nev); f(); keretbe(cs); ment(nev)
    for o in list(cs.objects): bpy.data.objects.remove(o)
