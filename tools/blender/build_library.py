"""Library (act 5). blender -b -P tools/blender/build_library.py -- [--draft]

Composition (D17, session 6 review): a tight book canyon -> the tall reading hall, sun slanting in from the right ->
a second canyon -> the window bay: an arched casement standing open on the evening city.
Key: amber lamps and low sun; complement: bottle green. Blender axes: the rail runs +Y, Z up.
"""
import os, sys, math, random, json
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Matrix, Vector
import lib, kit
from city import City

DRAFT = '--draft' in sys.argv
rng = random.Random(7)
lib.reset()
T3 = lib._to_three

A0, A1, B1, C1, L = -1.5, 24.0, 50.0, 66.0, 74.0   # canyon | hall | canyon | window bay
CW, CH = 2.06, 4.6       # canyon half width (shelf back), ceiling
HW, HH = 7.5, 8.6        # hall half width, ceiling
BW, BH = 4.2, 6.4        # bay half width, ceiling
SUN = (-0.66, -0.42, -0.62)   # travel direction: in through the hall's right-hand windows and the end window

plaster = lib.ph_material('plastered_wall_03', tint=(0.50, 0.56, 0.46))
floor_m = lib.ph_material('oak_wood_planks', tint=(0.60, 0.47, 0.36))
ceil_m = lib.ph_material('oak_wood_planks', tint=(0.44, 0.36, 0.29))
oak = lib.ph_material('oak_wood_planks', tint=(0.56, 0.44, 0.33))
brass = lib.flat_material('brass', (0.60, 0.42, 0.17), rough=0.3, metal=1.0)
iron = lib.flat_material('iron', (0.05, 0.055, 0.05), rough=0.5, metal=0.6)
opal = lib.flat_material('opal', (1, 0.85, 0.6), emit=(1.0, 0.70, 0.38), emit_strength=6)
glow = lib.flat_material('bulb', (1, 0.8, 0.5), emit=(1.0, 0.66, 0.32), emit_strength=6)
banker_g = lib.flat_material('banker', (0.02, 0.16, 0.07), rough=0.15, emit=(0.05, 0.42, 0.16), emit_strength=0.5)
brass_frame = lib.flat_material('frame_gold', (0.42, 0.28, 0.11), rough=0.45)
BOOKS = [(0.30, 0.07, 0.055), (0.24, 0.05, 0.045), (0.09, 0.17, 0.11), (0.07, 0.13, 0.09), (0.11, 0.20, 0.17), (0.07, 0.10, 0.18),
         (0.13, 0.16, 0.25), (0.46, 0.31, 0.12), (0.40, 0.26, 0.15), (0.52, 0.45, 0.33), (0.58, 0.52, 0.40), (0.20, 0.09, 0.13),
         (0.26, 0.17, 0.10), (0.33, 0.21, 0.13)]
RED, GREEN = (0.36, 0.075, 0.055), (0.10, 0.20, 0.12)
static, colliders, anims, plain = [], [], [], []


def col(name, size, loc, anim=None, node=None):
    c = lib.box('col_' + name, size, loc, bevel=0)
    c['collider'] = 'box'
    if anim:
        c['anim'], c['node'] = json.dumps(anim), node
    c.hide_render = True
    colliders.append(c)


def add(ob, mat, weight=1.0):
    lib.assign(ob, mat)
    ob['lm_weight'] = weight
    static.append(ob)
    return ob


def dress(ob, mat):
    """Unbaked small metal/emissive piece, lit by the captured room env only."""
    lib.assign(ob, mat)
    plain.append(ob)


# ------------------------------------------------ shell
def slab(name, hw, y0, y1, z, mat, w, tile, up=True):
    add(lib.box(name, (2 * hw, y1 - y0, 0.1), (0, (y0 + y1) / 2, z + (-0.05 if up else 0.05)), tile=tile, bevel=0), mat, w)


for nm, hw, y0, y1, h in (('a', CW, A0, A1, CH), ('b', HW, A1, B1, HH), ('c', CW, B1, C1, CH), ('d', BW, C1, L, BH)):
    slab('floor_' + nm, hw, y0, y1, 0, floor_m, 1.4, 1.8)
    slab('ceiling_' + nm, hw, y0, y1, h, ceil_m, 0.5, 2.2, False)

WINS = [(y, 2.3, 5.2, 1.5) for y in (29.0, 35.0, 41.0, 46.6)]  # hall windows: centre y, width, height, sill z
wall_r = lib.box('wall_hall_r', (0.4, B1 - A1, HH), (HW + 0.2, (A1 + B1) / 2, HH / 2), tile=2.2, bevel=0)
kit.cut(wall_r, [kit.arch_prism('cut', w, h, 1.5, (HW + 0.2, y, z), axis='x') for y, w, h, z in WINS], 2.2)
add(wall_r, plaster)
add(lib.box('wall_hall_l', (0.3, B1 - A1, HH), (-HW - 0.15, (A1 + B1) / 2, HH / 2), tile=2.2, bevel=0), plaster, 0.7)
OPN = (2 * CW - 0.5, 4.3)   # archways between canyon, hall and bay
for nm, y, hw, hh, th in (('a', A1, HW, HH, 0.5), ('b', B1, HW, HH, 0.5), ('c', C1, BW, BH, 0.3)):
    w = lib.box('wall_arch_' + nm, (2 * hw, th, hh), (0, y, hh / 2), tile=2.2, bevel=0)
    kit.cut(w, [kit.arch_prism('cut', OPN[0], OPN[1], 1.5, (0, y, -0.01), rise=0.9)], 2.2)
    add(w, plaster, 0.8)
    add(kit.arch_trim('arch_trim_' + nm, OPN[0], OPN[1], (0, y, 0), 'y', prof=(0.22, th + 0.12), rise=0.9, sill=False), oak)
