"""Shared set-dressing kit on top of lib.py: arched openings, real books, tomes, lamps, rail light probes."""
import bpy, bmesh, math, time
from mathutils import Vector, Matrix
import lib

COLS = 14            # spine atlas columns (src/render/bookSpines.ts): 12 designs, plain cloth, page edges
PLAIN, PAGES = 12, 13
CREAM = (0.62, 0.53, 0.38)


def arch_prism(name, w, h, depth, loc, axis='y', segs=14, rise=None):
    """Solid with a round-arched top: w wide, h tall to the crown, `depth` along axis. Used as a cutter or a pane."""
    rise = w / 2 if rise is None else rise
    pts = [(-w / 2, 0), (w / 2, 0)]
    pts += [(w / 2 * math.cos(a), h - rise + rise * math.sin(a)) for a in [math.pi * i / segs for i in range(segs + 1)]]
    bm = bmesh.new()
    f = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(f)
    bm.faces.new(b[::-1])
    n = len(pts)
    for i in range(n):
        bm.faces.new((f[(i + 1) % n], f[i], b[i], b[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    if axis == 'x':
        ob.rotation_euler = (0, 0, math.pi / 2)
    return ob


def cut(ob, cutters, tile):
    """Boolean the cutters out of ob, then redo its world-scale UVs."""
    for c in cutters:
        m = ob.modifiers.new('cut', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', c, 'EXACT'
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    ob.data = me
    lib.box_uv(ob, tile)
    for c in cutters:
        bpy.data.objects.remove(c)


def arch_trim(name, w, h, loc, axis, prof=(0.14, 0.2), segs=18, rise=None, sill=True):
    """Moulded frame around an arched opening: a rectangular profile swept along jambs and arch, plus a sill."""
    rise = w / 2 if rise is None else rise
    t, d = prof
    path = [(-w / 2, 0)] + [(w / 2 * math.cos(a), h - rise + rise * math.sin(a)) for a in [math.pi - math.pi * i / segs for i in range(segs + 1)]] + [(w / 2, 0)]
    bm = bmesh.new()
    rings = []
    for i, (x, z) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tx, tz) or 1
        nx, nz = -tz / l, tx / l  # outward
        prof_pts = [(0, -d / 2), (t * 0.55, -d / 2), (t * 0.7, -d * 0.36), (t, -d * 0.36), (t, d * 0.36), (t * 0.7, d * 0.36), (t * 0.55, d / 2), (0, d / 2)]
        rings.append([bm.verts.new((x + nx * o, y, z + nz * o)) for o, y in prof_pts])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(8):
            bm.faces.new((r0[k], r0[(k + 1) % 8], r1[(k + 1) % 8], r1[k]))
    if sill:
        r = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector((w + 0.5, d + 0.22, 0.09)), verts=r['verts'])
        bmesh.ops.translate(bm, vec=Vector((0, 0, -0.045)), verts=r['verts'])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if axis == 'x':
        me.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
    me.transform(Matrix.Translation(Vector(loc)))
    lib.box_uv(ob, 1.0)
    return ob


class BookMesh:
    """Accumulates books into one mesh with an 'albedo' attribute and spine-atlas UVs, for lib.vertex_bake."""

    def __init__(self):
        self.v, self.f, self.c, self.uv = [], [], [], []

    def quad(self, p, col, uvs, n=1):
        if n > 1:   # strips along p0->p1, so a long book is not lit by its two buried ends
            L = lambda a, b, t: tuple(q + (r - q) * t for q, r in zip(a, b))
            for k in range(n):
                a, b = k / n, (k + 1) / n
                self.quad([L(p[0], p[1], a), L(p[0], p[1], b), L(p[3], p[2], b), L(p[3], p[2], a)], col,
                          [L(uvs[0], uvs[1], a), L(uvs[0], uvs[1], b), L(uvs[3], uvs[2], b), L(uvs[3], uvs[2], a)])
            return
        i = len(self.v)
        self.v += p
        self.f.append((i, i + 1, i + 2, i + 3))
        self.c += [col] * 4
        self.uv += uvs

    def flat(self, p, col, column, vary=False, n=1):
        u = (column + 0.5) / COLS
        uvs = [((column + 0.1) / COLS, 0.1), ((column + 0.9) / COLS, 0.1), ((column + 0.9) / COLS, 0.9), ((column + 0.1) / COLS, 0.9)] if vary else [(u, 0.5)] * 4
        self.quad(p, col, uvs, n)

    def shelved(self, fx, facing, y, zb, t, h, d, col, design, rx=0.0, side0=True, side1=True):
        """Upright book, rounded spine at x = fx facing +-1, spanning y..y+t. Hidden faces are skipped."""
        bulge = min(0.012, t * 0.22)
        prof = [(0, -bulge), (0.28 * t, 0), (0.72 * t, 0), (t, -bulge)]  # (along y, depth offset)
        cr, sr = math.cos(rx), math.sin(rx)

        def P(yy, zz, xx):
            return (fx + facing * xx, y + yy * cr - zz * sr, zb + max(0, yy * sr) + zz * cr)
        def face(pts, c, uvs):
            self.quad(pts if facing > 0 else pts[::-1], c, uvs if facing > 0 else uvs[::-1])
        for (a, oa), (b, ob_) in zip(prof, prof[1:]):
            ua, ub = (design + a / t) / COLS, (design + b / t) / COLS
            face([P(a, 0, oa), P(b, 0, ob_), P(b, h, ob_), P(a, h, oa)], col, [(ua, 0), (ub, 0), (ub, 1), (ua, 1)])
        e = (PAGES + 0.5) / COLS
        pu = [((PAGES + 0.05) / COLS, 0.0), ((PAGES + 0.95) / COLS, 0.0), ((PAGES + 0.95) / COLS, 0.5), ((PAGES + 0.05) / COLS, 0.5)]
        b = bulge + 0.004
        face([P(0, h - 0.004, -b), P(t, h - 0.004, -b), P(t, h - 0.004, -d), P(0, h - 0.004, -d)], CREAM, pu)
        if side0:
            self.flat_face(face, [P(0, 0, -d), P(0, 0, -bulge), P(0, h, -bulge), P(0, h, -d)], col)
        if side1:
            self.flat_face(face, [P(t, 0, -bulge), P(t, 0, -d), P(t, h, -d), P(t, h, -bulge)], col)

    def flat_face(self, face, pts, col):
        u = (PLAIN + 0.5) / COLS
        face(pts, col, [(u - 0.02, 0.1), (u + 0.02, 0.1), (u + 0.02, 0.9), (u - 0.02, 0.9)])

    def tome(self, size, loc, rz, col, design, spine='-y', tilt=None):
        """A closed book lying flat: size = (length along spine, width, thickness), centred at loc. Cover boards
        overhang a cream page block; the spine faces -y (toward the player) before rotation rz."""
        L, W, T_ = size
        cv = min(0.014, T_ * 0.16)
        M = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rz, 4, 'Z') @ (tilt or Matrix.Identity(4))
        s = -1 if spine == '-y' else 1

        def box(x0, x1, y0, y1, z0, z1, c, colu, skip=''):
            fs = {
                '-y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], '+y': [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)],
                '-x': [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], '+x': [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)],
                '+z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], '-z': [(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)],
            }
            for k, p in fs.items():
                if k in skip:
                    continue
                q = [tuple(M @ Vector(v)) for v in p]
                n = 1 if 'x' in k else max(1, math.ceil(L / 0.6))
                if colu == PAGES:  # stripes run along the page edges
                    self.quad(q, c, [((PAGES + 0.05) / COLS, 0), ((PAGES + 0.05) / COLS, 1), ((PAGES + 0.95) / COLS, 1), ((PAGES + 0.95) / COLS, 0)], n)
                elif colu < PLAIN and k == ('-y' if s < 0 else '+y'):  # title reads along the length
                    self.quad(q, c, [(colu / COLS, 1), (colu / COLS, 0), ((colu + 1) / COLS, 0), ((colu + 1) / COLS, 1)], n)
                else:
                    self.flat(q, c, PLAIN, n=n)
        x0, x1, y0, y1 = -L / 2, L / 2, -W / 2, W / 2
        # boards stop short of the spine block: coincident faces bake black when the book lies exactly square
        b0, b1 = (y0 + cv + 0.001, y1) if s < 0 else (y0, y1 - cv - 0.001)
        box(x0, x1, b0, b1, -T_ / 2, -T_ / 2 + cv, col, PLAIN)
        box(x0, x1, b0, b1, T_ / 2 - cv, T_ / 2, col, PLAIN)
        if s < 0:
            box(x0, x1, y0, y0 + cv, -T_ / 2, T_ / 2, col, design)
        else:
            box(x0, x1, y1 - cv, y1, -T_ / 2, T_ / 2, col, design)
        ins = 0.018
        box(x0 + ins, x1 - ins, y0 + (cv if s < 0 else ins), y1 - (ins if s < 0 else cv), -T_ / 2 + cv, T_ / 2 - cv, CREAM, PAGES, skip='+z-z')

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        uvl = me.uv_layers.new(name='UVMap')
        uvl.data.foreach_set('uv', [c for uv in self.uv for c in uv])
        ca = me.color_attributes.new('albedo', 'FLOAT_COLOR', 'CORNER')
        ca.data.foreach_set('color', [x for c in self.c for x in (*c, 1.0)])
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def lathe(name, prof, loc, segs=20, mat=None, tile=0.5):
    """Surface of revolution: prof = [(radius, z)]."""
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    lib.box_uv(ob, tile)
    if mat:
        lib.assign(ob, mat)
    return ob


