// Static batching for a built space: meshes that share a look become one mesh per 24 m cell (fewer draw calls, still
// frustum-culled); plain-colour materials collapse into two shared ones with the colour in COLOR_0; long vl_* clutter is
// cut into 12 m cells so the low tier can hide far books. anim_*, sky_* keep their own nodes (the loader finds them by name).
import { transformMesh } from '@gltf-transform/functions';

const STATIC_CELL = 24, VL_CELL = 12;

export function mergeStatic() {
  return (doc) => {
    const root = doc.getRoot(), scene = root.listScenes()[0], buffer = root.listBuffers()[0], flats = new Map(), waxed = new Map(), groups = new Map();
    const flat = (m) => { // plain colour, not metal, not glowing: colour moves to the vertices
      const gloss = m.getRoughnessFactor() < 0.55, k = gloss ? 'flat_gloss' : 'flat_matte';
      if (!flats.has(k)) flats.set(k, doc.createMaterial(k).setRoughnessFactor(gloss ? 0.4 : 0.85).setMetallicFactor(0));
      return flats.get(k);
    };
    const wax = (m) => { if (!waxed.has(m)) waxed.set(m, m.clone().setName('wax_' + m.getName())); return waxed.get(m); };
    let before = 0;
    const ids = new Map(), mats = (m) => { if (!ids.has(m)) ids.set(m, ids.size); return ids.get(m); };
    for (const node of root.listNodes()) {
      const mesh = node.getMesh(), name = node.getName();
      if (!mesh) continue;
      before += mesh.listPrimitives().length;
      let up = node, skip = false;
      for (; up; up = up.getParentNode()) if (/^(anim_|sky_)/.test(up.getName())) skip = true;
      if (skip) continue;
      const M = node.getWorldMatrix(), vl = name.startsWith('vl_');
      if (mesh.listParents().filter((p) => p.propertyType === 'Node').length > 1) node.setMesh(mesh.clone());
      const own = node.getMesh();
      transformMesh(own, M);
      for (const p of own.listPrimitives()) {
        const m = p.getMaterial(), idx = p.getIndices()?.getArray() ?? Uint32Array.from({ length: p.getAttribute('POSITION').getCount() }, (_, i) => i);
        const pos = p.getAttribute('POSITION').getArray();
        let mat = m, col = null;
        if (!vl) {
          const tex = m.getBaseColorTexture() || m.getNormalTexture() || m.getMetallicRoughnessTexture();
          if (!tex && !m.getMetallicFactor() && !m.getEmissiveFactor().some((e) => e > 0) && p.getAttribute('TEXCOORD_1')) { col = m.getBaseColorFactor(); mat = flat(m); }
          else if (tex && /floor|table|desk/.test(name)) mat = wax(m);
        }
        const sem = p.listSemantics().filter((s) => !(s === 'TEXCOORD_0' && col)).sort();
        const cell = vl ? VL_CELL : STATIC_CELL;
        let fixed = null;
        if (!vl) { let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (const [k, a] of [[0, 0], [1, 2]]) { lo[k] = Math.min(lo[k], pos[i + a]); hi[k] = Math.max(hi[k], pos[i + a]); } fixed = [0, 1].map((k) => Math.floor((lo[k] + hi[k]) / 2 / cell + (k ? 0 : 0.5))).join(); }
        for (let i = 0; i < idx.length; i += 3) {
          const c = fixed ?? `0,${Math.floor((pos[idx[i] * 3 + 2] + pos[idx[i + 1] * 3 + 2] + pos[idx[i + 2] * 3 + 2]) / 3 / cell)}`;
          const key = `${vl ? 'vl' : 'st'}|${vl ? '' : mats(mat)}|${sem.join()}|${col ? 'c' : ''}|${c}`;
          let g = groups.get(key);
          if (!g) groups.set(key, (g = { vl, mat, sem, tris: [], colored: !!col }));
          g.tris.push([p, idx[i], idx[i + 1], idx[i + 2], col]);
        }
      }
    }
    const dead = [];
    for (const node of root.listNodes()) { let skip = false; for (let up = node; up; up = up.getParentNode()) if (/^(anim_|sky_)/.test(up.getName())) skip = true; if (!skip && node.getMesh()) dead.push(node); }
    let n = 0;
    for (const g of groups.values()) {
      const remap = new Map(), verts = [], index = new Uint32Array(g.tris.length * 3);
      let j = 0;
      for (const [p, a, b, c, col] of g.tris) {
        let r = remap.get(p); if (!r) remap.set(p, (r = new Map()));
        for (const v of [a, b, c]) { let k = r.get(v); if (k === undefined) { k = verts.length; r.set(v, k); verts.push([p, v, col]); } index[j++] = k; }
      }
      const prim = doc.createPrimitive().setMaterial(g.mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(index).setBuffer(buffer));
      for (const s of g.sem) {
        const proto = verts[0][0].getAttribute(s), sz = proto.getElementSize(), out = new Float32Array(verts.length * sz), el = [];
        verts.forEach(([p, v], i) => { p.getAttribute(s).getElement(v, el); for (let k = 0; k < sz; k++) out[i * sz + k] = el[k]; });
        prim.setAttribute(s, doc.createAccessor().setType(proto.getType()).setArray(out).setBuffer(buffer));
      }
      if (g.colored) {
        const out = new Float32Array(verts.length * 4);
        verts.forEach(([, , c], i) => out.set([c[0], c[1], c[2], 1], i * 4));
        prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(out).setBuffer(buffer));
      }
      const nm = `${g.vl ? 'vl_' : 'st_'}${g.mat?.getName() ?? ''}_${n++}`;
      scene.addChild(doc.createNode(nm).setMesh(doc.createMesh(nm).addPrimitive(prim)));
    }
    for (const d of dead) d.setMesh(null);
    console.error(`merge: ${before} -> ${n} static meshes`);
  };
}
