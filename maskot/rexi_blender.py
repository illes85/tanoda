# Rexi új, bársonyos 3D-modellje Blenderben (bpy). Képek: python rexi_blender.py <elol,felol,arc,hat> <méret> <minta> <kimenet.png>
# Webes modell: python rexi_blender.py x 10 1 <mappa>/EXPORTrexi.glb, majd: npx gltf-transform meshopt rexi.glb ../web/rexi.glb --level high
import bpy, math, sys
from mathutils import Vector
ki = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(((x+.055)/1.055)**2.4 if x > .04045 else x/12.92 for x in c) + (1,)
import os
ZOLD, KREM, NAR, KERET, PINK = srgb(os.environ.get("REXI_ZOLD", "#4fd69c")), srgb("#fff0c4"), srgb("#ff8a1f"), srgb("#33406b"), srgb("#ff7fa3")

def bsdf(nev, szin, rough=.5, coat=0, sheen=0, sss=0, emit=0, trans=0):
    m = bpy.data.materials.new(nev); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    def s(n, v):
        if n in b.inputs: b.inputs[n].default_value = v
    s("Base Color", szin); s("Roughness", rough); s("Coat Weight", coat); s("Coat Roughness", .05)
    s("Sheen Weight", sheen); s("Sheen Roughness", .45); s("Subsurface Weight", sss); s("Subsurface Scale", .05)
    s("Transmission Weight", trans)
    if emit: s("Emission Color", szin); s("Emission Strength", emit)
    return m