def paper_lantern(r, loc, mat, rib_mat, ribs=9, segs=30):
    """A paper globe on bamboo hoops: the skin sags between the hoops, so the glow reads as a made thing. Returns its parts."""
    prof, hoops = [], []
    n = ribs * 3
    for i in range(n + 1):
        a = math.radians(-76 + 152 * i / n)
        k = 1 - 0.035 * math.sin(math.pi * (i % 3) / 3) * (1 if i % 3 else 0) * 1.15
        prof.append((r * math.cos(a) * k, r * 0.94 * math.sin(a)))
        if i % 3 == 0:
            hoops.append((r * math.cos(a), r * 0.94 * math.sin(a)))
    parts = [lathe('lantern', prof, loc, segs, mat)]
    for q, z in hoops:
        parts.append(lathe('hoop', [(q + 0.002, z - 0.0035), (q + 0.007, z), (q + 0.002, z + 0.0035)], loc, segs, rib_mat))
    return parts


def disc(name, r, depth, loc, face='-y', segs=32, tile=0.6):
    """Flat round plate facing -y (toward the player) or along +-x."""
    ob = lathe(name, [(0.0, 0.0), (r, 0.0), (r, depth), (0.0, depth)], (0, 0, 0), segs, tile=tile)
    for f in ob.data.polygons:
        f.use_smooth = False
    rot = {'-y': Matrix.Rotation(math.pi / 2, 4, 'X'), '+x': Matrix.Rotation(math.pi / 2, 4, 'Y'), '-x': Matrix.Rotation(-math.pi / 2, 4, 'Y')}[face]
    ob.data.transform(Matrix.Translation(Vector(loc)) @ rot)
    return ob


