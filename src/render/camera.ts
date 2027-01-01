// Camera rig (docs/ARCHITECTURE.md > Scale and camera): narrow FOV looking down -z, look-ahead in the facing
// direction, y lead on dives, smooth damp ~0.25 s, zoom eased per space, shake only on crash.
import * as THREE from 'three';

export const FOV = 28;
export const MIN_VIS_H = 11; // landscape: keep the plane readable (DECISIONS D9)
const TAN = Math.tan((FOV * Math.PI) / 360);

export class CameraRig {
  cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
  x = 0; y = 0; view = 14; private vx = 0; private vy = 0; private lead = 0; private shakeT = 0;
  visW = 0; visH = 0;

  snap(x: number, y: number, facing: number, view: number, aspect: number) {
    this.view = view; this.lead = facing * this.leadFor(view, aspect); this.x = x + this.lead; this.y = y; this.vx = this.vy = 0;
    this.apply(aspect);
  }
  private leadFor(view: number, aspect: number) {
    const visH = Math.max(MIN_VIS_H, view / aspect); const visW = visH * aspect;
    return visW * 0.25; // plane sits ~25 % from the trailing edge
  }
  shake() { this.shakeT = 0.35; }

  update(dt: number, px: number, py: number, pvy: number, facing: number, view: number, aspect: number) {
    this.view += (view - this.view) * (1 - Math.exp(-dt / 0.6));
    const leadT = facing * this.leadFor(this.view, aspect);
    this.lead += (leadT - this.lead) * (1 - Math.exp(-dt / 0.45));
    const tx = px + this.lead;
    const ty = py + Math.max(-4, Math.min(2, pvy * 0.22));
    // critically damped spring, ~0.25 s
    const w = 2 / 0.25; const e = Math.exp(-w * dt);
    const dx = this.x - tx, dy = this.y - ty;
    const tx1 = (this.vx + w * dx) * dt, ty1 = (this.vy + w * dy) * dt;
    this.vx = (this.vx - w * tx1) * e; this.vy = (this.vy - w * ty1) * e;
    this.x = tx + (dx + tx1) * e; this.y = ty + (dy + ty1) * e;
    if (this.shakeT > 0) this.shakeT -= dt;
    this.apply(aspect);
  }

  private apply(aspect: number) {
    this.visH = Math.max(MIN_VIS_H, this.view / aspect); this.visW = this.visH * aspect;
    const d = this.visH / 2 / TAN;
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { const a = this.shakeT * 0.9; sx = Math.sin(this.shakeT * 91) * a; sy = Math.cos(this.shakeT * 77) * a; }
    this.cam.aspect = aspect;
    this.cam.position.set(this.x + sx, this.y + sy, d);
    this.cam.near = Math.max(1, d - 20); this.cam.far = d + 220;
    this.cam.updateProjectionMatrix();
  }
}
