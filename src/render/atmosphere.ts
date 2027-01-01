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
  float across = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float bars = 0.72 + 0.28 * smoothstep(0.02, 0.1, abs(fract(vUv.x * 4.0) - 0.5)); // glazing bars shadow the beam
  float along = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.4);
  float drift = 0.85 + 0.15 * sin(vUv.x * 9.0 + time * 0.25) * sin(vUv.y * 11.0 - time * 0.2);
  float near = smoothstep(0.4, 3.0, vDepth);
  gl_FragColor = vec4(col * strength * across * bars * along * drift * near, 1.0);
}`;

const dustVert = /* glsl */ `
uniform float time; uniform float px; varying float vA;
void main() {
  vec3 box = vec3(7.0, 4.0, 9.0);
  vec3 drift = vec3(sin(time * 0.11 + position.y * 40.0), sin(time * 0.17 + position.x * 30.0) * 0.6, cos(time * 0.13 + position.z * 50.0)) * 0.15;
  vec3 w = cameraPosition + (fract(position + drift / box - cameraPosition / box) - 0.5) * box;
  vec4 mv = viewMatrix * vec4(w, 1.0);
  float d = -mv.z;
  vA = smoothstep(0.25, 0.9, d) * (1.0 - smoothstep(2.5, 4.4, d)) * (0.3 + 0.7 * fract(position.x * 97.0));
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(0.007 * px / max(d, 0.2), 1.0, 7.0);
}`;
const dustFrag = /* glsl */ `
uniform vec3 col; varying float vA;
void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(col * vA * 0.35 * smoothstep(0.5, 0.1, r), 1.0); }`;

export function makeAtmosphere(scene: THREE.Scene, data: SpaceData, tier: 'low' | 'mid' | 'high') {
  const fog = data.fog ?? { color: '#2a2a22', density: 0.04 };
  scene.fog = new THREE.FogExp2(new THREE.Color(fog.color), fog.density);
  scene.background = new THREE.Color(fog.color);
  const group = new THREE.Group();
  scene.add(group);
  const shafts: THREE.ShaderMaterial[] = [];
  const cards = tier === 'low' ? 0.5 : 1;
  for (const sh of data.shafts ?? []) { // window beams: stacked cards swept from the opening along the sun's travel
    const c = new THREE.Vector3(...(sh.c as [number, number, number])), dir = new THREE.Vector3(...(sh.dir as [number, number, number])).normalize().multiplyScalar(sh.len);
    const span = new THREE.Vector3(...(sh.span as [number, number, number])), stack = new THREE.Vector3(...(sh.stack as [number, number, number]));
    const n = Math.max(2, Math.round(sh.n * cards));
    const mat = new THREE.ShaderMaterial({
      vertexShader: shaftVert, fragmentShader: shaftFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { col: { value: new THREE.Color('#ffb56a') }, strength: { value: (0.34 * sh.k) / n }, time: { value: 0 } },
    });
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const o = c.clone().addScaledVector(stack, n > 1 ? (i / (n - 1)) * 2 - 1 : 0), b = i * 4;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = o.clone().addScaledVector(span, u * 2 - 1).addScaledVector(dir, v); pos.push(q.x, q.y, q.z); uv.push(u, v); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.renderOrder = 5; group.add(m); shafts.push(mat);
  }
  // motes: a box of points that wraps around the camera, so flying through it tells speed without any FOV tricks
  let dust: THREE.Points | null = null;
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: dustVert, fragmentShader: dustFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, px: { value: 1 }, col: { value: new THREE.Color('#ffcf96') } },
  });
  {
    const n = tier === 'high' ? 900 : tier === 'mid' ? 500 : 180, pos = new Float32Array(n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(g, dustMat); dust.frustumCulled = false; dust.renderOrder = 6; group.add(dust);
  }
  return {
    update(t: number) {
      for (const s of shafts) s.uniforms.time.value = t;
      dustMat.uniforms.time.value = t; dustMat.uniforms.px.value = innerHeight * devicePixelRatio;
    },
    dispose() { group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose?.(); }); group.removeFromParent(); },
  };
}
