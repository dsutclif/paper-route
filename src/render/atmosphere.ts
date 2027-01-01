// Per-space atmosphere: FogExp2, a window light shaft (additive, soft edges, depth-faded) and dust motes that
// live only inside the shaft (showcase scout: "dust only inside shafts").
import * as THREE from 'three';
import type { SpaceData } from './spaceLoader';

const shaftVert = /* glsl */ `
varying vec2 vUv; varying float vDepth;
void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
const shaftFrag = /* glsl */ `
uniform vec3 col; uniform float strength; uniform float time;
varying vec2 vUv; varying float vDepth;
void main() {
  float across = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
  float along = smoothstep(0.0, 0.08, vUv.y) * (1.0 - vUv.y * 0.85);
  float streak = 0.75 + 0.25 * sin(vUv.x * 23.0 + time * 0.2) * sin(vUv.x * 7.0 - time * 0.13);
  float near = smoothstep(0.3, 2.0, vDepth);
  gl_FragColor = vec4(col * strength * across * along * streak * near, 1.0);
}`;

export function makeAtmosphere(scene: THREE.Scene, data: SpaceData, tier: 'low' | 'mid' | 'high') {
  const fog = data.fog ?? { color: '#2a2a22', density: 0.04 };
  scene.fog = new THREE.FogExp2(new THREE.Color(fog.color), fog.density);
  scene.background = new THREE.Color(fog.color);
  const group = new THREE.Group();
  scene.add(group);
  const shafts: THREE.ShaderMaterial[] = [];
  // shaft: from the window (end of rail) back along keyDir, a few crossed cards
  const rail = data.rail;
  const end = new THREE.Vector3(...(rail[rail.length - 1] as [number, number, number]));
  const dir = new THREE.Vector3(...((data.keyDir ?? [0, -0.4, 0.9]) as [number, number, number])).normalize();
  const len = 8;
  // the window beam is a slab (window width x window height) sloping down into the room: stack cards that span
  // the width, one per height band, so it reads as a sloped beam ending in the baked floor patch, not a curtain
  const bands = [-1.0, -0.35, 0.3, 0.95];
  for (let i = 0; i < bands.length; i++) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: shaftVert, fragmentShader: shaftFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { col: { value: new THREE.Color('#ffb870') }, strength: { value: 0.11 }, time: { value: 0 } },
    });
    const geo = new THREE.PlaneGeometry(1.7, len);
    geo.translate(0, -len / 2, 0); // v=1 at the window
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(end).addScaledVector(dir, 0.2);
    m.position.y += bands[i];
    // orient plane's +Y to -dir (back toward the window), rotate around the shaft axis
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    group.add(m);
    shafts.push(mat);
  }
  // dust motes inside the shaft volume
  let dust: THREE.Points | null = null;
  if (tier !== 'low') {
    const n = tier === 'high' ? 900 : 500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = Math.random() * len;
      const p = end.clone().addScaledVector(dir, t);
      pos[i * 3] = p.x + (Math.random() - 0.5) * 1.5; pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 2.2; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd9a8', size: 0.012, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(dust);
  }
  return {
    update(t: number) {
      for (const s of shafts) s.uniforms.time.value = t;
      if (dust) dust.rotation.y = Math.sin(t * 0.05) * 0.002;
    },
    dispose() { group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose?.(); }); group.removeFromParent(); },
  };
}
