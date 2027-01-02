// The flight model (D11, D18): forward along the rail is automatic; the player owns the x/y offset.
// Pure, deterministic, allocation-free per step. 120 Hz.
import { T } from './tuning.ts';
import { newFrame, type Frame, type V3 } from './rail.ts';
import type { Course } from './course.ts';

export interface Cmd { tap: 0 | 1 | 2 | 3; hold: boolean; holdSide: -1 | 0 | 1; steer?: number } // tap: 1 left, 2 right, 3 straight
export const TAP_SIDE = [0, -1, 1, 0] as const;
export interface State {
  s: number; x: number; y: number; vx: number; vy: number; speed: number; t: number;
  alive: boolean; done: boolean; scrape: number; scraping: boolean; hitName: string;
  nearMiss: number;     // count, for juice
  stamps: number;       // bitmask of stamps collected
  lastNear: string;
}
export const newState = (c: Course, s = c.start, t = 0): State => ({
  s, x: 0, y: 0, vx: 0, vy: 0.9, speed: c.speed, t, alive: true, done: false, scrape: 0, scraping: false, hitName: '', nearMiss: 0, stamps: 0, lastNear: '',
});
const fr: Frame = newFrame();
const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0];

export function worldPos(c: Course, st: State, out: V3, f: Frame = fr) {
  c.rail.frame(st.s, f);
  out[0] = f.p[0] + f.r[0] * st.x; out[1] = f.p[1] + st.y; out[2] = f.p[2] + f.r[2] * st.x;
}

export function step(st: State, cmd: Cmd, c: Course, radius = T.RADIUS) {
  const dt = T.STEP;
  st.t += dt;
  if (!st.alive || st.done) return;
  c.rail.frame(st.s, fr);
  const slope0 = Math.tan(fr.slope);
  if (cmd.tap) {
    st.vy = T.TAP_V;
    const side = TAP_SIDE[cmd.tap];
    if (side) { if (st.vx * side < 0) st.vx *= 0.35; st.vx += side * T.SIDE_V; }
  }
  let g = T.GRAVITY;
  if (cmd.hold && st.vy < 0.3) g *= T.GLIDE_G;
  // the rail is the air the letter rides: on a climb the y offset would otherwise stay glued to the rail
  st.vy -= g * dt;
  const sink = cmd.hold ? T.GLIDE_SINK : T.TERMINAL;
  if (st.vy < -sink) st.vy += Math.min(-sink - st.vy, 12 * dt);
  for (const l of c.data.lifts ?? []) if (st.s > l.s0 && st.s < l.s1 && st.x > l.x0 && st.x < l.x1) st.vy = Math.min(2.6, st.vy + l.acc * dt);
  for (const a of c.data.air ?? []) if (st.s > a.s0 && st.s < a.s1) {
    if (Math.abs(st.x) > a.x) st.vx -= Math.sign(st.x) * (Math.abs(st.x) - a.x) * 22 * dt;
    if (st.y > a.top) st.vy -= (st.y - a.top) * 22 * dt;
    if (a.bottom && st.y < -a.bottom) st.vy += (-a.bottom - st.y) * 30 * dt; // warm air off the street holds a sinking letter up
  }
  if (cmd.steer !== undefined) st.vx += (cmd.steer - st.vx) * Math.min(1, dt / 0.12); // one-thumb mode: the line is flown for you
  else if (cmd.hold && cmd.holdSide) st.vx += (cmd.holdSide * T.SIDE_HOLD - st.vx) * Math.min(1, dt / 0.25);
  else st.vx *= Math.exp(-dt / T.SIDE_TAU);
  st.vx = Math.max(-T.SIDE_MAX, Math.min(T.SIDE_MAX, st.vx));
  st.speed += (c.speed * (st.scraping ? 0.8 : 1) - st.speed) * Math.min(1, dt / T.SPEED_EASE * 3);
  st.s += st.speed * Math.cos(fr.slope) * dt;
  st.x += st.vx * dt; st.y += st.vy * dt;
  if (st.s >= c.rail.length) { st.done = true; return; }

  worldPos(c, st, p);
  st.scraping = false;
  let nearest = 9, nearName = '';
  for (const b of c.near(st.s)) {
    const d = c.distance(b, p, st.t, n);
    if (d < radius) {
      const vxw = fr.f[0] * st.speed + fr.r[0] * st.vx, vyw = slope0 * st.speed + st.vy, vzw = fr.f[2] * st.speed + fr.r[2] * st.vx;
      const into = -(vxw * n[0] + vyw * n[1] + vzw * n[2]) / (Math.hypot(vxw, vyw, vzw) || 1);
      st.scrape += dt;
      if (into > T.GRAZE_SIN || b.anim || st.scrape > T.SCRAPE_MAX || d < -radius) { st.alive = false; st.hitName = b.name; return; }
      st.scraping = true;
      const push = radius - d, nr = n[0] * fr.r[0] + n[2] * fr.r[2];
      st.x += nr * push; st.y += n[1] * push;
      if (st.vx * nr < 0) st.vx = nr * 0.25;
      if (st.vy * n[1] < 0) st.vy = n[1] * 0.2;
    } else if (!b.surface && d < nearest) { nearest = d; nearName = b.name; }
  }
  if (!st.scraping) st.scrape = Math.max(0, st.scrape - dt * 0.5);
  if (nearest < T.RADIUS + T.NEAR && nearName !== st.lastNear) { st.nearMiss++; st.lastNear = nearName; }
  const stamps = c.data.stamps;
  if (stamps) for (let i = 0; i < stamps.length; i++) {
    if (st.stamps & (1 << i)) continue;
    const q = stamps[i].pos;
    if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.24) st.stamps |= 1 << i;
  }
}
