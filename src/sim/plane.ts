import { T } from './tuning.ts';
import { type Level, type Collider, gridAt, posedCap } from './level.ts';

export interface PlaneState {
  x: number; y: number; vx: number; vy: number; facing: 1 | -1;
  alive: boolean; t: number; holdT: number; scraping: boolean; inBrush: boolean; inLift: boolean;
  turnT: number;      // time since last turn (render: wingover anim)
  flapT: number;      // time since last flap (render: squash)
  deathT: number;
  events: number;     // bit flags set during the step (see EV), cleared by caller
}
export const EV = { FLAP: 1, TURN: 2, CRASH: 4, SCRAPE_START: 8, WINDOW: 16, CHECKPOINT: 32, FINISH: 64, NEAR_MISS: 128 } as const;

/** flap: 0 none, 1 right, -1 left, 2 forward (current facing). held: finger/key is down. */
export interface Cmd { flap: 0 | 1 | -1 | 2; held: boolean }

export function newPlane(x: number, y: number, facing: 1 | -1): PlaneState {
  return { x, y, vx: facing * T.CRUISE, vy: 0, facing, alive: true, t: 0, holdT: 0, scraping: false, inBrush: false, inLift: false, turnT: 9, flapT: 9, deathT: 0, events: 0 };
}
export function copyPlane(dst: PlaneState, s: PlaneState): void { Object.assign(dst, s); }

const inZ = (z: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;

// contact result scratch (no allocation)
const hit = { d: 0, nx: 0, ny: 0 };
function circleVsBox(cx: number, cy: number, r: number, b: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const px = Math.max(b.x0, Math.min(cx, b.x1)), py = Math.max(b.y0, Math.min(cy, b.y1));
  let dx = cx - px, dy = cy - py; const d2 = dx * dx + dy * dy;
  if (d2 > r * r) return false;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); hit.d = r - d; hit.nx = dx / d; hit.ny = dy / d; return true; }
  // centre inside: push out along the smallest axis
  const l = cx - b.x0, rr = b.x1 - cx, bo = cy - b.y0, tp = b.y1 - cy; const m = Math.min(l, rr, bo, tp);
  hit.d = m + r; hit.nx = m === l ? -1 : m === rr ? 1 : 0; hit.ny = m === bo ? -1 : m === tp ? 1 : 0; return true;
}
function circleVsSeg(cx: number, cy: number, r: number, ax: number, ay: number, bx: number, by: number, cr: number): boolean {
  const ex = bx - ax, ey = by - ay; const l2 = ex * ex + ey * ey;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * ex + (cy - ay) * ey) / l2)) : 0;
  const px = ax + ex * u, py = ay + ey * u; const dx = cx - px, dy = cy - py; const d2 = dx * dx + dy * dy; const R = r + cr;
  if (d2 > R * R) return false;
  const d = Math.sqrt(d2) || 1e-6; hit.d = R - d; hit.nx = dx / d; hit.ny = dy / d; return true;
}
function collide(c: Collider, cx: number, cy: number, r: number, t: number): boolean {
  if (c.kind === 'box') return circleVsBox(cx, cy, r, c);
  if (c.anim) { const p = posedCap(c, t); return circleVsSeg(cx, cy, r, p.ax, p.ay, p.bx, p.by, c.r); }
  return circleVsSeg(cx, cy, r, c.ax, c.ay, c.bx, c.by, c.r);
}

/** Near-miss detector radius (render/audio reward). */
const NEAR = 0.45;

