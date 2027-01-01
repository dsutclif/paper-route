// The city seen through a space's windows: one painted panorama per time of day (gradient sky, sun glow, three
// haze layers of rooftops with lit windows). Drawn once to a canvas; cheap, and sharp enough behind glazing bars.
import * as THREE from 'three';

interface Look { sky: [number, string][]; sun: [number, number, string]; layers: [string, number, number][]; lit: string; litChance: number }
const LOOKS: Record<string, Look> = {
  evening: {
    sky: [[0, '#5f86a8'], [0.35, '#c9a88c'], [0.62, '#f4b06a'], [0.8, '#f7c98a']], sun: [0.62, 0.6, 'rgba(255,236,190,0.95)'],
    layers: [['#d39a72', 0.56, 0.16], ['#9a6c5c', 0.44, 0.2], ['#4d3c42', 0.27, 0.2]], lit: '#ffd58a', litChance: 0.16,
  },
  night: {
    sky: [[0, '#0b1230'], [0.5, '#1d2a55'], [0.8, '#3d4778']], sun: [0.3, 0.25, 'rgba(230,235,255,0.5)'],
    layers: [['#232c52', 0.34, 0.14], ['#171d3a', 0.24, 0.17], ['#0c1024', 0.12, 0.18]], lit: '#ffc46b', litChance: 0.34,
  },
  dawn: {
    sky: [[0, '#7d96c4'], [0.4, '#e3b7b4'], [0.7, '#ffd3a0'], [0.85, '#ffe6bd']], sun: [0.55, 0.7, 'rgba(255,240,205,0.95)'],
    layers: [['#c9a3a6', 0.33, 0.12], ['#8d7891', 0.24, 0.15], ['#4f4a68', 0.13, 0.16]], lit: '#ffe0a0', litChance: 0.08,
  },
};
const cache = new Map<string, THREE.CanvasTexture>();

export function skyTexture(name: string): THREE.CanvasTexture {
  const hit = cache.get(name);
  if (hit) return hit;
  const L = LOOKS[name] ?? LOOKS.evening;
  const W = 1024, H = 512, cv = document.createElement('canvas');
  cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d')!;
  g.scale(2, 2);
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, H);
  for (const [s, c] of L.sky) sky.addColorStop(s, c);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const [sx, sy, sc] = L.sun;
  const sun = g.createRadialGradient(sx * W, sy * H, 4, sx * W, sy * H, H * 0.55);
  sun.addColorStop(0, sc); sun.addColorStop(0.12, sc.replace(/[\d.]+\)$/, '0.45)')); sun.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) { // long soft clouds
    const x = rnd() * W, y = (0.08 + rnd() * 0.45) * H, w = 120 + rnd() * 260, h = 5 + rnd() * 13;
    const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.addColorStop(0, 'rgba(255,225,200,0.3)'); c.addColorStop(1, 'rgba(255,225,200,0)');
    g.save(); g.translate(x, y); g.scale(w, h); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  }
  for (const [col, base, vary] of L.layers) { // far to near
    for (let x = -20; x < W;) {
      const w = 26 + rnd() * 58, h = (base + (rnd() - 0.3) * vary) * H, y = H - h;
      g.fillStyle = col; g.fillRect(x, y, w, h);
      const side = w * (0.2 + rnd() * 0.25); // a lit face and a shaded face, then cornice, courses and window bays
      g.fillStyle = 'rgba(20,14,34,0.2)'; g.fillRect(x + w - side, y, side, h);
      g.fillStyle = 'rgba(255,236,205,0.22)'; g.fillRect(x, y, w - side, 1.5); g.fillRect(x, y, 1, h);
      g.fillStyle = 'rgba(20,14,34,0.13)'; g.fillRect(x - 1, y + 4, w + 2, 1.5);
      for (let wy = y + 8; wy < H - 6; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) { g.fillRect(wx, wy, 3.5, 5); g.fillRect(wx - 0.5, wy + 6, 4.5, 0.7); }
      g.fillStyle = col;
      const top = rnd();
      if (top < 0.25) { g.fillRect(x + w * 0.3, y - 16, w * 0.3, 16); g.fillRect(x + w * 0.35, y - 26, 2, 12); } // water tank
      else if (top < 0.45) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - 14); g.lineTo(x + w, y); g.fill(); }
      else if (top < 0.65) { g.fillRect(x + w * 0.7, y - 22, 1, 22); for (let k = 0; k < 4; k++) g.fillRect(x + w * 0.7 - 5 + k, y - 20 + k * 3.5, 11 - k * 2, 0.8); }
      else if (top < 0.85) { g.fillRect(x + 4, y - 7, 8, 7); g.fillRect(x + w * 0.5, y - 10, 5, 10); g.fillRect(x + w * 0.5 - 1, y - 12, 7, 2); }
      g.fillStyle = L.lit;
      for (let wy = y + 8; wy < H - 6; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) if (rnd() < L.litChance) { g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(wx, wy, 3.5, 5); }
      g.globalAlpha = 1;
      x += w + (rnd() < 0.3 ? 4 + rnd() * 10 : 0);
    }
    const haze = g.createLinearGradient(0, H * 0.55, 0, H); // haze pools between the layers
    haze.addColorStop(0, 'rgba(255,205,150,0)'); haze.addColorStop(1, 'rgba(255,205,150,0.22)');
    g.fillStyle = haze; g.fillRect(0, 0, W, H);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(name, t);
  return t;
}
