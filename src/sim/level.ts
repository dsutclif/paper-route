import type { ZoneId, MatId } from '../types.ts';

export interface Box { kind: 'box'; x0: number; y0: number; x1: number; y1: number; hazard?: boolean }
/** Capsule; if anim is set its pose is a pure function of time (see posedCap). */
export interface Cap {
  kind: 'cap'; ax: number; ay: number; bx: number; by: number; r: number;
  anim?: { type: 'rotate' | 'swing' | 'lane'; cx: number; cy: number; speed: number; phase: number; amp: number; len: number };
}
export type Collider = Box | Cap;

export interface Zone { x0: number; y0: number; x1: number; y1: number }
export interface Space extends Zone { zone: ZoneId; indoor: boolean; view: number /* visible width in units */ }
export interface Checkpoint extends Zone { id: number; sx: number; sy: number; facing: 1 | -1; act: number }

export interface Prop {
  kind: string; x: number; y: number; z: number; w: number; h: number; d: number;
  mat?: MatId; params?: Record<string, number | string | boolean>; seed: number; anim?: Cap['anim'];
}

export interface Level {
  colliders: Collider[];
  animated: Cap[];          // subset of colliders with anim
  lifts: (Zone & { accel: number })[];
  brush: Zone[];
  windows: Zone[];
  checkpoints: Checkpoint[];
  spaces: Space[];
  props: Prop[];
  start: { x: number; y: number; facing: 1 | -1 };
  finish: Zone;
  grid: Map<number, Collider[]>;
}

const CELL = 4;
const key = (cx: number, cy: number) => (cx + 4096) * 8192 + (cy + 4096);

export function buildGrid(level: Level): void {
  level.grid.clear();
  for (const c of level.colliders) {
    if (c.kind === 'cap' && c.anim) continue;
    const [x0, y0, x1, y1] = c.kind === 'box'
      ? [c.x0, c.y0, c.x1, c.y1]
      : [Math.min(c.ax, c.bx) - c.r, Math.min(c.ay, c.by) - c.r, Math.max(c.ax, c.bx) + c.r, Math.max(c.ay, c.by) + c.r];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
      for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
        const k = key(cx, cy); let a = level.grid.get(k); if (!a) level.grid.set(k, a = []); a.push(c);
      }
  }
}
export function gridAt(level: Level, x: number, y: number): Collider[] | undefined {
  return level.grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
}

const scratch = { ax: 0, ay: 0, bx: 0, by: 0 };
/** Pose of an animated capsule at time t (shared by sim and render). Returns a reused object. */
export function posedCap(c: Cap, t: number) {
  const a = c.anim!;
  if (a.type === 'rotate') { // fan blade: segment from centre outwards, rotating (side view: blade length projects as cos)
    const ang = a.phase + a.speed * t; const l = a.len * Math.cos(ang);
    scratch.ax = a.cx - l; scratch.ay = a.cy; scratch.bx = a.cx + l; scratch.by = a.cy;
  } else if (a.type === 'swing') { // pendulum hanging from (cx, cy)
    const ang = a.amp * Math.sin(a.phase + a.speed * t);
    scratch.ax = a.cx; scratch.ay = a.cy; scratch.bx = a.cx + Math.sin(ang) * a.len; scratch.by = a.cy - Math.cos(ang) * a.len;
  } else { // lane: moves back and forth horizontally over amp
    const off = a.amp * Math.sin(a.phase + a.speed * t);
    scratch.ax = a.cx + off - a.len / 2; scratch.ay = a.cy; scratch.bx = a.cx + off + a.len / 2; scratch.by = a.cy;
  }
  return scratch;
}

export function emptyLevel(): Level {
  return { colliders: [], animated: [], lifts: [], brush: [], windows: [], checkpoints: [], spaces: [], props: [],
    start: { x: 0, y: 0, facing: 1 }, finish: { x0: 1e9, y0: 0, x1: 1e9, y1: 0 }, grid: new Map() };
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
