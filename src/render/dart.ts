// The player's letter: the classic dart, folded from a US-letter sheet (docs/dart-fold.md), seen first-person with
// its rear wings and spine at the bottom of the frame. Adapted from v0 planeMesh.ts (tag v0-sideview).
// Local frame: +Y up, -Z forward (nose), +X right wing. 1 unit = 1 m: 0.28 m long, 0.15 m span, 0.032 m keel.
// Lighting: the room is baked and has no real lights, so the dart carries its own shading: flat per-face shade from
// a fixed key above-front (creases read as facets) times a per-space tint (palette key, set by setTint).
import * as THREE from 'three';

type V = [number, number, number];
export const DART = { length: 0.28, halfSpan: 0.075, keel: 0.032 };

function paperTexture(): THREE.CanvasTexture {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f1e8d6';
  g.fillRect(0, 0, w, h);
  // fibres: short faint strokes, mostly along the sheet's grain
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * w, y = rnd() * h, l = 2 + rnd() * 7, a = (rnd() - 0.5) * 0.9;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(120,100,70,0.08)' : 'rgba(255,255,245,0.18)';
    g.lineWidth = 0.6 + rnd() * 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // the letter ghosting through: faint ink lines of handwriting (the sheet was folded with the writing inside)
  g.lineCap = 'round';
  for (let row = 0; row < 16; row++) {
    const y = 40 + row * 28;
    let x = 60 + rnd() * 20;
    const end = w - 50 - rnd() * 80;
    g.strokeStyle = 'rgba(40,55,110,0.16)';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y);
    while (x < end) {
      const step = 3 + rnd() * 5;
      g.quadraticCurveTo(x + step / 2, y - 4 - rnd() * 6, x + step, y + (rnd() - 0.5) * 3);
      x += step;
      if (rnd() < 0.12) { x += 8 + rnd() * 6; g.moveTo(x, y); }
    }
    g.stroke();
  }
  // layer edges of the nose folds (steps 2-3): the folded flaps' edges lie on top of the wing
  g.strokeStyle = 'rgba(90,70,45,0.35)';
  g.lineWidth = 2;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2 + s * w * 0.09, h); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Dart {
  readonly root = new THREE.Group();
  private mat: THREE.MeshBasicMaterial;
  private bank = 0;
  private pitch = 0;

  constructor() {
    const { length: L, halfSpan: S, keel: K } = DART;
    const zN = -L / 2, zT = L / 2;
    const N: V = [0, 0, zN], R: V = [0, 0, zT];
    const Mr: V = [0.028, 0.009, zT], Wr: V = [S, 0.028, zT];
    const Ml: V = [-0.028, 0.009, zT], Wl: V = [-S, 0.028, zT];
    const Kr: V = [0.0015, -K, zT], Kl: V = [-0.0015, -K, zT];
    const Nr: V = [0.0015, -0.002, zN], Nl: V = [-0.0015, -0.002, zN];
    const Rr: V = [0.0015, -0.002, zT], Rl: V = [-0.0015, -0.002, zT];
    const tris: V[][] = [
      [N, R, Mr], [N, Mr, Wr],   // right wing: inner panel (the nose flaps) + outer panel; crease along N-Mr
      [N, Ml, R], [N, Wl, Ml],   // left wing
      [Nr, Rr, Kr], [Nl, Kl, Rl], // keel sheets
    ];
    const key = new THREE.Vector3(-0.35, 0.85, -0.4).normalize();
    const pos: number[] = [], uv: number[] = [], col: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    tris.forEach((t, ti) => {
      o.set(...t[0]);
      a.set(...t[1]).sub(o); b.set(...t[2]).sub(o);
      const n = a.cross(b).normalize();
      // two-sided paper: light either face, keel sheets sit in the wings' shadow
      const lit = 0.42 + 0.58 * Math.abs(n.dot(key));
      const shade = ti >= 4 ? lit * 0.62 : lit;
      for (const p of t) {
        pos.push(...p);
        uv.push(p[0] / (2 * S * 1.1) + 0.5, (p[2] - zN) / L);
        col.push(shade, shade, shade);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.mat = new THREE.MeshBasicMaterial({ map: paperTexture(), vertexColors: true, side: THREE.DoubleSide, fog: false });
    const body = new THREE.Mesh(geo, this.mat);
    body.frustumCulled = false;
    body.renderOrder = 10;
    this.root.add(body);
  }

  /** First-person mount: the camera sits just above the spine behind the nose; rear wings fill the bottom edge. */
  attachTo(camera: THREE.Camera) {
    camera.add(this.root);
    this.root.position.set(0, -0.078, -0.17);
    this.root.rotation.set(0.06, 0, 0);
  }

  /** Per-space light on the paper: mix of the space's key colour and its ambient (fog) colour. */
  setTint(key: string, ambient: string, strength = 1) {
    const k = new THREE.Color(key), amb = new THREE.Color(ambient);
    this.mat.color.copy(new THREE.Color(1, 1, 1).lerp(k, 0.35)).lerp(amb, 0.25).multiplyScalar(strength);
  }

  /** Bank (roll, rad) and pitch follow the flight model; both eased so taps read as lifts, not jolts. */
  pose(bank: number, pitch: number, dt: number) {
    const k = 1 - Math.exp(-dt / 0.1);
    this.bank += (bank - this.bank) * k;
    this.pitch += (pitch - this.pitch) * k;
    this.root.rotation.set(0.06 + this.pitch, 0, -this.bank);
  }
}