def bunda(nev, foszin, maszk=None, sheen=1.0, rough=.7):
    """bársonyos anyag; a maszk (világkoordináta) krémszínű hasat / rózsaszín pofit kever bele"""
    m = bsdf(nev, foszin, rough, sheen=sheen, sss=.15); t = m.node_tree; N = t.nodes; L = t.links; b = N["Principled BSDF"]
    if "Sheen Tint" in b.inputs: b.inputs["Sheen Tint"].default_value = (1, 1, .92, 1)
    if maszk:
        tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
        szin = None
        for (fajta, par, c2, er) in maszk:
            if fajta == "has":   # ellipszis elöl: (x/a)^2+((z-c)/b)^2
                a, cz, bb, ymax = par
                def sq(inp, k, off=0):
                    n1 = N.new("ShaderNodeMath"); n1.operation = 'SUBTRACT'; L.new(inp, n1.inputs[0]); n1.inputs[1].default_value = off
                    n2 = N.new("ShaderNodeMath"); n2.operation = 'DIVIDE'; L.new(n1.outputs[0], n2.inputs[0]); n2.inputs[1].default_value = k
                    n3 = N.new("ShaderNodeMath"); n3.operation = 'POWER'; L.new(n2.outputs[0], n3.inputs[0]); n3.inputs[1].default_value = 2
                    return n3.outputs[0]
                ad = N.new("ShaderNodeMath"); L.new(sq(sep.outputs[0], a), ad.inputs[0]); L.new(sq(sep.outputs[2], bb, cz), ad.inputs[1])
                mr = N.new("ShaderNodeMapRange"); L.new(ad.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = .82; mr.inputs[2].default_value = 1.0; mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0
                my = N.new("ShaderNodeMapRange"); L.new(sep.outputs[1], my.inputs[0]); my.inputs[1].default_value = ymax; my.inputs[2].default_value = ymax - .15; my.inputs[3].default_value = 0; my.inputs[4].default_value = 1
                f = N.new("ShaderNodeMath"); f.operation = 'MULTIPLY'; L.new(mr.outputs[0], f.inputs[0]); L.new(my.outputs[0], f.inputs[1]); fo = f.outputs[0]
            else:  # "folt": gömb körüli pötty
                cx, cy, cz, r = par
                v = N.new("ShaderNodeVectorMath"); v.operation = 'DISTANCE'; L.new(tc.outputs["Object"], v.inputs[0]); v.inputs[1].default_value = (cx, cy, cz)
                mr = N.new("ShaderNodeMapRange"); L.new(v.outputs["Value"], mr.inputs[0]); mr.inputs[1].default_value = r*.35; mr.inputs[2].default_value = r; mr.inputs[3].default_value = er; mr.inputs[4].default_value = 0
                fo = mr.outputs[0]
            mx = N.new("ShaderNodeMix"); mx.data_type = 'RGBA'; L.new(fo, mx.inputs[0])
            if szin is None: mx.inputs[6].default_value = foszin
            else: L.new(szin, mx.inputs[6])
            mx.inputs[7].default_value = c2; szin = mx.outputs[2]
        L.new(szin, b.inputs["Base Color"])
    # finom szőrszerű dombor
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 260; n.inputs["Detail"].default_value = 4
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .25; bp.inputs["Distance"].default_value = .004
    L.new(n.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

HAS = [("has", (.6, 1.12, .72, -.25), KREM, 1)]
bor_test = bunda("bor_test", ZOLD, HAS)
bor_fej = bunda("bor_fej", ZOLD, [("folt", (s*.66, -.86, 2.42, .2), PINK, .75) for s in (-1, 1)])
bor = bunda("bor", ZOLD)
krem = bunda("krem", KREM, sheen=.6)
narancs = bunda("narancs", NAR, sheen=.7, rough=.6)
lab_sotet = bunda("lab", tuple(x*.62 for x in ZOLD[:3]) + (1,))

def metaobj(nev, elemek, mat_, res=.022):
    """gömbökből összeolvasztott, simított szerves forma (voxel-újrahálózás + simítás)"""
    obs = []
    for co, r, sz in elemek:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=co); o = bpy.context.object
        o.scale = (r*sz[0], r*sz[1], r*sz[2]); obs.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = nev
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = o.modifiers.new("r", 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = res; bpy.ops.object.modifier_apply(modifier="r")
    m = o.modifiers.new("s", 'SMOOTH'); m.factor = 1.0; m.iterations = 12; bpy.ops.object.modifier_apply(modifier="s")
    o.data.materials.clear(); o.data.materials.append(mat_); bpy.ops.object.shade_smooth(); o.select_set(False)
    return o

def gomb(nev, loc, rad, m, seg=48, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2, location=loc, rotation=rot)
    o = bpy.context.object; o.name = nev; o.scale = rad; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o

def iranyit(o, irany, fel=Vector((0, 0, 1))):
    o.rotation_euler = Vector(irany).to_track_quat('Z', 'Y').to_euler()

# ---------- test (fej-arányok a régi Rexiből; elöl = -Y)
torzs = metaobj("Torzs", [((0, 0, 1.3), 1.0, (.92, .88, 1.03)), ((0, -.05, .82), .8, (1.0, .95, .62)), ((0, -.05, 2.05), .55, (1, .95, .8))], bor_test)
fej = metaobj("Fej", [((0, -.16, 2.5), 1.0, (1.06, .99, .95)), ((0, -.82, 2.2), .56, (.95, .85, .64))], bor_fej)
_fp = [Vector((.15, .8, .72)), Vector((.45, 1.2, .76)), Vector((.78, 1.52, .86)), Vector((1.06, 1.76, .98)), Vector((1.27, 1.93, 1.09))]; _fr = [.52, .42, .32, .23, .14]
_fe = []
for k in range(4):
    for t in range(4):
        _fe.append((tuple(_fp[k].lerp(_fp[k+1], t/4)), _fr[k] + (_fr[k+1]-_fr[k])*t/4, (1, 1, .92)))
farok = metaobj("Farok", _fe, bor)
labak, karok = [], []
for s in (-1, 1):
    labak.append(metaobj("Lab" + ("B" if s < 0 else "J"), [((s*.46, -.1, .48), .3, (.9, .9, 1.0)), ((s*.46, -.28, .19), .4, (.95, 1.27, .5))], lab_sotet))
    vall, kez = Vector((s*.8, -.36, 1.72)), Vector((s*.55, -.95, 1.3))
    el = [(tuple(vall.lerp(kez, t/10)), .2 - .03*t/10, (1, 1, 1)) for t in range(0, 9)] + [(tuple(kez), .23, (1, 1.05, 1))]
    karok.append(metaobj("Kar" + ("B" if s < 0 else "J"), el, bor))
    for dx in (-.15, 0, .15):   # lábujjkarmok
        gomb("karom", (s*.46 + dx, -.78, .14), (.075, .07, .06), krem, 24)

# ---------- szemek (nagy, csillogó, mély tekintet)
sclera = bsdf("sclera", (.96, .95, .92, 1), .12, coat=1, sss=.2)
irisz = bsdf("irisz", srgb("#5a3418"), .25, coat=1)
pupil = bsdf("pupil", (.005, .005, .008, 1), .15, coat=1)
szemold = bunda("szemold", srgb("#1c5a3f"), sheen=.4)
hej = bunda("hej", tuple(x*.8 for x in ZOLD[:3]) + (1,), sheen=.35)
csillan = bsdf("csillan", (1, 1, 1, 1), .1, emit=6)
fc, fr = Vector((0, -.16, 2.5)), Vector((1.06, .99, .95))
def fej_felszin(x, z, kint=0):
    dx, dz = x/fr.x, (z-fc.z)/fr.z; y = fc.y - fr.y*math.sqrt(max(0, 1 - dx*dx - dz*dz))
    p = Vector((x, y, z)); n = Vector(((p.x-fc.x)/fr.x**2, (p.y-fc.y)/fr.y**2, (p.z-fc.z)/fr.z**2)).normalized()
    return p + n*kint, n
szem_kozep = []
for s in (-1, 1):
    p, n = fej_felszin(s*.42, 2.78)
    n = (n + Vector((0, -1, 0))*1.2).normalized()
    c = p + n*.02; szem_kozep.append((c, n))
    e = gomb("szem", (0, 0, 0), (.36, .40, .2), sclera); e.location = c; iranyit(e, -n); e.rotation_mode = 'XYZ'
    i = gomb("irisz", (0, 0, 0), (.24, .27, .06), irisz); i.location = c + n*.17; iranyit(i, -n)
    pu = gomb("pupilla", (0, 0, 0), (.165, .185, .04), pupil); pu.location = c + n*.205; iranyit(pu, -n)
    for (dx, dz, r) in ((.09, .12, .07), (-.07, -.08, .03)):
        h = gomb("csillanas", c + n*.25 + Vector((dx + s*0.0, 0, dz)), (r, r*.9, r*.5), csillan, 16)
    # felső szemhéj: puha, a fej anyagából, a szem felső negyedét takarja
    lid = gomb("szemhej", (0, 0, 0), (.385, .425, .215), hej); lid.location = c; iranyit(lid, -n)
    bpy.context.view_layer.update(); bpy.context.view_layer.objects.active = lid; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bisect(plane_co=tuple(c + Vector((0, 0, .2))), plane_no=(s*.12, 0, 1), clear_inner=True)
    bpy.ops.object.mode_set(mode='OBJECT')

# szemöldök (puha, bolyhos)
for s in (-1, 1):
    p, n = fej_felszin(s*.4, 3.27, .07)
    b = gomb("szemoldok", p, (.19, .07, .065), szemold, 24); b.rotation_euler = (math.radians(-25), s*math.radians(-12), 0)

# pofa: orrlyuk, mosoly (sugárkövetéssel a pofa felszínére)
dg = bpy.context.evaluated_depsgraph_get()
def raj(x, z, tav=0.0):
    hit, loc, nor, _, obj, _ = sc.ray_cast(dg, Vector((x, -6, z)), Vector((0, 1, 0)))
    return (loc + nor*tav, nor) if hit else (None, None)
szajm = bsdf("szaj", srgb("#3b1622"), .35)
for s in (-1, 1):
    p, n = raj(s*.14, 2.37)
    o = gomb("orrlyuk", p, (.05, .03, .035), szajm, 16)
pts = []
for k in range(15):
    t = -math.pi/2 + math.pi*k/14; p, n = raj(.27*math.sin(t), 2.12 - .2*math.cos(t), .006)
    if p: pts.append(p)
cd = bpy.data.curves.new("szaj", "CURVE"); cd.dimensions = '3D'; sp = cd.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u = True; sp.order_u = 3
for q, v in zip(sp.points, pts): q.co = (v.x, v.y, v.z, 1)
cd.bevel_depth = .022; cd.bevel_resolution = 4; so = bpy.data.objects.new("Szaj", cd); sc.collection.objects.link(so); cd.materials.append(szajm)
pts_szaj = list(pts)
for v in (pts[0], pts[-1]):  # mosolygödröcske
    gomb("godor", v, (.03, .03, .03), szajm, 12)

# ---------- narancs tüskék: fej tetején és a hátán, a régi Rexi helyén
def tuske(p, n, r, h, nev="tuske_hat"):
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r, radius2=r*.18, depth=h, location=p + n*h*.35)
    o = bpy.context.object; o.name = nev; o.scale = (1, .55, 1); iranyit(o, n); o.data.materials.append(narancs)
    m = o.modifiers.new("s", 'SUBSURF'); m.levels = 2; m.render_levels = 2; bpy.ops.object.shade_smooth()
for (y, z, r, h) in ((-.15, 3.44, .15, .32), (.28, 3.38, .17, .36), (.62, 3.12, .15, .3)):
    n = Vector((0, (y - fc.y)/fr.y**2, (z - fc.z)/fr.z**2)).normalized(); tuske(Vector((0, y, z - .02)), n, r, h, "tuske_fej")
for (y, z, r, h) in ((.62, 2.15, .2, .42), (.86, 1.7, .22, .46), (.9, 1.2, .2, .42), (.8, .75, .16, .34)):
    n = Vector((0, y, z - 1.3)).normalized(); tuske(Vector((0, y, z)), n, r, h)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=.13, radius2=.02, depth=.3, location=(1.33, 2.0, 1.13)); o = bpy.context.object; o.name = "farokveg"
