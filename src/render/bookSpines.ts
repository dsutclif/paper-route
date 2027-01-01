// Book spine atlas (procedural detail layer, SPEC Look allows procedural for detail): 6 spine designs + 1 plain
// cloth column. Values sit around 0.72 so tooling lines (1.0) read brighter than the cloth after the baked
// vertex colour multiplies them. Column layout must match SPINES in tools/blender/build_library.py.
import * as THREE from 'three';

export const SPINES = 12;
const TITLES = ['ON PAPER AND AIR', 'THE WIND ATLAS', 'LETTERS HOME', 'A HISTORY OF FOLDING', 'NIGHT POST', 'ROOFTOPS', 'GRAVITY', 'THE LONG GLIDE', 'CITY OF WINDOWS', 'SMALL WEATHER', 'POSTMARKS', 'HOW TO LAND'];
let cached: THREE.CanvasTexture | null = null;

export function spineTexture(): THREE.CanvasTexture {
  if (cached) return cached;
  const CW = 128, H = 1024, cols = SPINES + 2;
  const cv = document.createElement('canvas');
  cv.width = CW * cols; cv.height = H;
  const g = cv.getContext('2d')!;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grey = (v: number) => { const c = Math.round(Math.min(1, v) * 255); return `rgb(${c},${c},${c})`; };
  for (let c = 0; c < cols; c++) {
    const x0 = c * CW;
    g.fillStyle = grey(0.72); g.fillRect(x0, 0, CW, H);
    // cloth / leather grain: fine vertical fibres + mottling
    for (let i = 0; i < 900; i++) {
      g.fillStyle = grey(0.6 + rnd() * 0.22);
      g.globalAlpha = 0.25;
      g.fillRect(x0 + rnd() * CW, rnd() * H, 1, 2 + rnd() * 10);
    }
    g.globalAlpha = 1;
    // rounded spine shading: darker at the two edges
    const grad = g.createLinearGradient(x0, 0, x0 + CW, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.35)'); grad.addColorStop(0.18, 'rgba(0,0,0,0)');
    grad.addColorStop(0.82, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = grad; g.fillRect(x0, 0, CW, H);
    if (c === SPINES) continue; // plain cloth for covers
    if (c === SPINES + 1) { // page edges: fine leaves across the block
      g.fillStyle = grey(0.8); g.fillRect(x0, 0, CW, H);
      for (let x = 0; x < CW; x += 2) { g.fillStyle = grey(0.5 + rnd() * 0.45); g.globalAlpha = 0.5; g.fillRect(x0 + x, 0, 1, H); }
      g.globalAlpha = 1;
      continue;
    }
    const style = c % 3;
    const bands = style === 0 ? [0.08, 0.2, 0.75, 0.88] : style === 1 ? [0.1, 0.9] : [0.06, 0.15, 0.85, 0.94];
    for (const b of bands) { // raised bands: dark bar with a bright gilt line each side
      const y = b * H;
      g.fillStyle = grey(0.45); g.fillRect(x0, y - 7, CW, 14);
      g.fillStyle = grey(1.0); g.fillRect(x0 + 6, y - 9, CW - 12, 2); g.fillRect(x0 + 6, y + 7, CW - 12, 2);
    }
    // label panel with a title scribble
    const ly = (style === 1 ? 0.3 : 0.26) * H, lh = (0.1 + rnd() * 0.06) * H;
    g.fillStyle = style === 2 ? grey(0.35) : grey(0.95);
    g.fillRect(x0 + 12, ly, CW - 24, lh);
    g.fillStyle = style === 2 ? grey(1.0) : grey(0.3);
    for (let k = 0; k < 2; k++) g.fillRect(x0 + 24 + rnd() * 6, ly + lh * (0.3 + k * 0.3), CW - 54 - rnd() * 14, 4);
    g.save(); // title down the spine
    g.translate(x0 + CW / 2, (ly + lh + bands[bands.length - 2 + (style === 1 ? 1 : 0)] * H) / 2);
    g.rotate(Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = (style === 2 ? 'italic ' : '') + '600 30px Georgia, serif';
    g.fillStyle = grey(style === 0 ? 1.0 : 0.96);
    g.fillText(TITLES[c], 0, 0, H * 0.4);
    g.restore();
    // scuffs and edge wear
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,${0.08 + rnd() * 0.1})`; g.fillRect(x0 + rnd() * CW, rnd() * H, 3 + rnd() * 8, 2 + rnd() * 5); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; // glTF UV convention
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  cached = t;
  return t;
}