export function step(s: PlaneState, cmd: Cmd, L: Level): void {
  const dt = T.STEP;
  s.t += dt; s.turnT += dt; s.flapT += dt;
  if (!s.alive) { s.deathT += dt; s.vy = Math.max(s.vy - T.GRAVITY * dt, T.TERMINAL_VY); s.x += s.vx * dt * 0.3; s.y += s.vy * dt * 0.5; return; }

  // input
  s.holdT = cmd.held ? s.holdT + dt : 0;
  if (cmd.flap !== 0) {
    const dir = cmd.flap === 2 ? s.facing : cmd.flap;
    if (dir !== s.facing) { s.facing = dir; s.vx = dir * T.TURN_VX; s.vy = T.TURN_FLAP_V; s.turnT = 0; s.events |= EV.TURN; }
    else { s.vy = T.FLAP_V; s.vx += dir * T.FLAP_PUSH; }
    s.flapT = 0; s.events |= EV.FLAP;
  }
  const gliding = s.holdT > T.HOLD_DELAY && s.flapT > 0.08;

  // zones
  s.inLift = false; let lift = 0;
  for (const z of L.lifts) if (inZ(z, s.x, s.y)) { lift += z.accel; s.inLift = true; }
  s.inBrush = false; for (const z of L.brush) if (inZ(z, s.x, s.y)) { s.inBrush = true; break; }

  // vertical
  const g = gliding && s.vy < 0 ? T.GRAVITY * T.GLIDE_GRAVITY : T.GRAVITY;
  s.vy += (lift - g) * dt;
  if (lift > 0 && s.vy > T.LIFT_MAX_VY) s.vy = T.LIFT_MAX_VY;
  if (gliding && s.vy < T.GLIDE_SINK) s.vy += (T.GLIDE_SINK - s.vy) * Math.min(1, 6 * dt);
  if (s.vy < T.TERMINAL_VY) s.vy = T.TERMINAL_VY;

  // horizontal: ease toward cruise (+ dive bonus) in facing direction
  let target = T.CRUISE + Math.max(0, -s.vy - T.DIVE_START) * (gliding ? 0 : T.DIVE_GAIN);
  if (s.inBrush) target *= 0.55;
  target = Math.min(target, T.MAX_VX) * s.facing;
  if (Math.abs(target - s.vx) < T.VX_ACCEL * dt) s.vx = target; else s.vx += Math.sign(target - s.vx) * T.VX_ACCEL * dt;
  if (Math.abs(s.vx) > T.MAX_VX) s.vx = Math.sign(s.vx) * T.MAX_VX;

  s.x += s.vx * dt; s.y += s.vy * dt;

  // collisions: 3 circles along the fuselage, axis from velocity direction
  const sp = Math.hypot(s.vx, s.vy) || 1; const fx = s.vx / sp, fy = s.vy / sp;
  let scraping = false, near = false;
  for (let i = 0; i < 3 && s.alive; i++) {
    const off = i === 0 ? T.HIT_NOSE : i === 1 ? 0 : -T.HIT_TAIL;
    const cx = s.x + fx * off, cy = s.y + fy * off;
    const cell = gridAt(L, cx, cy);
    if (cell) for (const c of cell) {
      if (!collide(c, cx, cy, T.HIT_R, s.t)) { if (!near && collide(c, cx, cy, NEAR, s.t)) near = true; continue; }
      const vn = s.vx * hit.nx + s.vy * hit.ny; // negative = moving into surface
      if ((c.kind === 'box' && c.hazard) || -vn > T.GRAZE_VN) { s.alive = false; s.events |= EV.CRASH; break; }
      // graze: push out, kill normal velocity, friction on tangent
      s.x += hit.nx * hit.d; s.y += hit.ny * hit.d;
      if (vn < 0) { s.vx -= vn * hit.nx; s.vy -= vn * hit.ny; }
      s.vx *= 1 - Math.min(1, T.SCRAPE_FRICTION * dt); scraping = true;
    }
    if (!s.alive) break;
    for (const c of L.animated) {
      const a = c.anim!; if (Math.abs(a.cx - cx) > a.len + a.amp + 1 || Math.abs(a.cy - cy) > a.len + 1.5) continue;
      if (collide(c, cx, cy, T.HIT_R, s.t)) { s.alive = false; s.events |= EV.CRASH; break; }
      if (!near && collide(c, cx, cy, NEAR, s.t)) near = true;
    }
  }
  if (scraping && !s.scraping) s.events |= EV.SCRAPE_START;
  s.scraping = scraping;
  if (near && s.alive) s.events |= EV.NEAR_MISS;
  if (!s.alive) { s.deathT = 0; return; }

  for (const w of L.windows) if (inZ(w, s.x, s.y)) { s.events |= EV.WINDOW; break; }
  for (const c of L.checkpoints) if (inZ(c, s.x, s.y)) { s.events |= EV.CHECKPOINT; break; }
  if (inZ(L.finish, s.x, s.y)) s.events |= EV.FINISH;
}

/** Physics envelope numbers for level design (docs/ARCHITECTURE.md). */
export function envelope() {
  const apex = (T.FLAP_V * T.FLAP_V) / (2 * T.GRAVITY);          // height gained by one flap from vy=0
  const tApex = T.FLAP_V / T.GRAVITY;
  return { apex, tApex, flapCadenceToHold: 2 * tApex, cruise: T.CRUISE, horizPerFlap: 2 * tApex * T.CRUISE };
}