def stamp_picture(add, w, h, loc, face, frame_mat, seed, tag):
    """A framed giant postage stamp: cream border, painted sky, sun and two hills. face: '-y', '+x', '-x'."""
    import random
    r = random.Random(seed)
    sky, hill, hill2, sun = r.choice([((0.16, 0.30, 0.33), (0.05, 0.13, 0.11), (0.09, 0.20, 0.15), (0.75, 0.45, 0.15)), ((0.55, 0.28, 0.13), (0.16, 0.06, 0.05), (0.30, 0.11, 0.07), (0.85, 0.65, 0.3)),
                                      ((0.10, 0.14, 0.27), (0.03, 0.04, 0.09), (0.06, 0.09, 0.17), (0.75, 0.68, 0.5))])
    yaw = {'-y': 0, '+x': math.pi / 2, '-x': -math.pi / 2}[face]
    M = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(yaw, 4, 'Z')

    def put(ob, mat, lw=0.8):
        ob.data.transform(M)
        add(ob, mat, lw)
    t = 0.09
    put(lib.boxes(f'frame{tag}', [((w + 2 * t, 0.07, t), (0, -0.035, s * (h + t) / 2)) for s in (-1, 1)] + [((t, 0.07, h), (s * (w + t) / 2, -0.035, 0)) for s in (-1, 1)], tile=0.8, bevel=0.012), frame_mat)
    put(lib.box(f'mount{tag}', (w, 0.02, h), (0, -0.01, 0), bevel=0), lib.flat_material('mount', (0.62, 0.53, 0.38), rough=0.9))
    iw, ih = w * 0.8, h * 0.82
    put(lib.box(f'psky{tag}', (iw, 0.01, ih), (0, -0.024, 0), bevel=0), lib.flat_material(f'psky{tag}', sky, rough=0.8))
    put(disc(f'psun{tag}', min(w, h) * 0.13, 0.006, (r.uniform(-0.2, 0.2) * w, -0.03, h * 0.16), segs=24), lib.flat_material(f'psun{tag}', sun, rough=0.8))

    def ridge(name, base, amp, y, mat, ph):
        n = 14
        v, f = [], []
        for i in range(n + 1):
            x = -iw / 2 + iw * i / n
            z = -ih / 2 + ih * (base + amp * math.sin(i * 0.55 + ph) * math.cos(i * 0.21 + ph * 2))
            v += [(x, y, -ih / 2), (x, y, z)]
        for i in range(n):
            f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        me = bpy.data.meshes.new(name)
        me.from_pydata(v, [], f)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        lib.box_uv(ob, 1.0)
        put(ob, lib.flat_material(name, mat, rough=0.8))
    ridge(f'ph2{tag}', 0.45, 0.13, -0.034, hill2, r.uniform(0, 6))
    ridge(f'ph1{tag}', 0.26, 0.1, -0.038, hill, r.uniform(0, 6))