iranyit(o, Vector((.5, .6, .5)).normalized()); o.data.materials.append(narancs); bpy.ops.object.shade_smooth()

# ---------- szemüveg (levehető, külön tárgy)
keret = bsdf("keret", KERET, .25, coat=.6); lencse = bsdf("lencse", (.85, .93, 1, 1), .02, trans=1)
uveg = []
for s, (c, n) in zip((-1, 1), szem_kozep):
    gc = c + n*.24
    bpy.ops.mesh.primitive_torus_add(major_radius=.43, minor_radius=.036, major_segments=64, minor_segments=16, location=gc)
    t = bpy.context.object; t.name = "szemuveg"; iranyit(t, -n); t.data.materials.append(keret); bpy.ops.object.shade_smooth(); uveg.append(t)
    pass
    # szár a fül felé
    a, b = gc + Vector((s*.45, 0, 0)), Vector((s*1.0, .1, 2.72))
    cdd = bpy.data.curves.new("szar", "CURVE"); cdd.dimensions = '3D'; spl = cdd.splines.new('POLY'); spl.points.add(1)
    spl.points[0].co = (*a, 1); spl.points[1].co = (*b, 1); cdd.bevel_depth = .025; oo = bpy.data.objects.new("szar", cdd); sc.collection.objects.link(oo); cdd.materials.append(keret)
