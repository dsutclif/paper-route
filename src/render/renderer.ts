// WebGL2 renderer with quality tiers (SPEC Performance): low 30 fps DPR 1.0, mid DPR 1.5, high DPR 2.0.
import * as THREE from 'three';

export type Tier = 'low' | 'mid' | 'high';
export const DPR: Record<Tier, number> = { low: 1.0, mid: 1.5, high: 2.0 };

export function pickTier(): Tier {
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'low' || q === 'mid' || q === 'high') return q;
  return (localStorage.getItem('pr.tier') as Tier) || 'mid';
}

export function makeRenderer(canvas: HTMLCanvasElement, tier: Tier) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR[tier]));
  renderer.toneMapping = THREE.NoToneMapping; // AgX is applied in the post pass
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false; // reset once per frame by the loop: post passes would zero the counters
  return renderer;
}

/** Dynamic resolution: when frames run long for two seconds, render fewer pixels; remembered for the next visit. */
export class AutoRes {
  scale: number; private slow = 0; private n = 0;
  private r: THREE.WebGLRenderer; private tier: Tier; private apply: () => void;
  constructor(r: THREE.WebGLRenderer, tier: Tier, apply: () => void) {
    this.r = r; this.tier = tier; this.apply = apply;
    let s = 1;
    try { s = Number(localStorage.getItem('pr.res.' + tier)) || 1; } catch { /* no storage */ }
    this.scale = Math.min(1, Math.max(0.55, s));
    if (this.scale < 1) this.set(this.scale);
  }
  private set(s: number) {
    this.scale = s;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR[this.tier]) * s);
    this.apply();
    try { localStorage.setItem('pr.res.' + this.tier, String(s)); } catch { /* no storage */ }
  }
  frame(dt: number) {
    const budget = this.tier === 'low' ? 0.036 : 0.0215;
    this.n++; if (dt > budget) this.slow++;
    if (this.n < 120) return;
    if (this.slow > 48 && this.scale > 0.56) this.set(Math.max(0.55, this.scale * 0.85));
    this.n = this.slow = 0;
  }
}

/** SPEC camera rule: vertical FOV 55 deg at 19.5:9 landscape, 88 deg at 9:19.5 portrait, interpolated by aspect. */
export function fovFor(aspect: number) {
  const a0 = 9 / 19.5, a1 = 19.5 / 9;
  const t = Math.min(1, Math.max(0, (Math.log(aspect) - Math.log(a0)) / (Math.log(a1) - Math.log(a0))));
  return 80 + (55 - 80) * t;
}
