// Builds render meshes from level Props (docs/ARCHITECTURE.md > Render > stage.ts).
// Static props merge into one BufferGeometry (1 draw call); fans and pendants are small separate meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MatId } from '../types.ts';
import type { Level, Prop } from '../sim/level.ts';
import type { Atlas } from './texgen.ts';
import type { AOPlane, BoxLook } from '../world/builder.ts';
import { makeStageMaterial, MAX_LAMPS, type StageUniforms } from './stageMaterial.ts';

type V3 = [number, number, number];
const scratchV = new THREE.Vector3();

/** Growable attribute arrays for the stage layout (position, normal, tuv, cell, tint, fx). */
export class GeoBuf {
  pos: number[] = []; nrm: number[] = []; tuv: number[] = []; cell: number[] = []; tint: number[] = []; fx: number[] = []; idx: number[] = [];
  private atlas: Atlas; ao: AOPlane[];
  constructor(atlas: Atlas, ao: AOPlane[] = []) { this.atlas = atlas; this.ao = ao; }
  get count() { return this.pos.length / 3; }

  aoAt(x: number, y: number, z: number): number {
    let a = 1;
    for (const p of this.ao) {
      const c = p.axis === 0 ? x : p.axis === 1 ? y : z;
      const d = (c - p.at) * p.dir; if (d < 0.03) continue;
      const [u, v] = p.axis === 0 ? [y, z] : p.axis === 1 ? [x, z] : [x, y];
      if (u < p.r0[0] || u > p.r1[0] || v < p.r0[1] || v > p.r1[1]) continue;
      a *= 1 - p.k * Math.exp(-d / p.s);
    }
    return a;
  }

  /** Subdivided quad: origin o, edge vectors eu, ev (world), normal n, tiling coords at o and per-unit along eu/ev. */
  quad(o: V3, eu: V3, ev: V3, n: V3, mat: MatId | null, tile: number, t0: [number, number], tint: V3, emis: number, aoExtra: (x: number, y: number, z: number) => number, maxSeg = 1.6) {
    const lu = Math.hypot(...eu), lv = Math.hypot(...ev);
    const su = Math.min(24, Math.max(1, Math.ceil(lu / maxSeg))), sv = Math.min(24, Math.max(1, Math.ceil(lv / maxSeg)));
    const c = mat ? this.atlas.cells[mat] : null;
    const base = this.count;
    for (let j = 0; j <= sv; j++) for (let i = 0; i <= su; i++) {
      const u = i / su, v = j / sv;
      const x = o[0] + eu[0] * u + ev[0] * v, y = o[1] + eu[1] * u + ev[1] * v, z = o[2] + eu[2] * u + ev[2] * v;
      this.pos.push(x, y, z); this.nrm.push(n[0], n[1], n[2]);
      this.tuv.push(t0[0] + (u * lu) / tile, t0[1] + (v * lv) / tile);
      if (c) this.cell.push(c.u, c.v, c.su, c.sv); else this.cell.push(0, 0, 0, 0);
      this.tint.push(tint[0], tint[1], tint[2]);
      const ox = x + n[0] * 0.05, oy = y + n[1] * 0.05, oz = z + n[2] * 0.05;
      this.fx.push(this.aoAt(ox, oy, oz) * aoExtra(x, y, z), emis);
    }
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) {
      const a = base + j * (su + 1) + i, b = a + 1, d = a + su + 1, e = d + 1;
      this.idx.push(a, b, e, a, e, d);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('tuv', new THREE.Float32BufferAttribute(this.tuv, 2));
    g.setAttribute('cell', new THREE.Float32BufferAttribute(this.cell, 4));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const one: V3 = [1, 1, 1];
const hash = (s: number) => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d); s = Math.imul(s ^ (s >>> 12), 0x297a2d39); return ((s ^ (s >>> 15)) >>> 0) / 4294967296; };

/** Axis-aligned box. tuv convention must match stageMaterial's tangent frame:
 *  ±z faces: (x, y) · +x face: (-z, y) · -x face: (z, y) · +y face: (x, -z) · -y face: (x, z). */