cm = (szem_kozep[0][0] + szem_kozep[1][0])/2 + Vector((0, -.27, .04))
bpy.ops.mesh.primitive_torus_add(major_radius=.09, minor_radius=.03, location=cm, rotation=(math.pi/2, 0, 0)); o = bpy.context.object; o.name = "szemuveg_hid"; o.data.materials.append(keret)

# ---------- könyv (kék borító, arany csillag), két kézben a has előtt
kek = bsdf("kek", srgb("#3a5bd9"), .45, coat=.2); lap = bsdf("lap", srgb("#fffaf0"), .7); arany = bsdf("arany", srgb("#ffd36b"), .35, coat=.4)
piv = Vector((0, -1.0, 1.28))
for s in (-1, 1):
    fel = bpy.data.objects.new("konyvfel", None); sc.collection.objects.link(fel); fel.location = piv; fel.rotation_euler = (0, 0, -s*.33)
    bpy.ops.mesh.primitive_cube_add(location=(s*.27, 0, 0)); b = bpy.context.object; b.scale = (.27, .025, .37)
    m = b.modifiers.new("b", 'BEVEL'); m.width = .02; m.segments = 3; b.data.materials.append(kek); b.parent = fel
    bpy.ops.mesh.primitive_cube_add(location=(s*.25, .06, 0)); l = bpy.context.object; l.scale = (.245, .045, .345); l.data.materials.append(lap); l.parent = fel
    bpy.ops.mesh.primitive_circle_add(vertices=10, radius=.13, fill_type='TRIFAN', location=(s*.27, -.03, .0), rotation=(math.pi/2, 0, 0)); cs = bpy.context.object
    for k, v in enumerate(cs.data.vertices):
        if k < 10 and k % 2: v.co *= .45
    cs.data.materials.append(arany); cs.parent = fel
