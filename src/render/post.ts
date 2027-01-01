// One merged post pass (SPEC Look): bloom on emitters -> AgX tone map -> per-space grade -> vignette -> fine grain.
// The grade works in display (gamma) space: in linear space a contrast pivot of 0.5 subtracts ~0.03 from every
// pixel, which clips everything darker than sRGB ~49 to black and over-saturates the rest (session 6 review).
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, Effect,
} from 'postprocessing';
import type { Tier } from './renderer';

const gradeFrag = /* glsl */ `
uniform vec3 keyCol; uniform vec3 compCol; uniform float split; uniform float contrast; uniform float sat;
uniform float lift; uniform float vig; uniform float grain; uniform float fade; uniform vec3 fadeCol;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
  vec3 c = pow(max(inputColor.rgb, 0.0), vec3(1.0 / 2.2));
  float l = dot(c, LW);
  // split tone: shadows are lifted into the complement, highlights lean to the key
  vec3 k = keyCol / max(dot(keyCol, LW), 1e-3);
  vec3 cc = compCol / max(dot(compCol, LW), 1e-3);
  c += cc * lift * (1.0 - smoothstep(0.0, 0.45, l));
  c = mix(c, c * mix(mix(vec3(1.0), cc, 0.5), mix(vec3(1.0), k, 0.5), smoothstep(0.15, 0.75, l)), split);
  // soft S-curve around mid grey: never clips
  vec3 s = c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0));
  c = mix(c, s, contrast);
  c = mix(vec3(dot(c, LW)), c, sat);
  vec2 d = uv - 0.5;
  c *= 1.0 - vig * smoothstep(0.18, 0.75, dot(d, d) * 2.0);
  c += (h12(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * grain;
  c = mix(c, fadeCol, fade);
  outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
}`;

export class GradeEffect extends Effect {
  constructor(tier: Tier) {
    const u = (v: unknown) => new THREE.Uniform(v);
    super('GradeEffect', gradeFrag, {
      uniforms: new Map<string, THREE.Uniform>([
        ['keyCol', u(new THREE.Color('#f0a050'))], ['compCol', u(new THREE.Color('#1f3a2c'))],
        ['split', u(0.3)], ['contrast', u(0.25)], ['sat', u(1.05)], ['lift', u(0.02)],
        ['vig', u(0.35)], ['grain', u(tier === 'low' ? 0 : 0.022)], ['fade', u(0)], ['fadeCol', u(new THREE.Color('#f4ead6'))],
      ]),
    });
  }
  set(name: 'split' | 'contrast' | 'sat' | 'lift' | 'vig' | 'fade', v: number) { this.uniforms.get(name)!.value = v; }
  setPalette(key: string, comp: string) {
    (this.uniforms.get('keyCol')!.value as THREE.Color).set(key);
    (this.uniforms.get('compCol')!.value as THREE.Color).set(comp);
  }
}

export function makePost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, tier: Tier) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: tier === 'low' ? 0 : tier === 'mid' ? 2 : 4 });
  composer.addPass(new RenderPass(scene, camera));
  const grade = new GradeEffect(tier);
  const effects: Effect[] = [];
  if (tier !== 'low') effects.push(new BloomEffect({ luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0.6, mipmapBlur: true, radius: 0.65 }));
  effects.push(new ToneMappingEffect({ mode: ToneMappingMode.AGX }));
  effects.push(grade);
  composer.addPass(new EffectPass(camera, ...effects));
  return { composer, grade };
}
