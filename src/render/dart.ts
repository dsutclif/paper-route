// The player's letter: the classic dart, folded from a US-letter sheet (docs/dart-fold.md), seen first-person with
// its nose and wing roots low in the frame. Local frame: +Y up, -Z forward, +X right. 1 unit = 1 m.
// Light: the room is baked, so the dart is lit from the space's light probes (an ambient cube per metre of rail,
// kit.bake_probes), plus light glowing through the paper from behind, and a thin rim on the folded edges.
import * as THREE from 'three';
import type { SpaceData } from './spaceLoader.ts';

type V = [number, number, number];
export const DART = { length: 0.28, halfSpan: 0.075, keel: 0.032 };

function paperTexture(): THREE.CanvasTexture {
  const w = 512, h = 1024, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#efe6d4'; g.fillRect(0, 0, w, h);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { // soft mottling, so the sheet is never one flat tone
    const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, m = g.createRadialGradient(x, y, 0, x, y, r);
    const k = rnd() < 0.5 ? '120,95,60' : '255,252,240';
    m.addColorStop(0, `rgba(${k},0.07)`); m.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i++) { // fibres along the grain
    const x = rnd() * w, y = rnd() * h, l = 2 + rnd() * 8, a = (rnd() - 0.5) * 0.9;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(120,100,70,0.10)' : 'rgba(255,255,245,0.2)';
    g.lineWidth = 0.6 + rnd() * 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y + Math.cos(a) * l); g.stroke();
  }
  g.fillStyle = 'rgba(38,52,105,0.42)'; // Mina's handwriting ghosting through from the inside
  g.font = '34px Hand, "Bradley Hand", "Snell Roundhand", cursive';
  const lines = ['Dear Grandma,', 'it is windy here today and', 'I thought the quickest way', 'to reach you might be to', 'fold this up and let it go.', 'I hope it finds your window.', 'We planted the beans. They', 'are taller than the cat now.', 'Write back soon,', 'Mina'];
  g.save(); g.translate(w, 0); g.scale(-1, 1); // mirrored: seen through the sheet
  for (let i = 0; i < 24; i++) g.fillText(lines[i % lines.length], 34, 60 + i * 42);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const vert = /* glsl */ `
attribute float layer; attribute vec2 edge;
uniform float flex; uniform float flutter;
varying vec2 vUv; varying vec3 vN; varying float vLayer; varying vec2 vEdge; varying vec3 vV; varying vec3 vP;
void main() {
  vP = position; vUv = uv; vLayer = layer; vEdge = edge;
  vec3 p = position;
  float span = abs(p.x) / ${DART.halfSpan.toFixed(3)};
  float back = smoothstep(-0.14, 0.14, p.z);
  p.y += (flex * 0.02 * span * span + flutter * 0.0022 * sin(p.z * 60.0 + span * 4.0) * span) * back;
  vN = normalize(mat3(modelMatrix) * (normal + vec3(-sign(p.x) * flex * 0.35 * span * back, 0.0, 0.0)));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const frag = /* glsl */ `