bpy.ops.mesh.primitive_cube_add(location=(.02, -1.06, 1.02)); o = bpy.context.object; o.scale = (.035, .005, .16); o.data.materials.append(bsdf("szalag", srgb("#e5383b"), .6))

# ---------- ceruza a füle mögött
cer = [bsdf("cer", srgb("#ffcf33"), .4, coat=.3), bsdf("fa", srgb("#f0c79a"), .7), bsdf("grafit", (.03, .03, .04, 1), .3), bsdf("radir", srgb("#ff8fa8"), .6), bsdf("fem", (.7, .7, .72, 1), .25)]
ceruza = bpy.data.objects.new("Ceruza", None); sc.collection.objects.link(ceruza)
def cdarab(m, r1, r2, h, z):
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r1, radius2=r2, depth=h, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(m); o.parent = ceruza
cdarab(cer[0], .055, .055, .6, 0); cdarab(cer[1], .055, .016, .15, -.375); cdarab(cer[2], .016, .001, .05, -.47); cdarab(cer[4], .058, .058, .06, .33); cdarab(cer[3], .056, .05, .09, .4)
ceruza.location = (1.0, .05, 3.0); ceruza.rotation_euler = (math.radians(-10), math.radians(35), 0)

# ---------- iskolatáska a hátán (piros, sárga zsebbel), pántok elöl
taska = bsdf("taska", srgb("#d63a3a"), .55, sheen=.3); sarga = bsdf("taskazseb", srgb("#ffc93d"), .5)
bpy.ops.mesh.primitive_cube_add(location=(0, .86, 1.45)); t = bpy.context.object; t.name = "taska"; t.scale = (.6, .26, .62)
m = t.modifiers.new("b", 'BEVEL'); m.width = .18; m.segments = 6; t.data.materials.append(taska); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cube_add(location=(0, 1.13, 1.25)); t2 = bpy.context.object; t2.name = "taskazseb"; t2.scale = (.42, .08, .3)
m = t2.modifiers.new("b", 'BEVEL'); m.width = .08; m.segments = 5; t2.data.materials.append(sarga); bpy.ops.object.shade_smooth()
for s in (-1, 1):
    bpy.ops.mesh.primitive_torus_add(major_radius=.62, minor_radius=.045, major_segments=64, minor_segments=12, location=(s*.5, .05, 1.62), rotation=(0, math.pi/2, 0))
    p = bpy.context.object; p.name = "pant"; p.scale = (1, 1.42, 1.0); p.data.materials.append(taska); bpy.ops.object.shade_smooth()
    p.rotation_euler = (0, math.pi/2, s*-.12)

