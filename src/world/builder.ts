// Authoring API (docs/ARCHITECTURE.md > World). Every helper adds BOTH sim colliders/zones and visual Props.
// Visual primitives the stage understands: 'box', 'cyl', 'fan', 'pendant'. Units: 1 u = 25 cm, gameplay plane z = 0.
import type { MatId, ZoneId } from '../types.ts';
import { type Level, type Cap, type Prop, emptyLevel, buildGrid, mulberry32 } from '../sim/level.ts';

/** Per-face materials: default plus optional overrides. front = +z face (the cut face seen by the camera). */
export interface BoxLook {
  mat: MatId; top?: MatId; front?: MatId; side?: MatId; bottom?: MatId; left?: MatId; right?: MatId;
  leftTint?: [number, number, number]; rightTint?: [number, number, number];
  tint?: [number, number, number]; frontTint?: [number, number, number]; emissive?: number; hideTop?: boolean; hideBottom?: boolean; hideSides?: boolean;
  tile?: number; // override texture scale (world units per tile)
}
export type Collide = false | 'solid' | 'hazard';

/** AO occluder planes: vertices in front of a plane and inside its rect get darkened near it. */
export interface AOPlane { axis: 0 | 1 | 2; at: number; dir: 1 | -1; r0: [number, number]; r1: [number, number]; k: number; s: number }

export interface RoomOpts {
  wall: MatId; floor: MatId; ceil?: MatId; back?: number; front?: number; slab?: number; side?: number;
  openL?: [number, number]; openR?: [number, number]; // window openings (y range) in the left/right side wall
  noLeft?: boolean; noRight?: boolean; noCeil?: boolean; noFloor?: boolean;
  wallTint?: [number, number, number]; cut?: MatId; skirting?: MatId;
  ext?: MatId; extTint?: [number, number, number]; // outside face of the side walls (building facade)
}

export const CUT_TINT: [number, number, number] = [0.3, 0.25, 0.24];

export class Builder {
  L: Level = emptyLevel();
  ao: AOPlane[] = [];
  rnd: () => number;
  private seedN = 1;
  constructor(seed: number) { this.rnd = mulberry32(seed); }
  seed() { return (this.seedN++ * 2654435761) >>> 0; }
  r(a: number, b: number) { return a + (b - a) * this.rnd(); }

  // ---- primitives -------------------------------------------------------------------------------
  box(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, look: BoxLook, collide: Collide = false): Prop {
    const p: Prop = { kind: 'box', x: x0, y: y0, z: z0, w: x1 - x0, h: y1 - y0, d: z1 - z0, mat: look.mat, params: look as unknown as Record<string, number | string | boolean>, seed: this.seed() };
    this.L.props.push(p);
    if (collide) this.L.colliders.push({ kind: 'box', x0, y0, x1, y1, hazard: collide === 'hazard' || undefined });
    return p;
  }
  /** Vertical cylinder (axis y) or along a segment when params.ax.. given. */
  cyl(x: number, y0: number, y1: number, z: number, r: number, mat: MatId, tint?: [number, number, number], collide: Collide = false, emissive = 0): Prop {
    const p: Prop = { kind: 'cyl', x, y: y0, z, w: r, h: y1 - y0, d: r, mat, params: { tint: tint as unknown as string, emissive }, seed: this.seed() };
    this.L.props.push(p);
    if (collide) this.L.colliders.push({ kind: 'cap', ax: x, ay: y0 + r, bx: x, by: y1 - r, r });
    return p;
  }
  /** Thin rope/cable between two points at depth z (sagging if sag > 0). Collides as a chain of capsules. */
  rope(ax: number, ay: number, bx: number, by: number, z: number, sag: number, r: number, mat: MatId, tint: [number, number, number], collide: Collide): void {
    const n = 8; let px = ax, py = ay;
    for (let i = 1; i <= n; i++) {
      const u = i / n; const x = ax + (bx - ax) * u; const y = ay + (by - ay) * u - sag * 4 * u * (1 - u);
      this.L.props.push({ kind: 'seg', x: px, y: py, z, w: x, h: y, d: r, mat, params: { tint: tint as unknown as string }, seed: this.seed() });
      if (collide) this.L.colliders.push({ kind: 'cap', ax: px, ay: py, bx: x, by: y, r: Math.max(r, 0.06) });
      px = x; py = y;
    }
  }
  aoPlane(p: AOPlane) { this.ao.push(p); }

