"""Shared space builder for Paper Route (run inside Blender: blender -b -P build_<space>.py).

Pipeline: scripted shell + props with real-scale box UVs -> CC0 PBR materials (Poly Haven) ->
bevel + weighted normal -> UV2 lightmap atlas weighted by distance to the rail ->
Cycles diffuse-irradiance bake (direct+indirect, no albedo), denoised -> GLB + lightmap PNG +
space JSON (rail, colliders, lightmap scale). Blender Z-up is converted to three.js Y-up.
"""
import bpy, bmesh, json, math, os, time
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'assets', 'raw')
OUT = os.path.join(ROOT, 'assets', 'build')
LM_UV = 'UV2'
_t0 = time.time()


def log(*a):
    print(f'[lib {time.time() - _t0:6.1f}s]', *a, flush=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    return sc


# ---------- geometry ----------
def box(name, size, loc, rot_z=0.0, tile=1.0, bevel=0.01, inward=False, coll=None):
    """Axis box (size x,y,z in m) with world-scale box-projected UVs (tile = m per texture repeat)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if inward:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (0, 0, rot_z)
    box_uv(ob, tile)
    if bevel and not inward:
        add_bevel(ob, bevel)
    return ob


def boxes(name, items, tile=1.0, bevel=0.01, coll=None, color_attr=None, spine_cols=0):
    """One mesh from many boxes: items = [(size, loc, rot_z, rgb_or_None, rot_x, design)].
    Optional per-box albedo attribute. spine_cols > 0: books mode, the +-X faces get UVs into column `design`
    of a spine atlas with spine_cols columns (last column = plain cloth for all other faces)."""
    from mathutils import Matrix
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ca = bm.loops.layers.float_color.new(color_attr) if color_attr else None
    uvl = bm.loops.layers.uv.new('UVMap') if spine_cols else None
    for it in items:
        size, loc = it[0], it[1]
        rz = it[2] if len(it) > 2 else 0.0
        rgb = it[3] if len(it) > 3 else None
        rx = it[4] if len(it) > 4 else 0.0
        design = it[5] if len(it) > 5 else 0
        r = bmesh.ops.create_cube(bm, size=1.0)
        vs = r['verts']
        bmesh.ops.scale(bm, vec=Vector(size), verts=vs)
        if uvl:
            fs = {f for v in vs for f in v.link_faces}
            for f in fs:
                n = f.normal
                for l in f.loops:
                    co = l.vert.co
                    if abs(n.x) > 0.9:
                        l[uvl].uv = ((design + co.y / size[1] + 0.5) / spine_cols, co.z / size[2] + 0.5)
                    else:
                        l[uvl].uv = ((spine_cols - 0.5) / spine_cols, 0.5)
        if rx:
            bmesh.ops.rotate(bm, verts=vs, cent=Vector((0, 0, -size[2] / 2)), matrix=Matrix.Rotation(rx, 3, 'X'))
        if rz:
            bmesh.ops.rotate(bm, verts=vs, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(rz, 3, 'Z'))
        bmesh.ops.translate(bm, vec=Vector(loc), verts=vs)
        if ca and rgb:
            fs = {f for v in vs for f in v.link_faces}
            for f in fs:
                for l in f.loops:
                    l[ca] = (*rgb, 1.0)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    if not spine_cols:
        box_uv(ob, tile)
    if bevel:
        add_bevel(ob, bevel)
    return ob


def cones(name, items, segments=20):
    """One mesh of open cones (lamp shades): items = [(r_bottom, r_top, depth, loc)]. Box-projected UVs."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for rb, rt, d, loc in items:
        r = bmesh.ops.create_cone(bm, cap_ends=False, segments=segments, radius1=rb, radius2=rt, depth=d)
        bmesh.ops.translate(bm, vec=Vector(loc), verts=r['verts'])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.006)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    box_uv(ob, 0.5)
    return ob