# ---------- bunda: rövid, sűrű, puha szőr a zöld részeken (a szem/száj körül nincs)
def szor(o, mat_, suru=5000, hossz=.03, suly=lambda p: 1.0):
    me = o.data; vg = o.vertex_groups.new(name="suru_" + mat_.name); W = []
    for v in me.vertices:
        W.append(max(0.0, min(1.0, suly(o.matrix_world @ v.co)))); vg.add([v.index], W[-1], 'REPLACE')
    terulet = sum(p.area*sum(W[i] for i in p.vertices)/len(p.vertices) for p in me.polygons)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.particle_system_add(); ps = o.particle_systems[-1]; st = ps.settings
    if mat_.name not in [m.name for m in o.data.materials]: o.data.materials.append(mat_)
    st.type = 'HAIR'; st.count = int(terulet*suru); st.hair_length = hossz; st.use_advanced_hair = True
    st.child_type = 'INTERPOLATED'; st.child_percent = 4; st.rendered_child_count = 16; st.child_radius = .03
    st.roughness_1 = .006; st.roughness_2 = .008; st.roughness_2_size = 1.5; st.clump_factor = .12; st.child_length = .9; st.child_length_threshold = .3
    st.root_radius = 1; st.tip_radius = 0; st.radius_scale = .0024
    st.material_slot = mat_.name; ps.vertex_group_density = vg.name; st.display_step = 2; st.render_step = 3
def lepcso(x): return max(0.0, min(1.0, x))
def has_s(p):
    d = (p.x/.6)**2 + ((p.z-1.12)/.72)**2
    return lepcso((1-d)/.18) * lepcso((-.25-p.y)/.15)
def pofi(p):
    return max(lepcso((.2 - (p - Vector((s*.66, -.86, 2.42))).length)/.12) for s in (-1, 1))
def szemkorul(p):
    w = 1.0
    for (c, r) in [(c, .43) for c, n in szem_kozep] + []:
        w = min(w, lepcso(((p - c).length - r)/.08))
    for q in pts_szaj: w = min(w, lepcso(((p - q).length - .03)/.05))
    return w

if "EXPORT" in sys.argv[-1]:
    def szin_attr(o, fn):
        me = o.data; a = me.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT')
        for v in me.vertices: a.data[v.index].color = fn(o.matrix_world @ v.co)
        me.color_attributes.active_color = a
    def kever(c1, c2, f): return tuple(c1[i]*(1-f) + c2[i]*f for i in range(3)) + (1,)
    def mesh_le(o):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        if o.type != 'MESH': bpy.ops.object.convert(target='MESH')
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.vertex_groups.clear(); return bpy.context.object
    def resz(nev, fo, tagok, cel_tri):
        fo = mesh_le(fo); szin_attr(fo, tagok[0])
        for (o, fn) in tagok[1:]:
            o = mesh_le(o); szin_attr(o, fn)
        bpy.ops.object.select_all(action='DESELECT')
        objs = [fo] + [bpy.data.objects[o.name] for o, fn in tagok[1:]]
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = fo; bpy.ops.object.join(); o = bpy.context.object; o.name = nev
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if n > cel_tri:
            m = o.modifiers.new("d", 'DECIMATE'); m.ratio = cel_tri/n; bpy.ops.object.modifier_apply(modifier="d")
        o.data.materials.clear(); o.data.materials.append(bor); bpy.ops.object.shade_smooth()
        print("RESZ", nev, sum(len(p.vertices) - 2 for p in o.data.polygons)); return o
    allando = lambda c: (lambda p: c)
    T = [lambda p: kever(ZOLD, KREM, has_s(p))]
    resz("Torzs", torzs, T + [(o, allando(NAR)) for o in sc.objects if o.name.startswith("tuske_hat")] + [(sc.objects["taska"], allando(srgb("#d63a3a"))), (sc.objects["taskazseb"], allando(srgb("#ffc93d")))] + [(o, allando(srgb("#d63a3a"))) for o in sc.objects if o.name.startswith("pant")], 9000)
    resz("Fej", fej, [lambda p: kever(ZOLD, PINK, .7*pofi(p))] + [(o, allando(NAR)) for o in sc.objects if o.name.startswith("tuske_fej")], 8000)
    resz("Farok", farok, [allando(ZOLD), (sc.objects["farokveg"], allando(NAR))], 2500)
    LS = tuple(x*.62 for x in ZOLD[:3]) + (1,)
    for lb, sgn in ((labak[0], -1), (labak[1], 1)):
        nev = lb.name
        resz(nev, lb, [allando(LS)] + [(o, allando(KREM)) for o in sc.objects if o.name.startswith("karom") and (o.location.x * sgn > 0 or (o.type == 'MESH' and sum((o.matrix_world @ v.co).x for v in o.data.vertices[:3]) * sgn > 0))], 2200)
    bpy.ops.object.select_all(action='DESELECT')
    for n in ("Torzs", "Fej", "Farok", "LabB", "LabJ"): sc.objects[n].select_set(True)
    bpy.ops.export_scene.gltf(filepath=sys.argv[-1].replace("EXPORT", ""), export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False, export_materials='NONE')
    sys.exit(0)