  // ---- zones ------------------------------------------------------------------------------------
  space(x0: number, y0: number, x1: number, y1: number, zone: ZoneId, indoor: boolean, view: number) {
    this.L.spaces.push({ x0, y0, x1, y1, zone, indoor, view });
  }
  checkpoint(x0: number, y0: number, x1: number, y1: number, sx: number, sy: number, facing: 1 | -1, act: number) {
    this.L.checkpoints.push({ id: this.L.checkpoints.length, x0, y0, x1, y1, sx, sy, facing, act });
  }
  lift(x0: number, y0: number, x1: number, y1: number, accel: number) { this.L.lifts.push({ x0, y0, x1, y1, accel }); }

  // ---- architecture -----------------------------------------------------------------------------
  /** Cutaway room: interior x0..x1, floor at y0, ceiling at y1. Back wall at z = back. */
  room(x0: number, y0: number, x1: number, y1: number, o: RoomOpts): void {
    const back = o.back ?? -6, front = o.front ?? 1.2, slab = o.slab ?? 1, side = o.side ?? 1;
    const cut = o.cut ?? 'concrete';
    const wt = o.wallTint;
    // back wall
    this.box(x0, y0, x1, y1, back - 0.6, back, { mat: o.wall, tint: wt, hideSides: true, hideTop: true, hideBottom: true });
    if (o.skirting) this.box(x0, y0, x1, y0 + 0.5, back, back + 0.12, { mat: o.skirting, hideSides: true });
    // floor slab (collides)
    if (!o.noFloor) this.box(x0 - side, y0 - slab, x1 + side, y0, back - 0.6, front, { mat: 'concrete', top: o.floor, front: cut, frontTint: CUT_TINT }, 'solid');
    if (!o.noCeil) this.box(x0 - side, y1, x1 + side, y1 + slab, back - 0.6, front, { mat: 'concrete', bottom: o.ceil ?? 'plasterWhite', front: cut, frontTint: CUT_TINT }, 'solid');
    // side walls with optional openings
    const sideWall = (xa: number, open: [number, number] | undefined, none: boolean | undefined, isLeft: boolean) => {
      if (none) return;
      const segs: [number, number][] = open ? [[y0, open[0]], [open[1], y1]] : [[y0, y1]];
      for (const [a, b] of segs) if (b - a > 0.01) {
        const look: BoxLook = { mat: o.wall, front: cut, tint: wt, frontTint: CUT_TINT, hideTop: b >= y1, hideBottom: a <= y0 };
        if (o.ext) { if (isLeft) { look.left = o.ext; look.leftTint = o.extTint; } else { look.right = o.ext; look.rightTint = o.extTint; } }
        this.box(xa, a, xa + side, b, back - 0.6, front, look, 'solid');
      }
      if (open) this.windowFrame(xa, xa + side, open[0], open[1], back, front);
    };
    sideWall(x0 - side, o.openL, o.noLeft, true);
    sideWall(x1, o.openR, o.noRight, false);
    // AO: floor, ceiling, back wall, side walls
    const k = 0.45, s = 1.6;
    this.aoPlane({ axis: 1, at: y0, dir: 1, r0: [x0 - 0.01, back - 1], r1: [x1 + 0.01, front + 1], k, s });
    this.aoPlane({ axis: 1, at: y1, dir: -1, r0: [x0 - 0.01, back - 1], r1: [x1 + 0.01, front + 1], k: k * 0.8, s });
    this.aoPlane({ axis: 2, at: back, dir: 1, r0: [x0 - 0.01, y0 - 0.01], r1: [x1 + 0.01, y1 + 0.01], k: k * 0.7, s });
    this.aoPlane({ axis: 0, at: x0, dir: 1, r0: [y0 - 0.01, back - 1], r1: [y1 + 0.01, front + 1], k: k * 0.8, s });
    this.aoPlane({ axis: 0, at: x1, dir: -1, r0: [y0 - 0.01, back - 1], r1: [y1 + 0.01, front + 1], k: k * 0.8, s });
  }

