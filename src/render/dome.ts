// Outdoor sky: a CC0 photographed panorama (public/sky/<name>.webp, tools/sky.mjs) with a hazy painted skyline on its
// horizon, on a dome that follows the camera. `sunYaw` = where the sky's glow sits, degrees right of straight ahead (-z).
import * as THREE from 'three';

export interface DomeData { name: string; sunU: number; sunYaw: number; gain?: number; haze: string; far: string[]; lit?: string }
const W = 2048, H = 563, HORIZON = H / 1.1;

export async function makeDome(d: DomeData): Promise<THREE.Mesh> {
  const img = await new THREE.ImageLoader().loadAsync(`./sky/${d.name}.webp`);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.drawImage(img, 0, 0, W, H);
  let seed = 4242; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hz = new THREE.Color(d.haze), rgba = (a: number) => `rgba(${[hz.r, hz.g, hz.b].map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))).join()},${a})`;
  const veil = g.createLinearGradient(0, HORIZON - 90, 0, HORIZON + 8);
  veil.addColorStop(0, rgba(0)); veil.addColorStop(1, rgba(0.75));
  g.fillStyle = veil; g.fillRect(0, HORIZON - 90, W, 200);
  d.far.forEach((col, k) => { // far to near rooftops, 1-4 degrees tall
    for (let x = 0; x < W;) {
      const w = 7 + rnd() * 20, h = 8 + k * 2 + rnd() * rnd() * (30 - k * 8), y = HORIZON - h + k * 7;
      g.fillStyle = col; g.fillRect(x, y, w, H - y);
      if (rnd() < 0.3) g.fillRect(x + w * 0.4, y - 4, 3, 4); else if (rnd() < 0.15) g.fillRect(x + w * 0.5, y - 9, 1, 9);
      if (d.lit) { g.fillStyle = d.lit; for (let i = 0; i < 3; i++) if (rnd() < 0.35) g.fillRect(x + 1 + rnd() * (w - 3), y + 2 + rnd() * h * 0.6, 1.4, 1.6); }
      x += w;
    }
  });
  const foot = g.createLinearGradient(0, HORIZON - 4, 0, HORIZON + 22);
  foot.addColorStop(0, rgba(0)); foot.addColorStop(1, rgba(1));
  g.fillStyle = foot; g.fillRect(0, HORIZON - 4, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  const geo = new THREE.SphereGeometry(120, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const mat = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false });
  mat.color.setScalar(d.gain ?? 1.5);
  const m = new THREE.Mesh(geo, mat);
  const a = d.sunU * Math.PI * 2, y = (d.sunYaw * Math.PI) / 180;
  m.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)) - Math.atan2(-Math.cos(y), Math.sin(y));
  m.renderOrder = -10; m.frustumCulled = false;
  m.onBeforeRender = (_r, _s, cam) => { m.position.setFromMatrixPosition(cam.matrixWorld); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); };
  return m;
}