EW = (2.5, 4.3, 1.0)        # end window: width, height, sill z
wend = lib.box('wall_end', (2 * BW, 0.45, BH), (0, L + 0.22, BH / 2), tile=2.2, bevel=0)
kit.cut(wend, [kit.arch_prism('cut', EW[0], EW[1], 1.6, (0, L + 0.22, EW[2]))], 2.2)
add(wend, plaster, 1.2)
add(lib.boxes('wall_bay_sides', [((0.2, L - C1, BH), (s * (BW + 0.1), (C1 + L) / 2, BH / 2)) for s in (-1, 1)], tile=2.2, bevel=0), plaster, 0.8)
add(lib.box('wall_start', (2 * CW, 0.2, CH), (0, A0 - 0.1, CH / 2), tile=2.2, bevel=0), plaster, 0.4)
add(kit.arch_trim('win_end', EW[0], EW[1], (0, L + 0.1, EW[2]), 'y', prof=(0.2, 0.5)), oak, 1.2)
for i, (y, w, h, z) in enumerate(WINS):
    add(kit.arch_trim(f'win_{i}', w, h, (HW + 0.12, y, z), 'x', prof=(0.18, 0.4)), oak, 0.9)

# glazing bars: hall windows are shut; the end window's fanlight is fixed and its two casements stand open inwards
bars = []
for y, w, h, z in WINS:
    x = HW + 0.16
    bars += [((0.06, 0.05, h - 0.05), (x, y, z + h / 2))]
    bars += [((0.045, 0.035, h - 0.5), (x, y + o, z + (h - 0.5) / 2)) for o in (-w / 4, w / 4)]
    bars += [((0.05, w, 0.045 if k != 3 else 0.08), (x, y, z + k * (h - w / 2) / 3 + 0.02)) for k in range(1, 4)]
ey, ez = L + 0.16, EW[2] + EW[1] - EW[0] / 2   # spring line of the arch
bars += [((EW[0], 0.08, 0.1), (0, ey, ez)), ((0.05, 0.06, EW[0] / 2), (0, ey, ez + EW[0] / 4))]
add(lib.boxes('glazing', bars, tile=1.0, bevel=0.006), oak)
LW, LH = EW[0] / 2 - 0.04, ez - EW[2] - 0.1
for s in (-1, 1):   # casement leaf hinged on the jamb, standing open ~100 degrees into the room
    parts = [((0.05, 0.05, LH), (q * (LW / 2 - 0.025), 0, 0)) for q in (-1, 1)] + [((0.035, 0.035, LH), (0, 0, 0))]
    parts += [((LW, 0.05, 0.06), (0, 0, z)) for z in (-LH / 2 + 0.03, LH / 2 - 0.03)] + [((LW, 0.03, 0.035), (0, 0, z)) for z in (-LH / 6, LH / 6)]
    leaf = lib.boxes('leaf', parts, tile=1.0, bevel=0.005)
    leaf.data.transform(Matrix.Rotation(math.atan2(-0.985, s * 0.17), 4, 'Z'))
    leaf.location = (s * (EW[0] / 2 + 0.1), L - 0.15 - LW / 2, EW[2] + 0.06 + LH / 2)
    add(leaf, oak)
    col(f'casement{s}', (0.2, LW, LH), (s * (EW[0] / 2 + 0.1), L - 0.15 - LW / 2, EW[2] + LH / 2))

# trims: cornices, skirting, canyon beams; hall roof trusses and pilasters
trim = []
for y0, y1 in ((A0, A1 - 0.25), (B1 + 0.25, C1 - 0.15)):
    trim += [((0.22, y1 - y0, 0.16), (s * (CW - 0.11), (y0 + y1) / 2, CH - 0.08)) for s in (-1, 1)]
    y = y0 + 1.2
    while y < y1:
        trim.append(((2 * CW, 0.2, 0.22), (0, y, CH - 0.11)))
        y += 2.7
for s in (-1, 1):
    trim += [((0.05, B1 - A1, 0.24), (s * (HW - 0.025), (A1 + B1) / 2, 0.12)), ((0.3, B1 - A1, 0.3), (s * (HW - 0.15), (A1 + B1) / 2, HH - 0.15))]
    trim += [((0.05, L - C1, 0.24), (s * (BW - 0.025), (C1 + L) / 2, 0.12)), ((0.2, L - C1, 0.2), (s * (BW - 0.1), (C1 + L) / 2, BH - 0.1))]
add(lib.boxes('trim', trim, tile=1.2, bevel=0.018), oak, 0.6)
PIERS = (26.0, 32.0, 38.0, 43.8, 48.4)
truss = []
for y in PIERS:
    truss += [((2 * HW, 0.28, 0.34), (0, y, HH - 1.25))] + [((0.24, 0.26, 1.1), (x, y, HH - 0.55)) for x in (-3.4, 0, 3.4)]
    truss += [((0.26, 0.42, HH - 1.3), (HW - 0.13, y, (HH - 1.3) / 2))] + [((0.5, 0.3, 0.4), (s * (HW - 0.4), y, HH - 1.6)) for s in (-1, 1)]
truss += [((0.16, B1 - A1, 0.2), (x, (A1 + B1) / 2, HH - 0.1)) for x in (-5.4, -3.4, -1.7, 0, 1.7, 3.4, 5.4)]
add(lib.boxes('truss', truss, tile=1.2, bevel=0.02), oak, 0.6)

