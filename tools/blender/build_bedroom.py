"""Act 1. Mina's attic at dawn -> out of her window -> over the rooftops -> in at the far window.
blender -b -P tools/blender/build_bedroom.py -- [--draft|--layout]

Composition: a small warm room under a pitched roof, its window a cool bright frame; then the city opens: sun raking in
from the right, long shadows, washing, a chimney gate, aerials, a tiled ridge, a water tank, and one lit window ahead.
Axes: the rail runs +Y, Z up, attic floor at z = 0, the street 16 m below.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Matrix, Vector
import lib, kit
from city import City

DRAFT, LAYOUT = '--draft' in sys.argv, '--layout' in sys.argv
rng = random.Random(3)
lib.reset()
T3 = lib._to_three
st = kit.Stage()
add, dress, col, prop = st.add, st.dress, st.col, st.prop
if LAYOUT:
    prop = lambda *a, **k: None
c = City(st, 5)
flat = lib.flat_material

Y0, YW, HW, KZ, RZ = -1.8, 14.0, 2.5, 1.3, 3.75    # room back, window wall, half width, knee wall, ridge
SUN = (-0.80, 0.16, -0.42)
plaster = lib.ph_material('plastered_wall_03', tint=(0.80, 0.72, 0.66))
plaster2 = lib.ph_material('plastered_wall_03', tint=(0.92, 0.80, 0.66))
floor_m = lib.ph_material('wood_floor_worn', tint=(0.92, 0.76, 0.62))
oak = lib.ph_material('oak_wood_planks', tint=(0.62, 0.48, 0.36))
ceilb = lib.ph_material('oak_wood_planks', tint=(1.15, 0.98, 0.80))
white = flat('whitewood', (0.60, 0.57, 0.50), rough=0.5)
teal = flat('tealboard', (0.115, 0.215, 0.225), rough=0.6)
groove = flat('groove', (0.02, 0.035, 0.04), rough=0.9, metal=0.01)
seam = flat('seam', (0.055, 0.05, 0.06), rough=0.55, metal=0.2)
brass = flat('brass', (0.60, 0.42, 0.17), rough=0.3, metal=1.0)
iron = flat('iron', (0.05, 0.055, 0.05), rough=0.5, metal=0.6)
glow = flat('bulb', (1, 0.8, 0.5), emit=(1.0, 0.64, 0.30), emit_strength=5)
RL, YM = YW - Y0, (YW + Y0) / 2

# ------------------------------------------------ attic shell
add(lib.box('floor_attic', (2 * HW, RL, 0.1), (0, YM, -0.05), tile=1.7, bevel=0), floor_m, 1.3)
SL = math.hypot(HW, RZ - KZ)
SKY = [(3.4, 1.0, 1.25), (9.4, 1.0, 1.25)]          # roof windows in the right slope: y, width, length up the slope
for s in (-1, 1):
    X = Vector((-s * HW, 0, RZ - KZ)) / SL
    Z = X.cross(Vector((0, 1, 0)))
    out = -Z if s > 0 else Z
    M = Matrix((X, Vector((0, 1, 0)), Z)).transposed().to_4x4()
    M.translation = Vector((s * HW / 2, YM, (KZ + RZ) / 2)) + out * 0.08
    b = lib.box('slope', (SL + 0.1, RL, 0.16), (0, 0, 0), tile=2.0, bevel=0)
    if s > 0:
        kit.cut(b, [lib.box('cut', (ln, w, 1), (-0.1, y - YM, 0), bevel=0) for y, w, ln in SKY], 2.0)
    b.data.transform(M)
    add(b, ceilb, 1.1)
    if s > 0:
        fr = []
        for y, w, ln in SKY:
            fr += [((ln + 0.16, 0.08, 0.24), (-0.1, y - YM + q * (w / 2 + 0.03), 0)) for q in (-1, 1)] + [((0.08, w, 0.24), (-0.1 + q * (ln / 2 + 0.03), y - YM, 0)) for q in (-1, 1)]
            fr += [((ln, 0.035, 0.05), (-0.1, y - YM, 0))]
        f = lib.boxes('rooflight', fr, tile=1.0, bevel=0.008)
        f.data.transform(M)
        add(f, white, 0.8)
    sl = []                                          # ceiling boards: dark joints along the room, broken at the roof windows
    for i in range(1, 15):
        x = -SL / 2 + i * SL / 15
        cuts = [(y - YM - w / 2 - 0.08, y - YM + w / 2 + 0.08) for y, w, ln in SKY] if s > 0 and abs(x + 0.1) < SKY[0][2] / 2 + 0.1 else []
        a = -RL / 2
        for c0, c1 in cuts + [(RL / 2, 0)]:
            sl.append(((0.012, c0 - a, 0.004), (x, (a + c0) / 2, 0.081 * s)))
            a = c1
    sl = lib.boxes('ceiljoint', sl, bevel=0)
    sl.data.transform(M)
    dress(sl, flat('joint', (0.07, 0.03, 0.015), rough=0.95, metal=0.01))
    n = int(RL / 0.2)                                # knee wall: one painted face (one lightmap island) with groove strips
    add(lib.box('boards', (0.03, RL, KZ), (s * (HW - 0.015), YM, KZ / 2), bevel=0), teal, 1.2)
    dress(lib.boxes('grooves', [((0.004, 0.014, KZ - 0.2), (s * (HW - 0.031), Y0 + i * RL / n, KZ / 2 + 0.05)) for i in range(1, n)], bevel=0), groove)
    add(lib.boxes('kneerail', [((0.12, RL, 0.06), (s * (HW - 0.05), YM, KZ)), ((0.05, RL, 0.14), (s * (HW - 0.045), YM, 0.07))], tile=1, bevel=0.01), white, 2.4)
beams = [((0.16, RL, 0.24), (0, YM, RZ - 0.1))]
for y in (1.2, 4.4, 7.6, 10.8):
    beams += [((2.0, 0.13, 0.2), (0, y, 2.98))]
add(lib.boxes('beams', beams, tile=1.2, bevel=0.018), oak, 1.6)
WW, WZ0, WZ1 = 1.5, 1.0, 2.75
wall = lib.box('wall_gable', (2 * HW + 0.3, 0.3, RZ + 0.3), (0, YW + 0.15, RZ / 2), tile=2.0, bevel=0)
kit.cut(wall, [lib.box('cut', (WW, 1, WZ1 - WZ0), (0, YW, (WZ0 + WZ1) / 2), bevel=0)], 2.0)
add(wall, plaster2, 1.2)
add(lib.box('wall_back', (2 * HW, 0.1, RZ), (0, Y0 - 0.05, RZ / 2), bevel=0), plaster2, 0.3)
add(lib.boxes('wincase', [((0.13, 0.42, WZ1 - WZ0 + 0.2), (s * (WW / 2 + 0.055), YW + 0.15, (WZ0 + WZ1) / 2)) for s in (-1, 1)]
              + [((WW + 0.3, 0.44, 0.15), (0, YW + 0.15, WZ1 + 0.065)), ((WW + 0.44, 0.6, 0.07), (0, YW + 0.1, WZ0 - 0.035))], tile=1, bevel=0.014), white, 1.2)
for s in (-1, 1):                                    # the two casements stand open, outwards
    lw, lh = WW / 2 - 0.03, WZ1 - WZ0 - 0.08
    p = [((0.05, 0.045, lh), (q * (lw / 2 - 0.025), 0, 0)) for q in (-1, 1)] + [((lw, 0.045, 0.06), (0, 0, z)) for z in (-lh / 2 + 0.03, lh / 2 - 0.03)] + [((lw, 0.03, 0.03), (0, 0, z)) for z in (-lh / 6, lh / 6)]
    leaf = lib.boxes('leaf', p, bevel=0.005)
    leaf.data.transform(Matrix.Translation((s * (WW / 2 + 0.06), YW + 0.34 + lw / 2, WZ0 + lh / 2 + 0.04)) @ Matrix.Rotation(math.pi / 2 - s * 0.16, 4, 'Z'))
    add(leaf, white, 1.1)
    col(f'casement{s}', (0.16, lw, lh), (s * (WW / 2 + 0.07), YW + 0.34 + lw / 2, WZ0 + lh / 2))
    cur = kit.sheet_mesh('curtain', [(-2.0 * k / 8, -0.27 + 0.02 * k, 0.27 - 0.02 * k if k < 5 else 0.17 + 0.01 * k) for k in range(9)], cols=16, fold=0.05, waves=4.2, seed=9 + s)
    cur.data.flip_normals()                          # seen from the room
    cur.location = (s * 1.08, YW - 0.12, 2.98)
    add(cur, flat('curtain', (0.66, 0.34, 0.17), rough=0.95), 1.3)
dress(lib.box('rod', (2.9, 0.025, 0.025), (0, YW - 0.12, 3.0), bevel=0.006), brass)

# ------------------------------------------------ furniture (left = bed, right = shelf and chair: the middle is air)
DZ = 0.74
add(lib.boxes('desk', [((1.5, 3.3, 0.05), (0, 0.55, DZ - 0.025)), ((1.38, 3.1, 0.1), (0, 0.55, DZ - 0.1))] + [((0.08, 0.08, DZ), (sx * 0.66, y, DZ / 2)) for sx in (-1, 1) for y in (-0.9, 2.1)], tile=1.0, bevel=0.012), oak, 1.6)
col('desk', (1.5, 3.3, 0.12), (0, 0.55, DZ - 0.06))
bm = kit.BookMesh()
PAL = [(0.40, 0.09, 0.07), (0.10, 0.22, 0.24), (0.50, 0.33, 0.12), (0.12, 0.16, 0.30), (0.52, 0.45, 0.33), (0.33, 0.18, 0.11), (0.14, 0.24, 0.13), (0.45, 0.22, 0.20)]


def pile(x, y, z, n, seed, w=(0.2, 0.3)):
    r = random.Random(seed)
    for _ in range(n):
        t = r.uniform(0.025, 0.05)
        bm.tome((r.uniform(*w), r.uniform(0.15, 0.2), t), (x, y, z + t / 2), r.uniform(-0.3, 0.3), r.choice(PAL), r.randrange(12))
        z += t + 0.001


pile(0.5, 1.75, DZ, 5, 1)
pile(-2.0, 7.2, 0, 7, 2, (0.24, 0.34))
pile(1.75, 7.3, 0, 4, 4)
prop('alarm_clock_01', (0.52, 1.74, DZ + 0.27), math.radians(70), 0.3)
prop('desk_lamp_arm_01', (-0.58, 1.95, DZ + 0.09), math.radians(150), 0.15)
add(lib.boxes('papers', [((0.21, 0.297, 0.003), (x, y, DZ + 0.004 + 0.005 * i), a) for i, (x, y, a) in enumerate(((0.05, 1.2, 0.2), (0.12, 1.3, -0.15), (-0.1, 1.6, 0.9), (0.1, 0.75, 0.05)))], bevel=0), flat('paper', (0.72, 0.68, 0.58), rough=0.95), 2)
RUG = [(0.42, 0.10, 0.07), (0.60, 0.47, 0.30), (0.16, 0.25, 0.28), (0.60, 0.47, 0.30), (0.52, 0.26, 0.10), (0.60, 0.47, 0.30)]
for k in range(6):                                   # a rag rug: woven stripes across the line of flight
    add(lib.boxes('rug', [((1.7, 0.168, 0.014), (0.05, 3.4 + 0.17 * i, 0.007)) for i in range(48) if i % 6 == k], bevel=0), flat(f'rug{k}', RUG[k], rough=0.97), 0.8)
# bed along the left wall
add(lib.boxes('bedframe', [((1.05, 2.1, 0.12), (-1.92, 5.1, 0.3)), ((1.08, 0.07, 0.95), (-1.92, 6.18, 0.48)), ((1.08, 0.07, 0.6), (-1.92, 4.02, 0.3))], tile=1.0, bevel=0.02), oak, 0.9)
mt = lib.box('mattress', (0.98, 1.98, 0.2), (-1.92, 5.1, 0.46), bevel=0.06)
add(mt, flat('linen', (0.62, 0.58, 0.52), rough=0.95), 0.9)
qn, qv, qf = 18, [], []
for j in range(qn + 1):
    for i in range(13):
        u, v = i / 12, j / qn
        drop = max(0, (u - 0.78) / 0.22)
        qv.append((-2.42 + 1.12 * min(u, 0.9) + 0.03 * drop, 4.1 + 1.45 * v, 0.585 + 0.02 * math.sin(u * 14 + v * 5) + 0.018 * math.sin(v * 17 - u * 6) - 0.34 * drop ** 1.6))
qf = [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(qn) for i in range(12)]
PATCH = [(0.46, 0.14, 0.10), (0.56, 0.40, 0.18), (0.14, 0.25, 0.28), (0.60, 0.53, 0.42)]
for k, rgb in enumerate(PATCH):                      # patchwork: each colour is its own mesh over the shared vertices
    me = bpy.data.meshes.new('quilt')
    me.from_pydata(qv, [], [f for n, f in enumerate(qf) if ((n % 12) // 2 * 3 + (n // 12) // 3 * 5) % 4 == k])
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new('quilt', me)
    bpy.context.scene.collection.objects.link(o)
    lib.box_uv(o, 1)
    add(o, flat(f'patch{k}', rgb, rough=0.95), 1.0)
prop('throw_pillows_01', (-1.95, 5.85, 0.82), 0.3, 0.4)
# low shelf under the right slope
add(lib.boxes('lowshelf', [((0.3, 2.6, 0.03), (HW - 0.2, 5.3, z)) for z in (0.12, 0.52, 0.92)] + [((0.3, 0.035, 0.86), (HW - 0.2, y, 0.5)) for y in (4.0, 5.3, 6.6)], bevel=0.006), white, 0.9)
for z in (0.135, 0.535):
    for y0, y1 in ((4.03, 5.27), (5.33, 6.57)):
        y = y0
        while y < y1 - 0.06:
            if rng.random() < 0.07:
                y += rng.uniform(0.08, 0.2)
                continue
            t = rng.uniform(0.02, 0.05)
            bm.shelved(HW - 0.35 + rng.uniform(0.01, 0.04), -1, y, z, t, rng.uniform(0.22, 0.34), 0.17, rng.choice(PAL), rng.randrange(12))
            y += t + 0.0015
prop('vintage_radio_transceiver', (HW - 0.3, 4.6, 1.04), math.radians(-90), 0.06)
prop('rubber_duck_toy', (HW - 0.25, 5.4, 0.935), math.radians(-60), 0.5, 0.7)
prop('standing_picture_frame_01', (HW - 0.25, 6.1, 0.935), math.radians(-70))
prop('Rockingchair_01', (1.62, 11.7, -0.1), math.radians(205), 0.3)
prop('Ukulele_01', (-2.18, 9.6, 0.02), math.radians(80), 0.3, 1.3)
# the hanging ship: the first thing to fly under, over or round
SY, SZ = 7.6, 1.78
prop('dutch_ship_medium', (0, SY, SZ + 0.07), math.radians(68), 0.14, 0.036, weight=1.1)
col('ship_hull', (0.34, 0.74, 0.2), (0, SY, SZ + 0.1))
col('ship_sails', (0.3, 0.66, 0.5), (0, SY, SZ + 0.5))
dress(lib.boxes('strings', [((0.006, 0.006, 2.98 - SZ - 0.5), (0, SY + d, (2.98 + SZ + 0.5) / 2)) for d in (-0.16, 0.16)], bevel=0), iron)
# second beat: an old trunk piled with books on the left, a paper lantern hung low on the right, the window between them
TX, TY = -1.02, 11.0
add(lib.boxes('trunk', [((1.0, 0.6, 0.62), (TX, TY, 0.33)), ((1.04, 0.64, 0.1), (TX, TY, 0.69))], tile=0.9, bevel=0.02), oak, 1.4)
add(lib.boxes('trunkstrap', [((0.07, 0.66, 0.76), (TX + q * 0.33, TY, 0.37)) for q in (-1, 1)] + [((0.16, 0.03, 0.14), (TX, TY - 0.325, 0.6))], tile=1, bevel=0.008), flat('strap', (0.20, 0.085, 0.04), rough=0.6), 1.2)
pile(TX - 0.05, TY, 0.74, 17, 12, (0.5, 0.66))
col('trunk', (1.0, 0.6, 0.74), (TX, TY, 0.37))
col('trunk_books', (0.6, 0.3, 0.68), (TX - 0.05, TY, 1.08))
LX, LZ = 0.92, 2.02
lantern_p = flat('lantern', (1, 0.82, 0.56), emit=(1.0, 0.62, 0.30), emit_strength=5)
for o in kit.paper_lantern(0.3, (LX, TY, LZ), lantern_p, flat('bamboo', (0.36, 0.21, 0.09), rough=0.7)):
    st.plain.append(o)
dress(lib.box('lcord', (0.008, 0.008, 0.9), (LX, TY, LZ + 0.72), bevel=0), iron)
lib.point((LX, TY, LZ - 0.45), power=70, color=(1.0, 0.66, 0.36), radius=0.25)
col('lantern', (0.52, 0.52, 0.52), (LX, TY, LZ))
# fairy lights swagged from beam to beam, pinned stamps, a pendant over the desk
bulbs, wire = [], []
ys = (1.2, 4.4, 7.6, 10.8, 13.9)
for s in (-1, 1):
    for a, b in zip(ys, ys[1:]):
        for k in range(8):
            t = (k + 0.5) / 8
            y, z = a + (b - a) * t, 2.86 - 0.34 * 4 * t * (1 - t) * 0.5
            x = s * 0.98
            bulbs.append(((0.026, 0.026, 0.038), (x, y, z - 0.03)))
            wire.append(((0.006, (b - a) / 8 + 0.01, 0.006), (x, y, z)))
dress(lib.boxes('fairy', bulbs, bevel=0.008), glow)
dress(lib.boxes('fairywire', wire, bevel=0), iron)
for s in (-1, 1):
    for y in (2.8, 6.0, 9.2, 12.3):
        lib.point((s * 0.9, y, 2.6), power=34, color=(1.0, 0.66, 0.36), radius=0.25)
for i, (x, z, w, h) in enumerate(((-1.78, 1.75, 0.42, 0.55), (1.8, 1.7, 0.5, 0.38), (-1.65, 1.05, 0.3, 0.22), (1.75, 1.15, 0.3, 0.4))):
    kit.stamp_picture(add, w, h, (x, YW - 0.005, z), '-y', white, 70 + i, f'p{i}')
lib.spot((-0.42, 1.75, DZ + 0.55), power=170, color=(1.0, 0.70, 0.40), cone_deg=130, blend=0.9, radius=0.06, rot=(0.25, 0.25, 0))
lib.point((0, -0.9, 2.2), power=45, color=(1.0, 0.72, 0.46), radius=0.3)
st.area((0, YW + 0.45, 1.9), (0, -1, -0.15), WW, WZ1 - WZ0, 900, (0.72, 0.84, 1.0))
st.area((0.4, 7, 0.05), (0, 0, 1), 3, 11, 420, (1.0, 0.80, 0.64))
st.area((-0.4, 6, 2.9), (0, 0, -1), 2, 12, 130, (0.80, 0.86, 1.0))

# ------------------------------------------------ outside: Mina's own lower roof, then house after house
def near_roof(x0, x1, y0, y1, z, wall, mat='gravel', par=0.42):
    c.building(x0, x1, y0, y1, z, wall, faces='-y+x-x+y', fine=False, roof=mat, parapet=par, zwin=-7)


c.quad('asphalt', [(-60, -10, -16), (60, -10, -16), (60, 140, -16), (-60, 140, -16)], 4)
c.flush(0.12)
near_roof(-5.5, 5.5, 14.35, 25.0, 0.3, 'brick')
near_roof(-5.5, 5.5, 30.5, 45.0, 0.1, 'brick2')
c.building(-6.5, 6.5, 45.05, 55.5, 0.0, 'stucco', faces='-y+x-x+y', roof=None, parapet=0, zwin=-7)
c.gable_roof(-6.7, 6.7, 45.0, 55.8, 0.0, 2.15, 'tiles', 'x')
near_roof(-6, 6, 60.0, 73.0, 0.6, 'brick')
c.flush(1.0, 0.0)
col('floor_a', (11, 10.7, 0.3), (0, 19.7, 0.15))
col('floor_b', (11, 14.5, 0.3), (0, 37.75, -0.05))
col('floor_d', (12, 13, 0.3), (0, 66.5, 0.45))
for nm, y, z in (('a0', 25, 0.3), ('b0', 30.6, 0.1), ('b1', 44.9, 0.1), ('d0', 60.1, 0.6), ('d1', 72.9, 0.6)):
    col('parapet_' + nm, (11, 0.32, 0.55), (0, y, z + 0.25))
an = math.atan2(2.15, 5.4)
for k, s in enumerate((1, -1)):
    col(f'floor_slope{k}', (13.4, math.hypot(5.4, 2.15), 0.2), (0, 50.4 - s * 2.7, 1.075 - 0.1), rot=(s * an, 0, 0))
c.box('clay', (13.4, 0.26, 0.14), (0, 50.4, 2.2))

# 1. washing: under the sheets, or thread the gap
WL = [('sheet', -1.75, 1.35, 1.15, ((0.70, 0.64, 0.55), (0.55, 0.13, 0.09))), ('shirt', -0.62, 0.62, 0.72, (0.50, 0.13, 0.09)), ('sheet', 0.42, 1.0, 1.05, (0.18, 0.33, 0.42)), ('socks', 1.15, 0.12, 0.34, (0.60, 0.40, 0.12)), ('socks', 1.36, 0.12, 0.34, (0.60, 0.40, 0.12)), ('sheet', 2.35, 1.1, 1.25, ((0.66, 0.50, 0.24), (0.68, 0.62, 0.52)))]
c.washing('wash', -2.9, 3.1, 20.6, 2.75, WL, z_floor=0.3)
# 2. the chimney gate, set off to the left
c.chimney(-2.15, 35.2, 0.1, 2.55, 1.5, 0.75, 3, 'brick', 'chim_l')
c.chimney(0.95, 35.2, 0.1, 2.75, 1.7, 0.75, 4, 'brick2', 'chim_r')
c.chimney(3.3, 35.2, 0.1, 2.35, 1.15, 0.75, 2, 'brick', 'chim_s')     # the narrow way: a stamp in the slot
# 3. aerials
for i, (x, y, h, w) in enumerate(((-1.55, 41.6, 2.5, 1.0), (0.05, 42.2, 2.95, 1.05), (1.6, 41.7, 2.3, 1.0))):
    c.aerial(x, y, 0.1, h, 5, w, col=f'aerial{i}')
# 4. over the tiled ridge, between a chimney and the cat
c.chimney(-2.3, 50.4, 1.55, 2.3, 1.1, 0.7, 2, 'brick2', 'chim_ridge')
c.cat(1.75, 50.35, 2.27, 0.5)
col('cat', (0.24, 0.24, 0.45), (1.75, 50.35, 2.5))
# 5. the water tank: under it (stamp), or round either side
c.tank(0, 66.2, 0.6, 2.15, 1.25, 2.1, 'tank')
c.chimney(2.95, 64.6, 0.6, 1.7, 0.9, 0.7, 2, 'brick2', 'chim_t')
for x, y in ((-3.6, 47.6), (-0.9, 47.0), (3.3, 47.9), (4.7, 47.2)):     # rooflights and a lead valley break up the slope
    zc = (y - 45.0) / 5.4 * 2.15
    c.b.setdefault('lead', []).append(((1.05, 1.35, 0.12), (x, y, zc + 0.05), 0, None, an))
    g = lib.boxes('rooflight2', [((0.86, 1.16, 0.02), (x, y - 0.045, zc + 0.115), 0, None, an)], bevel=0)
    dress(g, c.glass)
c.b.setdefault('lead', []).append(((0.3, 5.7, 0.03), (-5.0, 47.7, 1.1), 0, None, an))
# roof furniture outside the corridor
for x, y, z, h in ((-4.2, 18.0, 0.3, 0.8), (4.3, 17.2, 0.3, 0.6), (3.9, 33.0, 0.1, 0.9), (-4.4, 38.6, 0.1, 0.7), (-3.6, 39.2, 0.1, 0.5), (3.7, 39.5, 0.1, 0.8), (-4.0, 62.6, 0.6, 0.8), (4.4, 69.8, 0.6, 0.7), (-3.2, 70.6, 0.6, 0.5)):
    c.vent(x, y, z, h)
for x, y, z, w, d, h in ((4.3, 22.6, 0.3, 1.5, 1.6, 1.9), (-4.3, 33.6, 0.1, 1.5, 2.0, 2.0), (-4.5, 68.2, 0.6, 1.7, 2.2, 2.1)):   # stair heads
    c.box('brick2', (w, d, h), (x, y, z + h / 2))
    c.box('stone', (w + 0.2, d + 0.2, 0.1), (x, y, z + h + 0.05))
    c.box('frame2', (0.75, 0.06, 1.55), (x, y - d / 2 - 0.02, z + 0.8))
c.flush(0.8, 0.012)
prop('exterior_aircon_unit', (3.9, 36.4, 0.45), math.radians(-90), 0.16, 1.1)
prop('exterior_aircon_unit', (-4.3, 64.6, 0.95), math.radians(90), 0.16, 1.1)
prop('planter_box_01', (-1.75, 14.95, 0.3), 0, 0.35)
prop('planter_box_01', (1.9, 14.95, 0.3), 0, 0.35)
pots = [(-3.0, 15.2), (-2.6, 15.6), (3.0, 15.3)]
for x, y in pots:
    prop('planter_pot_clay', (x, y, 0.3), 0, 0.5, 1.3)
leaf_v, lf = [], kit.Quads(1)                       # geraniums: tufts of leaf quads, a few red heads
red = kit.Quads(1)
for x, y, z, n, sp in [(-1.75, 14.95, 0.72, 46, 0.4), (1.9, 14.95, 0.72, 46, 0.4)] + [(x, y, 0.6, 20, 0.12) for x, y in pots]:
    for k in range(n):
        p = Vector((x + rng.uniform(-sp, sp), y + rng.uniform(-0.14, 0.14), z + rng.uniform(-0.06, 0.2)))
        a, t = rng.uniform(0, 6.28), rng.uniform(0.2, 1.1)
        u, v = Vector((math.cos(a), math.sin(a), 0)) * 0.05, Vector((-math.sin(a) * math.cos(t), math.cos(a) * math.cos(t), math.sin(t))) * 0.055
        (red if k % 7 == 0 else lf).face([p - u - v, p + u - v, p + u + v, p - u + v])
add(lf.build('leaves'), flat('leafgreen', (0.10, 0.20, 0.07), rough=0.8), 0.9)
add(red.build('blooms'), flat('bloom', (0.62, 0.07, 0.05), rough=0.8), 0.9)
for x, y, z, a in ((-1.5, 25.0, 0.81, 0.4), (-1.15, 25.0, 0.81, -0.6), (2.6, 25.0, 0.81, 2.0), (2.7, 30.62, 0.61, 1.2), (-3.0, 60.1, 1.11, 0.2), (-2.6, 60.1, 1.11, -0.5), (1.75, 60.1, 1.11, 0.9), (3.1, 50.4, 2.27, 2.2)):
    c.bird(x, y, z, a)

for i, (x, y, z, rx, ry) in enumerate(((1.5, 17.4, 0.3, 0.95, 0.6), (-1.2, 23.2, 0.3, 1.2, 0.5), (-0.5, 33.0, 0.1, 0.9, 0.55), (0.8, 38.3, 0.1, 1.5, 0.7), (-2.2, 42.8, 0.1, 0.8, 0.5), (1.3, 62.6, 0.6, 1.1, 0.6), (-1.5, 69.6, 0.6, 1.4, 0.6))):
    c.puddle(x, y, z, rx, ry, i)
for z, y0, y1 in ((0.3, 14.6, 24.7), (0.1, 30.9, 44.7), (0.6, 60.3, 72.7)):   # felt seams and a pipe run
    dress(lib.boxes('seams', [((0.09, y1 - y0, 0.012), (x, (y0 + y1) / 2, z + 0.004)) for x in (-3.3, -1.1, 1.1, 3.3)], bevel=0), seam)
    c.b.setdefault('lead', [])
    c.b['lead'] += [((0.09, y1 - y0, 0.09), (4.9, (y0 + y1) / 2, z + 0.14))]
c.flush(0.5)

# ------------------------------------------------ the city around: taller on the left (shade side), low on the right (the sun comes from there)
R = random.Random(21)
for side in (-1, 1):
    y = 4.0
    while y < 74:
        d = R.uniform(8, 13)
        top = R.uniform(1.5, 6.5) if side < 0 else R.uniform(-6.0, -2.6)
        x0, x1 = (-7.4 - R.uniform(8, 11), -7.4) if side < 0 else (7.6, 7.6 + R.uniform(8, 11))
        wall, pitched = R.choice(('brick', 'brick2', 'stucco', 'stucco2')), R.random() < 0.35
        c.building(x0, x1, y, y + d, top, wall, faces='-y+x' if side < 0 else '-y-x', roof=None if pitched else 'gravel', parapet=0 if pitched else 0.45, zwin=-8)
        if pitched:
            c.gable_roof(x0 - 0.2, x1 + 0.2, y - 0.2, y + d + 0.2, top, top + 2.3, R.choice(('tiles', 'slate')), R.choice('xy'))
        else:
            c.box('brick2', (2.2, 2.6, 2.0), ((x0 + x1) / 2, y + d * 0.6, top + 1.0))
        cx = (x0 + x1) / 2
        for k in range(R.randint(1, 3)):
            hx, hh = R.uniform(x0 + 1, x1 - 1), R.uniform(1.4, 2.6)
            c.box('brick2', (1.1, 0.7, hh + 0.8), (hx, y + 1.2 + k * 2.1, top + (hh + 0.8) / 2 + (0.6 if pitched else 0)))
            c.box('clay', (0.8, 0.22, 0.35), (hx, y + 1.2 + k * 2.1, top + hh + 0.95 + (0.6 if pitched else 0)))
        if R.random() < 0.5:
            c.ir += [((0.05, 0.05, 2.6), (cx + 1, y + 2, top + 1.3)), ((1.1, 0.04, 0.04), (cx + 1, y + 2, top + 2.5)), ((0.8, 0.04, 0.04), (cx + 1, y + 2, top + 2.2))]
        y += d + (R.uniform(2.5, 4) if R.random() < 0.4 else 0.05)
    c.flush(0.3)
for x0, y0, w, d, top in [(-34, 8, 13, 16, 3), (-36, 30, 14, 15, 7.5), (-34, 52, 13, 18, 5), (21, 6, 14, 17, -2.5), (22, 30, 15, 14, 0.5), (21, 50, 13, 17, -1), (-27, 80, 18, 14, 8.5), (9.5, 79, 13, 14, 3.5), (26, 82, 14, 16, 6), (-45, 100, 20, 14, 15), (-20, 104, 14, 14, 17), (2, 102, 16, 14, 13), (24, 108, 16, 14, 11), (44, 90, 14, 14, 4)]:
    c.building(x0, x0 + w, y0, y0 + d, top, R.choice(('brick', 'stucco', 'stucco2', 'brick2')), faces='-y+x-x', pitch=(2.6, 3.4), zwin=-5)
c.flush(0.14)
if not LAYOUT:
    c.tank(-12, 36, 6.0, 1.8, 1.4, 2.4)
    c.tank(14, 84, 3.9, 1.8, 1.4, 2.4)

# ------------------------------------------------ the far house and its open window
EY, EW, EZ0, EZ1 = 78.5, 1.6, 1.55, 3.45
ew = lib.box('wall_end', (15, 0.35, 24.5), (0, EY + 0.18, -3.75), tile=1.9, bevel=0)
kit.cut(ew, [lib.box('cut', (EW, 1, EZ1 - EZ0), (0, EY, (EZ0 + EZ1) / 2), bevel=0)], 1.9)
add(ew, c.m['stucco'], 0.9)
add(lib.boxes('endcase', [((0.18, 0.5, EZ1 - EZ0 + 0.25), (s * (EW / 2 + 0.08), EY + 0.1, (EZ0 + EZ1) / 2)) for s in (-1, 1)] + [((EW + 0.5, 0.56, 0.2), (0, EY + 0.1, EZ1 + 0.09)), ((EW + 0.6, 0.7, 0.1), (0, EY + 0.05, EZ0 - 0.05)), ((EW + 0.8, 0.5, 0.12), (0, EY + 0.02, EZ1 + 0.28))], tile=1, bevel=0.016), white, 1.3)
for s in (-1, 1):                                    # shutters folded back
    add(lib.boxes('shutter', [((0.72, 0.05, EZ1 - EZ0), (s * (EW / 2 + 0.55), EY - 0.05, (EZ0 + EZ1) / 2))], bevel=0.005), teal, 1.6)
    dress(lib.boxes('louvre', [((0.54, 0.006, 0.018), (s * (EW / 2 + 0.55), EY - 0.077, EZ0 + 0.18 + 0.11 * k)) for k in range(15)], bevel=0), groove)
for k in range(9):                                   # a striped awning: the one house that is awake, seen from three roofs away
    q = kit.Quads(1)
    x0, x1, ya, yb = -1.53 + 0.34 * k, -1.19 + 0.34 * k, EY - 0.95, EY
    q.face([(x0, ya, 3.78), (x1, ya, 3.78), (x1, yb, 4.35), (x0, yb, 4.35)])
    q.face([(x0, ya, 3.56), (x1, ya, 3.56), (x1, ya, 3.78), (x0, ya, 3.78)])
    add(q.build('awning'), flat('awn1' if k % 2 else 'awn0', (0.70, 0.64, 0.52) if k % 2 else (0.55, 0.11, 0.06), rough=0.9), 1.2)
col('awning', (3.06, 0.95, 0.5), (0, EY - 0.47, 3.95))
for s in (-1, 1):
    lib.point((s * 1.25, EY - 0.45, 3.35), power=110, color=(1.0, 0.60, 0.28), radius=0.1)
c.box('stone', (15.2, 0.5, 0.3), (0, EY - 0.05, 6.6))
c.box('stone', (15.1, 0.24, 0.2), (0, EY - 0.05, 0.55))
c.box('stone', (15.3, 0.7, 0.2), (0, EY - 0.1, 8.5))
for x in (-5.9, -3.7, 3.7, 5.9):
    for z in (1.6, 4.5, -1.9, -5.2):
        c.window(x, EY, z, 1.05, 1.6, '-y', True, 'frame')
for x in (-1.3, 1.3):
    for z in (4.5, -1.9, -5.2):
        c.window(x, EY, z, 1.05, 1.6, '-y', True, 'frame')
c.quad('gravel', [(-7.5, EY, 8.45), (7.5, EY, 8.45), (7.5, EY + 12, 8.45), (-7.5, EY + 12, 8.45)])
c.flush(1.1, 0.01)
q, rx, ry0, ry1, rz0, rz1 = kit.Quads(2), 2.1, EY + 0.34, EY + 4.6, 0.9, 4.0
q.face([(-rx, ry1, rz0), (rx, ry1, rz0), (rx, ry1, rz1), (-rx, ry1, rz1)])
q.face([(-rx, ry0, rz0), (-rx, ry1, rz0), (-rx, ry1, rz1), (-rx, ry0, rz1)])
q.face([(rx, ry1, rz0), (rx, ry0, rz0), (rx, ry0, rz1), (rx, ry1, rz1)])
q.face([(-rx, ry1, rz1), (rx, ry1, rz1), (rx, ry0, rz1), (-rx, ry0, rz1)])
add(q.build('endroom'), lib.ph_material('plastered_wall_03', tint=(0.95, 0.62, 0.36)), 2.6)
q = kit.Quads(1.7)
q.face([(-rx, ry0, rz0), (rx, ry0, rz0), (rx, ry1, rz0), (-rx, ry1, rz0)])
add(q.build('floor_end'), floor_m, 2.2)
kit.stamp_picture(add, 0.5, 0.62, (-0.75, ry1 - 0.01, 2.75), '-y', white, 90, 'end')
dress(kit.lathe('endshade', [(0.06, 0.2), (0.24, 0.0), (0.235, 0.0), (0.05, 0.2)], (0.75, EY + 2.6, 3.1), 20), brass)
dress(kit.lathe('endbulb', [(0, -0.06), (0.06, -0.02), (0.06, 0.03), (0, 0.08)], (0.75, EY + 2.6, 3.08), 12), glow)
# the payoff is somebody's kitchen: a table laid for tea, a plant, a dado, books on a shelf
add(lib.boxes('enddado', [((2 * rx, 0.03, 1.0), (0, ry1 - 0.016, rz0 + 0.5)), ((2 * rx, 0.07, 0.06), (0, ry1 - 0.035, rz0 + 1.02))]
              + [((0.03, ry1 - ry0, 1.0), (s * (rx - 0.016), (ry0 + ry1) / 2, rz0 + 0.5)) for s in (-1, 1)] + [((0.07, ry1 - ry0, 0.06), (s * (rx - 0.035), (ry0 + ry1) / 2, rz0 + 1.02)) for s in (-1, 1)], bevel=0), teal, 2.2)
dress(lib.boxes('endgroove', [((0.014, 0.004, 0.96), (-rx + 0.2 * k, ry1 - 0.033, rz0 + 0.5)) for k in range(1, 21)], bevel=0), groove)
prop('round_wooden_table_01', (-0.35, EY + 3.5, rz0), 0.3, 0.4, weight=1.6)
prop('painted_wooden_chair_01', (0.75, EY + 3.5, rz0), math.radians(95), 0.3, weight=1.2)
prop('pachira_aquatica_01', (1.6, EY + 4.0, rz0), 0.5, 0.25, weight=1.0)
add(lib.boxes('endshelf', [((1.5, 0.2, 0.035), (0.75, ry1 - 0.1, 2.55))], bevel=0.006), oak, 2.0)
x = 0.06
while x < 1.3:
    t = rng.uniform(0.03, 0.055)
    bm.tome((t, 0.15, rng.uniform(0.2, 0.3)), (x + t / 2, ry1 - 0.1, 2.57 + 0.13), 0, rng.choice(PAL), kit.PLAIN)
    x += t + 0.004
lib.point((0.75, EY + 2.5, 3.55), power=260, color=(1.0, 0.66, 0.36), radius=0.2)
lib.point((0.75, EY + 2.5, 2.9), power=1100, color=(1.0, 0.64, 0.32), radius=0.12)
for s in (-1, 1):
    cur = kit.sheet_mesh('curtain2', [(-2.0 * k / 8, -0.2, 0.2) for k in range(9)], cols=12, fold=0.05, waves=4, seed=19 + s)
    cur.location = (s * 0.98, EY + 0.5, 3.6)
    add(cur, flat('curtain2', (0.60, 0.50, 0.34), rough=0.95), 0.8)

# ------------------------------------------------ light
so = lib.sun(strength=19.0, color=(1.0, 0.72, 0.47), angle_deg=1.5)
so.rotation_mode = 'QUATERNION'
so.rotation_quaternion = Vector(SUN).to_track_quat('-Z', 'Y')
w = bpy.data.worlds.new('world')
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.64, 0.70, 0.98, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.35

# ------------------------------------------------ rail, bounds, export
rail = [(0, 0, 1.3), (0, 7.5, 1.45), (0, 14, 1.85), (0, 20.5, 1.7), (-0.2, 28, 1.9), (-0.6, 35.2, 1.75), (-0.2, 42, 1.75), (0, 46, 2.3), (0, 50.4, 3.15), (0, 55.5, 2.8), (0, 60, 2.2), (0, 66.2, 1.95), (0, 72, 2.1), (0, EY, 2.5), (0, EY + 2.2, 2.5)]
col('floor', (2 * HW, RL, 0.2), (0, YM, -0.1))
col('ceil_attic', (2 * HW, RL, 0.2), (0, YM, 3.0))
for s in (-1, 1):
    col(f'wall_attic{s}', (0.3, RL, 2), (s * (HW + 0.1), YM, 0.8))
    col(f'wall_slope{s}', (0.16, RL, SL), (s * (HW / 2 + 0.06), YM, (KZ + RZ) / 2 + 0.06), rot=(0, -s * math.atan2(HW, RZ - KZ), 0))
    col(f'jamb{s}', (2, 0.4, 4), (s * (WW / 2 + 1.0), YW + 0.15, 2))
    col(f'endjamb{s}', (6, 0.45, 20), (s * (EW / 2 + 3.0), EY + 0.1, 0))
    col(f'endroom{s}', (0.2, 4, 3), (s * (rx + 0.1), EY + 2.4, 2.5))
col('sill', (2, 0.5, 1), (0, YW + 0.12, WZ0 - 0.5))
col('lintel', (2, 0.4, 2), (0, YW + 0.15, WZ1 + 1.0))
col('endsill', (2, 0.6, 12), (0, EY + 0.05, EZ0 - 6.0))
col('endhead', (2, 0.5, 4), (0, EY + 0.1, EZ1 + 2.0))
bpy.context.view_layer.update()
pts, rlen = kit.rail_points(rail, 1.0)
cams = [('desk', (0, 0.3, 1.33), (0, 8, 1.5)), ('window', (0, 9.6, 1.6), (0, 20, 1.9)), ('wash', (0, 15.4, 1.9), (0, 30, 1.7)), ('gate', (-0.1, 28.6, 1.95), (-0.5, 40, 1.8)),
        ('ridge', (0, 43.4, 2.0), (0, 54, 2.9)), ('tank', (0.3, 57.5, 2.6), (0, 72, 2.1)), ('end', (0, 69.5, 2.1), (0, EY, 2.6)), ('bed', (0.3, 2.2, 1.6), (-2.0, 8, 0.9))]
info = {
    'speed': 5.0, 'start': 0.3, 'checkpoints': [0.3, 15.6, 44.6, 60.8], 'zone': 'rooftop', 'keyDir': T3(SUN),
    'stamps': [{'id': 'a', 'pos': T3((2.27, 35.2, 1.75))}, {'id': 'b', 'pos': T3((1.25, 51.2, 3.05))}, {'id': 'c', 'pos': T3((0, 66.2, 2.1))}],
    'shafts': [{'c': T3((1.35, y, 2.6)), 'dir': T3(SUN), 'span': T3((0, w * 0.5, 0)), 'stack': T3((-0.3, 0, 0.3)), 'len': 4.2, 'n': 3, 'k': 0.8} for y, w, ln in SKY],
    'fog': {'color': '#e8c6b4', 'density': 0.0045}, 'palette': {'key': '#ffcf9a', 'complement': '#5a74b0'},
    'grade': {'split': 0.22, 'contrast': 0.66, 'sat': 1.38, 'vig': 0.16, 'lift': 0.0},
    'dome': {'name': 'dawn', 'sunU': 0.5996, 'sunYaw': 36, 'gain': 1.9, 'haze': '#f0c8a8', 'far': ['#c4a5ad', '#9c8aa6', '#776c94'], 'lit': '#ffe0a8'},
    'outside': [[14.4, EY]], 'air': [{'s0': 15, 's1': 76.5, 'x': 2.9, 'top': 1.9}],
    'cams': [{'name': n, 'pos': T3(p), 'look': T3(k)} for n, p, k in cams],
}
if LAYOUT:
    lib.write_space('bedroom', st.colliders, rail, info)
    sys.exit(0)
books = bm.build('vl_books')
lib.assign(books, lib.albedo_material('books', 0.65))
size, spp, k = (2048, 64, 0.5) if DRAFT else (3072, 96, 0.75)
path, scale, bake_s = lib.lightmap_bake(st.static, 'bedroom', rail, size=size, samples=spp, near=4.0, dens_near=100 * k, dens_far=45 * k)
lib.vertex_bake([books], scale, samples=spp)
info.update({'lightmap': 'bedroom_lm.png', 'lightmapScale': round(scale, 4), 'bakeSeconds': round(bake_s, 1), 'probes': kit.bake_probes(pts, samples=spp * 2), 'probeStep': rlen / (len(pts) - 1)})
lib.export_space('bedroom', st.static + [books] + st.plain, st.colliders, rail, extra=info)