pink_szor = bunda("pink_szor", tuple(a*.6 + b*.4 for a, b in zip(PINK, ZOLD)))
szor(fej, bor, hossz=.034, suly=lambda p: szemkorul(p)*(1 - pofi(p)))
szor(fej, pink_szor, hossz=.034, suly=lambda p: szemkorul(p)*pofi(p))
szor(torzs, bor, hossz=.048, suly=lambda p: 1 - has_s(p))
szor(torzs, krem, hossz=.045, suly=has_s)
szor(farok, bor, hossz=.042); [szor(o, lab_sotet, hossz=.04) for o in labak]; [szor(o, bor, hossz=.04) for o in karok]
for o in (fej, torzs, farok, *labak, *karok):
    m = o.modifiers.new("sima", 'SUBSURF'); m.levels = 1; m.render_levels = 1
    sc.collection.objects.active if False else None

# ---------- színpad, fény, kamera
bpy.ops.mesh.primitive_plane_add(size=60); pl = bpy.context.object; pl.data.materials.append(bsdf("pad", srgb("#f2f6fa"), .9)); pl.is_shadow_catcher = True; sc.render.film_transparent = True
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = srgb("#eef3f8"); bg.inputs[1].default_value = 1.5
def lamp(loc, e, sz, col, cel=(0, -.4, 2.0)):
    l = bpy.data.lights.new("l", 'AREA'); l.energy = e; l.size = sz; l.color = col
    o = bpy.data.objects.new("l", l); o.location = loc; sc.collection.objects.link(o); iranyit(o, Vector(cel) - Vector(loc)); o.rotation_euler = (Vector(loc) - Vector(cel)).to_track_quat('Z', 'Y').to_euler()
lamp((-4, -6, 6), 1300, 4, (1, .94, .86)); lamp((6, -4, 3), 450, 4, (.85, .92, 1)); lamp((2, 6, 5), 1400, 3, (1, .92, .8)); lamp((-5, 4, 3), 600, 3, (.8, .9, 1))
cam = bpy.data.cameras.new("c"); cam.lens = 80; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(sys.argv[-2]); sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.resolution_x = sc.render.resolution_y = int(sys.argv[-3]); sc.render.image_settings.file_format = 'PNG'
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
except Exception as e: print("look", e)
if "NOGL" in sys.argv[-1]:
    for o in list(sc.objects):
        if o.name.startswith(("szemuveg", "szar")): o.hide_render = True
nezetek = {"elol": ((.3, -12, 2.6), (0, -.2, 1.85)), "felol": ((6.5, -10, 3.6), (0, 0, 1.85)), "hat": ((-7, 9.5, 3.4), (0, .3, 1.75)), "arc": ((.4, -7.2, 2.9), (0, -.6, 2.55))}
for nev in sys.argv[-4].split(","):
    loc, cel = nezetek[nev]; co.location = loc; co.rotation_euler = (Vector(loc) - Vector(cel)).to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = ki.replace(".png", "_" + nev + ".png"); bpy.ops.render.render(write_still=True)
