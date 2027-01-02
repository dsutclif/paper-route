"""Act 7. Nine at night: up a narrow mews on warm grate air -> a roof strung with paper lanterns -> through a lit glasshouse ->
over the last street, between the sleeping wires -> Grandma's window -> her kitchen table.
blender -b -P tools/blender/build_night.py -- [--draft|--layout]

Composition: indigo moonlight everywhere, and every warm light is the way on. Calm and generous: this is the payoff.
Axes: the rail runs +Y, Z up, roofs z = 0, the mews floor at -5, the last street at -14.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Matrix, Vector
import lib, kit
from city import City

DRAFT, LAYOUT = '--draft' in sys.argv, '--layout' in sys.argv
rng = random.Random(21)
lib.reset()
T3 = lib._to_three
st = kit.Stage()
add, dress, col, prop = st.add, st.dress, st.col, st.prop
if LAYOUT:
    prop = lambda *a, **k: None
c = City(st, 17, lit=0.42)
flat = lib.flat_material
MOON = (0.50, 0.42, -0.62)
WARM = (1.0, 0.62, 0.30)

wallp = lib.ph_material('plaster_white', tint=(1.0, 0.80, 0.56))
cream_st = lib.ph_material('plaster_white', tint=(0.86, 0.80, 0.72))
tiles = lib.ph_material('floor_tiles_06', tint=(1.0, 0.84, 0.66))
oak = lib.ph_material('oak_wood_planks', tint=(0.86, 0.66, 0.46))
deck = lib.ph_material('wood_floor_worn', tint=(0.75, 0.66, 0.60))
cream = flat('cream', (0.66, 0.60, 0.48), rough=0.5)
coral = flat('coral', (0.62, 0.115, 0.06), rough=0.45)
teal = flat('teal', (0.04, 0.17, 0.17), rough=0.45)
mint = flat('mint', (0.25, 0.44, 0.37), rough=0.45)
frame = flat('ghframe', (0.50, 0.56, 0.52), rough=0.5)
iron = flat('iron', (0.05, 0.055, 0.06), rough=0.5, metal=0.6)
brass = flat('brass', (0.60, 0.42, 0.17), rough=0.3, metal=1.0)
bamboo = flat('bamboo', (0.36, 0.21, 0.09), rough=0.7)
pot = flat('pot', (0.46, 0.17, 0.09), rough=0.85)
soil = flat('soil', (0.05, 0.032, 0.02), rough=0.95)
LEAF = [flat('leaf0', (0.07, 0.22, 0.06), rough=0.6), flat('leaf1', (0.13, 0.30, 0.07), rough=0.6), flat('leaf2', (0.04, 0.16, 0.09), rough=0.6)]
GLOW = {'amber': flat('lamber', (1, 0.8, 0.5), emit=(1.0, 0.50, 0.14), emit_strength=2.3), 'rose': flat('lrose', (1, 0.5, 0.4), emit=(1.0, 0.20, 0.10), emit_strength=2.4),
        'pale': flat('lpale', (1, 0.9, 0.7), emit=(1.0, 0.72, 0.38), emit_strength=2.0)}
bulb = flat('bulb', (1, 0.85, 0.6), emit=(1.0, 0.74, 0.42), emit_strength=6)
bm = kit.BookMesh()


# ------------------------------------------------ helpers
def grounded(obs):
    """Move each part's own offset into its mesh, so the joined object hangs from its pivot (join keeps the first part's origin)."""
    bpy.context.view_layer.update()
    for o in obs:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    return obs


def lantern(nm, x, y, ztop, L, r, tint, amp=0.0, period=3.2, phase=0.0, power=75):
    """A paper globe on a cord of length L; it swings across the flight when amp > 0."""
    parts = kit.paper_lantern(r, (0, 0, -L), GLOW[tint], bamboo, ribs=7, segs=22)
    cap = lib.boxes('cap', [((0.011, 0.011, L - r), (0, 0, -(L - r) / 2)), ((0.13, 0.13, 0.035), (0, 0, -L + r * 0.93)), ((0.025, 0.025, 0.17), (0, 0, -L - r * 1.18))], bevel=0)
    lib.assign(cap, coral)
    for p, m in zip(parts, [GLOW[tint]] + [bamboo] * 99):
        lib.assign(p, m)
    an = {'type': 'swing', 'pivot': T3((x, y, ztop)), 'axis': [0, 0, 1], 'amp': amp, 'period': period, 'phase': phase}
    o = kit.join(grounded(parts + [cap]), f'anim_{nm}' if amp else nm)
    o.location = (x, y, ztop)
    st.plain.append(o)
    for k, s in enumerate(((1.62, 1.62, 1.0), (1.2, 1.2, 1.7))):
        col(f'{nm}_{k}', tuple(r * q for q in s), (x, y, ztop - L), an if amp else None, f'anim_{nm}' if amp else None)
    if power:
        lib.point((x, y, ztop - L - r - 0.12), power=power, color=WARM, radius=0.2)


def cord(x0, x1, y, z, sag=0.25, lights=0, mat=None):
    """A sagging cable, with little bulbs when lights > 0."""
    n, it, bl = 14, [], []
    Z = lambda t: z - sag * 4 * t * (1 - t)
    for k in range(n):
        a, b = k / n, (k + 1) / n
        dx, dz = (x1 - x0) / n, Z(b) - Z(a)
        o = lib.box('cordseg', (math.hypot(dx, dz) + 0.01, 0.022, 0.022), (0, 0, 0), bevel=0)
        o.data.transform(Matrix.Translation((x0 + (x1 - x0) * (a + b) / 2, y, (Z(a) + Z(b)) / 2)) @ Matrix.Rotation(-math.atan2(dz, dx), 4, 'Y'))
        it.append(o)
    dress(kit.join(it, 'cord'), mat or iron)
    for k in range(lights):
        t = (k + 0.5) / lights
        bl.append(kit.lathe('fb', [(0, -0.05), (0.028, -0.03), (0.03, 0.0), (0.012, 0.035), (0, 0.035)], (x0 + (x1 - x0) * t, y, Z(t) - 0.04), 7))
    if bl:
        dress(kit.join(bl, 'fairy'), bulb)
    return Z


def leaves(q, x, y, z, r, n, droop=0.9, rise=0.7, w=0.05, seg=5):
    """A tuft of arching fronds added to the Quads q."""
    for i in range(n):
        a, k, h = 2 * math.pi * (i + rng.random() * 0.7) / n, r * rng.uniform(0.7, 1.1), rise * rng.uniform(0.6, 1.1)
        d, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        P = [Vector((x, y, z)) + d * (k * t) + Vector((0, 0, r * (h * t * 2.0 - droop * t * t * 2.0))) for t in (j / seg for j in range(seg + 1))]
        W = [w * math.sin(math.pi * min(1.0, 0.16 + 0.84 * j / seg)) + 0.004 for j in range(seg + 1)]
        for j in range(seg):
            q.face([P[j] - s * W[j], P[j] + s * W[j], P[j + 1] + s * W[j + 1], P[j + 1] - s * W[j + 1]])


def potted(x, y, z, r=0.14, h=0.24, plant=0.4, n=12, g=0, droop=0.9, rise=0.9, w=0.045):
    add(kit.lathe('pot', [(0, 0), (r * 0.72, 0), (r * 0.95, h * 0.78), (r * 1.1, h * 0.8), (r * 1.1, h), (r * 0.95, h), (r * 0.9, h * 0.86), (0, h * 0.86)], (x, y, z), 14), pot, 0.8)
    q = kit.Quads(1)
    leaves(q, x, y, z + h * 0.86, plant, n, droop, rise, w)
    add(q.build('leaves'), LEAF[g], 0.5)


def paper_dart(M):
    q = kit.Quads(1)
    V = lambda *p: M @ Vector(p)
    n, k0, l, r, kl, kr = V(0, 0.5, 0.12), V(0, -0.5, 0.0), V(-0.34, -0.5, 0.2), V(0.34, -0.5, 0.2), V(-0.03, -0.5, 0.17), V(0.03, -0.5, 0.17)
    for a, b, d in ((n, l, kl), (n, kr, r), (n, kl, k0), (n, k0, kr)):
        q.face([a, b, d])
        q.face([a, d, b])
    return q.build('dart')


darts = flat('dartpaper', (0.76, 0.71, 0.60), rough=0.9)

# ------------------------------------------------ 1. the mews: two lit walls, steam from the grate, Monday's washing
A1 = 15.6
c.building(-13, -2.7, -5, A1, 1.0, 'brick', faces='+x', zbot=-5, zwin=-4.4, fine=True, pitch=(2.5, 2.9))
c.building(2.7, 13, -5, A1, 0.4, 'brick2', faces='-x', zbot=-5, zwin=-4.4, fine=True, pitch=(2.8, 2.9))
c.quad('asphalt', [(-2.7, -5, -5), (2.7, -5, -5), (2.7, A1, -5), (-2.7, A1, -5)], 2)
c.quad('brick', [(2.7, -5, -5), (-2.7, -5, -5), (-2.7, -5, 1), (2.7, -5, 1)], 2)
c.flush(0.9, 0.0)
for s, top in ((-1, 1.0), (1, 0.4)):
    col(f'mews{s}', (0.3, A1 + 5, 8), (s * 2.85, A1 / 2 - 2.5, top + 0.45 - 4))
    add(lib.boxes('downpipe', [((0.1, 0.1, 5.6), (s * 2.62, 10.4 + s, -2.2))] + [((0.16, 0.14, 0.05), (s * 2.62, 10.4 + s, z)) for z in (-4, -2.4, -0.8)], bevel=0.01), teal, 0.8)
for x, y, z in ((-2.45, 3.4, -1.35), (-2.45, 8.2, -1.35), (2.45, 6.2, -1.95), (2.45, 11.6, -1.95)):    # window boxes
    add(lib.box('wbox', (0.26, 1.1, 0.2), (x, y, z), bevel=0.01), teal, 0.9)
    q = kit.Quads(1)
    for k in range(5):
        leaves(q, x, y - 0.44 + 0.22 * k, z + 0.1, 0.2, 8, 0.8, 1.1, 0.03, 3)
    add(q.build('geranium'), LEAF[1], 0.5)
    add(lib.boxes('blooms', [((0.06, 0.06, 0.05), (x + rng.uniform(-0.12, 0.12), y + rng.uniform(-0.5, 0.5), z + rng.uniform(0.2, 0.34)), rng.random()) for _ in range(16)], bevel=0), coral, 0.6)
SHEET, STRIPE, ROSE, SKYB = (0.66, 0.66, 0.68), ((0.66, 0.66, 0.68), (0.16, 0.28, 0.46)), (0.56, 0.20, 0.20), (0.22, 0.38, 0.52)
c.washing('wa', -2.7, 2.7, 6.6, 0.62, [('sheet', -1.45, 1.7, 1.55, STRIPE), ('socks', -0.25, 0.16, 0.42, ROSE), ('socks', 0.05, 0.16, 0.42, ROSE)], poles=False)
c.washing('wb', -2.7, 2.7, 11.9, 1.75, [('sheet', 1.5, 1.6, 1.6, (SHEET, ROSE)), ('shirt', 0.1, 0.62, 0.66, SKYB)], 0.3, poles=False)
lib.point((0.4, 1.5, -4.6), power=120, color=(1.0, 0.70, 0.42), radius=0.5)
for x, y, z in ((-2.3, 1.0, -0.2), (2.3, 9.0, 0.1), (-2.3, 14.2, 0.5)):    # bracket lamps
    dress(lib.boxes('bracket', [((0.4, 0.03, 0.03), (x + math.copysign(0.2, x), y, z + 0.28)), ((0.03, 0.03, 0.1), (x, y, z + 0.24))], bevel=0), iron)
    dress(kit.lathe('blamp', [(0, -0.1), (0.07, -0.07), (0.09, 0.02), (0.05, 0.11), (0, 0.11)], (x, y, z + 0.1), 12), bulb)
    dress(kit.lathe('bshade', [(0.03, 0.22), (0.16, 0.1), (0.155, 0.095), (0.03, 0.2)], (x, y, z + 0.1), 14), teal)
    lib.point((x, y, z - 0.05), power=60, color=WARM, radius=0.1)

# ------------------------------------------------ 2. the lantern roof
R0, R1 = A1, 54.0
c.building(-12, 12, R0, R1, 0.0, 'brick', faces='-y+x-x', zbot=-14, zwin=-4.4, fine=False, pitch=(2.4, 3.0))
c.flush(0.9, 0.0)
col('roof', (24, R1 - R0, 0.3), (0, (R0 + R1) / 2, -0.15))
col('parapet_a', (24, 0.32, 0.56), (0, R0 + 0.1, 0.26))
add(lib.boxes('duck', [((0.1, 20.0, 0.03), (x, 26.4, 0.035)) for x in (-0.55, 0.55)] + [((1.35, 0.16, 0.03), (0, 16.6 + 0.24 * k, 0.065)) for k in range(82)], tile=1.0, bevel=0), deck, 1.0)
# gate 1: lanterns swinging across the way
for y, sgn in ((20.8, 1), (30.6, -1)):
    add(lib.boxes('lpole', [((0.1, 0.1, 3.9), (s * 3.3, y, 1.95)) for s in (-1, 1)] + [((0.3, 0.3, 0.16), (s * 3.3, y, 0.08)) for s in (-1, 1)], tile=1, bevel=0.01), c.m['wood'], 0.9)
Z = cord(-3.3, 3.3, 20.8, 3.85, 0.3)
lantern('la', -0.95, 20.8, Z(0.356), 2.05, 0.34, 'amber', 0.17, 3.6, 0.0)
lantern('lb', 0.28, 20.8, Z(0.54), 0.85, 0.28, 'rose', 0.0)
lantern('lc', 1.45, 20.8, Z(0.72), 1.95, 0.36, 'pale', 0.17, 3.6, 0.5)
lantern('ld', -2.3, 20.8, Z(0.15), 1.1, 0.3, 'pale', 0.0, power=40)
lantern('le', 2.5, 20.8, Z(0.88), 1.2, 0.26, 'amber', 0.0, power=40)
for k, (y, z) in enumerate(((17.6, 3.5), (23.6, 3.7), (28.4, 3.6), (34.4, 3.5))):
    cord(-6, 6, y, z, 0.35, 14)
# gate 2: chimneys with a narrow slot, a low lantern between the warm pots; the cat keeps the left one
c.chimney(-1.75, 26.0, 0, 2.05, 1.5, 0.8, 3, 'brick2', col='chim_l')
c.chimney(1.35, 26.0, 0, 2.45, 1.1, 0.8, 2, 'brick', col='chim_r')
c.chimney(3.3, 26.3, 0, 1.7, 1.2, 0.8, 3, 'brick2', col='chim_rr')
c.cat(-1.25, 25.75, 2.17, 0.5)
# gate 3: lantern pair at two heights
Z = cord(-3.3, 3.3, 30.6, 3.85, 0.3)
lantern('lf', 0.75, 30.6, Z(0.61), 2.15, 0.38, 'rose', 0.19, 3.9, 0.2)
lantern('lg', -0.75, 30.6, Z(0.39), 0.95, 0.34, 'amber', 0.0)
lantern('lh', -2.2, 30.6, Z(0.167), 2.0, 0.3, 'pale', 0.0, power=45)
lantern('li', 2.4, 30.6, Z(0.86), 0.9, 0.3, 'amber', 0.0, power=45)
c.tank(-6.6, 24.5, 0, 1.9, 1.3, 2.1)
for x, y, h in ((5.2, 22.5, 0.8), (-4.6, 19.0, 0.7), (4.7, 32.2, 0.9)):
    c.vent(x, y, 0, h)
c.aerial(5.8, 29, 0, 3.2)
c.aerial(-5.4, 33.4, 0, 2.7)
for x, y in ((-2.7, 18.3), (2.6, 18.1), (2.9, 23.2), (-2.6, 35.2), (2.7, 35.0), (-3.2, 28.4)):
    potted(x, y, 0, 0.2, 0.34, 0.55, 14, rng.randrange(3), 0.8, 1.2, 0.05)

# ------------------------------------------------ 3. the glasshouse, lit from inside
G0, G1, GW, GH, GR = 37.0, 50.0, 2.5, 2.35, 3.5
fr = [((0.12, G1 - G0, 0.5), (s * GW, (G0 + G1) / 2, 0.25)) for s in (-1, 1)]
add(lib.boxes('ghbase', [((0.2, G1 - G0, 0.55), (s * GW, (G0 + G1) / 2, 0.275)) for s in (-1, 1)] + [((GW - 0.85, 0.2, 0.55), (s * (GW + 0.85) / 2, y, 0.275)) for s in (-1, 1) for y in (G0, G1)], tile=1.5, bevel=0.01), c.m['brick2'], 1.1)
n = 13
fr = [((0.055, 0.055, GH - 0.5), (s * GW, G0 + (G1 - G0) * k / n, 0.5 + (GH - 0.5) / 2)) for k in range(n + 1) for s in (-1, 1)]
fr += [((0.06, G1 - G0, 0.06), (s * GW, (G0 + G1) / 2, z)) for s in (-1, 1) for z in (0.58, 1.5, GH)] + [((0.08, G1 - G0, 0.1), (0, (G0 + G1) / 2, GR))]
for y in (G0, G1):
    fr += [((0.07, 0.08, 2.4), (s * 0.82, y, 1.2)) for s in (-1, 1)] + [((2 * GW, 0.08, 0.08), (0, y, 2.42))] + [((0.05, 0.05, GH - 0.5), (s * x, y, 1.45)) for s in (-1, 1) for x in (1.4, 1.95)]
    fr += [((GW - 0.82, 0.05, 0.05), (s * (GW + 0.82) / 2, y, 1.5)) for s in (-1, 1)] + [((0.05, 0.05, GR - 2.42 - abs(x) * (GR - GH) / GW), (x, y, 2.42 + (GR - 2.42 - abs(x) * (GR - GH) / GW) / 2)) for x in (-1.6, -0.8, 0, 0.8, 1.6)]
add(lib.boxes('ghframe', fr, bevel=0), frame, 1.1)
sl = math.atan2(GR - GH, GW)
bars = []
for k in range(n + 1):
    for s in (-1, 1):
        o = lib.box('rafter', (math.hypot(GW, GR - GH), 0.05, 0.055), (0, 0, 0), bevel=0)
        o.data.transform(Matrix.Translation((s * GW / 2, G0 + (G1 - G0) * k / n, (GH + GR) / 2)) @ Matrix.Rotation(s * sl, 4, 'Y'))
        bars.append(o)
add(kit.join(bars, 'rafters'), frame, 1.0)
pane = flat('ghglass', (0.10, 0.16, 0.20), rough=0.08, metal=0.85)
q = kit.Quads(1)
for k in range(n):                                   # some panes: mirror-dark glass on the roof, the rest left open to the night
    y0, y1 = G0 + (G1 - G0) * k / n + 0.03, G0 + (G1 - G0) * (k + 1) / n - 0.03
    for s in (-1, 1):
        if rng.random() < 0.45:
            q.face([(s * GW, y0, GH + 0.02), (s * GW, y1, GH + 0.02), (0, y1, GR + 0.02), (0, y0, GR + 0.02)])
dress(q.build('ghpanes'), pane)
add(lib.box('ghfloor', (1.7, G1 - G0, 0.05), (0, (G0 + G1) / 2, 0.03), tile=1.2, bevel=0), c.m['stone'], 1.2)
for s in (-1, 1):
    col(f'ghwall{s}', (0.16, G1 - G0, GH + 0.2), (s * GW, (G0 + G1) / 2, GH / 2))
    col(f'ghroof{s}', (math.hypot(GW, GR - GH), G1 - G0, 0.08), (s * GW / 2, (G0 + G1) / 2, (GH + GR) / 2), rot=(0, s * sl, 0))
    add(lib.boxes('bench', [((0.8, G1 - G0 - 0.8, 0.045), (s * 1.98, (G0 + G1) / 2, 0.82))] + [((0.05, 0.05, 0.8), (s * x, G0 + 0.8 + 1.9 * k, 0.4)) for x in (1.65, 2.3) for k in range(7)] + [((0.7, G1 - G0 - 0.8, 0.03), (s * 1.98, (G0 + G1) / 2, 0.3))], tile=1.2, bevel=0), deck, 1.1)
    col(f'bench{s}', (0.84, G1 - G0 - 0.4, 1.12), (s * 1.98, (G0 + G1) / 2, 0.56))
    for yy, nm in ((G0, 'a'), (G1, 'b')):
        col(f'ghend{nm}{s}', (GW - 0.8, 0.14, 2.6), (s * (GW + 0.8) / 2, yy, 1.3))
for yy, nm in ((G0, 'a'), (G1, 'b')):
    col(f'ghtop{nm}', (2 * GW, 0.14, 1.2), (0, yy, 2.98))
for s in (-1, 1):
    y = G0 + 0.7
    while y < G1 - 0.6:
        g = rng.randrange(3)
        big = rng.random() < 0.3
        potted(s * rng.uniform(1.85, 2.1), y, 0.845, 0.15 if big else 0.11, 0.24 if big else 0.18, 0.5 if big else 0.3, 13 if big else 10, g, rng.uniform(0.5, 1.0), rng.uniform(0.9, 1.5), 0.05 if big else 0.035)
        y += 0.52 if big else 0.36
    for k in range(7):                               # tomatoes climbing the glass
        y = G0 + 1.2 + 1.75 * k
        q = kit.Quads(1)
        for j in range(6):
            leaves(q, s * 2.34, y + rng.uniform(-0.2, 0.2), 1.1 + 0.22 * j, 0.2, 6, 0.9, 0.5, 0.045, 3)
        add(q.build('vine'), LEAF[2 if k % 2 else 0], 0.4)
        add(lib.boxes('toms', [((0.065, 0.065, 0.06), (s * 2.25, y + rng.uniform(-0.25, 0.25), rng.uniform(1.25, 2.2)), rng.random()) for _ in range(7)], bevel=0.016), coral, 0.6)


def basket(nm, x, y, L, r, amp, period, phase, g):
    """A hanging basket that swings across the aisle."""
    z = GR - 0.05
    o = [kit.lathe('hb', [(0, -0.16), (r * 0.6, -0.13), (r * 0.94, -0.02), (r, 0.05), (r * 0.9, 0.05), (0, 0.03)], (0, 0, -L), 16)]
    lib.assign(o[0], coral)
    q = kit.Quads(1)
    leaves(q, 0, 0, -L + 0.04, r * 1.25, 18, 1.5, 0.75, 0.035, 4)
    leaves(q, 0, 0, -L + 0.04, r * 0.8, 9, 0.5, 1.3, 0.03, 3)
    lf = q.build('hl')
    lib.assign(lf, LEAF[g])
    cd = lib.boxes('hc', [((0.014, 0.014, L), (0, 0, -L / 2))], bevel=0)
    lib.assign(cd, brass)
    b = kit.join(grounded(o + [lf, cd]), f'anim_{nm}')
    b.location = (x, y, z)
    b['lm_weight'] = 1.2
    st.static.append(b)
    an = {'type': 'swing', 'pivot': T3((x, y, z)), 'axis': [0, 0, 1], 'amp': amp, 'period': period, 'phase': phase}
    col(nm, (r * 2.0, r * 2.0, 0.42), (x, y, z - L - 0.03), an, f'anim_{nm}')


basket('ba', 0.3, 41.2, 1.3, 0.3, 0.34, 3.7, 0.0, 1)
basket('bb', -0.45, 46.4, 1.75, 0.3, 0.30, 4.1, 0.3, 0)
for y in (38.6, 43.8, 48.6):
    dress(kit.lathe('gl', [(0, -0.07), (0.06, -0.04), (0.07, 0.03), (0.03, 0.1), (0, 0.1)], (0, y, 3.1), 12), bulb)
    dress(kit.lathe('gs', [(0.03, 0.14), (0.2, 0.03), (0.195, 0.02), (0.03, 0.12)], (0, y, 3.12), 16), mint)
    lib.point((0, y, 2.95), power=430, color=(1.0, 0.70, 0.38), radius=0.12)
add(kit.join([kit.lathe('can', [(0, 0), (0.14, 0), (0.13, 0.26), (0.1, 0.28), (0, 0.28)], (-1.0, 36.1, 0), 16), lib.boxes('spout', [((0.04, 0.34, 0.04), (-1.0, 35.85, 0.2), 0, None, -0.6), ((0.03, 0.03, 0.3), (-1.0, 36.26, 0.22))], bevel=0)], 'wcan'), coral, 0.8)

# ------------------------------------------------ 4. the last street: sleeping wires, old shoes
WY = 57.8
E0 = 62.0                                             # Grandma's wall
col('parapet_b', (24, 0.32, 0.6), (0, R1 - 0.12, 0.26))
c.quad('asphalt', [(-60, 54, -14), (60, 54, -14), (60, 62, -14), (-60, 62, -14)], 4)
for z, nm in ((0.62, 'low'), (2.85, 'high')):
    dress(lib.box('wire', (26, 0.045, 0.045), (0, WY, z), bevel=0), iron)
    col('wire_' + nm, (26, 0.05, 0.05), (0, WY, z))
add(lib.boxes('tpole', [((0.26, 0.26, 19), (x, WY, -4.8)) for x in (-6.5, 6.5)] + [((1.6, 0.14, 0.14), (x, WY, z)) for x in (-6.5, 6.5) for z in (0.67, 2.9, 4.1)], tile=1, bevel=0.02), c.m['wood'], 0.8)
for x in (-2.6, -2.35, -1.75, -1.5, -1.28, 1.15, 1.4, 2.5):
    c.bird(x, WY, 0.635, rng.choice((0.1, 3.3, -0.2)))
for x in (-0.9, -0.66, 1.9):
    c.bird(x, WY, 2.865, 3.0)
sh = []
for s in (-1, 1):                                     # a pair of red shoes, thrown up there years ago
    M = Matrix.Translation((s * 0.085, 0, -1.02 - 0.05 * s)) @ Matrix.Rotation(1.15, 4, 'X')
    for nm, m, items in (('sole', cream, [((0.1, 0.3, 0.035), (0, 0, 0))]), ('upper', coral, [((0.095, 0.28, 0.06), (0, 0, 0.045)), ((0.09, 0.14, 0.08), (0, 0.07, 0.1))]), ('lace', cream, [((0.06, 0.012, 0.012), (0, -0.02 - 0.03 * k, 0.08)) for k in range(3)])):
        o = lib.boxes(nm, items, bevel=0.012 if nm != 'lace' else 0)
        o.data.transform(M)
        lib.assign(o, m)
        sh.append(o)
    o = lib.box('string', (0.012, 0.012, 0.98), (s * 0.05, 0, -0.49), bevel=0)
    lib.assign(o, cream)
    sh.append(o)
o = kit.join(sh, 'anim_shoes')
o.location = (0.35, WY, 2.85)
o['lm_weight'] = 1.5
st.static.append(o)
AN = {'type': 'swing', 'pivot': T3((0.35, WY, 2.85)), 'axis': [0, 0, 1], 'amp': 0.3, 'period': 3.4, 'phase': 0.1}
col('shoes', (0.3, 0.3, 0.4), (0.35, WY, 1.8), AN, 'anim_shoes')
col('laces', (0.1, 0.05, 0.8), (0.35, WY, 2.42), AN, 'anim_shoes')

# ------------------------------------------------ 5. Grandma's window
WW, WZ0, WZ1, KW, KH, K1 = 1.9, 0.9, 2.85, 2.5, 2.95, 72.6
wall = lib.box('gwall', (13, 0.3, 18.4), (0, E0 + 0.15, -4.8), tile=1.9, bevel=0)
kit.cut(wall, [lib.box('cut', (WW, 1, WZ1 - WZ0), (0, E0, (WZ0 + WZ1) / 2), bevel=0)], 1.9)
add(wall, cream_st, 1.2)
for x in (-4.3, 4.3):
    for z in (0.9, -2.3, -5.5, -8.7):
        c.window(x, E0, z, 1.3, 1.8, '-y', True)
for z in (-2.3, -5.5, -8.7):
    c.window(0, E0, z, 1.3, 1.8, '-y', True)
c.box('stone', (13.3, 0.3, 0.3), (0, E0 - 0.05, 4.3))
c.box('stone', (13.2, 0.2, 0.18), (0, E0 - 0.05, -0.1))
c.gable_roof(-6.7, 6.7, E0 - 0.25, 75, 4.45, 7.2, 'tiles')
c.quad('stucco', [(6.5, E0, -14), (6.5, 75, -14), (6.5, 75, 4.4), (6.5, E0, 4.4)], 2)
c.quad('stucco', [(-6.5, 75, -14), (-6.5, E0, -14), (-6.5, E0, 4.4), (-6.5, 75, 4.4)], 2)
c.flush(0.8, 0.0)
c.chimney(3.6, 66, 5.4, 2.4, 1.3, 0.8, 3, 'brick2')
add(lib.boxes('wincase', [((0.12, 0.42, WZ1 - WZ0 + 0.2), (s * (WW / 2 + 0.05), E0 + 0.14, (WZ0 + WZ1) / 2)) for s in (-1, 1)] + [((WW + 0.26, 0.44, 0.14), (0, E0 + 0.14, WZ1 + 0.06)), ((WW + 0.5, 0.56, 0.08), (0, E0 + 0.06, WZ0 - 0.04))], tile=1, bevel=0.014), cream, 1.3)
for s in (-1, 1):                                     # shutters folded back, louvred
    add(lib.boxes('shutter', [((0.07, 0.05, 2.0), (s * (WW / 2 + 0.2 + q * 0.66), E0 - 0.05, 1.88)) for q in (0, 1)] + [((0.66, 0.05, 0.08), (s * (WW / 2 + 0.53), E0 - 0.05, z)) for z in (0.92, 1.88, 2.84)] + [((0.6, 0.02, 0.055), (s * (WW / 2 + 0.53), E0 - 0.045, 1.0 + 0.085 * k), 0, None, 0.6) for k in range(22)], bevel=0), teal, 1.0)
add(lib.box('sillbox', (1.5, 0.24, 0.2), (0, E0 - 0.4, 0.66), bevel=0.012), teal, 1.0)
q = kit.Quads(1)
for k in range(8):
    leaves(q, -0.65 + 0.186 * k, E0 - 0.4, 0.74, 0.19, 8, 0.9, 0.9, 0.03, 3)
add(q.build('geranium'), LEAF[1], 0.6)
add(lib.boxes('blooms', [((0.055, 0.055, 0.045), (rng.uniform(-0.72, 0.72), E0 - 0.4 + rng.uniform(-0.1, 0.1), rng.uniform(0.82, 0.94)), rng.random()) for _ in range(30)], bevel=0), coral, 0.8)
for i, s in enumerate((-1, 1)):                       # the curtains breathe out of the open window
    cu = kit.sheet_mesh('cur', [(-1.8 * k / 8, -0.25 if s < 0 else -0.25 - 0.05 * (k / 8), 0.25 + 0.05 * (k / 8) if s < 0 else 0.25) for k in range(9)], cols=26, fold=0.05, waves=2.5, seed=4 + i)
    for p in cu.data.polygons:
        p.use_smooth = True
    cu.name = f'anim_curtain{i}'
    cu.location = (s * (WW / 2 - 0.2), E0 + 0.36, WZ1 - 0.03)
    cu['lm_weight'] = 1.2
    lib.assign(cu, flat('curtain', (0.72, 0.60, 0.42), rough=0.95))
    st.static.append(cu)
    col(f'curtain{i}', (0.46, 0.08, 1.8), (s * (WW / 2 - 0.2), E0 + 0.36, WZ1 - 0.93), {'type': 'swing', 'pivot': T3((s * (WW / 2 - 0.2), E0 + 0.36, WZ1 - 0.03)), 'axis': [1, 0, 0], 'amp': 0.1, 'period': 4.2, 'phase': 0.5 * i}, f'anim_curtain{i}')

# ------------------------------------------------ 6. her kitchen
K0 = E0 + 0.2
LK, YK = K1 - K0, (K0 + K1) / 2
add(lib.box('floor_k', (2 * KW, LK, 0.1), (0, YK, -0.05), tile=1.5, bevel=0), tiles, 1.2)
add(lib.box('ceil_k', (2 * KW, LK, 0.1), (0, YK, KH + 0.05), tile=2, bevel=0), cream_st, 0.7)
add(lib.box('back_k', (2 * KW, 0.1, KH), (0, K1 + 0.05, KH / 2), tile=2, bevel=0), wallp, 1.4)
for s in (-1, 1):
    add(lib.box('wall_k', (0.1, LK, KH), (s * (KW + 0.05), YK, KH / 2), tile=2, bevel=0), wallp, 1.1)
    add(lib.boxes('dado_k', [((0.03, LK, 1.0), (s * (KW - 0.015), YK, 0.5)), ((0.06, LK, 0.05), (s * (KW - 0.03), YK, 1.02))], bevel=0), mint, 1.0)
    col(f'kwall{s}', (0.2, LK, KH), (s * (KW + 0.1), YK, KH / 2))
    col(f'kjamb{s}', (2, 0.4, 5), (s * (WW / 2 + 1.0), E0 + 0.15, 2))
col('kfloor', (2 * KW, LK, 0.2), (0, YK, -0.1))
col('kceil', (2 * KW, LK, 0.2), (0, YK, KH + 0.1))
col('kback', (2 * KW, 0.2, KH), (0, K1 + 0.1, KH / 2))
col('ksill', (2.3, 0.5, 1), (0, E0 + 0.1, WZ0 - 0.5))
col('klintel', (2.3, 0.4, 2), (0, E0 + 0.15, WZ1 + 1.0))
# dresser on the left: plates on edge, cups on hooks
add(lib.boxes('dresser', [((0.5, 3.2, 0.86), (-KW + 0.25, 66.2, 0.45)), ((0.56, 3.3, 0.05), (-KW + 0.27, 66.2, 0.9))] + [((0.24, 3.2, 0.03), (-KW + 0.12, 66.2, z)) for z in (1.35, 1.8, 2.25)] + [((0.24, 0.04, 1.4), (-KW + 0.12, 66.2 + q * 1.6, 1.6)) for q in (-1, 1)], tile=1.1, bevel=0.006), teal, 1.2)
col('dresser', (0.6, 3.3, 2.3), (-KW + 0.28, 66.2, 1.15))
dress(lib.boxes('knobs', [((0.03, 0.05, 0.05), (-KW + 0.51, 64.9 + 0.52 * k, z)) for k in range(6) for z in (0.62, 0.3)], bevel=0.008), brass)
pl = []
for z in (1.365, 1.815):
    for k in range(9):
        d = kit.disc('plate', rng.uniform(0.13, 0.16), 0.014, (0, 0, 0), '+x', 18)
        d.data.transform(Matrix.Translation((-KW + 0.09, 64.85 + 0.34 * k, z + 0.155)) @ Matrix.Rotation(-0.18, 4, 'Y'))
        pl.append((d, k))
add(kit.join([d for d, k in pl if k % 3], 'plates'), cream, 1.0)
add(kit.join([d for d, k in pl if not k % 3], 'plates2'), flat('blueplate', (0.14, 0.27, 0.44), rough=0.4), 1.0)
add(kit.join([kit.lathe('cup', [(0, 0), (0.035, 0), (0.045, 0.08), (0.04, 0.08), (0, 0.02)], (-KW + 0.34, 64.9 + 0.24 * k, 0.925), 12) for k in range(4)], 'cups'), coral, 0.8)
prop('vintage_radio_transceiver', (-KW + 0.28, 66.6, 1.03), math.radians(90), 0.12, 1.0)
# the stove side: kettle, a window of saved drawings, every dart Mina ever sent hanging from the beam
add(lib.boxes('stove', [((0.6, 0.9, 0.88), (KW - 0.3, 65.0, 0.44)), ((0.62, 0.94, 0.04), (KW - 0.31, 65.0, 0.9)), ((0.05, 0.9, 0.4), (KW - 0.03, 65.0, 1.12))], bevel=0.02), cream, 1.0)
dress(lib.boxes('ovendoor', [((0.012, 0.7, 0.44), (KW - 0.605, 65.0, 0.42)), ((0.04, 0.6, 0.025), (KW - 0.63, 65.0, 0.72))], bevel=0.004), iron)
col('stove', (0.66, 0.95, 1.0), (KW - 0.32, 65.0, 0.5))
add(kit.lathe('kettle', [(0, 0), (0.13, 0), (0.14, 0.05), (0.10, 0.16), (0.04, 0.2), (0.03, 0.24), (0, 0.245)], (KW - 0.3, 65.1, 0.92), 20), coral, 1.0)
for i, (y, z, w, h) in enumerate(((66.4, 1.75, 0.5, 0.62), (67.3, 1.95, 0.5, 0.62), (68.2, 1.7, 0.5, 0.62))):
    kit.stamp_picture(add, w, h, (KW, y, z), '-x', oak, 70 + i, f'k{i}')
add(lib.boxes('beam', [((2 * KW, 0.16, 0.2), (0, y, KH - 0.1)) for y in (64.4, 67.2, 70.0)], tile=1.2, bevel=0.012), oak, 1.0)
M0 = []
for i, (x, y, L, a) in enumerate(((-1.15, 64.4, 0.62, 0.4), (-0.75, 64.45, 0.36, 2.0), (0.95, 64.4, 0.5, 1.1), (1.35, 64.35, 0.75, -0.6), (-1.4, 67.2, 0.55, 2.6), (-0.95, 67.2, 0.85, 0.3), (1.05, 67.2, 0.45, -0.4), (1.5, 67.2, 0.8, 1.9), (0.45, 64.4, 0.28, -1.0), (0.55, 67.2, 0.3, 0.8))):
    M0.append(paper_dart(Matrix.Translation((x, y, KH - 0.2 - L)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Scale(0.36, 4)))
    dress(lib.box('thread', (0.006, 0.006, L - 0.03), (x, y, KH - 0.2 - L / 2), bevel=0), cream)
add(kit.join(M0, 'mobile'), darts, 1.6)
# the table: a cloth, the teapot, two cups, her glasses, room for one letter
TY, TZ = 70.6, 0.76
add(kit.lathe('ttop', [(0, TZ - 0.05), (0.78, TZ - 0.05), (0.8, TZ - 0.03), (0.8, TZ - 0.008), (0.78, TZ), (0, TZ)], (0, TY, 0), 40), oak, 2.2)
add(kit.lathe('tleg', [(0.34, 0), (0.3, 0.05), (0.08, 0.14), (0.06, 0.4), (0.11, 0.62), (0.3, 0.71), (0, 0.71)], (0, TY, 0), 18), oak, 0.7)
add(kit.lathe('tcloth', [(0, TZ + 0.003), (0.5, TZ + 0.003), (0.52, TZ + 0.001)], (0, TY, 0), 40), flat('doily', (0.70, 0.66, 0.58), rough=0.95), 2.2)
add(kit.lathe('tcloth2', [(0.4, TZ + 0.005), (0.45, TZ + 0.005)], (0, TY, 0), 40), coral, 2.0)
col('table', (1.5, 1.5, 0.06), (0, TY, TZ - 0.04))
prop('tea_set_01', (0.42, TY + 0.3, TZ), 2.4, 0.2, 1.3, weight=1.2)
prop('standing_picture_frame_01', (-0.42, TY + 0.34, TZ), math.radians(-115), 1.0, 1.1, weight=1.4)
dress(kit.join([kit.lathe('lens', [(0.027, -0.002), (0.031, 0), (0.027, 0.002)], (-0.34 + 0.07 * k, TY - 0.28, TZ + 0.012), 16) for k in range(2)] + [lib.boxes('arm', [((0.004, 0.1, 0.004), (-0.372 + 0.135 * k, TY - 0.23, TZ + 0.012)) for k in range(2)], bevel=0)], 'glasses'), brass)
prop('Rockingchair_01', (1.45, 69.6, -0.1), math.radians(-120), 0.8, 1.0, weight=1.0)
prop('painted_wooden_chair_01', (-1.15, 70.9, 0), math.radians(75), 1.0)
for x, y in ((-2.1, 69.6), (2.05, 72.0), (-2.0, 72.1)):
    potted(x, y, 0, 0.19, 0.34, 0.6, 14, rng.randrange(3), 0.8, 1.3, 0.055)
# lamp over the table
dress(kit.lathe('shade', [(0.05, 0.3), (0.12, 0.28), (0.34, 0.03), (0.35, 0.0), (0.335, 0.0), (0.11, 0.26), (0.05, 0.28)], (0, TY, 1.95), 28), flat('shade', (0.62, 0.35, 0.05), rough=0.5))
dress(kit.lathe('sb', [(0, -0.03), (0.06, 0.01), (0.07, 0.07), (0.03, 0.15), (0, 0.15)], (0, TY, 1.99), 14), bulb)
dress(lib.box('sc', (0.014, 0.014, KH - 2.25), (0, TY, (KH + 2.25) / 2), bevel=0), iron)
lib.spot((0, TY, 1.97), power=210, color=(1.0, 0.78, 0.5), cone_deg=125, blend=0.8, radius=0.07)
lib.point((0, 69.2, 2.3), power=95, color=(1.0, 0.74, 0.46), radius=0.35)
lib.point((-1.7, 66.2, 2.5), power=45, color=(1.0, 0.70, 0.40), radius=0.2)
lib.point((0.3, 64.3, 2.35), power=60, color=(1.0, 0.72, 0.44), radius=0.3)
st.area((0, E0 - 0.1, 1.9), (0, -1, -0.1), WW, 1.9, 55, WARM)      # her window throws light into the street
# a clock and a dresser of books on the back wall
add(kit.lathe('clockd', [(0, 0), (0.21, 0), (0.23, 0.03), (0.21, 0.05), (0, 0.05)], (0, 0, 0), 30), oak, 0.1)
st.static[-1].data.transform(Matrix.Translation((-1.0, K1 - 0.002, 2.1)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
add(kit.disc('clockf', 0.19, 0.006, (-1.0, K1 - 0.06, 2.1), '-y', 28), cream, 1.4)
dress(lib.boxes('hands', [((0.012, 0.004, 0.15), (-1.0, K1 - 0.07, 2.17)), ((0.1, 0.004, 0.016), (-1.05, K1 - 0.07, 2.1))], bevel=0), iron)   # nine o'clock
add(lib.boxes('bshelf', [((1.5, 0.24, 0.035), (1.1, K1 - 0.12, z)) for z in (1.5, 1.95)], tile=1, bevel=0.005), oak, 1.0)
M = Matrix.Rotation(-math.pi / 2, 4, 'Z')
SP = ((0.45, 0.10, 0.06), (0.06, 0.20, 0.19), (0.52, 0.30, 0.06), (0.12, 0.20, 0.32), (0.55, 0.50, 0.40))
for z in (1.52, 1.97):
    x = 0.4
    while x < 1.78:
        t, h = rng.uniform(0.025, 0.055), rng.uniform(0.2, 0.3)
        o0 = len(bm.v)
        bm.shelved(K1 - 0.02, -1, 0, z, t, h, 0.2, rng.choice(SP), rng.randrange(6))
        bm.v[o0:] = [(x + p[1], K1 - 0.24 + (K1 - 0.02 - p[0]) * 1.0, p[2]) for p in bm.v[o0:]]
        x += t + 0.004

# ------------------------------------------------ the sleeping city
R = random.Random(13)
for x0, y0, w, d_, top, wl in [(-27, -2, 12, 16, 3.5, 'stucco'), (-28, 17, 13, 16, 2.0, 'brick2'), (-29, 36, 14, 16, 5, 'brick'), (15, 0, 12, 15, 2.5, 'brick'), (15, 18, 12, 15, 4.5, 'stucco2'), (16, 36, 13, 16, 1.5, 'stucco'),
                               (-22, 62, 13, 14, 2.0, 'brick2'), (9, 62, 13, 14, 3.2, 'stucco2'), (-38, 64, 14, 16, 8, 'stucco'), (25, 62, 14, 16, 9, 'brick'),
                               (-20, 82, 15, 14, 12, 'stucco2'), (-3, 84, 13, 14, 9, 'brick'), (12, 82, 14, 14, 13, 'stucco'), (32, 84, 15, 15, 10, 'brick2'), (-40, 86, 15, 15, 14, 'brick'),
                               (-46, 10, 14, 20, 9, 'brick'), (-46, 38, 14, 18, 11, 'stucco2'), (32, 8, 14, 18, 8, 'stucco'), (34, 36, 14, 18, 12, 'brick')]:
    c.building(x0, x0 + w, y0, y0 + d_, top, wl, faces='-y-x' if x0 > 0 else '-y+x', zbot=-14, zwin=max(-7, top - 9), pitch=(2.6, 3.3))
    if R.random() < 0.5:
        c.box('brick2', (2.2, 2.6, 2.0), (x0 + w * 0.5, y0 + d_ * 0.6, top + 1.0))
c.flush(0.12)
for x, y, z in ((-20, 24, 2.0), (21, 42, 1.5)):
    c.tank(x, y, z, 1.9, 1.3, 2.1)

dress(kit.disc('moon', 3.0, 0.05, (-33, 118, 34), '-y', 48), flat('moon', (1, 0.95, 0.85), emit=(1.0, 0.92, 0.76), emit_strength=2.2))

# ------------------------------------------------ light
so = lib.sun(strength=2.6, color=(0.50, 0.66, 1.0), angle_deg=1.2)
so.rotation_mode = 'QUATERNION'
so.rotation_quaternion = Vector(MOON).to_track_quat('-Z', 'Y')
w = bpy.data.worlds.new('world')
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.16, 0.24, 0.52, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55

# ------------------------------------------------ rail, cams, export
rail = [(0, 0, -1.4), (0, 6.6, -0.35), (0, 11.9, 0.75), (0, 16.5, 1.6), (0, 20.8, 1.7), (0, 26, 1.75), (0, 30.6, 1.7), (0, 37, 1.55), (0, 43.5, 1.55), (0, 50, 1.6), (0, WY, 1.85), (0, E0 + 0.15, 1.85), (0, 66, 1.7), (0, 68.6, 1.3), (0, 70.3, 0.98)]
bpy.context.view_layer.update()
pts, rlen = kit.rail_points(rail, 1.0)
cams = [('mews', (0, 0.6, -1.3), (0, 12, 0.6)), ('lanterns', (0.2, 16.2, 1.7), (0, 26, 1.7)), ('chimneys', (0, 22.4, 1.8), (0, 34, 1.7)), ('glass', (0.3, 33.2, 1.7), (0, 44, 1.6)),
        ('inside', (0, 38.2, 1.7), (0, 50, 1.6)), ('street', (-0.2, 52.4, 1.9), (0, 62, 1.7)), ('window', (0.2, 59.2, 1.9), (0, 70, 1.5)), ('kitchen', (0, 63.6, 1.8), (0, 71, 1.1))]
info = {
    'speed': 4.7, 'start': 0.3, 'checkpoints': [0.3, 16.0, 34.4, 51.4, 63.4], 'zone': 'nightroof', 'keyDir': T3(MOON),
    'stamps': [{'id': 'a', 'pos': T3((2.3, 26.0, 1.9))}, {'id': 'b', 'pos': T3((0.95, 46.4, 1.75))}, {'id': 'c', 'pos': T3((1.25, WY, 1.9))}],
    'shafts': [],
    'fog': {'color': '#26335c', 'density': 0.008}, 'palette': {'key': '#ffc27a', 'complement': '#3c56a8'},
    'grade': {'split': 0.2, 'contrast': 0.35, 'sat': 1.2, 'vig': 0.2, 'lift': 0.02},
    'dome': {'name': 'night', 'sunU': 0.5, 'sunYaw': -24, 'gain': 1.3, 'haze': '#3a4a7c', 'far': ['#2c3a66', '#222e55', '#1a2444'], 'lit': '#ffcf7a'},
    'outside': [[0, 36.5], [50.5, E0]], 'air': [{'s0': 15, 's1': 36.6, 'x': 2.9, 'top': 1.5}, {'s0': 50.6, 's1': 61.4, 'x': 2.4, 'top': 1.5, 'bottom': 0.85}, {'s0': 67.6, 's1': 74, 'x': 0.55, 'top': 0.6, 'bottom': 0.1}],
    'cams': [{'name': n, 'pos': T3(p), 'look': T3(k)} for n, p, k in cams],
}
if LAYOUT:
    lib.write_space('night', st.colliders, rail, info)
    sys.exit(0)
books = bm.build('vl_books')
lib.assign(books, lib.albedo_material('books', 0.65))
size, spp, k = (2048, 64, 0.5) if DRAFT else (3072, 128, 0.75)
path, scale, bake_s = lib.lightmap_bake(st.static, 'night', rail, size=size, samples=spp, near=4.0, dens_near=100 * k, dens_far=45 * k)
lib.vertex_bake([books], scale, samples=spp)
info.update({'lightmap': 'night_lm.png', 'lightmapScale': round(scale, 4), 'bakeSeconds': round(bake_s, 1), 'probes': kit.bake_probes(pts, samples=spp * 2), 'probeStep': rlen / (len(pts) - 1)})
lib.export_space('night', st.static + [books] + st.plain, st.colliders, rail, extra=info)