def join(obs, name):
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    return ob


def bake_probes(points, samples=64):
    """Ambient cube per rail point: irradiance/pi arriving at the 6 axis directions, as three.js axes
    [+x,-x,+y,-y,+z,-z] x rgb. Lights the dart and other moving things."""
    bm = bmesh.new()
    order = []
    for p in points:
        c = Vector(p)
        for ax in range(3):
            for sg in (1, -1):
                n = Vector([sg if i == ax else 0 for i in range(3)])
                u = Vector([1 if i == (ax + 1) % 3 else 0 for i in range(3)])
                w = n.cross(u)
                q = [bm.verts.new(c + n * 0.02 + u * a * 0.02 + w * b * 0.02) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                bm.faces.new(q)
                order.append((ax, sg))
    me = bpy.data.meshes.new('probes')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('probes', me)
    bpy.context.scene.collection.objects.link(ob)
    lib.assign(ob, lib.flat_material('probe', (0.8, 0.8, 0.8)))
    lit = me.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = lit
    sc = bpy.context.scene
    lib.setup_cycles(samples)
    sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_color = False
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE')
    lib.log(f'{len(points)} probes in {time.time() - t:.1f}s')
    d = me.color_attributes['lit'].data
    faces = []
    for p in me.polygons:
        cs = [d[i].color for i in p.loop_indices]
        faces.append([sum(c[k] for c in cs) / 4 for k in range(3)])
    out = []
    for i in range(len(points)):
        f = faces[i * 6:i * 6 + 6]  # blender +x -x +y -y +z -z -> three +x -x +y(=bz) -y +z(=-by) -z(=by)
        out.append([round(v, 4) for face in (f[0], f[1], f[4], f[5], f[3], f[2]) for v in face])
    bpy.data.objects.remove(ob)
    return out


def rail_points(rail, step=1.0):
    """Catmull-Rom samples about every `step` metres, same curve as src/sim/rail.ts. Returns (points, total length)."""
    P = [Vector(p) for p in rail]
    at = lambda i: P[max(0, min(len(P) - 1, i))]
    raw = []
    for i in range(len(P) - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for k in range(40):
            t = k / 40
            raw.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    raw.append(P[-1])
    cum = [0.0]
    for a, b in zip(raw, raw[1:]):
        cum.append(cum[-1] + (b - a).length)
    n = max(1, round(cum[-1] / step))
    out, j = [], 0
    for i in range(n + 1):
        s = cum[-1] * i / n
        while j < len(raw) - 2 and cum[j + 1] < s:
            j += 1
        out.append(raw[j].lerp(raw[j + 1], min(1, (s - cum[j]) / max(1e-9, cum[j + 1] - cum[j]))))
    return out, cum[-1]


class Stage:
    """What every build_<space>.py collects: lightmapped meshes, unbaked metal/glow, moving hazards, colliders."""

    def __init__(self):
        self.static, self.colliders, self.anims, self.plain, self.sky = [], [], [], [], []

    def col(self, name, size, loc, anim=None, node=None, rot=(0, 0, 0)):
        import json
        c = lib.box('col_' + name, size, loc, bevel=0)
        c.rotation_euler = rot
        if anim:
            c['anim'], c['node'] = json.dumps(anim), node
        c.hide_render = True
        self.colliders.append(c)

    def add(self, ob, mat, weight=1.0):
        lib.assign(ob, mat)
        ob['lm_weight'] = weight
        self.static.append(ob)
        return ob

    def dress(self, ob, mat):
        """Unbaked small metal/glass/emissive piece, lit by the captured env only."""
        lib.assign(ob, mat)
        self.plain.append(ob)
        return ob

    def prop(self, mid, loc, rot_z=0.0, ratio=1.0, scale=1.0, rot=None, keep=None, weight=0.8):
        """A Poly Haven model. keep = indices of its objects to use (some files are sets laid side by side)."""
        import os
        obs = lib.import_gltf(os.path.join(lib.RAW, 'model', mid, mid + '_1k.gltf'), loc=(0, 0, 0))
        if keep is not None:
            drop, obs = [o for i, o in enumerate(obs) if i not in keep], [o for i, o in enumerate(obs) if i in keep]
            for o in drop:
                bpy.data.objects.remove(o)
        o = join(obs, mid)
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if keep is not None:   # recentre a piece taken out of a set
            c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
            zlo = min(v.co.z for v in o.data.vertices)
            o.data.transform(Matrix.Translation((-c.x, -c.y, -zlo)))
        M = Matrix.Translation(Vector(loc)) @ (rot.to_4x4() if rot else Matrix.Rotation(rot_z, 4, 'Z')) @ Matrix.Scale(scale, 4)
        o.data.transform(M)
        o['kit_used'] = 1
        if ratio < 1:
            o.modifiers.new('dec', 'DECIMATE').ratio = ratio
        o['lm_weight'] = weight
        self.static.append(o)
        return o

    def area(self, loc, aim, w, h, power, color=(0.62, 0.82, 1.0)):
        a = bpy.data.lights.new('area', 'AREA')
        a.shape, a.size, a.size_y, a.energy, a.color = 'RECTANGLE', w, h, power, color
        o = bpy.data.objects.new('area', a)
        bpy.context.scene.collection.objects.link(o)
        o.location, o.rotation_mode = loc, 'QUATERNION'
        o.rotation_quaternion = Vector(aim).to_track_quat('-Z', 'Y')


class Quads:
    """Free quads and triangles with world-scale UVs that follow each face's own slope (roofs, walls, gables)."""

    def __init__(self, tile=1.0):
        self.v, self.f, self.uv, self.tile = [], [], [], tile

    def face(self, pts, tile=None):
        t = tile or self.tile
        p = [Vector(q) for q in pts]
        n = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
        u = Vector((1, 0, 0)) if abs(n.z) > 0.999 else Vector((0, 0, 1)).cross(n).normalized()
        w = n.cross(u)
        i = len(self.v)
        self.v += [tuple(q) for q in p]
        self.f.append(tuple(range(i, i + len(p))))
        self.uv += [(q.dot(u) / t, q.dot(w) / t) for q in p]

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', [c for uv in self.uv for c in uv])
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def sheet_mesh(name, rows, cols=10, fold=0.035, waves=2.5, seed=0, thick=0.0):
    """Hanging cloth in the x/z plane, top edge at z=0. rows = [(z, x_left, x_right)] top to bottom. Folds deepen
    downward. Normals point to +y, the lit side: the letter sees the baked sunlight glowing through the cloth."""
    import random
    r = random.Random(seed)
    ph, ph2 = r.uniform(0, 6), r.uniform(0, 6)
    z0, z1 = rows[0][0], rows[-1][0]
    v, f, uv = [], [], []
    for z, a, b in rows:
        k = 0.25 + 0.75 * (z0 - z) / max(z0 - z1, 1e-3)
        for i in range(cols + 1):
            t = i / cols
            x = a + (b - a) * t
            y = k * fold * (math.sin(x * waves * 6.283 + ph) + 0.5 * math.sin(x * waves * 11 + ph2 + z * 2))
            sag = -0.03 * 4 * t * (1 - t) * (1 - k)
            v.append((x, y, z + sag))
            uv.append((x, z))
    n = cols + 1
    for j in range(len(rows) - 1):
        for i in range(cols):
            f.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    u = me.uv_layers.new(name='UVMap').data
    for l in me.loops:
        u[l.index].uv = uv[l.vertex_index]
    me.update()
    if me.polygons[0].normal.y < 0:
        me.flip_normals()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob
