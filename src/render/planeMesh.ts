// The classic dart, built from its fold geometry (local frame: +x nose, +y up, +z right wing toward camera).
// Flat-shaded triangles so every crease catches light differently; paper translucency via the PAPER define.
import * as THREE from 'three';
import type { Atlas } from './texgen.ts';
import type { PlaneState } from '../sim/plane.ts';
import { makeStageMaterial, type StageUniforms } from './stageMaterial.ts';

type V = [number, number, number];
/** The dart is drawn larger than its hitbox for phone readability (DECISIONS D9); hitbox stays in tuning.ts. */
export const VISUAL_SCALE = 1.35;

export class PlaneMesh {
  root = new THREE.Group();   // position + yaw
  private pitch = new THREE.Group();
  private body: THREE.Mesh;
  private yaw = 0; private roll = 0; private crumple = 0;

  constructor(atlas: Atlas, u: StageUniforms) {
    const L = 1.0;
    const N: V = [0.5 * L, 0, 0], T: V = [-0.5 * L, 0.02, 0], K: V = [-0.42 * L, -0.2, 0];
    const Mr: V = [-0.5 * L, 0.0, 0.16], Wr: V = [-0.5 * L, 0.07, 0.44];
    const Ml: V = [-0.5 * L, 0.0, -0.16], Wl: V = [-0.5 * L, 0.07, -0.44];
    const tris: V[][] = [
      [N, T, Mr], [N, Mr, Wr],       // right wing: inner panel + outer panel (crease along N-Mr)
      [N, Ml, T], [N, Wl, Ml],       // left wing
      [N, K, T], [N, T, K],          // keel, both sheets
    ];
    const pos: number[] = [], nrm: number[] = [], tuv: number[] = [], cell: number[] = [], tint: number[] = [], fx: number[] = [];
    const c = atlas.cells.letterPaper; const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    tris.forEach((t, ti) => {
      a.set(...t[1]).sub(d.set(...t[0])); b.set(...t[2]).sub(d); const n = a.cross(b).normalize();
      for (const p of t) {
        pos.push(...p); nrm.push(n.x, n.y, n.z); tuv.push(p[0] * 1.3 + 0.5, (p[2] + p[1]) * 1.3 + 0.5);
        cell.push(c.u, c.v, c.su, c.sv);
        const shade = ti >= 4 ? 0.86 : 1.0; tint.push(1.0 * shade, 0.98 * shade, 0.94 * shade);
        fx.push(ti >= 4 ? 0.8 : 1.0, 0.04);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('tuv', new THREE.Float32BufferAttribute(tuv, 2));
    g.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 4));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('fx', new THREE.Float32BufferAttribute(fx, 2));
    this.body = new THREE.Mesh(g, makeStageMaterial(u, { paper: true }));
    this.body.frustumCulled = false;
    this.pitch.add(this.body); this.root.add(this.pitch);
    this.root.scale.setScalar(VISUAL_SCALE);
    this.root.rotation.order = 'YXZ';
  }

  /** Pose from interpolated position and the latest state. dt = render frame time. */
  update(x: number, y: number, s: PlaneState, dt: number) {
    this.root.position.set(x, y, 0);
    const targetYaw = s.facing > 0 ? 0 : Math.PI;
    // wingover: yaw sweeps through facing the camera
    const k = 1 - Math.exp(-dt / 0.07);
    this.yaw += (targetYaw - this.yaw) * k;
    const turning = s.turnT < 0.35 ? Math.sin((s.turnT / 0.35) * Math.PI) : 0;
    const vxAbs = Math.max(0.5, Math.abs(s.vx));
    let pitch = Math.atan2(s.vy, vxAbs);
    pitch = Math.max(-1.1, Math.min(0.9, pitch));
    const baseRoll = 0.5; // show the top of the wings to the camera
    this.roll += (baseRoll + turning * 0.9 - this.roll) * Math.min(1, dt * 12);
    // order YXZ: yaw, then roll about the flight axis, then pitch in the pitch group
    this.root.rotation.set(0, this.yaw, 0);
    const facingSign = Math.cos(this.yaw) >= 0 ? 1 : -1;
    this.pitch.rotation.order = 'ZXY';
    this.pitch.rotation.set(this.roll * facingSign, 0, pitch);
    // flap squash + glide flex
    const sq = s.flapT < 0.12 ? 1 - Math.sin((s.flapT / 0.12) * Math.PI) * 0.18 : 1;
    const flex = s.holdT > 0.12 ? 1.08 : 1;
    if (!s.alive) this.crumple = Math.min(1, this.crumple + dt * 4); else this.crumple = Math.max(0, this.crumple - dt * 8);
    const cr = this.crumple;
    this.body.scale.set(1 - cr * 0.45, sq * (1 + cr * 0.6), flex * (1 - cr * 0.55));
    this.body.rotation.set(cr * s.deathT * 9, cr * s.deathT * 5, 0);
  }
}