# wainscot: panelled oak dado on the bare walls the letter flies straight at
wn = []


def dado(a0, a1, at, axis, sgn, h=1.3):
    """Panelling from a0 to a1 along the wall plane at `at`; sgn = the side the room is on."""
    n = max(1, round((a1 - a0) / 0.72))
    pc = [(a1 - a0, 0.03, h, (a0 + a1) / 2, h / 2, 0.015), (a1 - a0, 0.09, 0.07, (a0 + a1) / 2, h, 0.045), (a1 - a0, 0.055, 0.2, (a0 + a1) / 2, 0.1, 0.028), (a1 - a0, 0.05, 0.11, (a0 + a1) / 2, h - 0.09, 0.025)]
    pc += [(0.1, 0.05, h, a0 + (a1 - a0) * i / n, h / 2, 0.025) for i in range(n + 1)]
    for l, d, hh, c, z, o in pc:
        wn.append(((l, d, hh), (c, at + sgn * o, z)) if axis == 'y' else ((d, l, hh), (at + sgn * o, c, z)))


for s in (-1, 1):
    dado(*sorted((s * 2.1, s * (HW - 0.45))), B1 - 0.25, 'y', -1)
    dado(*sorted((s * 1.75, s * BW)), L, 'y', -1, 0.95)
    dado(C1 + 0.2, L, s * BW, 'x', -s, 0.95)
wn += [((BW - 1.9, 0.06, 0.09), (s * (BW + 1.9) / 2, L - 0.03, 4.0)) for s in (-1, 1)] + [((0.06, L - C1, 0.09), (s * (BW - 0.03), (C1 + L) / 2, 4.0)) for s in (-1, 1)]
add(lib.boxes('wainscot', wn, tile=0.9, bevel=0.01), oak, 0.8)

# ------------------------------------------------ shelves + books
chunks = {}


def shelf_wall(tag, face, back, y0, y1, z0, hgt, boards, sgn, weight=1.0):
    """Shelving with its back at x=back and front at x=face, opening toward sgn. Books go to mesh chunk `tag`."""
    d, cx, ln, ym = abs(face - back), (face + back) / 2, y1 - y0, (y0 + y1) / 2
    items = [((0.03, ln, hgt), (back + sgn * 0.015, ym, z0 + hgt / 2))]
    step = (hgt - 0.14) / boards
    items += [((d, ln, 0.04), (cx, ym, z0 + 0.1 + i * step)) for i in range(boards + 1)]
    nb = max(1, round(ln / 1.05))
    bay = ln / nb
    for k in range(nb + 1):
        items.append(((d + 0.03, 0.06, hgt), (cx, y0 + k * bay, z0 + hgt / 2)))
        items.append(((0.02, 0.1, hgt - 0.3), (face + sgn * 0.015, y0 + k * bay, z0 + hgt / 2)))  # pilaster strip
    items += [((d + 0.12, ln, 0.07), (cx, ym, z0 + hgt + 0.035)), ((d + 0.07, ln, 0.05), (cx, ym, z0 + hgt - 0.03)), ((d + 0.05, ln, 0.1), (cx, ym, z0 + 0.05))]
    add(lib.boxes('shelf_' + tag, items, tile=1.1, bevel=0.007), oak, weight)
    bm = chunks.setdefault(tag, kit.BookMesh())
    for i in range(boards):
        zb, room = z0 + 0.1 + i * step + 0.02, step - 0.055
        for k in range(nb):
            y, ye = y0 + k * bay + 0.035, y0 + (k + 1) * bay - 0.035
            series, left, prev_h, lean = None, 0, 0, False
            while y < ye - 0.03:
                if rng.random() < 0.035:      # a gap, usually with a flat pile in it
                    g = rng.uniform(0.16, 0.3)
                    if y + g < ye and rng.random() < 0.7:
                        z = zb
                        for _ in range(rng.randint(2, 4)):
                            th = rng.uniform(0.03, 0.055)
                            if z + th > zb + room:
                                break
                            bm.tome((g - 0.02, 0.24, th), (face - sgn * 0.14, y + g / 2, z + th / 2), sgn * math.pi / 2 + rng.uniform(-0.12, 0.12), rng.choice(BOOKS), rng.randrange(12))
                            z += th
                    y += g
                    prev_h, left, lean = 0, 0, True
                    continue
                if left <= 0:                 # runs of matching volumes read as real sets
                    left = rng.choice((1, 1, 2, 3, 5, 6))
                    series = (rng.choice(BOOKS), rng.randrange(12), rng.uniform(0.035, 0.085), min(room, 0.4) * rng.uniform(0.72, 0.99), rng.uniform(0.18, d - 0.05))
                left -= 1
                c0, des, t, h, dd = series
                if y + t > ye:
                    break
                v, rx = rng.uniform(0.88, 1.12), 0.0
                if lean:
                    rx = rng.uniform(0.1, 0.24)
                    y += h * math.sin(rx)
                    h *= 0.95
                    lean = False
                bm.shelved(face - sgn * rng.uniform(0.015, 0.05), sgn, y, zb, t, h, dd, tuple(q * v for q in c0), des, rx,
                           side0=h > prev_h + 0.01 or rx != 0, side1=rng.random() < 0.5 or y + t > ye - 0.08)
                prev_h = h
                y += t + 0.0015


