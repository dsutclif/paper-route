// Time-of-day / zone colour keys (docs/ARCHITECTURE.md > Time of day). Blended by camera position across spaces.
import * as THREE from 'three';
import type { ZoneId } from '../types.ts';
import type { Space } from '../sim/level.ts';
import type { StageUniforms } from './stageMaterial.ts';

export interface Pal {
  sky: number; gnd: number; key: number; keyI: number; keyDir: [number, number, number]; rim: number;
  fog: number; fogNear: number; fogFar: number; fogAmt: number;
  skyTop: number; skyMid: number; skyBot: number; sun: number; sunPos: [number, number]; exposure: number;
}

// colours are linear-ish multipliers; hex for authoring convenience
export const PALETTES: Partial<Record<ZoneId, Pal>> & { rooftop: Pal } = {
  rooftop: { // dawn
    sky: 0x8a86b4, gnd: 0x6b4a44, key: 0xffb27a, keyI: 1.7, keyDir: [-0.55, 0.35, 0.75], rim: 0xffb48a,
    fog: 0xe3a8a0, fogNear: 6, fogFar: 70, fogAmt: 0.55,
    skyTop: 0x3c4f8e, skyMid: 0xc98aa0, skyBot: 0xffc48e, sun: 0xffd9a0, sunPos: [0.2, 0.3], exposure: 1.05,
  },
  office: { // morning, cool fluorescent + warm window
    sky: 0xb9c6d6, gnd: 0x7e6e60, key: 0xfff0d8, keyI: 1.15, keyDir: [-0.7, 0.45, 0.55], rim: 0xa8c0e0,
    fog: 0x9aa7b4, fogNear: 5, fogFar: 40, fogAmt: 0.35,
    skyTop: 0x5d86c0, skyMid: 0xb8cfe4, skyBot: 0xf2e2c8, sun: 0xfff2d0, sunPos: [0.3, 0.6], exposure: 1.0,
  },
  street: {
    sky: 0x9fb0cf, gnd: 0x6a5a50, key: 0xffd7a8, keyI: 1.5, keyDir: [-0.5, 0.5, 0.7], rim: 0xffc8a0,
    fog: 0xd8c0b4, fogNear: 6, fogFar: 70, fogAmt: 0.5,
    skyTop: 0x4f73b0, skyMid: 0xb4c0d8, skyBot: 0xffd8b0, sun: 0xfff0c8, sunPos: [0.25, 0.45], exposure: 1.0,
  },
};

const ZONE_FALLBACK: Pal = PALETTES.rooftop;
export function palFor(z: ZoneId): Pal { return PALETTES[z] ?? ZONE_FALLBACK; }

/** Blended palette state written into the stage uniforms + sky uniforms. */
export class PaletteMixer {
  private c = new THREE.Color(); private t = new THREE.Color();
  skyTop = new THREE.Color(); skyMid = new THREE.Color(); skyBot = new THREE.Color(); sun = new THREE.Color();
  sunPos = new THREE.Vector2(); exposure = 1;
  private w: number[] = [];

  apply(spaces: Space[], x: number, y: number, u: StageUniforms) {
    // weights: each space by overlap with a 6 u window around the camera (smooth swap at doorways/windows)
    let sum = 0; const R = 3;
    this.w.length = spaces.length;
    for (let i = 0; i < spaces.length; i++) {
      const s = spaces[i];
      const ox = Math.max(0, Math.min(x + R, s.x1) - Math.max(x - R, s.x0));
      const inY = y >= s.y0 - 4 && y <= s.y1 + 4 ? 1 : 0.001;
      this.w[i] = ox * inY; sum += this.w[i];
    }
    if (sum <= 0) { this.w.fill(0); if (spaces.length) this.w[0] = 1; sum = 1; }
    const mix = (pick: (p: Pal) => number, out: THREE.Color) => {
      out.setRGB(0, 0, 0);
      for (let i = 0; i < spaces.length; i++) if (this.w[i] > 0) { this.t.setHex(pick(palFor(spaces[i].zone)), THREE.LinearSRGBColorSpace); out.r += this.t.r * this.w[i] / sum; out.g += this.t.g * this.w[i] / sum; out.b += this.t.b * this.w[i] / sum; }
      return out;
    };
    const num = (pick: (p: Pal) => number) => { let v = 0; for (let i = 0; i < spaces.length; i++) v += pick(palFor(spaces[i].zone)) * this.w[i] / sum; return v; };
    // hex authored in sRGB-ish; convert to linear for lighting
    const lin = (col: THREE.Color) => col.setRGB(col.r ** 2.2, col.g ** 2.2, col.b ** 2.2);
    lin(mix((p) => p.sky, u.uSky.value)).multiplyScalar(1.0);
    lin(mix((p) => p.gnd, u.uGnd.value));
    lin(mix((p) => p.key, u.uKeyCol.value)).multiplyScalar(num((p) => p.keyI));
    lin(mix((p) => p.rim, u.uRim.value));
    lin(mix((p) => p.fog, u.uFog.value));
    u.uKeyDir.value.set(num((p) => p.keyDir[0]), num((p) => p.keyDir[1]), num((p) => p.keyDir[2])).normalize();
    u.uFogNear.value = num((p) => p.fogNear); u.uFogFar.value = num((p) => p.fogFar); u.uFogAmt.value = num((p) => p.fogAmt);
    this.exposure = num((p) => p.exposure); u.uExposure.value = this.exposure;
    lin(mix((p) => p.skyTop, this.skyTop)); lin(mix((p) => p.skyMid, this.skyMid)); lin(mix((p) => p.skyBot, this.skyBot)); lin(mix((p) => p.sun, this.sun));
    this.sunPos.set(num((p) => p.sunPos[0]), num((p) => p.sunPos[1]));
    void this.c;
  }
}
