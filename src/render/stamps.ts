// Collectable postage stamps: small perforated stamps hanging in the riskier air, lit like paper so they read at speed.
import * as THREE from 'three';
import type { Stamp } from '../sim/course.ts';

const ART: [string, string, string][] = [['#c8502f', '#f3d9a0', '#7a2a1c'], ['#2f6f73', '#f0dfb4', '#173f45'], ['#d99a2b', '#fbeecb', '#7c4a12']];
function art(i: number) {
  const W = 128, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, [a, b, d] = ART[i % 3];
  g.fillStyle = '#f7eeda'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out'; // perforations
  for (let x = 0; x <= W; x += 16) for (const y of [0, H]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  for (let y = 0; y <= H; y += 16) for (const x of [0, W]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = a; g.fillRect(14, 14, W - 28, H - 28);
  g.fillStyle = b; g.beginPath(); g.arc(W * 0.68, 50, 15, 0, 7); g.fill();
  g.fillStyle = d; g.beginPath(); g.moveTo(14, 130); g.lineTo(50, 92); g.lineTo(78, 118); g.lineTo(98, 100); g.lineTo(114, 116); g.lineTo(114, 146); g.lineTo(14, 146); g.fill();
  g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(28, 92); g.lineTo(92, 64); g.lineTo(58, 104); g.lineTo(54, 92); g.fill(); // a dart
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function makeStamps(scene: THREE.Scene, list: Stamp[], has: number) {
  const geo = new THREE.PlaneGeometry(0.26, 0.325), group = new THREE.Group();
  const items = list.map((s, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: art(i), side: THREE.DoubleSide, alphaTest: 0.5, fog: false });
    const ghost = !!(has & (1 << i)); // already in the album: shown faint, still worth flying through
    mat.color.setScalar(ghost ? 0.55 : 1.25);
    const m = new THREE.Mesh(geo, mat); m.position.fromArray(s.pos); group.add(m);
    return { m, mat, got: 0 };
  });
  scene.add(group);
  return {
    reset() { for (const it of items) { it.got = 0; it.m.visible = true; } },
    update(t: number, dt: number, taken: number, cam: THREE.Camera) {
      items.forEach((it, i) => {
        if (taken & (1 << i)) it.got += dt;
        const k = Math.min(1, it.got * 3);
        it.m.visible = k < 1;
        it.m.scale.setScalar(1 + k * 0.8 - k * k * 1.8 + 0.001);
        it.m.rotation.set(0, Math.atan2(cam.position.x - it.m.position.x, cam.position.z - it.m.position.z) + Math.sin(t * 1.6 + i) * 0.55 + k * 9, Math.sin(t * 1.1 + i) * 0.08);
      });
    },
    dispose() { for (const it of items) { it.mat.map!.dispose(); it.mat.dispose(); } geo.dispose(); group.removeFromParent(); },
  };
}
