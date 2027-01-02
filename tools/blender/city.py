"""City kit: buildings with real window units, roofs, chimneys, water tanks, aerials, washing lines, birds.
Boxes and quads are collected per material and flushed into one mesh per batch, so a block of houses is a few draws."""
import math, random, json
import bpy
from mathutils import Matrix, Vector
import lib, kit


class City:
    def __init__(self, st, seed=5, lit=0.1):
        self.st, self.r, self.lit, self.n = st, random.Random(seed), lit, 0
        B = lib.ph_material
        F = lib.flat_material
        self.m = {
            'brick': B('red_brick_03', tint=(0.95, 0.80, 0.74)), 'brick2': B('worn_brick_wall', tint=(0.92, 0.84, 0.78)),
            'stucco': B('plastered_wall_03', tint=(0.86, 0.70, 0.60)), 'stucco2': B('plastered_wall_03', tint=(0.58, 0.66, 0.72)),
            'gravel': B('tarred_gravel', tint=(1.55, 1.34, 1.18)), 'tiles': B('clay_roof_tiles_02'), 'slate': B('grey_roof_01'),
            'stone': B('brushed_concrete', tint=(1.0, 0.94, 0.86)), 'asphalt': B('asphalt_02'), 'tin': B('corrugated_iron_02'),
            'wood': B('wood_floor_worn', tint=(0.80, 0.66, 0.56)),
            'frame': F('frame', (0.62, 0.58, 0.50), rough=0.6), 'frame2': F('frame2', (0.16, 0.24, 0.24), rough=0.6), 'clay': F('claypot', (0.50, 0.20, 0.11), rough=0.85),
            'lead': F('lead', (0.20, 0.215, 0.24), rough=0.7),
        }
        self.glass = F('glass', (0.30, 0.34, 0.42), rough=0.12, metal=0.9)
        self.warm = F('litglass', (1, 0.8, 0.5), emit=(1.0, 0.62, 0.28), emit_strength=2.2)
        self.water = F('puddle', (0.62, 0.62, 0.70), rough=0.05, metal=1.0)
        self.iron = F('cityiron', (0.045, 0.045, 0.055), rough=0.55, metal=0.5)
        self.begin()

    def begin(self):
        self.b, self.q, self.gl, self.wl, self.ir = {}, {}, kit.Quads(1), kit.Quads(1), []

    def box(self, mat, size, loc, rz=0.0):
        self.b.setdefault(mat, []).append((size, loc, rz))

    def quad(self, mat, pts, tile=2.0):
        self.q.setdefault(mat, kit.Quads(tile)).face(pts, tile)

    def flush(self, weight=0.5, bevel=0.0):
        """Turn everything collected since begin() into meshes."""
        self.n += 1
        for k, items in self.b.items():
            self.st.add(lib.boxes(f'city_{k}_{self.n}', items, tile=1.6, bevel=bevel), self.m[k], weight)
        for k, q in self.q.items():
            self.st.add(q.build(f'cityq_{k}_{self.n}'), self.m[k], weight)
        for q, m, nm in ((self.gl, self.glass, 'glass'), (self.wl, self.warm, 'lit')):
            if q.f:
                self.st.dress(q.build(f'{nm}_{self.n}'), m)
        if self.ir:
            self.st.dress(lib.boxes(f'iron_{self.n}', self.ir, bevel=0), self.iron)
        self.begin()

    # -------------------------------------------------- buildings
    def window(self, x, y, z, w, h, n, fine=False, frame='frame'):
        """A window unit on a wall whose outward normal is n = '-y', '+x' or '-x'. (x, y, z) = centre of its sill."""
        nx, ny = {'-y': (0, -1), '+x': (1, 0), '-x': (-1, 0)}[n]
        tx, ty = -ny, nx   # right-hand tangent seen from outside

        def bx(mat, a, zz, l, hh, out, d):
            self.box(mat, (abs(tx) * l + abs(nx) * d, abs(ty) * l + abs(ny) * d, hh), (x + tx * a + nx * out, y + ty * a + ny * out, zz))

        def pane(q, o):
            p = [(x + tx * a + nx * o, y + ty * a + ny * o, zz) for a, zz in ((-w / 2, z), (w / 2, z), (w / 2, z + h), (-w / 2, z + h))]
            q.face(p)
        pane(self.wl if self.r.random() < self.lit else self.gl, 0.02)
        bx('stone', 0, z - 0.05, w + 0.3, 0.1, 0.07, 0.16)
        if fine:
            for s in (-1, 1):
                bx(frame, s * (w / 2), z + h / 2, 0.09, h, 0.05, 0.1)
            bx(frame, 0, z + h, w + 0.09, 0.09, 0.05, 0.1)
            bx(frame, 0, z + h * 0.52, w, 0.06, 0.035, 0.05)
            bx(frame, 0, z + h * 0.26, 0.04, h * 0.5, 0.03, 0.04)
            bx(frame, 0, z + h * 0.76, 0.04, h * 0.46, 0.03, 0.04)
            bx('stone', 0, z + h + 0.14, w + 0.35, 0.2, 0.05, 0.1)
        else:
            bx(frame, 0, z + h * 0.5, w, 0.06, 0.03, 0.05)
            bx(frame, 0, z + h * 0.5, 0.05, h, 0.03, 0.05)
            bx('stone', 0, z + h + 0.09, w + 0.25, 0.16, 0.04, 0.09)

    def building(self, x0, x1, y0, y1, top, wall='brick', faces='-y+x-x', zbot=-16.0, fine=False, win=(0.95, 1.55), pitch=(2.0, 3.1), roof='gravel', parapet=0.45, skip=None, zwin=-9.5):
        """Walls, cornice, parapet, roof and window grid. skip(face, a, z) -> True leaves a window out."""
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        W = {'-y': [(x0, y0), (x1, y0)], '+x': [(x1, y0), (x1, y1)], '-x': [(x0, y1), (x0, y0)], '+y': [(x1, y1), (x0, y1)]}
        for f in ('-y', '+x', '-x', '+y'):
            if f not in faces:
                continue
            (ax, ay), (bx, by) = W[f]
            self.quad(wall, [(ax, ay, zbot), (bx, by, zbot), (bx, by, top), (ax, ay, top)], 1.9)
            if f == '+y':
                continue
            ln = math.hypot(bx - ax, by - ay)
            k = max(1, int((ln - 0.7) / pitch[0]))
            z = top - 0.75 - win[1]
            fr = self.r.choice(('frame', 'frame', 'frame2'))
            while z > zwin:
                for i in range(k):
                    a = (i + 0.5) / k
                    if not (skip and skip(f, a * ln, z)):
                        self.window(ax + (bx - ax) * a, ay + (by - ay) * a, z, win[0], win[1], f, fine, fr)
                z -= pitch[1]
        if roof:
            self.quad(roof, [(x0, y0, top), (x1, y0, top), (x1, y1, top), (x0, y1, top)], 2.4)
        t, p = 0.24, parapet
        if p:
            for s, l in (((x1 - x0, t, p), (cx, y0 + t / 2, top + p / 2)), ((x1 - x0, t, p), (cx, y1 - t / 2, top + p / 2)),
                         ((t, y1 - y0 - 2 * t, p), (x0 + t / 2, cy, top + p / 2)), ((t, y1 - y0 - 2 * t, p), (x1 - t / 2, cy, top + p / 2))):
                self.box(wall, s, l)
            for s, l in (((x1 - x0 + 0.1, t + 0.12, 0.08), (cx, y0 + t / 2, top + p + 0.04)), ((x1 - x0 + 0.1, t + 0.12, 0.08), (cx, y1 - t / 2, top + p + 0.04)),
                         ((t + 0.12, y1 - y0 - 0.3, 0.079), (x0 + t / 2, cy, top + p + 0.039)), ((t + 0.12, y1 - y0 - 0.3, 0.079), (x1 - t / 2, cy, top + p + 0.039))):
                self.box('stone', s, l)
            self.box('stone', (x1 - x0 + 0.3, 0.16, 0.22), (cx, y0 - 0.07, top - 0.25))
            for x in (x0 - 0.07, x1 + 0.07):
                self.box('stone', (0.16, y1 - y0, 0.219), (x, cy, top - 0.25))

    def gable_roof(self, x0, x1, y0, y1, eave, ridge, mat='tiles', axis='x'):
        """Pitched roof; its ridge runs along axis."""
        if axis == 'x':
            ym = (y0 + y1) / 2
            self.quad(mat, [(x0, y0, eave), (x1, y0, eave), (x1, ym, ridge), (x0, ym, ridge)], 2.0)
            self.quad(mat, [(x1, y1, eave), (x0, y1, eave), (x0, ym, ridge), (x1, ym, ridge)], 2.0)
            for x, o in ((x0, 1), (x1, 0)):
                p = [(x, y1, eave), (x, y0, eave), (x, ym, ridge)]
                self.quad('stucco', p if o else p[::-1], 2.0)
            self.box('lead', (x1 - x0, 0.1, 0.09), ((x0 + x1) / 2, y0 - 0.04, eave))
        else:
            xm = (x0 + x1) / 2
            self.quad(mat, [(x1, y0, eave), (x1, y1, eave), (xm, y1, ridge), (xm, y0, ridge)], 2.0)
            self.quad(mat, [(x0, y1, eave), (x0, y0, eave), (xm, y0, ridge), (xm, y1, ridge)], 2.0)
            self.quad('stucco', [(x0, y0, eave), (x1, y0, eave), (xm, y0, ridge)], 2.0)

    # -------------------------------------------------- rooftop furniture
    def chimney(self, x, y, z, h, w=1.2, d=0.7, pots=3, mat='brick2', col=None):
        st, b = self.st, 0.018
        st.add(lib.boxes('chim', [((w, d, h), (x, y, z + h / 2)), ((w + 0.1, d + 0.1, 0.1), (x, y, z + h * 0.82)), ((w + 0.08, d + 0.08, 0.22), (x, y, z + h - 0.12))], tile=1.5, bevel=b), self.m[mat], 1.2)
        st.add(lib.boxes('chimcap', [((w + 0.24, d + 0.24, 0.12), (x, y, z + h + 0.06)), ((w + 0.12, d + 0.12, 0.25), (x, y, z + 0.12))], tile=1.2, bevel=0.025), self.m['stone'], 1.1)
        for i in range(pots):
            px, ph = x + (i - (pots - 1) / 2) * w / max(pots, 1) * 0.95, 0.34 + 0.13 * ((i * 7 + int(y)) % 3)
            st.add(kit.lathe('pot', [(0.15, 0.0), (0.13, 0.08), (0.105, ph - 0.1), (0.14, ph - 0.06), (0.14, ph), (0.095, ph), (0.09, ph * 0.4)], (px, y, z + h + 0.12), 12), self.m['clay'], 0.9)
        if col:
            st.col(col, (w, d, h + 0.1), (x, y, z + (h + 0.1) / 2))

    def tank(self, x, y, z, legs=2.0, r=1.2, h=2.1, col=None):
        """Wooden water tank on four legs, conical lid, iron hoops."""
        st = self.st
        seg = 28
        prof = [(r, z + legs), (r * 1.0, z + legs + h)]
        bm = [((2 * r * math.sin(math.pi / seg) + 0.006, 0.05, h), (x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z + legs + h / 2 + 0.012 * (i % 2)), 2 * math.pi * i / seg + math.pi / 2) for i in range(seg)]
        st.add(lib.boxes('staves', bm, tile=1.3, bevel=0), self.m['wood'], 1.1)
        st.add(kit.lathe('tankbase', [(0.0, 0.0), (r - 0.02, 0.0), (r - 0.02, 0.06)], (x, y, z + legs + 0.02), seg), self.m['wood'], 0.9)
        st.add(kit.lathe('lid', [(r + 0.16, -0.05), (r + 0.16, 0.0), (0.1, 0.72), (0.09, 0.82), (0.0, 0.84)], (x, y, z + legs + h), 20), self.m['tin'], 1.0)
        for f in (0.12, 0.38, 0.64, 0.88):
            st.dress(kit.lathe('hoop', [(r + 0.03, -0.025), (r + 0.045, -0.025), (r + 0.045, 0.025), (r + 0.03, 0.025)], (x, y, z + legs + h * f), seg), self.iron)
        a = r * 0.82
        leg = [((0.15, 0.15, legs), (x + sx * a, y + sy * a, z + legs / 2)) for sx in (-1, 1) for sy in (-1, 1)]
        leg += [((2 * a + 0.35, 0.14, 0.18), (x, y + sy * a, z + legs - 0.1)) for sy in (-1, 1)] + [((0.14, 2 * a + 0.3, 0.16), (x + sx * a, y, z + legs - 0.1)) for sx in (-1, 1)]
        leg += [((2 * a, 0.08, 0.1), (x, y - a, z + 0.45)), ((0.08, 2 * a, 0.1), (x - a, y, z + 0.45)), ((0.08, 2 * a, 0.1), (x + a, y, z + 0.45))]
        leg += [((0.34, 0.34, 0.08), (x + sx * a, y + sy * a, z + 0.04)) for sx in (-1, 1) for sy in (-1, 1)]
        st.add(lib.boxes('tanklegs', leg, tile=1.0, bevel=0.012), self.m['wood'], 1.1)
        if col:
            st.col(col, (2 * r - 0.1, 2 * r * 0.8, h + 0.3), (x, y, z + legs + (h + 0.3) / 2))
            st.col(col + '_w', (2 * r * 0.72, 2 * r, h + 0.3), (x, y, z + legs + (h + 0.3) / 2))
            for sx in (-1, 1):
                for sy in (-1, 1):
                    st.col(f'{col}_leg{sx}{sy}', (0.15, 0.15, legs), (x + sx * a, y + sy * a, z + legs / 2))
            st.col(col + '_brace', (2 * a, 0.08, 0.1), (x, y - a, z + 0.45))

    def aerial(self, x, y, z, h, rungs=5, w=0.95, yaw=0.0, col=None):
        """Old television aerial: a fat mast, a boom along the flight and cross elements the letter must clear."""
        it = [((0.05, 0.05, h), (x, y, z + h / 2)), ((0.13, 0.13, 0.25), (x, y, z + 0.12))]
        ln = 0.16 * (rungs - 1)
        it.append(((0.035, ln + 0.1, 0.035), (x, y, z + h - 0.12)))
        for i in range(rungs):
            it.append(((w * (1 - 0.1 * i), 0.026, 0.026), (x, y - ln / 2 + 0.16 * i, z + h - 0.09)))
        it += [((w * 0.55, 0.026, 0.026), (x, y, z + h - 0.48 - 0.16 * i)) for i in range(2)]
        self.st.dress(lib.boxes('aerial', it, bevel=0.006), self.iron)
        if col:
            self.st.col(col + '_mast', (0.06, 0.06, h), (x, y, z + h / 2))
            self.st.col(col + '_head', (w * 0.9, ln, 0.1), (x, y, z + h - 0.1))

    def vent(self, x, y, z, h=0.7, r=0.13):
        self.st.add(kit.lathe('vent', [(r * 1.5, 0), (r, 0.05), (r, h - 0.16), (r * 1.9, h - 0.12), (r * 1.7, h), (0, h + 0.06)], (x, y, z), 14), self.m['lead'], 0.7)

    def washing(self, name, x0, x1, y, z, items, phase=0.0, amp=0.09, poles=True, z_floor=0.0):
        """Cord between two poles with garments: items = [(kind, x_centre, width, drop, rgb)]. Each sways with its collider."""
        st = self.st
        cord = [((x1 - x0, 0.016, 0.016), ((x0 + x1) / 2, y, z))]
        st.dress(lib.boxes('cord', cord, bevel=0), lib.flat_material('cord', (0.55, 0.5, 0.42), rough=0.9))
        if poles:
            st.add(lib.boxes('poles', [((0.09, 0.09, z - z_floor + 0.15), (x, y, (z + z_floor + 0.15) / 2)) for x in (x0, x1)] + [((0.5, 0.07, 0.07), (x, y, z + 0.02)) for x in (x0, x1)], tile=0.8, bevel=0.01), self.m['wood'], 1.0)
        for i, (kind, cx, w, drop, rgb) in enumerate(items):
            h = w / 2
            if kind == 'shirt':
                rows = [(0, -h * 0.5, h * 0.5), (-0.03, -h * 0.75, h * 0.75), (-0.12, -h, h), (-0.3, -h * 1.02, h * 1.02), (-0.31, -h * 0.56, h * 0.56), (-drop * 0.7, -h * 0.58, h * 0.58), (-drop, -h * 0.62, h * 0.62)]
            elif kind == 'socks':
                rows = [(0, -h, h), (-drop * 0.5, -h, h), (-drop * 0.55, -h, h * 1.5), (-drop, -h * 0.8, h * 1.7)]
            else:
                rows = [(-drop * k / 8, -h, h) for k in range(9)]
            o = kit.sheet_mesh('g', rows, cols=max(4, int(w * 18)), seed=i + int(y), waves=1.5 if w > 0.8 else 1.1, fold=0.045 if w > 0.8 else 0.022)
            nm = f'anim_{name}{i}'
            o.name = nm
            stripe = None
            if len(rgb) == 2:                            # woven stripes: two cloth colours on alternate columns
                rgb, stripe = rgb
            pegs = lib.boxes('pegs', [((0.02, 0.035, 0.07), (s * h * 0.72, 0, 0.0)) for s in (-1, 1)], bevel=0)
            m = lib.flat_material(f'cloth{i}{name}', rgb, rough=0.92)
            lib.assign(o, m)
            if stripe:
                o.data.materials.append(lib.flat_material(f'cloths{i}{name}', stripe, rough=0.92))
                nc = max(4, int(w * 18))
                for k, p in enumerate(o.data.polygons):
                    p.material_index = 1 if (k % nc) % 4 == 1 else 0
            lib.assign(pegs, lib.flat_material('peg', (0.5, 0.34, 0.18), rough=0.8))
            o = kit.join([o, pegs], nm)
            o.location = (cx, y, z)
            o['lm_weight'] = 1.0
            st.static.append(o)
            T3 = lib._to_three
            st.col(f'{name}{i}', (w * (1.0 if kind != 'shirt' else 0.9), 0.07, drop), (cx, y, z - drop / 2), node=nm,
                   anim={'type': 'swing', 'pivot': T3((cx, y, z)), 'axis': [1, 0, 0], 'amp': amp, 'period': 3.1 + 0.25 * (i % 3), 'phase': phase + 0.07 * i})

    def puddle(self, x, y, z, rx, ry, seed=0):
        """Last night's rain: an irregular mirror of the sky on a flat roof."""
        r = random.Random(seed)
        a, b = r.uniform(0, 6), r.uniform(0, 6)
        n = 26
        p = []
        for i in range(n):
            t = 2 * math.pi * i / n
            k = 1 + 0.22 * math.sin(2 * t + a) + 0.16 * math.sin(3 * t + b) + 0.07 * math.sin(7 * t + a)
            p.append((x + rx * k * math.cos(t), y + ry * k * math.sin(t), z + 0.006))
        q = kit.Quads(1)
        q.face(p)
        self.st.dress(q.build('puddle'), self.water)

    def bird(self, x, y, z, yaw=0.0, s=1.0, rgb=(0.16, 0.17, 0.21)):
        """A roosting pigeon, 30 cm."""
        a = lib.flat_material('pigeon', rgb, rough=0.75)
        b = kit.lathe('pb', [(0, -0.15), (0.03, -0.13), (0.07, -0.04), (0.075, 0.02), (0.045, 0.09), (0.032, 0.12), (0.036, 0.15), (0.025, 0.185), (0, 0.195)], (0, 0, 0), 10)
        b.data.transform(Matrix.Translation((0, 0, 0.12)) @ Matrix.Rotation(-0.75, 4, 'X'))
        t = lib.box('pt', (0.05, 0.14, 0.015), (0, -0.16, 0.045), bevel=0)
        k = lib.box('pk', (0.012, 0.035, 0.012), (0, 0.155, 0.235), bevel=0)
        o = kit.join([b, t, k], 'pigeon')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(s, 4))
        self.st.add(o, a, 0.8)

    def cat(self, x, y, z, yaw=0.0, rgb=(0.05, 0.045, 0.05)):
        """A cat sitting up, watching the letter go by."""
        m = lib.flat_material('cat', rgb, rough=0.8)
        p = [kit.lathe('cb', [(0, 0), (0.11, 0.0), (0.125, 0.07), (0.10, 0.18), (0.068, 0.27), (0.05, 0.31), (0, 0.33)], (0, 0, 0), 14),
             kit.lathe('ch', [(0, -0.068), (0.05, -0.05), (0.07, 0), (0.055, 0.045), (0, 0.062)], (0, -0.03, 0.36), 12)]
        p += [kit.lathe('ce', [(0.026, 0), (0, 0.06)], (s * 0.04, -0.025, 0.4), 5) for s in (-1, 1)]
        p += [lib.boxes('ct', [((0.035, 0.035, 0.1), (0.12 + 0.05 * math.sin(k * 0.7), 0.06, 0.02 - 0.085 * k), 0, None, 0) for k in range(5)], bevel=0.012)]
        o = kit.join(p, 'cat')
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z'))
        self.st.add(o, m, 0.9)