def vertex_bake(objects, scale, samples=64, floor=0.45):
    """Bake full diffuse shading (albedo x light) into a 'lit' float colour attribute, divided by scale.
    For small clutter (books) that would waste lightmap atlas space. Material must read attribute 'albedo'."""
    for o in objects:
        me = o.data
        lit = me.color_attributes.get('lit') or me.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = lit
    sc = bpy.context.scene
    setup_cycles(samples)
    sc.render.bake.use_pass_direct = True
    sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_color = True
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE')
    log(f'vertex bake {len(objects)} objects in {time.time() - t:.1f}s')
    inv = 1.0 / scale
    for o in objects:
        d = o.data.color_attributes['lit'].data
        # corners touching a shelf or a neighbour bake near-black: pull each corner part of the way up to the
        # face's brightest one, which keeps a contact gradient without black wedges
        a = np.empty(len(d) * 4, dtype=np.float32)
        d.foreach_get('color', a)
        a = a.reshape(-1, 4)
        for p in o.data.polygons:
            li = list(p.loop_indices)
            c = a[li, :3]
            best = c[c.sum(axis=1).argmax()].copy()
            a[li, :3] = np.maximum(c, best * floor) * inv
        a[:, 3] = 1.0
        d.foreach_set('color', a.ravel())
        # export material: base colour = baked 'lit' attribute (glTF COLOR_0)
        m = bpy.data.materials.new(o.name + '_vl')
        m.use_nodes = True
        nt = m.node_tree
        ca = nt.nodes.new('ShaderNodeVertexColor')
        ca.layer_name = 'lit'
        nt.links.new(ca.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.clear()
        o.data.materials.append(m)
        o.data.color_attributes.remove(o.data.color_attributes['albedo'])


def albedo_material(name, rough=0.7):
    """Principled material whose base colour is the 'albedo' colour attribute (for vertex_bake)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    ca = nt.nodes.new('ShaderNodeVertexColor')
    ca.layer_name = 'albedo'
    b = nt.nodes['Principled BSDF']
    nt.links.new(ca.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m


def cull_outside(ob, lo, hi, eps=0.005):
    """Delete faces whose centre lies outside the world-space box lo..hi (exterior shell faces waste atlas space)."""
    mw = ob.matrix_world
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    dead = [f for f in bm.faces if any(not (lo[i] - eps <= (mw @ f.calc_center_median())[i] <= hi[i] + eps) for i in range(3))]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def box_uv(ob, tile=1.0):
    """Project each face along its dominant axis in object space, scaled so 1 repeat = tile metres."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            co = l.vert.co
            u, v = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            l[uv].uv = (u / tile, v / tile)
    bm.to_mesh(me)
    bm.free()


def add_bevel(ob, width=0.01, segments=2):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.harden_normals = True
    w = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    w.keep_sharp = True


def import_gltf(path, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    # place the whole import with one parent empty: roots keep their own offsets (a set of 20 book roots
    # must not all be moved onto the same spot)
    roots = [o for o in new if o.parent is None]
    pivot = bpy.data.objects.new(os.path.basename(path) + '_pivot', None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.location = Vector(loc)
    pivot.rotation_euler = (0, 0, rot_z)
    pivot.scale = (scale,) * 3
    for r in roots:
        r.parent = pivot
    bpy.context.view_layer.update()
    return [o for o in new if o.type == 'MESH']


# ---------- materials ----------
_mats = {}


def ph_material(tex_id, tint=None, rough_mul=1.0):
    """Poly Haven texture set (diff / nor_gl / arm, 2k jpg) as a glTF-exportable Principled material."""
    key = (tex_id, tint, rough_mul)
    if key in _mats:
        return _mats[key]
    d = os.path.join(RAW, 'texture', tex_id)
    files = os.listdir(d)
    pick = lambda tag: next((os.path.join(d, f) for f in files if tag in f and f.endswith('.jpg')), None)
    m = bpy.data.materials.new(tex_id)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']

    def img(path, noncolor):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(path, check_existing=True)
        if noncolor:
            n.image.colorspace_settings.name = 'Non-Color'
        return n

    diff = pick('_diff_') or pick('_Color')
    if diff:
        n = img(diff, False)
        if tint:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            mix.inputs['B'].default_value = (*tint, 1)
            nt.links.new(n.outputs['Color'], mix.inputs['A'])
            nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
        else:
            nt.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    arm = pick('_arm_')
    if arm:
        n = img(arm, True)
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(n.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    nor = pick('_nor_gl_')
    if nor:
        n = img(nor, True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    _mats[key] = m
    return m


def flat_material(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    return m


def assign(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)


# ---------- lights ----------
def sun(direction_deg=(50, 0, 30), strength=4.0, color=(1.0, 0.85, 0.65), angle_deg=2.0):
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy = strength
    d.color = color
    d.angle = math.radians(angle_deg)
    o = bpy.data.objects.new('sun', d)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = [math.radians(a) for a in direction_deg]
    return o


def point(loc, power=60.0, color=(1.0, 0.7, 0.4), radius=0.05):
    d = bpy.data.lights.new('lamp', 'POINT')
    d.energy = power
    d.color = color
    d.shadow_soft_size = radius
    o = bpy.data.objects.new('lamp', d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    return o


def spot(loc, power=200.0, color=(1.0, 0.7, 0.4), cone_deg=80, blend=0.6, radius=0.05, rot=(0, 0, 0)):
    """Downward spot by default (pools of light under lamps)."""
    d = bpy.data.lights.new('spot', 'SPOT')
    d.energy = power
    d.color = color
    d.spot_size = math.radians(cone_deg)
    d.spot_blend = blend
    d.shadow_soft_size = radius
    o = bpy.data.objects.new('spot', d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


def world_hdri(path, strength=0.6):
    w = bpy.data.worlds.new('world')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(path, check_existing=True)
    bg = nt.nodes['Background']
    bg.inputs['Strength'].default_value = strength
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])


# ---------- bake ----------
def _rail_dist(p, rail):
    """Distance from point p to the polyline rail (list of Vectors)."""
    best = 1e9
    for a, b in zip(rail, rail[1:]):
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
        best = min(best, (a + ab * t - p).length)
    return best


def setup_cycles(samples=32, device='AUTO'):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.cycles.sample_clamp_indirect = 4.0
    used = 'CPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
            try:
                prefs.compute_device_type = t
            except TypeError:
                continue
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == t]
            if devs:
                for d in prefs.devices:
                    d.use = d.type == t
                sc.cycles.device = 'GPU'
                used = f'GPU {t}: ' + ', '.join(d.name for d in devs)
                break
    except Exception as e:  # noqa: BLE001 - report and fall back to CPU
        log('GPU probe failed, CPU bake:', e)
    if used == 'CPU':
        sc.cycles.device = 'CPU'
    log('cycles device', used)
    return used


def fill_empty(px, size):
    """Push-pull fill of texels the bake never reached (islands thinner than a texel came out black)."""
    c = px.reshape(size, size, 4)[:, :, :3].copy()
    w = (c.max(axis=2) > 1e-4).astype(np.float32)[:, :, None]
    c *= w
    lv = [(c, w)]
    while lv[-1][0].shape[0] % 2 == 0:
        a, b = lv[-1]
        n = a.shape[0] // 2
        a2, b2 = a.reshape(n, 2, n, 2, 3).sum(axis=(1, 3)), b.reshape(n, 2, n, 2, 1).sum(axis=(1, 3))
        k = np.minimum(1.0, b2)
        lv.append((a2 / np.maximum(b2, 1e-6) * k, k))
    full = lv[-1][0]
    for a, b in lv[-2::-1]:
        full = a + full.repeat(2, axis=0).repeat(2, axis=1) * (1 - b)
    out = px.reshape(size, size, 4).copy()
    out[:, :, :3] = full
    log(f'filled {100 * (1 - w.mean()):.1f}% empty texels')
    return out.ravel()


def denoise_image(img, size):
    """OpenImageDenoise over a baked float image, through a throwaway compositor scene (bakes skip Cycles' denoiser)."""
    t = time.time()
    sc = bpy.data.scenes.new('denoise')
    cam = bpy.data.objects.new('dn_cam', bpy.data.cameras.new('dn_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    ng = bpy.data.node_groups.new('dn', 'CompositorNodeTree')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    src, dn, out = ng.nodes.new('CompositorNodeImage'), ng.nodes.new('CompositorNodeDenoise'), ng.nodes.new('NodeGroupOutput')
    src.image = img
    ng.links.new(src.outputs[0], dn.inputs['Image'])
    ng.links.new(dn.outputs[0], out.inputs[0])
    sc.compositing_node_group = ng
    sc.render.use_compositing = True
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = 'Raw'
    path = os.path.join(OUT, '_dn.exr')
    sc.render.filepath = path
    img.pack()
    bpy.ops.render.render(write_still=True, scene=sc.name)
    res = bpy.data.images.load(path)
    px = np.empty(size * size * 4, dtype=np.float32)
    res.pixels.foreach_get(px)
    bpy.data.images.remove(res)
    os.remove(path)
    bpy.data.scenes.remove(sc)
    log(f'denoised {size}px in {time.time() - t:.1f}s, mean {px.reshape(-1, 4)[:, :3].mean():.4f}')
    return px


def lightmap_bake(objects, space_id, rail, size=1024, near=1.5, dens_near=150.0, dens_far=40.0, samples=32, margin=4, pct=99.0):
    """UV2 atlas for all static objects (texel density weighted by distance to rail), bake diffuse irradiance.
    Returns (png path, scale) where lightmap texel value * scale = irradiance."""
    rail = [Vector(p) for p in rail]
    sc = bpy.context.scene
    # apply modifiers so UV2 covers the bevels
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objects:
        if o.modifiers:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear()
            o.data = me
    # per-object smart UV2, pre-scaled by wanted density, then one shared pack
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        me = o.data
        if LM_UV not in me.uv_layers:
            me.uv_layers.new(name=LM_UV)
        me.uv_layers.active = me.uv_layers[LM_UV]
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    log('uv2: smart project', sum(len(o.data.polygons) for o in objects), 'faces')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, scale_to_bounds=False, correct_aspect=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objects:
        # world-space area vs uv area -> scale UVs to metres * density weight
        me = o.data
        mw = o.matrix_world
        centre = mw @ (sum((v.co for v in me.vertices), Vector()) / max(len(me.vertices), 1))
        dens = (dens_near if _rail_dist(centre, rail) <= near else dens_far) * o.get('lm_weight', 1.0)
        a3 = sum(p.area for p in me.polygons) * (mw.to_scale()[0] * mw.to_scale()[1])
        uvl = me.uv_layers[LM_UV].data
        a2 = 0.0
        for p in me.polygons:
            pts = [uvl[i].uv for i in p.loop_indices]
            for i in range(1, len(pts) - 1):
                a2 += abs((pts[i] - pts[0]).cross(pts[i + 1] - pts[0])) / 2
        k = math.sqrt(a3 / max(a2, 1e-9)) * dens
        for l in uvl:
            l.uv *= k
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    log('uv2: pack')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin=margin / size)
    bpy.ops.object.mode_set(mode='OBJECT')
    # UV1 stays the render layer for textures
    for o in objects:
        o.data.uv_layers['UVMap'].active_render = True
        o.data.uv_layers.active = o.data.uv_layers[LM_UV]

    img = bpy.data.images.new(f'{space_id}_lm', size, size, float_buffer=True)
    nodes = []
    for o in objects:
        for slot in o.material_slots:
            nt = slot.material.node_tree
            n = nt.nodes.get('lm_bake') or nt.nodes.new('ShaderNodeTexImage')
            n.name = 'lm_bake'
            n.image = img
            nt.nodes.active = n
            nodes.append((nt, n))
    setup_cycles(samples)
    sc.render.bake.use_pass_direct = True
    sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_color = False
    sc.render.bake.margin = margin
    sc.render.bake.target = 'IMAGE_TEXTURES'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', uv_layer=LM_UV)
    bake_s = time.time() - t
    log(f'bake {space_id}: {len(objects)} objects, {size}px, {samples} spp in {bake_s:.1f}s')
    for nt in {id(nt): nt for nt, _ in nodes}.values():
        n = nt.nodes.get('lm_bake')
        if n:
            nt.nodes.remove(n)
    # scale so the pct-th percentile maps to 1.0 in the 8-bit sRGB PNG
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    raw = px.reshape(-1, 4).copy()
    img.pixels.foreach_set(fill_empty(px, size))
    px = denoise_image(img, size).reshape(-1, 4)
    log('bake mean', round(float(raw[:, :3].mean()), 4))
    px = np.ascontiguousarray(np.maximum(px, 0))
    lum = raw[:, :3].max(axis=1)
    p995 = max(float(np.percentile(lum[lum > 0], pct)), 1e-4)
    px[:, :3] /= p995
    px[:, 3] = 1.0
    img.pixels.foreach_set(px.ravel())
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{space_id}_lm.png')
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0
    sc.view_settings.gamma = 1
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '8'
    img.save_render(path, scene=sc)
    log('lightmap', path, 'scale', round(p995, 4))
    return path, p995, bake_s


# ---------- export ----------
def _to_three(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


def export_space(space_id, visual, colliders, rail, extra=None):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in visual:
        o.select_set(True)
    glb = os.path.join(OUT, f'{space_id}.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_extras=True)
    write_space(space_id, colliders, rail, extra)
    log('exported', glb, f'{os.path.getsize(glb) / 1e6:.2f} MB')
    return glb


def write_space(space_id, colliders, rail, extra=None):
    os.makedirs(OUT, exist_ok=True)
    bpy.context.view_layer.update()
    cols = []
    for c in colliders:
        q = c.matrix_world.to_quaternion()
        cols.append({'name': c.name, 'kind': c.get('collider', 'box'),
                     'pos': _to_three(c.matrix_world.translation),
                     'quat': [round(q.x, 5), round(q.z, 5), round(-q.y, 5), round(q.w, 5)],
                     'size': [round(c.dimensions.x, 4), round(c.dimensions.z, 4), round(c.dimensions.y, 4)],
                     **({'anim': json.loads(c['anim']), 'node': c['node']} if 'anim' in c else {})})
    data = {'id': space_id, 'rail': [_to_three(p) for p in rail], 'colliders': cols}
    data.update(extra or {})
    with open(os.path.join(OUT, f'{space_id}.json'), 'w') as f:
        json.dump(data, f)
    log('space json', len(cols), 'colliders')