  /** Frame, sill and a bright pane edge around an opening in a side wall (xa..xb), plus the window trigger. */
  windowFrame(xa: number, xb: number, y0: number, y1: number, back: number, front: number): void {
    const paint: [number, number, number] = [0.95, 0.93, 0.88];
    this.box(xa - 0.35, y0 - 0.25, xb + 0.35, y0, back - 0.3, front + 0.15, { mat: 'woodLight', tint: paint });           // sill
    this.box(xa - 0.1, y1, xb + 0.1, y1 + 0.2, back - 0.3, front + 0.1, { mat: 'woodLight', tint: paint });               // head
    // pane strips at the back and front (glass seen edge-on reads as a bright line where the window is)
    this.box(xa + 0.2, y0, xb - 0.2, y1, back - 0.35, back - 0.05, { mat: 'glass', emissive: 0.6 });
    this.L.windows.push({ x0: xa, y0, x1: xb, y1 });
  }

  // ---- furniture & hazards ------------------------------------------------------------------------
  shelf(x0: number, x1: number, y: number, zBack = -6, depth = 1.6): void {
    this.box(x0, y - 0.25, x1, y, zBack, zBack + depth, { mat: 'woodPlank', tile: 3 }, 'solid');
  }
  /** A row of standing books on a surface at y, back against zBack. */
  books(x0: number, x1: number, y: number, hMin: number, hMax: number, zBack = -6, collide: Collide = 'solid'): void {
    let x = x0; let maxH = 0;
    const cloth: [number, number, number][] = [[0.55, 0.16, 0.12], [0.16, 0.26, 0.42], [0.2, 0.36, 0.24], [0.62, 0.48, 0.2], [0.34, 0.2, 0.36], [0.72, 0.66, 0.56]];
    while (x < x1 - 0.2) {
      const w = Math.min(x1 - x, this.r(0.22, 0.5)); const h = this.r(hMin, hMax); const d = this.r(1.0, 1.5);
      const c = cloth[Math.floor(this.rnd() * cloth.length)]; const v = this.r(0.8, 1.15);
      this.box(x, y, x + w, y + h, zBack, zBack + d, { mat: 'bookCloth', tint: [c[0] * v * 1.6, c[1] * v * 1.6, c[2] * v * 1.6] });
      x += w + 0.02; maxH = Math.max(maxH, h);
    }
    if (collide) this.L.colliders.push({ kind: 'box', x0, y0: y, x1: x, y1: y + maxH * 0.92, hazard: collide === 'hazard' || undefined });
  }
  desk(x: number, y: number, w = 6, zBack = -5): void {
    const top = y + 3;
    this.box(x, top - 0.3, x + w, top, zBack, zBack + 3, { mat: 'woodDark', tile: 2 }, 'solid');
    for (const lx of [x + 0.2, x + w - 0.5]) this.box(lx, y, lx + 0.3, top - 0.3, zBack + 0.3, zBack + 2.7, { mat: 'metalPainted', tint: [0.3, 0.3, 0.32] }, 'solid');
    this.box(x + 0.4, y + 0.3, x + w - 0.4, top - 0.5, zBack + 0.1, zBack + 0.3, { mat: 'woodDark' }); // modesty panel
  }
  /** Desk lamp (static) at base (x, y); adds a warm point light. */
  deskLamp(x: number, y: number, z: number, flip = 1): void {
    const red: [number, number, number] = [0.85, 0.22, 0.12];
    this.box(x - 0.35, y, x + 0.35, y + 0.12, z - 0.35, z + 0.35, { mat: 'metalPainted', tint: red });
    this.L.props.push({ kind: 'seg', x, y: y + 0.1, z, w: x + 0.5 * flip, h: y + 1.4, d: 0.05, mat: 'metalBrushed', params: {}, seed: this.seed() });
    this.L.props.push({ kind: 'seg', x: x + 0.5 * flip, y: y + 1.4, z, w: x + 1.0 * flip, h: y + 1.0, d: 0.05, mat: 'metalBrushed', params: {}, seed: this.seed() });
    this.box(x + 0.8 * flip - 0.3, y + 0.75, x + 0.8 * flip + 0.3, y + 1.15, z - 0.25, z + 0.25, { mat: 'metalPainted', tint: red, emissive: 0.15 });
    this.L.colliders.push({ kind: 'cap', ax: x, ay: y + 0.1, bx: x + 0.5 * flip, by: y + 1.4, r: 0.08 });
    this.L.props.push({ kind: 'light', x: x + 0.8 * flip, y: y + 0.6, z: z + 0.5, w: 5, h: 0, d: 0, params: { r: 1.0, g: 0.72, b: 0.42, i: 1.4 }, seed: 0 });
  }
  /** Ceiling fan hanging from the ceiling at (cx, ceilY): blades at cy sweep over 2*len (hazard, always crash). */
  fan(cx: number, ceilY: number, drop: number, len: number, speed: number, phase: number): void {
    const cy = ceilY - drop;
    const c: Cap = { kind: 'cap', ax: cx - len, ay: cy, bx: cx + len, by: cy, r: 0.1, anim: { type: 'rotate', cx, cy, speed, phase, amp: 0, len } };
    this.L.colliders.push(c); this.L.animated.push(c);
    this.L.props.push({ kind: 'fan', x: cx, y: cy, z: 0, w: len, h: drop, d: 0, mat: 'woodDark', params: {}, seed: this.seed(), anim: c.anim });
    this.L.colliders.push({ kind: 'cap', ax: cx, ay: cy, bx: cx, by: ceilY, r: 0.08 }); // downrod
  }
  /** Pendant lamp swinging from (cx, ceilY): hazard. */
  pendant(cx: number, ceilY: number, len: number, amp: number, speed: number, phase: number): void {
    const c: Cap = { kind: 'cap', ax: cx, ay: ceilY, bx: cx, by: ceilY - len, r: 0.35, anim: { type: 'swing', cx, cy: ceilY, speed, phase, amp, len } };
    this.L.colliders.push(c); this.L.animated.push(c);
    this.L.props.push({ kind: 'pendant', x: cx, y: ceilY, z: 0, w: len, h: 0, d: 0, mat: 'metalPainted', params: {}, seed: this.seed(), anim: c.anim });
  }
  chimney(x: number, y: number, w: number, h: number, zBack = -3): void {
    this.box(x, y, x + w, y + h, zBack, zBack + 3.5, { mat: 'brickBrown', top: 'concrete' }, 'solid');
    this.box(x - 0.2, y + h, x + w + 0.2, y + h + 0.4, zBack - 0.2, zBack + 3.7, { mat: 'concrete', tint: [0.8, 0.78, 0.75] }, 'solid');
    for (let i = 0; i < 2; i++) this.cyl(x + w * (0.3 + 0.4 * i), y + h + 0.4, y + h + 1.2, zBack + 1.7, 0.22, 'metalRust', [0.7, 0.45, 0.35]);
  }
  /** Washing line between two posts with hanging cloths (cloths brush, the line itself is a hazard). */
  washingLine(x0: number, x1: number, yBase: number, yLine: number, z: number): void {
    for (const x of [x0, x1]) this.box(x - 0.12, yBase, x + 0.12, yLine + 0.3, z - 0.12, z + 0.12, { mat: 'metalPainted', tint: [0.55, 0.5, 0.45] }, 'solid');
    const sag = 0.7;
    this.rope(x0, yLine, x1, yLine, z, sag, 0.03, 'metalBrushed', [0.9, 0.9, 0.9], 'solid');
    const cols: [number, number, number][] = [[0.95, 0.92, 0.86], [0.58, 0.72, 0.86], [0.95, 0.72, 0.62], [0.9, 0.86, 0.6]];
    let x = x0 + 0.8;
    while (x < x1 - 1.2) {
      const w = this.r(0.9, 1.8); const u = (x + w / 2 - x0) / (x1 - x0); const ly = yLine - sag * 4 * u * (1 - u);
      const h = this.r(1.2, 2.2); const c = cols[Math.floor(this.rnd() * cols.length)];
      this.box(x, ly - h, x + w, ly, z - 0.04, z + 0.04, { mat: this.rnd() < 0.5 ? 'fabricLinen' : 'fabricStripe', tint: c });
      this.L.brush.push({ x0: x, y0: ly - h, x1: x + w, y1: ly });
      x += w + this.r(0.6, 1.6);
    }
  }

  finish(): Level { buildGrid(this.L); return this.L; }
}