for s in (-1, 1):
    n = 'l' if s < 0 else 'r'
    for tag, y0, y1 in (('a1', A0, 11.2), ('a2', 11.2, A1 - 0.3), ('c', B1 + 0.3, C1 - 0.2)):
        shelf_wall(tag + n, s * (CW - 0.36), s * CW, y0, y1, 0, 4.0, 9, -s)
    col(f'canyon_a{s}', (0.5, A1 - A0, 4.6), (s * (CW - 0.12), (A0 + A1) / 2, 2.3))
    col(f'canyon_c{s}', (0.5, C1 - B1, 4.6), (s * (CW - 0.12), (B1 + C1) / 2, 2.3))
# hall left: two tiers with a gallery; low cases under the windows on the right
shelf_wall('h1', -HW + 0.4, -HW, A1 + 0.5, B1 - 0.5, 0, 3.1, 7, 1, 0.5)
shelf_wall('h2', -HW + 0.4, -HW, A1 + 0.5, B1 - 0.5, 3.45, 3.3, 7, 1, 0.4)
shelf_wall('h3', HW - 0.45, HW - 0.1, A1 + 0.5, B1 - 0.5, 0, 1.2, 3, -1, 0.6)
GL, GY = B1 - A1 - 0.6, (A1 + B1) / 2
gal = [((1.3, GL, 0.12), (-HW + 0.65, GY, 3.3)), ((0.1, GL, 0.24), (-HW + 1.3, GY, 3.26)), ((0.08, GL, 0.07), (-HW + 1.28, GY, 4.3))]
gal += [((0.16, 0.16, 3.2), (-HW + 1.22, y, 1.6)) for y in PIERS]
add(lib.boxes('gallery', gal, tile=1.1, bevel=0.012), oak, 0.7)
dress(lib.boxes('balusters', [((0.022, 0.022, 0.92), (-HW + 1.28, A1 + 0.6 + 0.26 * i, 3.82)) for i in range(int(GL / 0.26))], tile=0.5, bevel=0), iron)


def rug(y0, y1, w):
    for nm, dw, z, c in (('b', 0, 0.006, (0.20, 0.05, 0.035)), ('g', 0.18, 0.016, (0.42, 0.28, 0.11)), ('f', 0.24, 0.026, (0.05, 0.085, 0.06))):
        add(lib.box('rug_' + nm, (w - dw, y1 - y0 - dw, 0.012), (0, (y0 + y1) / 2, z), tile=1.0, bevel=0), lib.flat_material('rug_' + nm, c, rough=0.97), 1.2 if nm == 'f' else 0.4)


for y0, y1, w in ((0.5, 23.0, 1.5), (27.0, 48.0, 2.2), (51.0, 65.0, 1.5), (67.2, 72.6, 2.4)):
    rug(y0, y1, w)

# ------------------------------------------------ obstacles (the letter is 0.15 m; a book is a cliff)
ob = chunks['obst'] = kit.BookMesh()


def stack(name, cx, y, z0, top, w, seed, wy=(0.34, 0.46), yaw=0.12):
    """A teetering pile of tomes from z0 up to about `top`, with one box collider."""
    r, z = random.Random(seed), z0
    while z < top:
        t = r.uniform(0.07, 0.15)
        ob.tome((w * r.uniform(0.88, 1.06), r.uniform(*wy), t), (cx + r.uniform(-0.04, 0.04), y, z + t / 2), r.uniform(-yaw, yaw), r.choice(BOOKS), r.randrange(12))
        z += t
    col(name, (w, wy[1] - 0.04, z - z0), (cx, y, (z + z0) / 2))