export function addBox(g: GeoBuf, atlas: Atlas, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, look: BoxLook, seed: number) {
  const tileOf = (m: MatId) => look.tile ?? atlas.tileSize[m] ?? 4;
  const off: [number, number] = [hash(seed) * 7, hash(seed + 1) * 7];
  const tint = (look.tint ?? one) as V3; const emis = look.emissive ?? 0;
  const h = y1 - y0;
  // contact AO: bottoms of free-standing props darken a little toward the base
  const baseAO = (_x: number, y: number) => 1 - 0.25 * Math.exp(-(y - y0) / Math.max(0.3, Math.min(1.2, h * 0.5)));
  const noAO = () => 1;
  const faceAO = h < 8 ? baseAO : noAO;
  const f = (mat: MatId, t: V3, o: V3, eu: V3, ev: V3, n: V3, tO: [number, number]) => {
    const tl = tileOf(mat); g.quad(o, eu, ev, n, mat, tl, [tO[0] / tl + off[0], tO[1] / tl + off[1]], t, emis, faceAO);
  };
  // front (+z)
  f(look.front ?? look.mat, (look.front ? look.frontTint ?? one : look.frontTint ?? tint) as V3, [x0, y0, z1], [x1 - x0, 0, 0], [0, h, 0], [0, 0, 1], [x0, y0]);
  if (!look.hideSides) {
    const rm = look.right ?? look.side ?? look.mat, lm = look.left ?? look.side ?? look.mat;
    f(rm, (look.right ? look.rightTint ?? one : tint) as V3, [x1, y0, z1], [0, 0, z0 - z1], [0, h, 0], [1, 0, 0], [-z1, y0]);
    f(lm, (look.left ? look.leftTint ?? one : tint) as V3, [x0, y0, z0], [0, 0, z1 - z0], [0, h, 0], [-1, 0, 0], [z0, y0]);
  }
  if (!look.hideTop) f(look.top ?? look.mat, (look.top ? one : tint) as V3, [x0, y1, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 1, 0], [x0, -z1]);
  if (!look.hideBottom) f(look.bottom ?? look.mat, (look.bottom ? one : tint) as V3, [x0, y0, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [0, -1, 0], [x0, z0]);
}

/** Cylinder (n sides) around a segment from a to b. */
export function addTube(g: GeoBuf, atlas: Atlas, a: V3, b: V3, r: number, mat: MatId, tint: V3, emis = 0, sides = 8) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const len = Math.hypot(...d) || 1e-6;
  const w = new THREE.Vector3(d[0] / len, d[1] / len, d[2] / len);
  const up = Math.abs(w.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(up, w).normalize(); const v = new THREE.Vector3().crossVectors(w, u);
  const c = atlas.cells[mat]; const tile = atlas.tileSize[mat] ?? 2; const base = g.count;
  for (let i = 0; i <= sides; i++) {
    const t = (i / sides) * Math.PI * 2; const cx = Math.cos(t), sy = Math.sin(t);
    const nx = u.x * cx + v.x * sy, ny = u.y * cx + v.y * sy, nz = u.z * cx + v.z * sy;
    for (const [p, s] of [[a, 0], [b, 1]] as [V3, number][]) {
      g.pos.push(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r); g.nrm.push(nx, ny, nz);
      g.tuv.push((i / sides) * (2 * Math.PI * r) / tile, (s * len) / tile); g.cell.push(c.u, c.v, c.su, c.sv);
      g.tint.push(tint[0], tint[1], tint[2]); g.fx.push(g.aoAt(p[0] + nx * 0.1, p[1] + ny * 0.1, p[2] + nz * 0.1), emis);
    }
  }
  for (let i = 0; i < sides; i++) { const k = base + i * 2; g.idx.push(k, k + 2, k + 3, k, k + 3, k + 1); }
}

function staticProp(g: GeoBuf, atlas: Atlas, p: Prop) {
  const prm = (p.params ?? {}) as Record<string, unknown>;
  if (p.kind === 'box') addBox(g, atlas, p.x, p.y, p.z, p.x + p.w, p.y + p.h, p.z + p.d, prm as unknown as BoxLook, p.seed);
  else if (p.kind === 'cyl') addTube(g, atlas, [p.x, p.y, p.z], [p.x, p.y + p.h, p.z], p.w, p.mat!, (prm.tint as unknown as V3) ?? one, (prm.emissive as number) ?? 0);
  else if (p.kind === 'seg') addTube(g, atlas, [p.x, p.y, p.z], [p.w, p.h, p.z], p.d, p.mat!, (prm.tint as unknown as V3) ?? one, 0, 6);
}

export interface Lamp { x: number; y: number; z: number; r: number; col: THREE.Color; follow?: THREE.Object3D }

export class Stage {
  group = new THREE.Group();
  lamps: Lamp[] = [];
  private fans: { m: THREE.Object3D; p: Prop }[] = [];
  private pendants: { m: THREE.Object3D; p: Prop; lamp: Lamp }[] = [];
  private mat: THREE.ShaderMaterial;
  drawCalls = 0; tris = 0;

  constructor(level: Level, ao: AOPlane[], atlas: Atlas, private u: StageUniforms) {
    this.mat = makeStageMaterial(u);
    const g = new GeoBuf(atlas, ao);
    for (const p of level.props) {
      if (p.kind === 'light') { const q = p.params as Record<string, number>; this.lamps.push({ x: p.x, y: p.y, z: p.z, r: p.w, col: new THREE.Color(q.r * q.i, q.g * q.i, q.b * q.i) }); continue; }
      if (p.kind === 'fan') { this.fans.push({ m: this.fanMesh(atlas, p), p }); continue; }
      if (p.kind === 'pendant') { const m = this.pendantMesh(atlas, p); const lamp: Lamp = { x: 0, y: 0, z: 0.6, r: 7, col: new THREE.Color(1.5, 1.05, 0.6), follow: m.children[0] }; this.lamps.push(lamp); this.pendants.push({ m, p, lamp }); continue; }
      staticProp(g, atlas, p);
    }
    const mesh = new THREE.Mesh(g.build(), this.mat); mesh.frustumCulled = false;
    this.group.add(mesh);
    this.tris = g.idx.length / 3;
    this.drawCalls = 1 + this.fans.length + this.pendants.length;
  }

  private fanMesh(atlas: Atlas, p: Prop): THREE.Object3D {
    const root = new THREE.Group(); root.position.set(p.x, p.y, p.z);
    const gs = new GeoBuf(atlas); // static part: downrod + motor
    addTube(gs, atlas, [0, 0.2, 0], [0, p.h, 0], 0.07, 'metalBrushed', [0.9, 0.85, 0.75]);
    addTube(gs, atlas, [0, -0.25, 0], [0, 0.3, 0], 0.38, 'metalPainted', [0.55, 0.42, 0.3], 0, 12);
    root.add(new THREE.Mesh(gs.build(), this.mat));
    // rotor: 2 pitched blades along local x (hazard family: saturated red-orange, pitched so the camera sees them)
    const L = p.w; const hz = 0.36; const blades: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const gb = new GeoBuf(atlas);
      addBox(gb, atlas, 0.35, -0.07, -hz, L, 0.07, hz, { mat: 'woodDark', tint: [1.5, 0.55, 0.32] }, 11);
      const bg = gb.build(); bg.rotateX(0.38); if (s < 0) bg.rotateY(Math.PI); blades.push(bg);
    }
    const rotor = new THREE.Mesh(mergeGeometries(blades), this.mat); root.add(rotor);
    for (const c of root.children) (c as THREE.Mesh).frustumCulled = false;
    this.group.add(root);
    return rotor;
  }
  private pendantMesh(atlas: Atlas, p: Prop): THREE.Object3D {
    const pivot = new THREE.Group(); pivot.position.set(p.x, p.y, p.z);
    const g = new GeoBuf(atlas); const L = p.w;
    addTube(g, atlas, [0, 0, 0], [0, -L + 0.5, 0], 0.03, 'metalBrushed', [0.3, 0.3, 0.3]);
    // cone-ish shade: stacked tubes
    addTube(g, atlas, [0, -L + 0.55, 0], [0, -L + 0.2, 0], 0.22, 'metalPainted', [0.9, 0.25, 0.14], 0, 12);
    addTube(g, atlas, [0, -L + 0.2, 0], [0, -L - 0.1, 0], 0.42, 'metalPainted', [0.9, 0.25, 0.14], 0, 14);
    addTube(g, atlas, [0, -L - 0.08, 0], [0, -L - 0.12, 0], 0.3, 'paperWhite', [1, 0.9, 0.7], 1.5, 10);
    const m = new THREE.Mesh(g.build(), this.mat); m.frustumCulled = false; pivot.add(m);
    const bulb = new THREE.Object3D(); bulb.position.set(0, -L - 0.4, 0.4); pivot.add(bulb);
    this.group.add(pivot);
    return pivot;
  }

  /** Pose animated props at sim time t (matches posedCap), pick the 4 lamps nearest to (cx, cy). */
  update(t: number, cx: number, cy: number) {
    for (const f of this.fans) { const a = f.p.anim!; f.m.rotation.y = a.phase + a.speed * t; }
    for (const q of this.pendants) { const a = q.p.anim!; q.m.rotation.z = a.amp * Math.sin(a.phase + a.speed * t); }
    for (const q of this.pendants) { q.m.updateMatrixWorld(); q.lamp.follow!.getWorldPosition(scratchV); q.lamp.x = scratchV.x; q.lamp.y = scratchV.y; q.lamp.z = scratchV.z; }
    // nearest lamps (tiny n: selection by repeated min, no allocation beyond the sort array)
    this.lamps.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
    for (let i = 0; i < MAX_LAMPS; i++) {
      const l = this.lamps[i]; const P = this.u.uLampPos.value[i], C = this.u.uLampCol.value[i];
      if (l && Math.abs(l.x - cx) < 40) { P.set(l.x, l.y, l.z, l.r); C.copy(l.col); } else P.w = 0;
    }
  }
}
