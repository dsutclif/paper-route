// One merged post pass (SPEC Look): AgX tone map -> per-space grade (split tone toward key/complement,
// contrast, saturation) -> bloom on emitters -> vignette -> grain. Low tier: tone map + grade only.
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode,
  VignetteEffect, NoiseEffect, BlendFunction, Effect,
} from 'postprocessing';
import type { Tier } from './renderer';

const gradeFrag = /* glsl */ `
uniform vec3 keyCol; uniform vec3 compCol; uniform float split; uniform float contrast; uniform float sat;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // split tone: shadows lean to the complement, highlights to the key
  vec3 k = keyCol / max(dot(keyCol, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
  vec3 cc = compCol / max(dot(compCol, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
  c = mix(c, c * mix(cc, k, smoothstep(0.05, 0.6, l)), split);
  c = (c - 0.5) * contrast + 0.5;
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, sat);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}`;

export class GradeEffect extends Effect {
  constructor(key = '#f0a050', comp = '#1f3a2c', split = 0.18, contrast = 1.06, sat = 1.1) {
    super('GradeEffect', gradeFrag, {
      uniforms: new Map<string, THREE.Uniform>([
        ['keyCol', new THREE.Uniform(new THREE.Color(key))], ['compCol', new THREE.Uniform(new THREE.Color(comp))],
        ['split', new THREE.Uniform(split)], ['contrast', new THREE.Uniform(contrast)], ['sat', new THREE.Uniform(sat)],
      ]),
    });
  }
  setPalette(key: string, comp: string) {
    (this.uniforms.get('keyCol')!.value as THREE.Color).set(key);
    (this.uniforms.get('compCol')!.value as THREE.Color).set(comp);
  }
}

export function makePost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, tier: Tier) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: tier === 'low' ? 0 : 4 });
  composer.addPass(new RenderPass(scene, camera));
  const grade = new GradeEffect();
  const effects: Effect[] = [];
  if (tier !== 'low') effects.push(new BloomEffect({ luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0.9, mipmapBlur: true, radius: 0.7 }));
  effects.push(new ToneMappingEffect({ mode: ToneMappingMode.AGX }));
  effects.push(grade);
  if (tier !== 'low') {
    effects.push(new VignetteEffect({ offset: 0.28, darkness: 0.62 }));
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
    noise.blendMode.opacity.value = 0.12;
    effects.push(noise);
  }
  composer.addPass(new EffectPass(camera, ...effects));
  return { composer, grade };
}