# 1. the fallen atlas jammed across the canyon: under it or over it. 2-3. stacks filling one half, then the other
ob.tome((1.74, 0.62, 0.17), (-0.86, 8.5, 1.505), 0.02, RED, 2)     # two atlases end to end, so the titles stay sharp
ob.tome((1.70, 0.56, 0.15), (0.88, 8.52, 1.495), -0.025, (0.42, 0.27, 0.09), 1)
for cx, cy, cz, ln, wd, rz in ((-0.86, 8.5, 1.59, 1.74, 0.62, 0.02), (0.88, 8.52, 1.57, 1.70, 0.56, -0.025)):
    g = []
    for k, o in ((0.035, 0.014), (0.062, 0.005)):        # double rule round the cover
        g += [((ln - 2 * k, o, 0.004), (0, q * (wd / 2 - k), 0.002)) for q in (-1, 1)] + [((o, wd - 2 * k, 0.004), (q * (ln / 2 - k), 0, 0.002)) for q in (-1, 1)]
    g += [((0.34, 0.01, 0.004), (0, q * 0.09, 0.002)) for q in (-1, 1)] + [((0.2, 0.05, 0.004), (0, 0, 0.002))]
    g += [((0.09, 0.09, 0.007), (qx * (ln / 2 - 0.045), qy * (wd / 2 - 0.045), 0.002)) for qx in (-1, 1) for qy in (-1, 1)]
    o = lib.boxes('gilt', g, bevel=0)
    o.data.transform(Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z'))
    dress(o, brass)
col('atlas', (3.5, 0.62, 0.17), (0, 8.5, 1.5))
stack('stack_r', 0.92, 15.5, 0, 2.1, 1.45, 3)
stack('stack_l', -0.92, 22.0, 0, 2.4, 1.45, 5)
# 4. hall: globe lamps on long rods swinging across the line
for i, (x, y, z, ph) in enumerate(((0.5, 30.0, 2.3, 0.0), (1.9, 46.0, 2.2, 0.35))):
    top = HH - 1.42
    gl = kit.paper_lantern(0.25, (x, y, z), opal, brass)
    cap = kit.lathe('c', [(0.0, 0.34), (0.05, 0.33), (0.06, 0.27), (0.13, 0.215), (0.0, 0.2)], (x, y, z), 14, brass)
    rod = lib.box('r', (0.022, 0.022, top - z - 0.3), (x, y, (top + z + 0.3) / 2), bevel=0)
    lib.assign(rod, brass)
    o = kit.join([*gl, cap, rod], f'anim_lamp{i}')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.transform(Matrix.Translation((-x, -y, -top)))
    o.location = (x, y, top)
    anims.append(o)
    col(f'lamp{i}', (0.42, 0.42, 0.5), (x, y, z), node=f'anim_lamp{i}',
        anim={'type': 'swing', 'pivot': T3((x, y, top)), 'axis': [0, 0, 1], 'amp': 0.2, 'period': 3.4, 'phase': ph})
    lib.point((x, y, z - 0.35), power=260, color=(1.0, 0.68, 0.38), radius=0.2)


def banker(x, y, z):
    dress(kit.lathe('bl_base', [(0.0, 0.0), (0.1, 0.0), (0.1, 0.015), (0.03, 0.03), (0.012, 0.05), (0.012, 0.36), (0.0, 0.36)], (x, y, z), 14), brass)
    dress(lib.boxes('bl_shade', [((0.13, 0.34, 0.07), (x, y, z + 0.38))], tile=0.3, bevel=0.03), banker_g)
    dress(lib.boxes('bl_bulb', [((0.09, 0.28, 0.012), (x, y, z + 0.338))], bevel=0), glow)
    lib.spot((x, y, z + 0.33), power=90, color=(1.0, 0.72, 0.42), cone_deg=150, blend=0.9, radius=0.07)


TZ = 0.78


def table(cx, y0, y1, w=1.3):
    it = [((w, y1 - y0, 0.06), (cx, (y0 + y1) / 2, TZ - 0.03)), ((w - 0.16, y1 - y0 - 0.16, 0.1), (cx, (y0 + y1) / 2, TZ - 0.11))]
    it += [((0.1, 0.1, TZ - 0.06), (cx + sx * (w / 2 - 0.12), y, (TZ - 0.06) / 2)) for sx in (-1, 1) for y in (y0 + 0.14, (y0 + y1) / 2, y1 - 0.14)]
    add(lib.boxes('table', it, tile=1.0, bevel=0.012), oak, 1.2)
    col('table', (w, y1 - y0, 0.1), (cx, (y0 + y1) / 2, TZ - 0.05))
    r, y = random.Random(int(cx * 10 + y0)), y0 + 0.55
    while y < y1 - 0.3:
        if r.random() < 0.5:
            z = TZ
            for _ in range(r.randint(1, 3)):
                t = r.uniform(0.03, 0.07)
                ob.tome((r.uniform(0.22, 0.32), r.uniform(0.17, 0.23), t), (cx + r.choice((-1, 1)) * 0.36 * w / 1.3, y, z + t / 2), r.uniform(-0.5, 0.5), r.choice(BOOKS), r.randrange(12))
                z += t
        else:  # an open book: two page blocks in a shallow V
            px, rz = cx + r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3)
            for q in (-1, 1):
                ob.tome((0.2, 0.27, 0.022), (px + q * 0.1 * math.cos(rz), y + q * 0.1 * math.sin(rz), TZ + 0.022), rz, kit.CREAM, kit.PLAIN, tilt=Matrix.Rotation(-q * 0.1, 4, 'Y'))
        y += r.uniform(0.5, 0.9)


table(-3.6, 27.5, 34.0)
table(3.4, 36.0, 42.5)
table(0.0, 36.2, 41.4, 1.7)     # the line skims along this one; 5. two book towers on it make a gate
for cx, ys in ((-3.6, (28.6, 30.8, 33.0)), (3.4, (37.0, 39.2, 41.4)), (0.0, (40.8,))):
    for y in ys:
        banker(cx, y, TZ)
col('banker', (0.18, 0.36, 0.46), (0, 40.8, 1.0))
for s, h, sd in ((-1, 1.15, 11), (1, 0.8, 12)):
    stack(f'tower{s}', s * 0.58, 38.2, TZ, TZ + h, 0.46, sd, wy=(0.28, 0.36), yaw=0.2)
# 5b. a free-standing case splits the hall: calm air left, the swinging lamp and a stamp right, or over the top
IY0, IY1, IH = 44.8, 47.4, 2.45
for s in (-1, 1):
    shelf_wall('obst', s * 0.36, 0, IY0, IY1, 0, IH, 6, s)
add(lib.boxes('island_ends', [((0.84, 0.05, IH + 0.1), (0, y, (IH + 0.1) / 2)) for y in (IY0 - 0.04, IY1 + 0.04)] + [((0.95, 0.09, 0.1), (0, IY0 - 0.06, z)) for z in (0.06, 1.0, IH + 0.08)], tile=0.9, bevel=0.012), oak, 1.2)
kit.stamp_picture(add, 0.5, 0.66, (0, IY0 - 0.066, 1.62), '-y', brass_frame, 61, 'isl')
stack('island_top', 0.05, 45.2, IH + 0.07, IH + 0.5, 0.5, 44, wy=(0.28, 0.36), yaw=0.3)
col('island', (0.86, IY1 - IY0 + 0.14, IH + 0.1), (0, (IY0 + IY1) / 2, (IH + 0.1) / 2))
# 6. second canyon: a book doorway, 7. then books pushed out from both shelves
for s in (-1, 1):
    stack(f'pier{s}', s * 1.22, 55.0, 0, 1.95, 0.9, 20 + s, yaw=0.08)
