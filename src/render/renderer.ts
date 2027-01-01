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

/** SPEC camera rule: vertical FOV 55 deg at 19.5:9 landscape, 88 deg at 9:19.5 portrait, interpolated by aspect. */
export function fovFor(aspect: number) {
  const a0 = 9 / 19.5, a1 = 19.5 / 9;
  const t = Math.min(1, Math.max(0, (Math.log(aspect) - Math.log(a0)) / (Math.log(a1) - Math.log(a0))));
  return 88 + (55 - 88) * t;
}
