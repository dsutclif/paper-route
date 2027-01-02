"""Act 3. Ninth floor, mid-morning: post room -> the architects' drawing office -> through the old wall fan -> Dad's room ->
out of his window, past a piano on a rope.   blender -b -P tools/blender/build_office.py -- [--draft|--layout]

Composition: a narrow mint corridor of letters, then a tall white room with sun in bars from the right, coral things that
move (coral + cream tips = it moves), one big turning fan as the gate, a quiet panelled room, open air.
Axes: the rail runs +Y, Z up, office floor z = 0, the street 28 m below.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import numpy as np
from mathutils import Matrix, Vector
import lib, kit
from city import City

DRAFT, LAYOUT = '--draft' in sys.argv, '--layout' in sys.argv
rng = random.Random(9)
lib.reset()
T3 = lib._to_three
st = kit.Stage()
add, dress, col, prop = st.add, st.dress, st.col, st.prop
if LAYOUT:
    prop = lambda *a, **k: None
c = City(st, 11, lit=0.03)
flat = lib.flat_material

A0, A1, B1, C1 = -1.8, 14.0, 43.0, 54.0            # post room | drawing office | Dad's room | window
AW, AH, BW, BH, CW, CH = 2.6, 3.1, 5.5, 4.5, 2.7, 3.3
SUN = (-0.80, 0.22, -0.50)
plaster = lib.ph_material('plaster_white', tint=(1.0, 0.97, 0.90))
mintw = lib.ph_material('plaster_white', tint=(0.40, 0.72, 0.60))
terr = lib.ph_material('terrazzo_light', tint=(1.0, 0.95, 0.86))
floorc = lib.ph_material('oak_wood_planks', tint=(0.95, 0.80, 0.62))
oak = lib.ph_material('oak_wood_planks', tint=(0.86, 0.66, 0.46))
walnut = lib.ph_material('oak_wood_planks', tint=(0.42, 0.25, 0.16))
mint = flat('mint', (0.25, 0.44, 0.37), rough=0.45)
green = flat('deepgreen', (0.035, 0.115, 0.10), rough=0.45)
cream = flat('cream', (0.66, 0.60, 0.48), rough=0.5)
coral = flat('coral', (0.62, 0.115, 0.06), rough=0.45)
mustard = flat('mustard', (0.62, 0.35, 0.05), rough=0.4)
kraft = flat('kraft', (0.42, 0.27, 0.135), rough=0.9)
card = flat('modelcard', (0.74, 0.71, 0.65), rough=0.85)
steel = flat('steelgreen', (0.03, 0.07, 0.065), rough=0.5, metal=0.3)
brass = flat('brass', (0.60, 0.42, 0.17), rough=0.3, metal=1.0)
iron = flat('iron', (0.05, 0.055, 0.05), rough=0.5, metal=0.6)
glow = flat('bulb', (1, 0.85, 0.6), emit=(1.0, 0.76, 0.46), emit_strength=5)
bm = kit.BookMesh()
PAPER = (0.70, 0.66, 0.56)


# ------------------------------------------------ helpers
def vbox(size, loc, rgb, rz=0.0):
    """Small clutter box, lit per vertex (no lightmap)."""
    M = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rz, 4, 'Z')
    x, y, z = (v / 2 for v in size)
    for f in (((-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)), ((x, y, -z), (-x, y, -z), (-x, y, z), (x, y, z)), ((-x, y, -z), (-x, -y, -z), (-x, -y, z), (-x, y, z)),
              ((x, -y, -z), (x, y, -z), (x, y, z), (x, -y, z)), ((-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z))):
        bm.flat([tuple(M @ Vector(p)) for p in f], rgb, kit.PLAIN)


class Ink:
    """A drawing as a small picture: lines and boxes in 0..1 coordinates."""

    def __init__(self, bg, w=512, h=384):
        self.w, self.h = w, h
        n = np.random.default_rng(3).random((h // 8, w // 8)).repeat(8, 0).repeat(8, 1) * 0.03
        self.p = np.ones((h, w, 3)) * np.array(bg) * (0.985 + n[:, :, None])

    def rect(self, x0, y0, x1, y1, rgb):
        a, b, lo, hi = (int(round(v)) for v in (min(x0, x1) * self.w, max(x0, x1) * self.w, min(y0, y1) * self.h, max(y0, y1) * self.h))
        self.p[max(0, lo):max(hi, lo + 1), max(0, a):max(b, a + 1)] = rgb

    def box(self, x0, y0, x1, y1, rgb, t=2):
        u, v = t / self.w, t / self.h
        for r in ((x0, y0, x1, y0 + v), (x0, y1 - v, x1, y1), (x0, y0, x0 + u, y1), (x1 - u, y0, x1, y1)):
            self.rect(*r, rgb)

    def disc(self, x, y, r, rgb, ring=0):
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        d = np.hypot(xx - x * self.w, yy - y * self.h) - r * self.h
        self.p[(d < 0) & ((d > -ring) if ring else True)] = rgb

    def line(self, x0, y0, x1, y1, rgb, t=2):
        n = max(1, int(max(abs(x1 - x0) * self.w, abs(y1 - y0) * self.h)))
        for k in range(n + 1):
            X, Y = int((x0 + (x1 - x0) * k / n) * self.w), int((y0 + (y1 - y0) * k / n) * self.h)
            self.p[max(0, Y):Y + t, max(0, X):X + t] = rgb

    def material(self, name):
        im = bpy.data.images.new(name, self.w, self.h)
        px = np.ones((self.h, self.w, 4), np.float32)
        px[:, :, :3] = np.clip(self.p, 0, 1)
        im.pixels.foreach_set(px.ravel())
        im.pack()
        m = flat(name, (1, 1, 1), rough=0.85)
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = im
        m.node_tree.links.new(t.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        return m


def skyline(ink, rgb, seed, y=0.2):
    r = random.Random(seed)
    x = 0.07
    while x < 0.86:
        w, h = r.uniform(0.07, 0.15), r.uniform(0.2, 0.62)
        ink.box(x, y, x + w, y + h, rgb)
        for i in range(int(h / 0.07)):
            for j in range(int(w / 0.035)):
                ink.box(x + 0.012 + j * 0.034, y + 0.02 + i * 0.07, x + 0.032 + j * 0.034, y + 0.06 + i * 0.07, rgb, 1)
        if r.random() < 0.4:
            ink.line(x, y + h, x + w / 2, y + h + 0.1, rgb)
            ink.line(x + w / 2, y + h + 0.1, x + w, y + h, rgb)
        x += w + r.choice((0, 0, 0.02))
    ink.line(0.04, y, 0.96, y, rgb, 3)


def plan(ink, rgb, seed):
    r = random.Random(seed)
    ink.box(0.1, 0.16, 0.74, 0.88, rgb, 5)
    for x in (0.26, 0.42, 0.58):
        ink.line(x, 0.16, x, 0.16 + r.choice((0.3, 0.44, 0.72)), rgb, 4)
    for y in (0.4, 0.62):
        ink.line(0.1, y, 0.1 + r.choice((0.3, 0.5, 0.64)), y, rgb, 4)
    ink.disc(0.34, 0.5, 0.11, rgb, 2)
    for k in range(9):
        ink.line(0.6 + 0.014 * k, 0.66, 0.6 + 0.014 * k, 0.84, rgb, 1)


BLUE, CHALK, INK, BUFF = (0.10, 0.25, 0.45), (0.80, 0.88, 0.95), (0.20, 0.22, 0.26), (0.90, 0.86, 0.76)
TEX = []
for i, (bg, fg, kind) in enumerate(((BLUE, CHALK, 0), (BUFF, INK, 1), (BLUE, CHALK, 1), (BUFF, (0.72, 0.28, 0.18), 0))):
    k = Ink(bg)
    if bg == BLUE:
        for g in range(1, 24):
            k.line(g / 24, 0, g / 24, 1, (0.14, 0.30, 0.50), 1)
        for g in range(1, 18):
            k.line(0, g / 18, 1, g / 18, (0.14, 0.30, 0.50), 1)
    (plan if kind else skyline)(k, fg, 30 + i)
    k.box(0.03, 0.04, 0.97, 0.96, fg, 2)
    k.box(0.79, 0.06, 0.95, 0.2, fg, 2)
    TEX.append(k.material(f'sheet{i}'))
k = Ink((0.95, 0.92, 0.82), 384, 384)                # Mina's drawing: a house, a sun, Grandma, a dart
k.disc(0.8, 0.8, 0.11, (0.95, 0.70, 0.15))
k.rect(0.02, 0.05, 0.98, 0.2, (0.45, 0.66, 0.30))
k.rect(0.12, 0.2, 0.44, 0.52, (0.85, 0.38, 0.28))
for q in range(40):
    k.line(0.08 + q * 0.005, 0.52 + q * 0.0055, 0.48 - q * 0.005, 0.52 + q * 0.0055, (0.25, 0.35, 0.60), 3)
k.rect(0.2, 0.32, 0.3, 0.44, (0.98, 0.88, 0.45))
k.disc(0.66, 0.47, 0.06, (0.75, 0.75, 0.78))
k.disc(0.66, 0.43, 0.055, (0.93, 0.74, 0.60))
for q in range(30):
    k.line(0.66 - q * 0.003, 0.36 - q * 0.005, 0.66 + q * 0.003, 0.36 - q * 0.005, (0.55, 0.35, 0.65), 3)
for a, b in (((0.45, 0.68), (0.66, 0.76)), ((0.66, 0.76), (0.5, 0.78)), ((0.5, 0.78), (0.45, 0.68))):
    k.line(*a, *b, INK, 4)
MINA = k.material('minadrawing')


def sheet(pts, mat, w=1.4):
    me = bpy.data.meshes.new('sheet')
    me.from_pydata([tuple(p) for p in pts], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    ob = bpy.data.objects.new('sheet', me)
    bpy.context.scene.collection.objects.link(ob)
    if w:
        return add(ob, mat, w)
    lib.assign(ob, mat)
    return ob


def pin(x, y, z, w, h, face, mat):
    """A drawing pinned to a wall; face = '-y', '+x' or '-x'."""
    u = {'-y': Vector((1, 0, 0)), '+x': Vector((0, 1, 0)), '-x': Vector((0, -1, 0))}[face] * (w / 2)
    p, v = Vector((x, y, z)), Vector((0, 0, h / 2))
    return sheet([p - u - v, p + u - v, p + u + v, p - u + v], mat)


def sign(s, size, loc, mat):
    cu = bpy.data.curves.new('sign', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.resolution_u = s, size, 0.012, 'CENTER', 3
    o = bpy.data.objects.new('signc', cu)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.transform(Matrix.Translation(Vector(loc)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    ob = bpy.data.objects.new('signm', me)
    bpy.context.scene.collection.objects.link(ob)
    dress(ob, mat)


def paper_dart(x, y, z, yaw, s=0.3):
    q = kit.Quads(1)
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(s, 4)
    V = lambda *p: M @ Vector(p)
    n, k0, l, r, kl, kr = V(0, 0.5, 0.12), V(0, -0.5, 0.0), V(-0.34, -0.5, 0.2), V(0.34, -0.5, 0.2), V(-0.03, -0.5, 0.17), V(0.03, -0.5, 0.17)
    for a, b, d in ((n, l, kl), (n, kr, r), (n, kl, k0), (n, k0, kr)):
        q.face([a, b, d])
        q.face([a, d, b])
    add(q.build('dart'), flat('dartpaper', (0.74, 0.70, 0.60), rough=0.9), 1.5)


def rotor(name, n, r0, r1, chord, pitch, loc, axis, period, phase=0.0, hub=0.2, depth=0.16):
    """A turning fan: coral blades, cream tips. axis 'y' stands in a wall, 'z' hangs from the ceiling. Blades carry colliders."""
    parts, R, K = [], 9, 5
    for i in range(n):
        v, f = [], []
        for j in range(R + 1):
            t = j / R
            r, w = r0 + (r1 - r0) * t, chord * (0.62 + 0.45 * math.sin(math.pi * min(1, t * 0.62 + 0.22))) * (1 if t < 0.97 else 0.86)
            p = pitch * (1.25 - 0.6 * t)
            for q in range(K + 1):
                u = (q / K - 0.5) * w
                v.append((u * math.cos(p), u * math.sin(p) + 0.2 * (q / K - 0.5) ** 2 * w, r))
        for j in range(R):
            for q in range(K):
                a = j * (K + 1) + q
                f.append((a, a + 1, a + K + 2, a + K + 1))
        me = bpy.data.meshes.new('blade')
        me.from_pydata(v, [], f)
        o = bpy.data.objects.new('blade', me)
        bpy.context.scene.collection.objects.link(o)
        o.modifiers.new('s', 'SOLIDIFY').thickness = 0.022
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me
        lib.box_uv(o, 1)
        me.materials.clear()
        me.materials.append(coral)
        me.materials.append(cream)
        for p in me.polygons:
            p.use_smooth = True
            p.material_index = 1 if p.center.z > r0 + (r1 - r0) * 0.8 else 0
        me.transform(Matrix.Rotation(2 * math.pi * i / n, 4, 'Y'))
        parts.append(o)
    h = kit.lathe('hub', [(0, -depth), (hub * 0.55, -depth * 0.95), (hub, -depth * 0.5), (hub, depth * 0.5), (0, depth * 0.6)], (0, 0, 0), 20)
    h.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    lib.assign(h, cream)
    o = kit.join(parts + [h], f'anim_{name}')
    if axis == 'z':
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    o.location = loc
    o['lm_weight'] = 1.6
    st.static.append(o)
    anim = {'type': 'spin', 'pivot': T3(loc), 'axis': [0, 0, -1] if axis == 'y' else [0, 1, 0], 'period': period, 'phase': phase}
    rc, L = (r0 + r1) / 2, r1 - r0
    for i in range(n):
        a = 2 * math.pi * i / n
        if axis == 'y':
            col(f'{name}{i}', (chord * 0.86, 0.14, L), (loc[0] + math.sin(a) * rc, loc[1], loc[2] + math.cos(a) * rc), anim, f'anim_{name}', rot=(0, a, 0))
        else:
            col(f'{name}{i}', (chord * 0.9, L, 0.1), (loc[0] + math.sin(a) * rc, loc[1] - math.cos(a) * rc, loc[2]), anim, f'anim_{name}', rot=(0, 0, a))


def pendant(x, y, z, top, mat=mustard, r=0.3, power=60):
    dress(kit.lathe('dome', [(0.03, 0.26), (0.07, 0.24), (0.1, 0.17), (r * 0.72, 0.1), (r, 0.0), (r * 0.97, 0.0), (r * 0.68, 0.09), (0.05, 0.2)], (x, y, z), 24), mat)
    dress(kit.lathe('pb', [(0, -0.02), (0.05, 0.02), (0.06, 0.06), (0.03, 0.12), (0, 0.13)], (x, y, z), 12), glow)
    dress(lib.box('cord', (0.012, 0.012, top - z - 0.24), (x, y, (top + z + 0.24) / 2), bevel=0), iron)
    lib.spot((x, y, z + 0.02), power=power, color=(1.0, 0.80, 0.55), cone_deg=120, blend=0.8, radius=0.06)


# ------------------------------------------------ shells
LA, YA = A1 - A0, (A0 + A1) / 2
LB, YB = B1 - A1, (A1 + B1) / 2
LC, YC = C1 - B1, (B1 + C1) / 2
LG, YG = C1 - B1 - 0.2, (B1 + 0.2 + C1) / 2             # drawn shell: starts inside the fan wall
add(lib.box('floor_a', (2 * AW, LA, 0.1), (0, YA, -0.05), tile=1.6, bevel=0), terr, 1.3)
add(lib.box('ceil_a', (2 * AW, LA, 0.1), (0, YA, AH + 0.05), tile=2, bevel=0), plaster, 0.6)
add(lib.box('floor_b', (2 * BW, LB, 0.1), (0, YB, -0.05), tile=1.6, bevel=0), terr, 1.3)
add(lib.box('ceil_b', (2 * BW, LB, 0.1), (0, YB, BH + 0.05), tile=2, bevel=0), plaster, 0.6)
add(lib.box('floor_c', (2 * CW, LG, 0.1), (0, YG, -0.05), tile=1.4, bevel=0), floorc, 1.2)
add(lib.box('ceil_c', (2 * CW, LG, 0.1), (0, YG, CH + 0.05), tile=2, bevel=0), plaster, 0.7)
add(lib.box('back_a', (2 * AW, 0.1, AH), (0, A0 - 0.05, AH / 2), bevel=0), mintw, 0.2)
for s in (-1, 1):
    add(lib.box('wall_a', (0.1, LA, AH), (s * (AW + 0.05), YA, AH / 2), tile=2, bevel=0), mintw, 1.0)
    add(lib.box('wall_c', (0.1, LG, CH), (s * (CW + 0.05), YG, CH / 2), tile=2, bevel=0), plaster, 1.1)
    add(lib.box('panel_c', (0.03, LG, 1.5), (s * (CW - 0.015), YG, 0.75), tile=1.3, bevel=0), walnut, 1.2)
    add(lib.boxes('panelrail_c', [((0.07, LG, 0.07), (s * (CW - 0.035), YG, 1.52)), ((0.05, LG, 0.16), (s * (CW - 0.045), YG, 0.08))] + [((0.03, 0.07, 1.3), (s * (CW - 0.04), B1 + 0.6 + 1.1 * k, 0.8)) for k in range(10)], tile=1, bevel=0.006), walnut, 1.2)
add(lib.box('wall_bl', (0.1, LB, BH), (-BW - 0.05, YB, BH / 2), tile=2, bevel=0), plaster, 0.9)
# the window wall: five steel-framed bays
BAYS, WB, Z0, Z1 = [17.4 + 5.5 * k for k in range(5)], 4.4, 0.95, 3.95
wr = lib.box('wall_br', (0.3, LB, BH), (BW + 0.15, YB, BH / 2), tile=2, bevel=0)
kit.cut(wr, [lib.box('cut', (1, WB, Z1 - Z0), (BW, y, (Z0 + Z1) / 2), bevel=0) for y in BAYS], 2)
add(wr, plaster, 0.9)
mul, rad, sill = [], [], []
for y in BAYS:
    mul += [((0.06, 0.05 if k % 2 else 0.08, Z1 - Z0), (BW + 0.12, y - WB / 2 + WB * k / 4, (Z0 + Z1) / 2)) for k in range(5)]
    mul += [((0.05, WB, 0.05), (BW + 0.12, y, Z0 + (Z1 - Z0) * k / 3)) for k in range(4)]
    sill += [((0.36, WB + 0.2, 0.05), (BW - 0.05, y, Z0 - 0.025)), ((0.06, WB + 0.3, 0.14), (BW - 0.03, y, Z1 + 0.07))]
    rad += [((0.12, 0.055, 0.62), (BW - 0.16, y - 1.5 + 0.1 * k, 0.45)) for k in range(31)] + [((0.05, 3.1, 0.05), (BW - 0.16, y, z)) for z in (0.2, 0.7)]
add(lib.boxes('mullion', mul, bevel=0), steel, 1.0)
add(lib.boxes('sills', sill, tile=1, bevel=0.01), cream, 1.0)
add(lib.boxes('radiator', rad, bevel=0), cream, 0.6)
for y, n in ((BAYS[1], 15), (BAYS[3], 22)):          # venetian blinds let halfway down
    add(lib.boxes('blind', [((0.07, WB - 0.1, 0.006), (BW - 0.04, y, Z1 - 0.06 - 0.062 * k)) for k in range(n)] + [((0.08, WB - 0.1, 0.05), (BW - 0.04, y, Z1 - 0.02))], bevel=0), cream, 0.8)
# structure: columns, beams, a fat duct running to the wall fan
cb = []
for y in [14.75 + 5.5 * k for k in range(6)]:
    cb.append(((2 * BW, 0.34, 0.42), (0, y, BH - 0.2)))
    if 15 < y < 42:
        for s in (-1, 1):
            cb += [((0.36, 0.36, BH), (s * 3.95, y, BH / 2)), ((0.5, 0.5, 0.12), (s * 3.95, y, BH - 0.47))]
            col(f'column{s}{int(y)}', (0.36, 0.36, BH), (s * 3.95, y, BH / 2))
add(lib.boxes('frame_b', cb, tile=2, bevel=0.02), plaster, 0.9)
add(lib.boxes('colskirt', [((0.39, 0.39, 1.1), (s * 3.95, 14.75 + 5.5 * k, 0.55)) for k in range(1, 5) for s in (-1, 1)], bevel=0.012), mint, 1.0)
d = kit.lathe('duct', [(0.27 + (0.018 if k % 2 else 0), LB * k / 30) for k in range(31)], (0, 0, 0), 18)
d.data.transform(Matrix.Translation((-2.1, A1, 3.72)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
add(d, mustard, 0.7)
add(lib.boxes('skirt', [((0.03, LB, 1.05), (-BW + 0.015, YB, 0.53)), ((0.05, LB, 0.05), (-BW + 0.025, YB, 1.08))], bevel=0), mint, 0.8)

# ------------------------------------------------ 1. post room: a wall of letters, parcels to fly round
gx, GY0, GY1, GZ0 = -AW, 0.4, 12.6, 0.98
add(lib.boxes('counter', [((0.62, GY1 - GY0, 0.9), (gx + 0.31, (GY0 + GY1) / 2, 0.45)), ((0.7, GY1 - GY0 + 0.06, 0.05), (gx + 0.34, (GY0 + GY1) / 2, 0.94))], tile=1.2, bevel=0.012), oak, 1.2)
nc, nr, cw, chh = 34, 8, (GY1 - GY0) / 34, 0.235
add(lib.boxes('pigeon', [((0.3, 0.018, nr * chh), (gx + 0.15, GY0 + k * cw, GZ0 + nr * chh / 2)) for k in range(nc + 1)] + [((0.3, GY1 - GY0, 0.018), (gx + 0.15, (GY0 + GY1) / 2, GZ0 + k * chh)) for k in range(nr + 1)], tile=1, bevel=0), oak, 1.0)
LET = [(0.74, 0.69, 0.58), (0.66, 0.58, 0.44), (0.46, 0.30, 0.16), (0.36, 0.50, 0.55), (0.72, 0.42, 0.34), (0.75, 0.72, 0.64)]
for a in range(nc):
    for b in range(nr):
        y = GY0 + a * cw + 0.03
        for _ in range(rng.choice((0, 2, 4, 6, 9, 9))):
            t = rng.uniform(0.012, 0.05)
            if y + t > GY0 + (a + 1) * cw - 0.02:
                break
            bm.shelved(gx + 0.36 - rng.uniform(0, 0.09), 1, y, GZ0 + b * chh + 0.011, t, rng.uniform(0.12, 0.2), 0.2, rng.choice(LET), kit.PLAIN)
            y += t + 0.004


def parcel(x, y, z, w, d_, h, rz, r):
    add(lib.boxes('parcel', [((w, d_, h), (x, y, z + h / 2), rz)], bevel=0.012), kraft, 1.4)
    tw = r.choice(((0.72, 0.66, 0.52), (0.60, 0.12, 0.07)))
    vbox((0.022, d_ + 0.012, h + 0.012), (x, y, z + h / 2), tw, rz)
    vbox((w + 0.012, 0.022, h + 0.012), (x, y, z + h / 2), tw, rz)
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
    for px, pz, pw, ph, rgb in ((-w * 0.22, h * 0.3, w * 0.36, h * 0.36, (0.78, 0.74, 0.64)), (w * 0.34, h * 0.76, 0.05, 0.06, (0.55, 0.12, 0.08))):
        vbox((pw, 0.006, ph), M @ Vector((px, -d_ / 2 - 0.004, pz)), rgb, rz)


r = random.Random(4)
for x, y, hs, w in ((-1.7, 6.6, (0.5, 0.42, 0.5, 0.36, 0.3), 0.85), (-0.85, 6.5, (0.55, 0.45, 0.48, 0.42), 0.8), (2.05, 6.9, (0.5, 0.4, 0.3), 0.8), (1.95, 11.2, (0.45, 0.4, 0.35), 0.8), (2.1, 2.9, (0.5, 0.42), 0.75)):
    z = 0.0
    for h in hs:
        parcel(x + r.uniform(-0.05, 0.05), y + r.uniform(-0.05, 0.05), z, w * r.uniform(0.8, 1.0), 0.62 * r.uniform(0.85, 1), h, r.uniform(-0.12, 0.12), r)
        z += h
    col(f'parcels{int(y * 10)}', (w, 0.6, z), (x, y, z / 2))
for i, (y, w, h) in enumerate(((1.4, 0.5, 0.62), (4.7, 0.75, 0.55), (9.0, 0.5, 0.62))):
    kit.stamp_picture(add, w, h, (AW, y, 1.95), '-x', oak, 40 + i, f'a{i}')
add(lib.boxes('dado_a', [((0.03, LA, 1.1), (AW - 0.015, YA, 0.55)), ((0.06, LA, 0.05), (AW - 0.03, YA, 1.12))], bevel=0), green, 1.0)
for y in (3.0, 9.8):
    pendant(0.15, y, 2.45, AH, mustard, 0.27, 120)
st.area((0, A0 + 0.1, 1.9), (0, 1, -0.1), 1.8, 1.8, 420, (0.80, 0.90, 1.0))
st.area((0.4, 6.5, 0.1), (0, 0, 1), 3, 11, 110, (1.0, 0.92, 0.82))
# glazed partition with the doors standing open
DW, DH = 1.7, 2.45
SW = BW - DW / 2                                     # width of each side of the partition
pb = [((2 * BW, 0.14, 0.14), (0, A1, DH + 0.07)), ((2 * BW, 0.13, 0.1), (0, A1, 3.0))]
for s in (-1, 1):
    sx = s * (BW + DW / 2) / 2
    pb += [((0.12, 0.15, BH), (s * (DW / 2 + 0.06), A1, BH / 2)), ((SW, 0.13, 0.12), (sx, A1, 1.05)), ((SW, 0.08, 1.0), (sx, A1, 0.5))]
    pb += [((0.07, 0.11, BH), (s * (DW / 2 + 0.06 + 0.78 * k), A1, BH / 2)) for k in range(1, 6)]
    col(f'wall_part{s}', (SW, 0.16, BH), (sx, A1, BH / 2))
    lf = lib.boxes('doorleaf', [((0.05, 0.84, 0.95), (0, 0.42, 0.5)), ((0.05, 0.09, DH), (0, 0.045, DH / 2)), ((0.05, 0.09, DH), (0, 0.8, DH / 2)), ((0.05, 0.84, 0.12), (0, 0.42, DH - 0.06))], tile=1, bevel=0.006)
    lf.data.transform(Matrix.Translation((s * (DW / 2 + 0.06), A1 + 0.1, 0)) @ Matrix.Rotation(-s * 0.28, 4, 'Z'))
    add(lf, oak, 1.1)
add(lib.boxes('partition', pb, tile=1.2, bevel=0.008), oak, 1.2)
add(lib.box('overdoor', (2 * BW, 0.1, BH - 3.05), (0, A1 + 0.02, (BH + 3.05) / 2), tile=2, bevel=0), plaster, 0.6)
col('lintel_a', (2 * BW, 0.16, BH - DH), (0, A1, (BH + DH) / 2))
sign('DRAWING OFFICE', 0.24, (0, A1 - 0.09, DH + 0.22), brass)


# ------------------------------------------------ 2. drawing office
def drafting(x, y, tex):
    """A tilted drawing board on trestles, its drawing towards the letter."""
    M = Matrix.Translation((x, y, 0.98)) @ Matrix.Rotation(0.42, 4, 'X')
    b = lib.boxes('board', [((1.6, 1.05, 0.045), (0, 0, 0)), ((1.6, 0.05, 0.07), (0, -0.5, 0.03))], tile=1.2, bevel=0.008)
    b.data.transform(M)
    add(b, oak, 1.2)
    sheet([M @ Vector(p) for p in ((-0.66, -0.42, 0.027), (0.66, -0.42, 0.027), (0.66, 0.46, 0.027), (-0.66, 0.46, 0.027))], tex, 1.8)
    t = lib.boxes('tsquare', [((1.5, 0.05, 0.012), (0, -0.16, 0.036)), ((0.05, 0.26, 0.016), (-0.74, -0.16, 0.036))], bevel=0)
    t.data.transform(M)
    add(t, mustard, 1.0)
    add(lib.boxes('trestle', [((0.06, 0.06, 0.95), (x + sx * 0.62, y + sy * 0.3, 0.475), 0, None, sy * 0.14) for sx in (-1, 1) for sy in (-1, 1)] + [((1.24, 0.05, 0.06), (x, y, 0.35)), ((1.24, 0.05, 0.06), (x, y + 0.02, 0.84))], tile=1, bevel=0.006), steel, 0.8)
    add(kit.lathe('stool', [(0, 0.66), (0.17, 0.66), (0.18, 0.69), (0.17, 0.73), (0, 0.74)], (x + 0.2, y - 0.95, 0), 20), coral if x > 0 else mustard, 0.9)
    add(lib.boxes('stoolleg', [((0.03, 0.03, 0.66), (x + 0.2 + 0.13 * math.cos(q), y - 0.95 + 0.13 * math.sin(q), 0.33)) for q in (0.8, 2.37, 3.9, 5.5)], bevel=0), steel, 0.5)
    col(f'board{int(x * 10)}_{int(y)}', (1.6, 1.0, 1.25), (x, y, 0.62))


for i, (x, y) in enumerate(((2.75, 18.2), (-2.75, 17.6), (2.85, 23.6), (-2.85, 24.4), (-2.95, 31.6), (2.95, 31.8), (2.8, 38.8), (-2.8, 39.2))):
    drafting(x, y, TEX[i % 4])
    pendant(x, y + 0.1, 2.55, BH, mustard if i % 3 else mint, 0.3, 90)
# plan chest in the aisle, under the first ceiling fan
PY = 20.9
add(lib.boxes('chest', [((1.5, 0.95, 0.86), (0, PY, 0.5)), ((1.58, 1.03, 0.05), (0, PY, 0.95)), ((1.4, 0.85, 0.08), (0, PY, 0.04))], tile=1.2, bevel=0.01), oak, 1.3)
dress(lib.boxes('drawgap', [((1.44, 0.004, 0.01), (0, PY - 0.477, 0.18 + 0.105 * k)) for k in range(8)], bevel=0), iron)
dress(lib.boxes('pulls', [((0.14, 0.03, 0.025), (s * 0.42, PY - 0.49, 0.135 + 0.105 * k)) for k in range(8) for s in (-1, 1)], bevel=0.004), brass)
col('chest', (1.58, 1.0, 1.0), (0, PY, 0.5))
for dy, rgb in ((-0.2, (0.66, 0.60, 0.48)), (-0.06, (0.12, 0.25, 0.42)), (0.1, (0.66, 0.60, 0.48))):
    o = kit.lathe('roll', [(0.036, 0), (0.05, 0), (0.05, 1.1), (0.036, 1.1)], (0, 0, 0), 12)
    o.data.transform(Matrix.Translation((-0.55, PY + dy, 1.025)) @ Matrix.Rotation(rng.uniform(-0.08, 0.08), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    add(o, flat('roll', rgb, rough=0.85), 1.0)
rotor('cfan', 4, 0.2, 1.35, 0.3, 0.2, (0, PY, 2.72), 'z', 3.4, hub=0.15, depth=0.12)
dress(lib.boxes('fanrod', [((0.035, 0.035, BH - 2.8), (0, PY, (BH + 2.8) / 2)), ((0.16, 0.16, 0.06), (0, PY, BH - 0.03))], bevel=0), brass)
col('fanrod', (0.06, 0.06, BH - 2.8), (0, PY, (BH + 2.8) / 2))

# 3. the model: the city the letter is crossing, in card
MY = 27.4
add(lib.boxes('table_model', [((4.0, 2.5, 0.09), (0, MY, 0.78)), ((3.9, 2.4, 0.03), (0, MY, 0.84))] + [((0.1, 0.1, 0.74), (sx * 1.85, MY + sy * 1.1, 0.37)) for sx in (-1, 1) for sy in (-1, 1)], tile=1.2, bevel=0.01), oak, 1.2)
add(lib.box('modelstreet', (3.8, 2.3, 0.012), (0, MY, 0.861), bevel=0), flat('modelgrey', (0.36, 0.38, 0.36), rough=0.9), 1.4)
col('table_model', (4.0, 2.5, 0.9), (0, MY, 0.45))
mb, gr = [], []
TOW = [(-1.36, MY, 0.8, 0.8, 2.2), (0.27, MY + 0.05, 0.64, 0.8, 2.42), (1.6, MY, 0.62, 0.8, 2.0)]


def tower(x, y, w, d_, top, steps=True):
    z, h = 0.866, top - 0.866
    if h < 0.6:
        mb.append(((w, d_, h), (x, y, z + h / 2)))
        return
    for f0, f1, k in ((0, 0.62, 1), (0.62, 0.86, 0.8), (0.86, 1.0, 0.5)) if steps else ((0, 1, 1),):
        mb.append(((w * k, d_ * k, h * (f1 - f0)), (x, y, z + h * (f0 + f1) / 2)))
        n = max(2, int(w * k / 0.1))
        gr.extend(((0.022, 0.004, h * (f1 - f0) - 0.05), (x - w * k / 2 + w * k * j / n, y - d_ * k / 2 - 0.001, z + h * (f0 + f1) / 2)) for j in range(1, n))
        gr.extend(((w * k - 0.03, 0.004, 0.008), (x, y - d_ * k / 2 - 0.0015, z + h * f0 + 0.11 * j)) for j in range(1, int(h * (f1 - f0) / 0.11)))


for i, (x, y, w, d_, top) in enumerate(TOW):
    tower(x, y, w, d_, top, i != 2)
    col(f'model{i}', (w, d_, (top - 0.85) * 0.86), (x, y, 0.85 + (top - 0.85) * 0.43))
    col(f'modeltop{i}', (w * (0.5 if i != 2 else 1), d_ * 0.5, top - 0.85), (x, y, 0.85 + (top - 0.85) / 2))
R = random.Random(8)
for a in range(11):
    for b in range(6):
        x, y = -1.72 + a * 0.345, MY - 0.98 + b * 0.39
        if any(abs(x - t[0]) < t[2] / 2 + 0.15 and abs(y - t[1]) < t[3] / 2 + 0.15 for t in TOW) or R.random() < 0.12:
            continue
        tower(x, y, R.uniform(0.17, 0.26), R.uniform(0.2, 0.29), 0.866 + R.uniform(0.07, 0.3))
add(lib.boxes('modelcity', mb, bevel=0.004), card, 1.6)
dress(lib.boxes('modelgroove', gr, bevel=0), flat('modelink', (0.16, 0.17, 0.17), rough=0.9, metal=0.01))
trees = [kit.lathe('tree', [(0, 0), (0.04, 0.03), (0.048, 0.07), (0.025, 0.11), (0, 0.12)], (R.uniform(-1.85, 1.85), MY + R.choice((-1.1, 1.1, -0.79, 0.77)) + R.uniform(-0.03, 0.03), 0.87), 7) for _ in range(26)]
add(kit.join(trees, 'modeltrees'), flat('sponge', (0.10, 0.24, 0.09), rough=0.95), 0.8)
add(lib.box('newtower', (0.2, 0.24, 0.5), (0.92, MY - 0.72, 1.11), bevel=0.004), coral, 1.5)
rotor('mfan', 4, 0.2, 1.5, 0.32, 0.2, (0, MY, 3.15), 'z', 3.9, 0.4, hub=0.15, depth=0.12)
dress(lib.box('fanrod2', (0.035, 0.035, BH - 3.2), (0, MY, (BH + 3.2) / 2), bevel=0), brass)

# 4. sliding pin-up panels: the gap walks from side to side
SY = 34.9
for i, x in enumerate((-1.5, 1.5)):
    w, h, zc = 1.7, 2.1, 1.75
    o = []
    for nm, mat, items in (('pf', coral, [((w, 0.06, 0.09), (0, 0, s * (h / 2 - 0.045))) for s in (-1, 1)] + [((0.09, 0.06, h), (s * (w / 2 - 0.045), 0, 0)) for s in (-1, 1)]),
                           ('pc', flat('cork', (0.40, 0.25, 0.12), rough=0.95), [((w - 0.1, 0.03, h - 0.1), (0, 0.005, 0))]),
                           ('pe', cream, [((0.1, 0.064, 0.17), ((-1 if i else 1) * (w / 2 - 0.045), -0.001, -h / 2 + 0.2 + 0.34 * k)) for k in range(6)]),
                           ('ph', steel, [((0.03, 0.03, 0.5), (s * 0.6, 0, h / 2 + 0.24)) for s in (-1, 1)])):
        o.append(lib.boxes(nm, items, bevel=0))
        lib.assign(o[-1], mat)
    for a, b, m in (((-0.72, -0.9), (0.72, 0.1), TEX[2 * i]), ((-0.72, 0.18), (-0.06, 0.9), TEX[3 - 2 * i]), ((0.04, 0.2), (0.72, 0.84), TEX[1 + i])):
        o.append(sheet([(a[0], -0.014, a[1]), (b[0], -0.014, a[1]), (b[0], -0.014, b[1]), (a[0], -0.014, b[1])], m, 0))
    o = kit.join(o, f'anim_panel{i}')
    o.location = (x, SY, zc)
    o['lm_weight'] = 1.6
    st.static.append(o)
    col(f'panel{i}', (w, 0.1, h), (x, SY, zc), {'type': 'slide', 'axis': [1, 0, 0], 'amp': 0.6, 'period': 5.5, 'phase': 0}, f'anim_panel{i}')
dress(lib.boxes('track', [((8.0, 0.07, 0.07), (0, SY, 3.33))] + [((0.03, 0.03, BH - 3.36), (x, SY, (BH + 3.36) / 2)) for x in (-3.8, -1.3, 1.3, 3.8)], bevel=0), steel)
col('track', (8, 0.1, 0.1), (0, SY, 3.33))

# left wall: shelves of files, drawings
SHZ = [1.15, 1.58, 2.01, 2.44, 2.87]
FILES = ((0.06, 0.16, 0.14), (0.60, 0.34, 0.06), (0.56, 0.13, 0.07), (0.66, 0.60, 0.48), (0.25, 0.44, 0.38), (0.13, 0.20, 0.30))
for y0, y1 in ((15.2, 24.6), (36.6, 42.4)):
    add(lib.boxes('shelf', [((0.34, y1 - y0, 0.03), (-BW + 0.17, (y0 + y1) / 2, z)) for z in SHZ] + [((0.34, 0.035, 1.75), (-BW + 0.17, y0 + (y1 - y0) * k / 5, 2.0)) for k in range(6)], tile=1, bevel=0), oak, 0.9)
    for z in SHZ[:-1]:
        y = y0 + 0.04
        while y < y1 - 0.12:
            if rng.random() < 0.06:
                y += rng.uniform(0.1, 0.35)
                continue
            t, h, rgb = rng.uniform(0.05, 0.08), rng.uniform(0.3, 0.36), rng.choice(FILES)
            for _ in range(rng.randint(2, 7)):
                if y > y1 - 0.12:
                    break
                bm.shelved(-BW + 0.3, 1, y, z + 0.016, t, h, 0.24, rgb, 3)
                y += t + 0.004
for i, (y, z, w, h) in enumerate(((26.3, 2.3, 1.5, 1.1), (28.1, 2.05, 1.1, 0.8), (28.2, 2.95, 1.0, 0.7), (30.0, 2.4, 1.7, 1.25), (31.9, 2.05, 1.1, 0.8), (31.9, 2.9, 1.0, 0.7), (34.0, 2.35, 1.5, 1.1))):
    pin(-BW + 0.012, y, z, w, h, '+x', TEX[(i * 3 + 1) % 4])
prop('drawer_cabinet', (-BW + 0.3, 35.6, 0), math.radians(90), 0.25)
prop('pachira_aquatica_01', (4.7, 20.2, 0), 0.5, 0.2, 1.1)
prop('pachira_aquatica_01', (-4.9, 33.6, 0), 2.1, 0.2, 1.0)
for x, y, n in ((2.0, 31.0, 5), (-1.85, 23.3, 6)):  # bins of rolled drawings
    add(kit.lathe('bin', [(0.15, 0), (0.18, 0.5), (0.165, 0.5), (0.14, 0.03), (0, 0.03)], (x, y, 0), 16), mint, 0.8)
    for k in range(n):
        o = kit.lathe('roll', [(0.02, 0), (0.03, 0), (0.03, 0.8), (0.02, 0.8)], (0, 0, 0), 9)
        o.data.transform(Matrix.Translation((x + rng.uniform(-0.06, 0.06), y + rng.uniform(-0.06, 0.06), 0.05)) @ Matrix.Rotation(rng.uniform(-0.15, 0.15), 4, 'X') @ Matrix.Rotation(rng.uniform(-0.15, 0.15), 4, 'Y'))
        add(o, flat('roll2', rng.choice(((0.66, 0.60, 0.48), (0.12, 0.25, 0.42))), rough=0.85), 0.6)

# 5. the wall fan
FR, FZ, FY = 1.45, 1.85, B1 + 0.15
we = lib.box('wall_fan', (2 * BW, 0.3, BH), (0, FY, BH / 2), tile=2, bevel=0)
cy = kit.lathe('cut', [(0, -1), (FR, -1), (FR, 1), (0, 1)], (0, 0, 0), 48)
cy.data.transform(Matrix.Translation((0, FY, FZ)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
kit.cut(we, [cy], 2)
add(we, mintw, 1.3)
ring = kit.lathe('fanring', [(FR - 0.03, -0.3), (FR + 0.16, -0.3), (FR + 0.16, -0.12), (FR + 0.02, -0.1), (FR + 0.02, 0.3), (FR + 0.1, 0.3), (FR + 0.1, 0.34), (FR - 0.03, 0.34), (FR - 0.03, -0.3)], (0, 0, 0), 48)
ring.data.transform(Matrix.Translation((0, FY, FZ)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
for p in ring.data.polygons:
    p.use_smooth = False
add(ring, cream, 1.4)
dress(lib.boxes('bolts', [((0.05, 0.03, 0.05), (math.sin(a) * (FR + 0.09), B1 - 0.16, FZ + math.cos(a) * (FR + 0.09))) for a in [math.pi * k / 8 for k in range(16)]], bevel=0.008), brass)
rotor('wfan', 2, 0.16, FR - 0.08, 0.46, 0.5, (0, FY, FZ), 'y', 8.0, hub=0.16, depth=0.2)
col('wfan_hub', (0.28, 0.3, 0.28), (0, FY, FZ))
for k in range(8):
    a = math.pi * k / 4
    col(f'fanwall{k}', (2 * (FR + 1.2) * 0.4142, 0.34, 1.2), (math.sin(a) * (FR + 0.6), FY, FZ + math.cos(a) * (FR + 0.6)), rot=(0, a, 0))
for s in (-1, 1):
    col(f'wall_fan{s}', (3, 0.34, BH), (s * (FR + 2.6), FY, BH / 2))
pin(-3.6, B1 - 0.012, 2.3, 1.4, 1.05, '-y', TEX[0])
pin(3.5, B1 - 0.012, 2.2, 1.3, 1.0, '-y', TEX[1])

# ------------------------------------------------ 6. Dad's room
DY = 49.2
prop('metal_office_desk', (-1.45, DY, 0), 0.0, 0.8, weight=1.3)
col('dadsdesk', (2.0, 0.95, 0.85), (-1.45, DY, 0.42))
prop('painted_wooden_chair_01', (-1.3, DY + 0.95, 0), math.radians(20), 1.0)
for x, y, a, s in ((-1.0, DY - 0.15, 0.5, 0.3), (-0.72, DY + 0.1, 1.2, 0.26), (-1.3, DY - 0.28, -0.4, 0.28), (-0.2, DY - 1.5, 0.9, 0.3), (1.2, DY - 0.6, 2.4, 0.3)):
    paper_dart(x, y, 0.8 if y > DY - 0.3 else 0.02, a, s)
for k in range(6):
    vbox((0.21, 0.297, 0.012), (-2.05, DY - 0.1, 0.8 + 0.0125 * k), PAPER, rng.uniform(-0.15, 0.15))
prop('standing_picture_frame_01', (-1.75, DY + 0.25, 0.79), math.radians(-95), 1.0, 1.2)
prop('desk_lamp_arm_01', (-2.3, DY + 0.25, 0.88), math.radians(200), 0.15)
prop('tea_set_01', (-1.55, DY + 0.1, 0.79), 0.4, 0.12)
pin(CW - 0.012, 50.6, 2.2, 0.95, 0.95, '-x', MINA)
add(lib.boxes('minaframe', [((0.04, 1.1, 0.07), (CW - 0.02, 50.6, 2.2 + s * 0.51)) for s in (-1, 1)] + [((0.04, 0.07, 1.1), (CW - 0.02, 50.6 + s * 0.51, 2.2)) for s in (-1, 1)], bevel=0.008), mustard, 1.2)
kit.stamp_picture(add, 0.5, 0.64, (-CW, 46.6, 2.25), '+x', oak, 61, 'c0')
pin(-CW + 0.012, 50.4, 2.3, 1.2, 0.9, '+x', TEX[3])
prop('pachira_aquatica_01', (2.0, 52.6, 0), 1.0, 0.25, 0.9, weight=1.0)
add(lib.boxes('coatstand', [((0.04, 0.04, 1.75), (2.25, 45.2, 0.88)), ((0.4, 0.05, 0.03), (2.25, 45.2, 0.03)), ((0.05, 0.4, 0.03), (2.25, 45.2, 0.035)), ((0.34, 0.03, 0.03), (2.25, 45.2, 1.68))], bevel=0.006), walnut, 0.8)
cs = kit.sheet_mesh('coat', [(0, -0.1, 0.1), (-0.1, -0.22, 0.22), (-0.5, -0.24, 0.24), (-1.05, -0.3, 0.3)], cols=12, fold=0.06, waves=3, seed=2)
cs.data.flip_normals()
cs.location = (2.25, 45.1, 1.66)
add(cs, flat('coat', (0.58, 0.34, 0.07), rough=0.95), 1.0)
add(lib.boxes('rug_c', [((2.3, 0.44, 0.024), (0.5, 46.2 + 0.47 * k, 0.012)) for k in range(0, 14, 2)], bevel=0), coral, 0.8)
add(lib.boxes('rug_c2', [((2.3, 0.5, 0.016), (0.5, 46.2 + 0.47 * k, 0.008)) for k in range(1, 14, 2)], bevel=0), cream, 0.8)
WW, WZ0, WZ1 = 1.8, 0.95, 2.85
wc = lib.box('wall_end', (2 * CW + 0.3, 0.3, CH + 0.2), (0, C1 + 0.15, CH / 2), tile=2, bevel=0)
kit.cut(wc, [lib.box('cut', (WW, 1, WZ1 - WZ0), (0, C1, (WZ0 + WZ1) / 2), bevel=0)], 2)
add(wc, plaster, 1.3)
add(lib.boxes('wincase', [((0.13, 0.42, WZ1 - WZ0 + 0.2), (s * (WW / 2 + 0.055), C1 + 0.15, (WZ0 + WZ1) / 2)) for s in (-1, 1)] + [((WW + 0.3, 0.44, 0.15), (0, C1 + 0.15, WZ1 + 0.065)), ((WW + 0.44, 0.6, 0.07), (0, C1 + 0.1, WZ0 - 0.035))], tile=1, bevel=0.014), walnut, 1.3)
for s in (-1, 1):
    lw, lh = WW / 2 - 0.03, WZ1 - WZ0 - 0.08
    lf = lib.boxes('leaf', [((0.05, 0.045, lh), (q * (lw / 2 - 0.025), 0, 0)) for q in (-1, 1)] + [((lw, 0.045, 0.06), (0, 0, z)) for z in (-lh / 2 + 0.03, lh / 2 - 0.03)] + [((lw, 0.03, 0.035), (0, 0, 0))], bevel=0.005)
    lf.data.transform(Matrix.Translation((s * (WW / 2 + 0.06), C1 + 0.34 + lw / 2, WZ0 + lh / 2 + 0.04)) @ Matrix.Rotation(math.pi / 2 - s * 0.16, 4, 'Z'))
    add(lf, walnut, 1.1)
    col(f'casement{s}', (0.16, lw, lh), (s * (WW / 2 + 0.07), C1 + 0.34 + lw / 2, WZ0 + lh / 2))
pendant(-1.4, DY, 2.4, CH, coral, 0.3, 150)
st.area((0, C1 + 0.45, 1.95), (0, -1, -0.15), WW, WZ1 - WZ0, 760, (0.90, 0.95, 1.0))
st.area((0.3, YC, 0.1), (0, 0, 1), 3, 8, 90, (1.0, 0.86, 0.72))
for y in BAYS:
    st.area((BW + 0.3, y, 2.45), (-1, 0, -0.1), Z1 - Z0, WB, 430, (0.86, 0.94, 1.0))

# ------------------------------------------------ 7. outside: a piano on its way up
PX, PZ, PYY = 0.75, 1.9, 61.8        # off to the right: open air on the left, a stamp in the tight side
pn, TILT = [], 0.5
pdark = flat('pianodark', (0.075, 0.022, 0.014), rough=0.3)
ivory = flat('ivory', (0.82, 0.79, 0.70), rough=0.4)
for nm, mat, bev, items in (
        ('pbody', pdark, 0.012, [((1.5, 0.34, 1.25), (0, 0.13, 0)), ((1.56, 0.42, 0.05), (0, 0.12, 0.64)), ((1.5, 0.36, 0.16), (0, -0.2, -0.08)), ((1.5, 0.62, 0.07), (0, 0, -0.62)), ((0.09, 0.3, 0.5), (-0.69, -0.22, -0.38)), ((0.09, 0.3, 0.5), (0.69, -0.22, -0.38)), ((1.2, 0.02, 0.36), (0, -0.045, 0.36))]),
        ('pkeys', ivory, 0, [((0.034, 0.22, 0.02), (-0.63 + 0.0371 * k, -0.27, 0.012)) for k in range(35)] + [((0.34, 0.008, 0.28), (0, -0.062, 0.36))]),
        ('pgilt', brass, 0, [((1.3, 0.012, 0.02), (0, -0.05, 0.1))] + [((0.05, 0.14, 0.02), (x, -0.16, -0.54)) for x in (-0.09, 0, 0.09)] + [((0.03, 0.16, 0.03), (x, -0.16, 0.44)) for x in (-0.52, 0.52)]),
        ('pblack', iron, 0, [((0.02, 0.13, 0.024), (-0.612 + 0.0371 * k, -0.225, 0.03)) for k in range(34) if k % 7 not in (2, 6)]),
        ('pstrap', coral, 0, [((0.07, 0.76, 0.012), (x, 0, z)) for x in (-0.5, 0.5) for z in (-0.67, 0.68)] + [((0.07, 0.012, 1.36), (x, q, 0)) for x in (-0.5, 0.5) for q in (-0.39, 0.34)]),
        ('prope', iron, 0, [((0.03, 0.03, 9.0), (x, -0.32, 5.1)) for x in (-0.5, 0.5)])):
    o = lib.boxes(nm, items, bevel=bev)
    if nm != 'prope':
        o.data.transform(Matrix.Rotation(TILT, 4, 'X'))
    lib.assign(o, mat)
    pn.append(o)
o = kit.join(pn, 'anim_piano')
o.location = (PX, PYY, PZ)
o['lm_weight'] = 2.0
st.static.append(o)
AN = {'type': 'slide', 'axis': [0, 1, 0], 'amp': 0.7, 'period': 5.4, 'phase': 0.25}
col('piano', (1.5, 0.66, 1.36), (PX, PYY, PZ), AN, 'anim_piano', rot=(TILT, 0, 0))
for x in (-0.5, 0.5):
    col(f'pianorope{x}', (0.05, 0.05, 6), (PX + x, PYY - 0.32, PZ + 3.68), AN, 'anim_piano')
dress(lib.boxes('jib', [((16, 0.16, 0.16), (-4, PYY, z)) for z in (9.2, 10.1)] + [((0.1, 0.1, 1.0), (-11.5 + k, PYY, 9.65)) for k in range(16)], bevel=0), mustard)

c.quad('asphalt', [(-70, 10, -28), (70, 10, -28), (70, 150, -28), (-70, 150, -28)], 4)
c.flush(0.1)
c.building(-10, 10, 67.4, 88, -0.5, 'brick', faces='-y+x-x', zbot=-28, zwin=-14, parapet=0.5)
c.flush(0.9, 0.0)
col('floor_next', (20, 12, 0.3), (0, 73.4, -0.65))
col('parapet_next', (20, 0.32, 0.6), (0, 67.5, -0.2))
if not LAYOUT:
    c.tank(-4.6, 76, -0.5, 1.9, 1.3, 2.1)
    c.chimney(4.2, 75, -0.5, 1.9, 1.3, 0.75, 3, 'brick2')
for x, y, h in ((-2.6, 70.5, 0.8), (2.9, 71.5, 0.6), (-5.8, 70, 0.7)):
    c.vent(x, y, -0.5, h)
for x, y, a in ((-1.7, 67.5, 0.3), (-1.4, 67.5, -0.5), (1.9, 67.5, 0.9), (2.2, 67.5, 2.9)):
    c.bird(x, y, 0.09, a)
# the kerb of the light well: where the next act begins
add(lib.boxes('wellkerb', [((4.45, 0.25, 0.5), (0, 73.4, -0.25)), ((0.25, 5, 0.5), (-2.1, 76.05, -0.25)), ((0.25, 5, 0.5), (2.1, 76.05, -0.25))], tile=1.5, bevel=0.015), c.m['stone'], 0.9)
R = random.Random(31)
for x0, y0, w, d_, top, wl in [(-26, 56, 14, 14, 5, 'stucco'), (-27, 71, 15, 15, 9, 'brick2'), (13, 66, 12, 16, -5, 'stucco2'), (27, 60, 14, 18, 2, 'brick'), (-12, 92, 13, 14, 7, 'stucco2'), (3, 92, 14, 14, 3.5, 'brick2'), (20, 90, 14, 14, 8, 'stucco'),
                               (-34, 100, 16, 14, 14, 'brick'), (-14, 112, 15, 14, 16, 'stucco'), (4, 114, 14, 14, 11, 'brick'), (22, 112, 16, 14, 15, 'stucco2'), (42, 88, 16, 16, 9, 'brick2'),
                               (20, -2, 13, 14, -4, 'brick'), (19, 13, 12, 13, -7, 'stucco'), (22, 27, 14, 12, -3, 'brick2'), (19, 40, 12, 15, -6.5, 'stucco2'), (38, 0, 14, 20, 1, 'stucco'), (40, 22, 14, 18, 4, 'brick'), (38, 42, 14, 16, -0.5, 'stucco'), (58, 10, 14, 24, 8, 'brick2'), (58, 36, 14, 24, 6, 'stucco2')]:
    c.building(x0, x0 + w, y0, y0 + d_, top, wl, faces='-y-x' if x0 > 12 else '-y+x', zbot=-28, zwin=max(-12, top - 11), pitch=(2.6, 3.4))
    if R.random() < 0.5:
        c.box('brick2', (2.2, 2.6, 2.0), (x0 + w * 0.5, y0 + d_ * 0.6, top + 1.0))
c.flush(0.13)

# ------------------------------------------------ light
so = lib.sun(strength=15.0, color=(1.0, 0.88, 0.70), angle_deg=1.0)
so.rotation_mode = 'QUATERNION'
so.rotation_quaternion = Vector(SUN).to_track_quat('-Z', 'Y')
w = bpy.data.worlds.new('world')
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.62, 0.78, 1.0, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.45

# ------------------------------------------------ rail, bounds, export
rail = [(0, 0, 1.55), (0, 6.6, 1.65), (0, 14, 1.5), (0, PY, 1.8), (0, MY, 1.85), (0, SY, 1.75), (0, FY, 1.85), (0, 49, 1.75), (0, 54, 1.85), (0, PYY, 1.9), (0, 67.5, 1.75), (0, 72, 1.65)]
for nm, hw, h, y0, ln in (('a', AW, AH, YA, LA), ('b', BW, BH, YB, LB), ('c', CW, CH, YC, LC)):
    col('floor_' + nm, (2 * hw, ln, 0.2), (0, y0, -0.1))
    col('ceil_' + nm, (2 * hw, ln, 0.2), (0, y0, h + 0.1))
    for s in (-1, 1):
        col(f'wall_{nm}{s}', (0.2, ln, h), (s * (hw + 0.1), y0, h / 2))
col('wall_pigeon', (0.36, GY1 - GY0, 1.9), (gx + 0.18, (GY0 + GY1) / 2, 1.93))
col('wall_counter', (0.7, GY1 - GY0, 0.97), (gx + 0.35, (GY0 + GY1) / 2, 0.48))
for s in (-1, 1):
    col(f'jamb{s}', (2, 0.4, 4), (s * (WW / 2 + 1.0), C1 + 0.15, 2))
col('sill', (2.2, 0.5, 1), (0, C1 + 0.12, WZ0 - 0.5))
col('lintel', (2.2, 0.4, 2), (0, C1 + 0.15, WZ1 + 1.0))
bpy.context.view_layer.update()
pts, rlen = kit.rail_points(rail, 1.0)
cams = [('post', (0, 0.4, 1.6), (0, 10, 1.5)), ('office', (0.3, 14.6, 1.7), (-0.2, 26, 1.7)), ('model', (0, 23.6, 1.95), (0, 32, 1.6)), ('panels', (0, 30.2, 1.9), (0, 42, 1.8)),
        ('fan', (0.2, 37.2, 1.8), (0, 48, 1.8)), ('dad', (0.3, 44.6, 1.8), (-0.3, 54, 1.7)), ('piano', (0, 54.4, 1.9), (0, 66, 1.7)), ('left', (1.5, 16, 1.9), (-5.5, 28, 1.8))]
info = {
    'speed': 4.6, 'start': 0.3, 'checkpoints': [0.3, 15.2, 30.5, 45.2, 55.2], 'zone': 'office', 'keyDir': T3(SUN),
    'stamps': [{'id': 'a', 'pos': T3((0.94, MY, 1.75))}, {'id': 'b', 'pos': T3((0.75, FY, 2.3))}, {'id': 'c', 'pos': T3((1.95, PYY, 1.9))}],
    'shafts': [{'c': T3((BW - 0.1, y, 2.6)), 'dir': T3(SUN), 'span': T3((0, 1.5, 0)), 'stack': T3((0, 0, 0.55)), 'len': 6.5, 'n': 3, 'k': 0.5} for y in BAYS],
    'fog': {'color': '#d5e2e6', 'density': 0.006}, 'palette': {'key': '#fff0cf', 'complement': '#3f8f88'},
    'grade': {'split': 0.16, 'contrast': 0.55, 'sat': 1.2, 'vig': 0.14, 'lift': 0.0},
    'dome': {'name': 'day', 'sunU': 0.59, 'sunYaw': 50, 'gain': 1.6, 'haze': '#dfe9ee', 'far': ['#b4c6d2', '#9ab0bf', '#8399ab']},
    'outside': [[54.4, 80]], 'air': [{'s0': 54.9, 's1': 74, 'x': 2.8, 'top': 1.6, 'bottom': 1.3}],
    'cams': [{'name': n, 'pos': T3(p), 'look': T3(k)} for n, p, k in cams],
}
if LAYOUT:
    lib.write_space('office', st.colliders, rail, info)
    sys.exit(0)
books = bm.build('vl_books')
lib.assign(books, lib.albedo_material('books', 0.65))
size, spp, k = (2048, 64, 0.5) if DRAFT else (3072, 144, 0.75)
path, scale, bake_s = lib.lightmap_bake(st.static, 'office', rail, size=size, samples=spp, near=4.0, dens_near=100 * k, dens_far=45 * k)
lib.vertex_bake([books], scale, samples=spp)
info.update({'lightmap': 'office_lm.png', 'lightmapScale': round(scale, 4), 'bakeSeconds': round(bake_s, 1), 'probes': kit.bake_probes(pts, samples=spp * 2), 'probeStep': rlen / (len(pts) - 1)})
lib.export_space('office', st.static + [books] + st.plain, st.colliders, rail, extra=info)
