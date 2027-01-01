"""Library vista (act 5 opening, R2 look still). blender -b -P tools/blender/build_library.py -- [--draft]

Look target (docs/reviews/r1-planning/showcase-scout.md): amber lamp pools and one low window sun shaft
against deep green-brown shadow; oak shelf canyons with bevelled edges; varied book spines; AO in every gap.
Blender axes: rail runs +Y, Z up. Room x -5..5, y 0..26, ceiling 4.6 m.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
import lib

DRAFT = '--draft' in sys.argv
rng = random.Random(7)
lib.reset()

W, L, H = 10.0, 26.0, 4.6
# palette: key = amber, complement = deep bottle green
PLASTER_TINT = (0.42, 0.50, 0.42)
CEIL_TINT = (0.40, 0.31, 0.24)   # dark boarded oak: the plaster read as a flat grey-green plane
FLOOR_TINT = (0.62, 0.50, 0.40)
OAK_DARK = (0.52, 0.44, 0.36)
BOOKS = [(0.33, 0.05, 0.04), (0.06, 0.17, 0.10), (0.09, 0.24, 0.16), (0.05, 0.16, 0.14), (0.05, 0.07, 0.17), (0.10, 0.13, 0.26),
         (0.55, 0.36, 0.10), (0.48, 0.32, 0.20), (0.62, 0.55, 0.42), (0.70, 0.64, 0.50), (0.22, 0.08, 0.14), (0.30, 0.20, 0.12)]

plaster = lib.ph_material('plastered_wall_03', tint=PLASTER_TINT)
oak_floor = lib.ph_material('oak_wood_planks', tint=FLOOR_TINT)
ceil_plaster = lib.ph_material('oak_wood_planks', tint=CEIL_TINT)  # boarded oak ceiling, darker than the shelves
oak = lib.ph_material('oak_wood_planks', tint=OAK_DARK)
static, colliders = [], []


def col(name, size, loc, rz=0.0):
    c = lib.box('col_' + name, size, loc, rot_z=rz, bevel=0)
    c['collider'] = 'box'
    c.hide_render = True
    colliders.append(c)


# ---- shell: floor, ceiling, walls, end wall with the tall window ----
floor = lib.box('floor', (W, L, 0.1), (0, L / 2, -0.05), tile=2.0, bevel=0)
lib.assign(floor, oak_floor)
ceil = lib.box('ceiling', (W, L, 0.1), (0, L / 2, H + 0.05), tile=2.5, bevel=0)
lib.assign(ceil, ceil_plaster)
walls = lib.boxes('walls', [
    ((0.2, L, H), (-W / 2 - 0.1, L / 2, H / 2)), ((0.2, L, H), (W / 2 + 0.1, L / 2, H / 2)),
    ((W, 0.2, H), (0, -0.1, H / 2)),
    # end wall around the window opening x -0.8..0.8, z 0.9..3.4
    ((W / 2 - 0.8, 0.3, H), (-(0.8 + (W / 2 - 0.8) / 2), L + 0.15, H / 2)),
    ((W / 2 - 0.8, 0.3, H), ((0.8 + (W / 2 - 0.8) / 2), L + 0.15, H / 2)),
    ((1.6, 0.3, 0.9), (0, L + 0.15, 0.45)), ((1.6, 0.3, H - 3.4), (0, L + 0.15, 3.4 + (H - 3.4) / 2)),
], tile=2.0, bevel=0.0)
lib.assign(walls, plaster)
# ceiling beams + skirting + window frame (oak, bevelled)
trim = [((W, 0.25, 0.3), (0, y, H - 0.15)) for y in range(3, int(L), 4)]
trim += [((0.18, L, 0.2), (x, L / 2, H - 0.1)) for x in (-3.3, -1.75, 1.75, 3.3)]  # coffers with the cross beams
trim += [((0.04, L, 0.18), (x, L / 2, 0.09)) for x in (-W / 2 + 0.02, W / 2 - 0.02)]
trim += [((0.12, 0.34, 2.7), (x, L + 0.1, 2.15)) for x in (-0.86, 0.86)]          # jambs
trim += [((1.84, 0.36, 0.14), (0, L + 0.1, 0.84)), ((1.84, 0.34, 0.14), (0, L + 0.1, 3.46))]  # sill, head
trim += [((0.05, 0.08, 2.5), (0, L + 0.05, 2.15)), ((1.6, 0.08, 0.05), (0, L + 0.05, 2.6))]   # mullions
woodtrim = lib.boxes('trim', trim, tile=1.2, bevel=0.012)
lib.assign(woodtrim, oak)
for o in (floor, ceil, walls):
    lib.cull_outside(o, (-W / 2, 0, 0), (W / 2, L + 0.29, H))
floor['lm_weight'] = 2.2   # the floor carries the sun patch and lamp pools: give it texels
ceil['lm_weight'] = 0.7
walls['lm_weight'] = 0.8
# runner rug down the canyon: oxblood border, bottle-green field (the complement, low under the amber pools)
rug_b = lib.boxes('rug_border', [((1.34, 21.0, 0.012), (0, 11.6, 0.006))], tile=1.0, bevel=0.004)
lib.assign(rug_b, lib.flat_material('rug_red', (0.22, 0.045, 0.03), rough=0.95))
rug_f = lib.boxes('rug_field', [((1.1, 20.76, 0.014), (0, 11.6, 0.008))], tile=1.0, bevel=0.003)
lib.assign(rug_f, lib.flat_material('rug_green', (0.04, 0.062, 0.045), rough=0.95))
for r in (rug_b, rug_f):
    r['lm_weight'] = 1.6
static += [floor, ceil, walls, woodtrim, rug_b, rug_f]
col('floor', (W, L, 0.1), (0, L / 2, -0.05))
col('ceiling', (W, L, 0.1), (0, L / 2, H + 0.05))

# ---- shelf canyons: inner pair at x = +-1.55 facing the rail, outer pair at x = +-4.2 ----
SH_H, SH_D, BOARDS = 2.7, 0.34, 6
SPINES = 6  # spine designs in the runtime atlas (src/render/bookSpines.ts), + 1 plain column
shelf_items, book_items = [], []
back_items = []  # outer runs + canyon backs: seen only at a distance, fewer lightmap texels


def shelf_run(x_face, facing, y0, y1, fill=True, items=None):
    """Shelving along Y from y0..y1; front face at x_face, opening toward `facing` (+1 / -1)."""
    shelf_items = back_items if items == 'back' else globals()['shelf_items']
    back_x = x_face - facing * SH_D
    cx = (x_face + back_x) / 2
    ln = y1 - y0
    shelf_items.append(((0.03, ln, SH_H), (back_x - facing * 0.015, (y0 + y1) / 2, SH_H / 2)))  # back panel
    for i in range(BOARDS + 1):
        z = 0.08 + i * (SH_H - 0.12) / BOARDS
        shelf_items.append(((SH_D, ln, 0.035), (cx, (y0 + y1) / 2, z)))
    y = y0
    while y <= y1 + 0.01:
        shelf_items.append(((SH_D + 0.02, 0.05, SH_H), (cx, y, SH_H / 2)))  # uprights every 0.9 m
        y += 0.9
    shelf_items.append(((SH_D + 0.08, ln + 0.1, 0.08), (cx, (y0 + y1) / 2, SH_H + 0.04)))  # crown
    shelf_items.append(((SH_D + 0.04, ln, 0.08), (cx, (y0 + y1) / 2, 0.04)))  # plinth
    # books per board, per bay
    for i in range(BOARDS if fill else 0):
        zb = 0.08 + i * (SH_H - 0.12) / BOARDS + 0.0175
        gap = (SH_H - 0.12) / BOARDS - 0.05
        y = y0 + 0.03
        while y < y1 - 0.05:
            bay_end = y0 + 0.9 * (math.floor((y - y0) / 0.9) + 1) - 0.03
            if rng.random() < 0.06:  # empty patch
                y += rng.uniform(0.1, 0.3)
                continue
            t = rng.uniform(0.022, 0.07)
            if y + t > bay_end:
                y = bay_end + 0.06
                continue
            h = min(gap, rng.uniform(0.17, 0.33))
            d = rng.uniform(0.15, min(0.26, SH_D - 0.03))
            c = rng.choice(BOOKS)
            c = tuple(min(1, v * rng.uniform(0.8, 1.2)) for v in c)
            lean = rng.random() < 0.08
            rx = 0.0
            zc = zb + h / 2
            if lean:  # tilt sideways into the gap it leaves (pivot at the base)
                rx = rng.choice((-1, 1)) * rng.uniform(0.12, 0.3)
                h *= 0.9
                zc = zb + h / 2
                y += h * abs(math.sin(rx)) * 0.6
            fx = x_face - facing * (d / 2 + rng.uniform(0.0, 0.03))
            book_items.append(((d, t, h), (fx, y + t / 2, zc), 0.0, c, rx, rng.randrange(SPINES)))
            y += t + (0.002 if rng.random() < 0.8 else rng.uniform(0.01, 0.05))


for s in (-1, 1):
    shelf_run(s * 1.55, -s, 0.6, 22.5)     # inner canyon walls, gap at the far end before the window
    shelf_run(s * 4.55, -s, 0.6, 24.5, items='back')     # outer runs along the walls
    shelf_run(s * 2.0, s, 0.6, 22.5, fill=False, items='back')  # backs of the canyon face the side aisles
    col(f'canyon{s}', (0.8, 21.9, SH_H + 0.1), (s * 1.78, 11.55, SH_H / 2))
shelves = lib.boxes('shelves', shelf_items, tile=1.0, bevel=0.008)
lib.assign(shelves, oak)
shelves_back = lib.boxes('shelves_back', back_items, tile=1.0, bevel=0.008)
lib.assign(shelves_back, oak)
shelves_back['lm_weight'] = 0.4
static += [shelves, shelves_back]

# ---- corridor obstacles (the letter is 0.15 m; a book is a cliff) ----
obst = []
# fallen atlas bridging the canyon at y=7: thread under (0.9 m) or over (1.1 m)
obst.append(((3.0, 0.42, 0.07), (0, 7.0, 1.45), 0.0, (0.35, 0.07, 0.05)))
col('atlas', (3.0, 0.42, 0.07), (0, 7.0, 1.45))
# a teetering book stack from the floor on the right half at y=12
zz = 0.0
for i in range(14):
    t = rng.uniform(0.04, 0.08)
    obst.append(((rng.uniform(0.9, 1.3), rng.uniform(0.22, 0.32), t), (0.75 + rng.uniform(-0.05, 0.05), 12.0, zz + t / 2),
                 rng.uniform(-0.15, 0.15), rng.choice(BOOKS)))
    zz += t
col('stack', (1.4, 0.34, zz), (0.75, 12.0, zz / 2))
# books sticking out of the left canyon at y=16-17 (a shelf ledge to pass)
for k in range(5):
    obst.append(((0.9, 0.05, 0.28), (-1.1, 16.2 + k * 0.07, 1.62), 0.0, rng.choice(BOOKS)))
col('ledge', (0.9, 0.35, 0.28), (-1.1, 16.34, 1.62))
book_items += [o + (0.0, rng.randrange(SPINES)) for o in obst]
books = lib.boxes('vl_books', book_items, tile=0.3, bevel=0, color_attr='albedo', spine_cols=SPINES + 1)
lib.assign(books, lib.albedo_material('books', 0.65))

# library ladder leaning on the left canyon at y=19.5 (rails + rungs), forces the line right
lad = [((0.05, 0.05, 2.9), (-1.35 + dx, 19.5, 1.35)) for dx in (0, 0.45)]
lad += [((0.5, 0.035, 0.035), (-1.125, 19.5, 0.3 + 0.32 * i)) for i in range(8)]
ladder = lib.boxes('ladder', lad, tile=0.6, bevel=0.006)
lib.assign(ladder, oak)
static.append(ladder)
col('ladder', (0.55, 0.1, 2.9), (-1.125, 19.5, 1.35))

# ---- lights: pendant amber lamps over the canyon + the low window sun ----
brass = lib.flat_material('brass', (0.55, 0.38, 0.14), rough=0.35, metal=1.0)
bulb = lib.flat_material('bulb', (1, 0.8, 0.5), emit=(1.0, 0.62, 0.28), emit_strength=25)
shades, rods = [], []
for y in (3.5, 9.5, 15.0, 21.0):
    shades.append((0.26, 0.05, 0.2, (0, y, 3.33)))
    lib.point((0, y, 3.75), power=30, color=(1.0, 0.7, 0.45), radius=0.1)  # spill up onto the ceiling
    rods.append(((0.012, 0.012, H - 3.42), (0, y, 3.42 + (H - 3.42) / 2)))
    lib.spot((0, y, 3.2), power=520, color=(1.0, 0.6, 0.28), cone_deg=140, blend=0.85, radius=0.06)
    for sx in (-3.3, 3.3):  # aisle lamps, dimmer
        lib.point((sx, y + 2, 3.0), power=60, color=(1.0, 0.6, 0.3), radius=0.05)
shade = lib.cones('shades', shades)
lib.assign(shade, brass)
rod = lib.boxes('rods', rods, tile=0.5, bevel=0)
lib.assign(rod, brass)
bulbs = lib.boxes('bulbs', [((0.11, 0.11, 0.07), (0, y, 3.27)) for y in (3.5, 9.5, 15.0, 21.0)], bevel=0)
lib.assign(bulbs, bulb)
static += [shade, rod]
# wainscot on the end walls: dado rail, raised panels, skirting (oak), breaks the flat plaster
wain = []
for yw, sgn in ((0.0, 1), (L, -1)):
    for x0, x1 in ((-W / 2, -0.92), (0.92, W / 2)) if yw == L else ((-W / 2, W / 2),):
        wain.append(((x1 - x0, 0.03, 1.05), ((x0 + x1) / 2, yw + sgn * 0.015, 0.525)))
        wain.append(((x1 - x0, 0.06, 0.05), ((x0 + x1) / 2, yw + sgn * 0.03, 1.07)))
        x = x0 + 0.08
        while x + 0.7 < x1:
            wain.append(((0.62, 0.025, 0.7), (x + 0.31, yw + sgn * 0.04, 0.55)))
            x += 0.72
panel = lib.boxes('wainscot', wain, tile=1.0, bevel=0.008)
lib.assign(panel, oak)
static.append(panel)
# ---- reading corner at the far end (seen from the window cam): oak table, Poly Haven lamp + encyclopedia set,
# Props are decimated (encyclopedia 67k -> ~13k tris) and baked with the room.
import bpy


def prop(mid, loc, rot_z=0.0, ratio=1.0, name=None):
    obs = lib.import_gltf(os.path.join(lib.RAW, 'model', mid, mid + '_1k.gltf'), loc=loc, rot_z=rot_z)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if ratio < 1.0:
        d = ob.modifiers.new('dec', 'DECIMATE')
        d.ratio = ratio
    ob.name = name or mid
    return ob


TX, TY, TZ = -2.7, 24.1, 0.76
table = [((1.7, 0.85, 0.05), (TX, TY, TZ - 0.025))]
table += [((0.06, 0.06, TZ - 0.05), (TX + dx, TY + dy, (TZ - 0.05) / 2)) for dx in (-0.78, 0.78) for dy in (-0.36, 0.36)]
table += [((1.5, 0.03, 0.08), (TX, TY + dy, TZ - 0.09)) for dy in (-0.38, 0.38)]  # aprons
rt = lib.boxes('reading_table', table, tile=1.0, bevel=0.006)
lib.assign(rt, oak)
lamp = prop('desk_lamp_arm_01', (TX + 0.55, TY + 0.15, TZ), rot_z=math.radians(200), ratio=0.4)
ency = prop('book_encyclopedia_set_01', (TX - 0.05, TY + 0.1, TZ), rot_z=math.radians(12), ratio=0.2)

lib.point((TX + 0.35, TY + 0.05, TZ + 0.45), power=18, color=(1.0, 0.68, 0.38), radius=0.04)  # the lamp's pool
static += [rt, lamp, ency]

lib.sun((66, 0, 188), strength=9.0, color=(1.0, 0.78, 0.52), angle_deg=1.5)
lib.world_hdri(os.path.join(lib.RAW, 'hdri', 'kiara_1_dawn', 'kiara_1_dawn_2k.hdr'), strength=0.5)
# sky card beyond the window (unlit glow, not baked)
sky = lib.boxes('sky', [((6, 0.05, 5), (0, L + 3.0, 2.2))], bevel=0)
lib.assign(sky, lib.flat_material('skycard', (1, 0.8, 0.6), emit=(1.0, 0.78, 0.55), emit_strength=3))
sky.hide_render = True  # don't let it light the bake; the sun does

rail = [(0, 0.5, 1.3), (0, 8, 1.35), (0, 16, 1.5), (0, 23, 1.9), (0, L + 0.6, 2.15)]
size, spp = (1024, 24) if DRAFT else (2048, 96)
path, scale, bake_s = lib.lightmap_bake(static, 'library', rail, size=size, samples=spp, dens_near=150 if not DRAFT else 60, dens_far=40 if not DRAFT else 16)
lib.vertex_bake([books], scale, samples=spp)
sky.hide_render = False
cams = [
    {'name': 'canyon', 'pos': [0, 1.2, 1.35], 'look': [0, 14, 1.6]},
    {'name': 'atlas', 'pos': [0.2, 5.0, 1.15], 'look': [0.1, 9, 1.3]},
    {'name': 'books_close', 'pos': [-1.0, 9.0, 1.5], 'look': [-1.6, 10.2, 1.3]},
    {'name': 'window', 'pos': [0, 17.5, 1.7], 'look': [0, 26, 2.2]},
    {'name': 'corner', 'pos': [-0.4, 21.6, 1.55], 'look': [-2.6, 24.6, 0.9]},
]
cams3 = [{'name': c['name'], 'pos': lib._to_three(c['pos']), 'look': lib._to_three(c['look'])} for c in cams]
lib.export_space('library', static + [books, bulbs, sky], colliders, rail, extra={
    'lightmap': 'library_lm.png', 'lightmapScale': round(scale, 4), 'bakeSeconds': round(bake_s, 1),
    'keyDir': lib._to_three((0, -0.906, -0.42)), 'fog': {'color': '#3d3226', 'density': 0.05},
    'palette': {'key': '#f0a050', 'complement': '#1f3a2c'}, 'cams': cams3})
