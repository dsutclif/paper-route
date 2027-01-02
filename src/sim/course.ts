// A flyable course: rail + colliders (static and animated) from a space's JSON. Pure TS, shared by game and bots.
import { Rail, newFrame, type V3 } from './rail.ts';

/** Motion of an animated hazard, a pure function of time so sim, render and bots always agree. */
export interface Anim {
  type: 'swing' | 'spin' | 'slide';
  pivot?: V3;            // swing: world point it hangs from
  axis: V3;              // swing/spin: rotation axis; slide: direction (unit)
  amp?: number;          // swing: rad; slide: m
  period: number;        // seconds per cycle
  phase?: number;        // 0..1
}
export interface ColliderData { name: string; kind: string; pos: number[]; quat: number[]; size: number[]; anim?: Anim; node?: string }
export interface Stamp { pos: V3; id: string }
export interface CourseData {
  rail: number[][]; colliders: ColliderData[]; speed?: number; start?: number; checkpoints?: number[];
  line?: number[];       // safe lateral offset per metre of rail (tools/bot.ts --write), for one-thumb mode
  air?: { s0: number; s1: number; x: number; top: number; bottom?: number }[]; // open air: a headwind pushes back beyond x / above top
  stamps?: Stamp[]; lifts?: { s0: number; s1: number; x0: number; x1: number; acc: number }[];
}
export interface Body {
  name: string; surface: boolean; // surface = floor/wall/ceiling (never counts as a near miss)
  c: V3; q: [number, number, number, number]; h: V3; r: number; anim?: Anim; s: number;
}

export function animAngle(a: Anim, t: number) {
  const u = t / a.period + (a.phase ?? 0);
  return a.type === 'spin' ? u * Math.PI * 2 : (a.amp ?? 0) * Math.sin(u * Math.PI * 2);
}
const rot = (v: V3, ax: V3, ang: number, o: V3) => {
  const c = Math.cos(ang), s = Math.sin(ang), d = (v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]) * (1 - c);
  const x = v[0] * c + (ax[1] * v[2] - ax[2] * v[1]) * s + ax[0] * d;
  const y = v[1] * c + (ax[2] * v[0] - ax[0] * v[2]) * s + ax[1] * d;
  const z = v[2] * c + (ax[0] * v[1] - ax[1] * v[0]) * s + ax[2] * d;
  o[0] = x; o[1] = y; o[2] = z;
};
const qrotInv = (v: V3, q: number[], o: V3) => { // rotate by conjugate
  const [x, y, z, w] = [-q[0], -q[1], -q[2], q[3]];
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  const a = v[0] + w * tx + y * tz - z * ty, b = v[1] + w * ty + z * tx - x * tz, c = v[2] + w * tz + x * ty - y * tx;
  o[0] = a; o[1] = b; o[2] = c;
};
const qrot = (v: V3, q: number[], o: V3) => { qc[0] = -q[0]; qc[1] = -q[1]; qc[2] = -q[2]; qc[3] = q[3]; qrotInv(v, qc, o); };
const qc = [0, 0, 0, 1];
const d0: V3 = [0, 0, 0], d1: V3 = [0, 0, 0], n0: V3 = [0, 0, 0];
const SURFACES = /^col_(floor|ceil|wall|canyon|shell)/;
const BIN = 2;

export class Course {
  rail: Rail; bodies: Body[]; speed: number; start: number; checkpoints: number[];
  private bins: Body[][] = [];
  data: CourseData;

  constructor(data: CourseData) {
    this.data = data;
    this.rail = new Rail(data.rail);
    this.speed = data.speed ?? 4.5;
    this.start = data.start ?? 0.5;
    this.checkpoints = data.checkpoints ?? [this.start];
    this.bodies = data.colliders.map((c) => {
      const h: V3 = [c.size[0] / 2, c.size[1] / 2, c.size[2] / 2];
      return { name: c.name, surface: SURFACES.test(c.name), c: c.pos as V3, q: c.quat as Body['q'], h, r: Math.hypot(...h), anim: c.anim, s: 0 };
    });
    // broadphase: a body goes into every rail bin whose corridor slice (4 m reach) it may touch
    const fr = newFrame();
    const nb = Math.ceil(this.rail.length / BIN) + 2;
    for (let i = 0; i < nb; i++) {
      const list: Body[] = [];
      this.rail.frame((i + 0.5) * BIN, fr);
      for (const b of this.bodies) {
        const reach = b.anim ? 3 : 0;
        const dx: V3 = [fr.p[0] - b.c[0], fr.p[1] - b.c[1], fr.p[2] - b.c[2]];
        qrotInv(dx, b.q, d0);
        const ex = Math.max(0, Math.abs(d0[0]) - b.h[0]), ey = Math.max(0, Math.abs(d0[1]) - b.h[1]), ez = Math.max(0, Math.abs(d0[2]) - b.h[2]);
        if (Math.hypot(ex, ey, ez) < 4.5 + reach) { list.push(b); if (!b.s) b.s = (i + 0.5) * BIN; }
      }
      this.bins.push(list);
    }
  }

  near(s: number): Body[] { return this.bins[Math.max(0, Math.min(this.bins.length - 1, Math.floor(s / BIN)))]; }

  /** Free space around p over every nearby body (for the crash camera, not the sim). */
  clearance(p: V3, t: number) {
    let m = 9;
    for (const l of this.bins) for (const b of l) m = Math.min(m, this.distance(b, p, t, n0));
    return m;
  }

  /** Signed distance from point p to body b at time t (negative inside); the outward normal goes into `n`. */
  distance(b: Body, p: V3, t: number, n: V3): number {
    d0[0] = p[0] - b.c[0]; d0[1] = p[1] - b.c[1]; d0[2] = p[2] - b.c[2];
    let ang = 0;
    const a = b.anim;
    if (a) {
      if (a.type === 'slide') { const k = animAngle(a, t); d0[0] -= a.axis[0] * k; d0[1] -= a.axis[1] * k; d0[2] -= a.axis[2] * k; }
      else {
        ang = animAngle(a, t);
        const pv = a.pivot ?? b.c; // undo the swing: rotate the point back around the pivot
        d1[0] = p[0] - pv[0]; d1[1] = p[1] - pv[1]; d1[2] = p[2] - pv[2];
        rot(d1, a.axis, -ang, d1);
        d0[0] = d1[0] + pv[0] - b.c[0]; d0[1] = d1[1] + pv[1] - b.c[1]; d0[2] = d1[2] + pv[2] - b.c[2];
      }
    }
    qrotInv(d0, b.q, d0);
    const qx = Math.abs(d0[0]) - b.h[0], qy = Math.abs(d0[1]) - b.h[1], qz = Math.abs(d0[2]) - b.h[2];
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    const out = Math.hypot(ox, oy, oz);
    let d: number;
    if (out > 0) { d = out; n0[0] = (ox / out) * Math.sign(d0[0]); n0[1] = (oy / out) * Math.sign(d0[1]); n0[2] = (oz / out) * Math.sign(d0[2]); }
    else { // inside: nearest face
      d = Math.max(qx, qy, qz); n0[0] = n0[1] = n0[2] = 0;
      if (d === qx) n0[0] = Math.sign(d0[0]) || 1; else if (d === qy) n0[1] = Math.sign(d0[1]) || 1; else n0[2] = Math.sign(d0[2]) || 1;
    }
    qrot(n0, b.q, n);
    if (ang) rot(n, a!.axis, ang, n);
    return d;
  }
}