ob.tome((3.3, 0.55, 0.15), (0, 55.0, 2.18), 0.03, (0.62, 0.50, 0.30), 5)
col('lintel', (3.3, 0.55, 0.15), (0, 55.0, 2.18))
for s, z0 in ((-1, 1.62), (1, 2.5), (1, 0.55)):
    for k in range(4):
        ob.tome((1.15, 0.3, 0.085), (s * (1.25 - 0.06 * (k % 2)), 61.5, z0 + k * 0.088), 0.03 * (k - 1.5), rng.choice(BOOKS), rng.randrange(12))
    col(f'ledge{s}{z0}', (1.2, 0.32, 0.36), (s * 1.24, 61.5, z0 + 0.13))
lad = [((0.05, 0.07, 3.7), (-CW + 0.55, y, 1.85)) for y in (12.6, 13.1)] + [((0.04, 0.5, 0.04), (-CW + 0.55, 12.85, 0.3 + 0.32 * i)) for i in range(11)]
add(lib.boxes('ladder', lad, tile=0.6, bevel=0.006), oak, 0.8)


# ------------------------------------------------ props
def prop(mid, loc, rot_z=0.0, ratio=1.0):
    o = kit.join(lib.import_gltf(os.path.join(lib.RAW, 'model', mid, mid + '_1k.gltf'), loc=loc, rot_z=rot_z), mid)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if ratio < 1:
        o.modifiers.new('dec', 'DECIMATE').ratio = ratio
    o['lm_weight'] = 0.8
    static.append(o)


for cx, y, r in ((-2.6, 29.4, 80), (-2.55, 32.0, 100), (-4.6, 31.0, -85), (2.4, 38.2, -95), (4.5, 40.4, 88)):
    prop('painted_wooden_chair_01', (cx, y, 0), math.radians(r), 0.35)
# the hall clock over the far arch: the landmark the whole room points at
cz = 6.0
add(kit.disc('clock_rim', 1.0, 0.16, (0, B1 - 0.25, cz)), oak, 1.2)
add(kit.disc('clock_face', 0.86, 0.02, (0, B1 - 0.41, cz)), lib.flat_material('clock_face', (0.66, 0.57, 0.41), rough=0.5), 1.2)
marks = []
for i in range(12):
    a = math.pi * i / 6
    m = lib.box('mk', (0.05 if i % 3 else 0.085, 0.012, 0.17), (0, 0, 0), bevel=0)
    m.data.transform(Matrix.Translation((0.7 * math.sin(a), B1 - 0.437, cz + 0.7 * math.cos(a))) @ Matrix.Rotation(a, 4, 'Y'))
    marks.append(m)
for ln, wd, a in ((0.42, 0.06, 2.72), (0.62, 0.04, 0.9)):   # twenty to six
    m = lib.box('hand', (wd, 0.012, ln), (0, 0, 0), bevel=0)
    m.data.transform(Matrix.Translation((0, B1 - 0.45, cz)) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, 0, ln / 2 - 0.06)))
    marks.append(m)
dress(kit.join(marks, 'clock_marks'), iron)
for i, (x, z, pw, ph) in enumerate(((-5.2, 5.0, 1.3, 1.7), (4.9, 4.9, 1.5, 1.9), (-3.0, 5.4, 0.9, 1.1))):
    kit.stamp_picture(add, pw, ph, (x, B1 - 0.26, z), '-y', oak, 40 + i, f'h{i}')
for i, (s, y, z, pw, ph) in enumerate(((-1, 68.4, 2.7, 1.3, 1.7), (-1, 70.9, 2.5, 0.9, 1.2), (1, 68.2, 2.8, 1.5, 1.2))):
    kit.stamp_picture(add, pw, ph, (s * (BW - 0.005), y, z), '+x' if s < 0 else '-x', oak, 50 + i, f'b{i}')
for x, y, sd, top in ((-3.3, 72.6, 31, 1.1), (-2.7, 73.0, 32, 0.5), (3.5, 67.4, 33, 0.8), (-6.2, 48.6, 34, 1.3), (5.9, 27.0, 35, 0.9)):
    r, z = random.Random(sd), 0
    while z < top:
        t = r.uniform(0.05, 0.11)
        ob.tome((r.uniform(0.4, 0.55), r.uniform(0.3, 0.4), t), (x + r.uniform(-0.04, 0.04), y, z + t / 2), r.uniform(-0.3, 0.3), r.choice(BOOKS), r.randrange(12))
        z += t