uniform sampler2D map; uniform vec3 cube[6]; uniform float gain; uniform vec3 keyFrom; uniform vec3 keyCol;
varying vec2 vUv; varying vec3 vN; varying float vLayer; varying vec2 vEdge; varying vec3 vV; varying vec3 vP;
vec3 amb(vec3 n) {
  vec3 s = n * n;
  return s.x * (n.x > 0.0 ? cube[0] : cube[1]) + s.y * (n.y > 0.0 ? cube[2] : cube[3]) + s.z * (n.z > 0.0 ? cube[4] : cube[5]);
}
void main() {
  vec3 n = normalize(vN);
  if (dot(n, vV) < 0.0) n = -n;
  vec3 paper = texture2D(map, vUv).rgb;
  vec3 through = amb(-n);                                  // light arriving on the far side glows through thin paper
  vec3 light = amb(n) + through * vec3(1.0, 0.82, 0.58) * 0.45 * vLayer;
  // the key only shapes the folds: one wing catches it, the other turns away
  float k = dot(n, keyFrom);
  light *= mix(0.5, 1.12, smoothstep(-0.25, 0.75, k));
  light *= mix(0.62, 1.0, smoothstep(0.0, 0.05, abs(vP.x)));  // the centre fold is a shaded valley
  light += keyCol * dot(light, vec3(0.333)) * pow(clamp(1.0 - abs(dot(n, vV)), 0.0, 1.0), 3.0) * 0.5;
  float rim = 1.0 - smoothstep(0.0, 0.02, vEdge.x);        // cut paper edge catches light
  float crease = 1.0 - smoothstep(0.0, 0.022, vEdge.y);    // pressed fold line
  vec3 c = paper * light * gain * (1.0 - crease * 0.28) * (1.0 + rim * 0.5);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Window light can bake ten times brighter than a room: roll it off so the paper never burns out to white. */
const knee = (p: number[], q: number) => { const m = Math.max(p[q * 3], p[q * 3 + 1], p[q * 3 + 2]); return m > 5 ? (5 + 2.5 * (1 - Math.exp((5 - m) / 6))) / m : 1; };

export class Dart {
  readonly root = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private bank = 0; private pitch = 0; private flexV = 0; private flex = 0; private dead = 0;
  private cube: THREE.Vector3[] = Array.from({ length: 6 }, () => new THREE.Vector3(0.5, 0.45, 0.4));

  constructor() {
    const { length: L, halfSpan: S, keel: K } = DART, zN = -L / 2, zT = L / 2;
    const N: V = [0, 0, zN], R: V = [0, 0, zT];
    const M = (s: number): V => [s * 0.034, 0.0125, zT], Wg = (s: number): V => [s * S, 0.028, zT];
    // wing sheets, then the nose flaps lying 0.9 mm proud of them (folds 2-3), then the two keel sheets
    const up = (v: V, e: number): V => [v[0], v[1] + e, v[2]];
    const tris: { p: V[]; layer: number; edge: [number, number][]; sub: number }[] = [];
    for (const s of [1, -1]) {
      const wind = (a: V, b: V, c: V) => (s > 0 ? [a, b, c] : [a, c, b]) as V[];
      const we = (a: [number, number], b: [number, number], c: [number, number]) => (s > 0 ? [a, b, c] : [a, c, b]) as [number, number][];
      tris.push({ p: wind(N, R, Wg(s)), layer: 1, edge: we([0, 0], [1, 0], [0, 1]), sub: 8 });        // full wing: cut edge N-W, fold N-R
      tris.push({ p: wind(up(N, 0.0005), up(R, 0.0009), up(M(s), 0.0009)), layer: 0.35, edge: we([0, 0], [1, 0], [0, 1]), sub: 8 }); // layered flap
      const k = s * 0.0016;
      tris.push({ p: [[k, -0.001, zN], [k, -0.001, zT], [k, -K, zT]], layer: 0.5, edge: [[1, 0], [1, 0], [1, 1]], sub: 2 });
    }
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], lay: number[] = [], edg: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    for (const t of tris) {
      o.set(...t.p[0]); a.set(...t.p[1]).sub(o); b.set(...t.p[2]).sub(o);
      const n = a.cross(b).normalize(); if (n.y < 0) n.negate();
      const at = (i: number, j: number) => { // barycentric grid so wings can flex
        const u = i / t.sub, v = j / t.sub, w0 = 1 - u - v;
        const p = [0, 1, 2].map((q) => t.p[0][q] * w0 + t.p[1][q] * u + t.p[2][q] * v);
        pos.push(...p); nor.push(n.x, n.y, n.z); lay.push(t.layer);
        uv.push(p[0] / (2 * S) + 0.5, 1 - (p[2] - zN) / L);
        const e = t.edge, ex = e[0][0] * w0 + e[1][0] * u + e[2][0] * v, ey = e[0][1] * w0 + e[1][1] * u + e[2][1] * v;
        edg.push(ex, ey);
      };
      for (let i = 0; i < t.sub; i++) for (let j = 0; j < t.sub - i; j++) {
        at(i, j); at(i + 1, j); at(i, j + 1);
        if (i + j < t.sub - 1) { at(i + 1, j); at(i + 1, j + 1); at(i, j + 1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    const set = (k: string, d: number[], s: number) => geo.setAttribute(k, new THREE.Float32BufferAttribute(d, s));
    set('position', pos, 3); set('normal', nor, 3); set('uv', uv, 2); set('layer', lay, 1); set('edge', edg, 2);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide,
      uniforms: {
        map: { value: paperTexture() }, cube: { value: this.cube }, gain: { value: 0.85 }, flex: { value: 0 }, flutter: { value: 0 },
        keyFrom: { value: new THREE.Vector3(0.5, 0.6, -0.4).normalize() }, keyCol: { value: new THREE.Color('#ffd0a0') },
      },
    });
    const body = new THREE.Mesh(geo, this.mat);
    body.frustumCulled = false; body.renderOrder = 10;
    this.root.add(body);
  }

  /** First-person mount: a little ahead of and below the eye, so the nose points the way and stays small. */
  attachTo(camera: THREE.Camera) {
    camera.add(this.root);
    this.root.position.set(0, -0.118, -0.30); this.root.scale.setScalar(0.82);
    this.root.rotation.set(0.07, 0, 0);
  }

  /** Keep the tail just under the frame edge at any field of view (portrait is much taller). */
  frame(fovDeg: number) { this.root.position.y = -0.227 * Math.tan((fovDeg * Math.PI) / 360); }

  setSpace(d: SpaceData) {
    if (d.keyDir) this.mat.uniforms.keyFrom.value.fromArray(d.keyDir).negate().normalize();
    if (d.palette) this.mat.uniforms.keyCol.value.set(d.palette.key);
  }

  /** Blend the two nearest rail probes into the ambient cube. */
  light(d: SpaceData, s: number, dt: number) {
    const P = d.probes;
    if (!P?.length) return;
    const u = Math.max(0, Math.min(P.length - 1.001, s / (d.probeStep ?? 1))), i = Math.floor(u), f = u - i, a = P[i], b = P[i + 1] ?? a;
    const k = dt ? 1 - Math.exp(-dt / 0.15) : 1;
    for (let q = 0; q < 6; q++) for (let c = 0; c < 3; c++) {
      const v = knee(a, q) * a[q * 3 + c] * (1 - f) + knee(b, q) * b[q * 3 + c] * f, cur = this.cube[q].getComponent(c);
      this.cube[q].setComponent(c, cur + (v - cur) * k);
    }
  }

  flap() { this.flexV += 9; }
  crumple() { this.flexV -= 30; }

  /** Bank (roll, rad) and pitch follow the flight; wings flex on a tap and flutter with speed. */
  pose(bank: number, pitch: number, flutter: number, dt: number, dead = false) {
    const k = 1 - Math.exp(-dt / 0.09);
    this.bank += (bank - this.bank) * k; this.pitch += (pitch - this.pitch) * k;
    this.flexV += (-this.flex * 260 - this.flexV * 17) * dt; this.flex += this.flexV * dt;
    this.mat.uniforms.flex.value = this.flex * 2.2;
    this.mat.uniforms.flutter.value = flutter;
    this.dead += ((dead ? 1 : 0) - this.dead) * (dead ? k : 1);
    this.root.rotation.set(0.07 + this.pitch - this.dead * 0.5, this.dead * 0.3, -this.bank - this.dead * 0.9);
    this.root.scale.set(0.82 * (1 - this.dead * 0.35), 0.82 * (1 + this.dead * 0.8), 0.82 * (1 - this.dead * 0.45));
  }
}