# standing globe in the window bay, a landmark beside the exit
gx, gy = 2.7, 70.6
add(kit.lathe('globe_stand', [(0.0, 0.0), (0.32, 0.0), (0.3, 0.05), (0.07, 0.12), (0.05, 0.5), (0.09, 0.62), (0.0, 0.64)], (gx, gy, 0), 18), oak)
add(kit.lathe('globe', [(0.42 * math.cos(math.radians(a)), 0.42 * math.sin(math.radians(a))) for a in range(-90, 91, 15)], (gx, gy, 1.1), 24), lib.flat_material('globe_map', (0.15, 0.24, 0.22), rough=0.35))
dress(kit.lathe('globe_ring', [(0.45, -0.02), (0.5, -0.02), (0.5, 0.02), (0.45, 0.02), (0.45, -0.02)], (gx, gy, 1.1), 28), brass)
col('globe', (0.9, 0.9, 1.5), (gx, gy, 0.75))
for y in (3.5, 12.0, 19.0, 52.5, 58.5, 64.0):   # canyon pendants
    dress(kit.lathe('pend', [(0.02, 0.2), (0.06, 0.17), (0.09, 0.1), (0.27, 0.0), (0.265, -0.01), (0.08, 0.085), (0.0, 0.1)], (0, y, 3.55), 20), brass)
    dress(lib.box('prod', (0.012, 0.012, CH - 3.7), (0, y, (CH + 3.7) / 2), bevel=0), brass)
    dress(kit.lathe('pbulb', [(0.0, -0.05), (0.045, -0.03), (0.05, 0.01), (0.03, 0.06), (0.0, 0.07)], (0, y, 3.56), 10), glow)
    lib.spot((0, y, 3.5), power=900, color=(1.0, 0.66, 0.35), cone_deg=150, blend=0.9, radius=0.07)
    lib.point((0, y, 4.0), power=40, color=(1.0, 0.72, 0.45), radius=0.1)

# ------------------------------------------------ light: low sun + cool sky through every window (the complement)
so = lib.sun(strength=11.0, color=(1.0, 0.74, 0.46), angle_deg=1.2)
so.rotation_mode = 'QUATERNION'
so.rotation_quaternion = Vector(SUN).to_track_quat('-Z', 'Y')


def skyfill(loc, aim, w, h, power=1500):
    a = bpy.data.lights.new('skyfill', 'AREA')
    a.shape, a.size, a.size_y, a.energy, a.color = 'RECTANGLE', w, h, power, (0.62, 0.82, 1.0)
    o = bpy.data.objects.new('skyfill', a)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_mode = loc, 'QUATERNION'
    o.rotation_quaternion = Vector(aim).to_track_quat('-Z', 'Z')


for y, w, h, z in WINS:
    skyfill((HW + 0.6, y, z + h / 2), (-1, 0, 0), w, h)
skyfill((0, L + 0.8, EW[2] + 2.1), (0, -1, 0), EW[0], EW[1], 1900)


def bounce(loc, w, h, power, color=(1.0, 0.72, 0.46), aim=(0, 0, 1)):
    """Soft fill standing in for the many light bounces a 4-bounce bake drops."""
    a = bpy.data.lights.new('bounce', 'AREA')
    a.shape, a.size, a.size_y, a.energy, a.color = 'RECTANGLE', w, h, power, color
    o = bpy.data.objects.new('bounce', a)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_mode = loc, 'QUATERNION'
    o.rotation_quaternion = Vector(aim).to_track_quat('-Z', 'Y')


for y, *_ in WINS:
    bounce((0.9, y - 3.0, 0.03), 2.6, 2.6, 130)
bounce((0, (A1 + B1) / 2, HH - 1.6), 9, 22, 420, (0.72, 0.86, 1.0), (0, 0, -1))
bounce((0, 7.0, 0.03), 1.6, 2.4, 45)     # lifts the underside of the fallen atlas out of black
bounce((0, 53.6, 0.03), 1.6, 2.0, 35)
bounce((-1.2, 69.5, 0.03), 3, 4, 170)
bounce((0, 69.5, BH - 0.3), 5, 5, 160, (0.72, 0.86, 1.0), (0, 0, -1))
w = bpy.data.worlds.new('world')
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.68, 0.9, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.35

# skies: cards the runtime paints with the evening city (name sky_*), hidden from the bake
skies = []
st = kit.Stage()
st.static, st.plain = static, plain
c = City(st, 9, lit=0.4)
R = random.Random(12)
for x0, y0, w_, d, top in [(-15, 84, 10, 9, -1.6), (-4.5, 86, 9, 10, -3.2), (5, 84, 11, 9, -0.6), (-26, 90, 11, 12, 3.5), (17, 88, 12, 12, 4.5), (-15, 100, 9, 9, 3.2), (-5.5, 103, 8, 9, 0.8), (3.5, 101, 9, 9, 5.0), (13, 104, 9, 9, 8.5), (-30, 110, 14, 10, 10), (-14, 116, 12, 10, 8.5), (0, 118, 9, 10, 11), (10, 120, 12, 10, 6.5), (24, 112, 14, 10, 13)]:
    pitched = R.random() < 0.35
    c.building(x0, x0 + w_, y0, y0 + d, top, R.choice(('brick', 'stucco', 'brick2', 'stucco2')), faces='-y+x-x' if y0 < 100 else '-y', pitch=(2.3, 3.2), roof=None if pitched else 'gravel', parapet=0 if pitched else 0.45, zwin=-7)
    if pitched:
        c.gable_roof(x0 - 0.2, x0 + w_ + 0.2, y0 - 0.2, y0 + d + 0.2, top, top + 2.2, R.choice(('tiles', 'slate')), 'x')
    else:
        c.box('brick2', (1.2, 0.8, 2.2), (x0 + w_ * R.uniform(0.2, 0.8), y0 + 2, top + 1.1))
    c.ir += [((0.05, 0.05, 2.2), (x0 + w_ * 0.7, y0 + 3, top + 1.1)), ((1.0, 0.04, 0.04), (x0 + w_ * 0.7, y0 + 3, top + 2.1))]
for y0, d, top in ((24, 9, 4.5), (33.2, 8, 7.0), (41.5, 10, 3.0)):   # across the side street, seen through the hall windows
    c.building(19, 27, y0, y0 + d, top, R.choice(('brick', 'stucco')), faces='-x', parapet=0.45, zwin=-4, zbot=-8)
c.flush(0.18)
c.tank(-1.0, 90, -3.2, 1.8, 1.3, 2.3)
c.tank(-11, 104, 3.2, 1.8, 1.3, 2.3)

# ------------------------------------------------ rail + invisible bounds
rail = [(0, 0, 1.45), (0, 8.5, 1.5), (0, 18, 1.55), (0, 25, 1.7), (0.2, 31, 1.95), (0, 37.5, 1.75), (-0.2, 44, 1.85), (0, 50, 1.65), (0, 58, 1.55), (0, 66, 1.9), (0, L, 2.55), (0, L + 3.5, 2.8)]
col('floor', (20, L + 4, 0.2), (0, L / 2, -0.1))
for nm, hw, y0, y1, z in (('a', 3, A0, A1, CH), ('b', 8, A1, B1, HH - 1.4), ('c', 3, B1, C1, CH), ('d', 4.5, C1, L, BH)):
    col('ceil_' + nm, (2 * hw, y1 - y0, 0.2), (0, (y0 + y1) / 2, z + 0.05))
for s in (-1, 1):
    col(f'wall_h{s}', (0.3, B1 - A1, HH), (s * 4.9, (A1 + B1) / 2, HH / 2))   # the air corridor: keeps the letter off the far walls
    col(f'wall_d{s}', (0.3, L - C1, BH), (s * BW, (C1 + L) / 2, BH / 2))
    for nm, y, hw in (('a', A1, 5), ('b', B1, 5), ('c', C1, 4)):
        col(f'jamb_{nm}{s}', (hw, 0.5, 5), (s * (OPN[0] / 2 + hw / 2), y, 2.5))
    col(f'endjamb{s}', (3, 0.45, 6), (s * (EW[0] / 2 + 1.5), L + 0.2, 3))
for nm, y in (('a', A1), ('b', B1), ('c', C1)):
    col('head_' + nm, (5, 0.5, 2), (0, y, OPN[1] + 0.85))
col('sill', (3, 0.5, 1), (0, L + 0.2, 0.5))
col('transom', (3, 0.3, 2), (0, L + 0.2, ez + 0.95))

books, bmat = [], lib.albedo_material('books', 0.65)
for tag, bm in chunks.items():
    o = bm.build('vl_books_' + tag)
    lib.assign(o, bmat)
    books.append(o)
lib.log('books tris', sum(len(o.data.polygons) * 2 for o in books))

cams = [
    ('canyon', (0, 1.0, 1.5), (0, 14, 1.55)), ('atlas', (0.15, 5.4, 1.2), (0.0, 12, 1.5)), ('hall', (0, 24.6, 1.9), (0.3, 40, 2.4)),
    ('table', (0, 34.6, 1.7), (0, 42, 1.6)), ('canyon2', (0, 50.8, 1.6), (0, 62, 1.6)), ('window', (0, 66.3, 1.9), (0, 76, 2.6)),
    ('books_close', (-0.9, 2.2, 1.7), (-1.7, 3.4, 1.55)),
]
shafts = [{'c': T3((HW, y, z + h / 2)), 'dir': T3(SUN), 'span': T3((0, 0, h * 0.5)), 'stack': T3((0, w * 0.42, 0)), 'len': 9.5, 'n': 4, 'k': 1.0} for y, w, h, z in WINS]
shafts.append({'c': T3((0, L, EW[2] + 2.0)), 'dir': T3(SUN), 'span': T3((EW[0] * 0.48, 0, 0)), 'stack': T3((0, 0, 1.7)), 'len': 7, 'n': 5, 'k': 0.8})
stamps = [{'id': 'a', 'pos': T3((0.95, 12.0, 2.5))}, {'id': 'b', 'pos': T3((1.2, 47.2, 1.75))}, {'id': 'c', 'pos': T3((-1.0, 58.4, 1.2))}]
pts, rlen = kit.rail_points(rail, 1.0)
info = {
    'speed': 4.5, 'start': 0.5, 'checkpoints': [0.5, 25.5, 51.0], 'zone': 'library', 'stamps': stamps, 'shafts': shafts, 'outside': [[74.2, 99]],
    'dome': {'name': 'dawn', 'sunU': 0.5996, 'sunYaw': 24, 'gain': 1.9, 'haze': '#f0b48a', 'far': ['#c08a78', '#94646a', '#6a4a5c'], 'lit': '#ffe0a0'},
    'keyDir': T3(SUN), 'fog': {'color': '#4a4234', 'density': 0.017}, 'palette': {'key': '#f0a050', 'complement': '#1f3a2c'},
    'cams': [{'name': n, 'pos': T3(p), 'look': T3(k)} for n, p, k in cams],
}
if '--layout' in sys.argv:   # colliders + rail only, in seconds, for the bot
    lib.write_space('library', colliders, rail, info)
    sys.exit(0)

size, spp, k = (2048, 96, 0.5) if DRAFT else (3072, 96, 0.75)   # the KTX2 encoder stops at ~12 Mpix, so 4096 cannot ship
path, scale, bake_s = lib.lightmap_bake(static, 'library', rail, size=size, samples=spp, near=3.0, dens_near=110 * k, dens_far=50 * k)
lib.vertex_bake(books, scale, samples=spp)
info.update({'lightmap': 'library_lm.png', 'lightmapScale': round(scale, 4), 'bakeSeconds': round(bake_s, 1),
             'probes': kit.bake_probes(pts, samples=spp * 2), 'probeStep': rlen / (len(pts) - 1)})
lib.export_space('library', static + books + plain + anims + skies, colliders, rail, extra=info)
