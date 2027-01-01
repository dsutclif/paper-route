// ONE ShaderMaterial for all static world geometry (docs/ARCHITECTURE.md > Render).
// Attributes: position, normal, tuv (tiling coords in tiles), cell (atlas rect), tint (rgb), fx (x = baked AO, y = emissive).
// Light: hemisphere ambient + wrapped key + 4 point lamps + rim + spec from gloss; atlas cavity; world-space grime; depth fog.
import * as THREE from 'three';
import type { Atlas } from './texgen.ts';

export const MAX_LAMPS = 4;

/** Uniforms shared by every stage material instance (world, plane, animated props). */
export function makeStageUniforms(atlas: Atlas) {
  const n = atlas.cells.noise;
  return {
    tAlb: { value: atlas.albedo }, tNrm: { value: atlas.normal },
    uNoiseCell: { value: new THREE.Vector4(n.u, n.v, n.su, n.sv) },
    uAtlasSize: { value: atlas.size },
    uSky: { value: new THREE.Color(0.6, 0.62, 0.7) }, uGnd: { value: new THREE.Color(0.3, 0.26, 0.24) },
    uKeyCol: { value: new THREE.Color(1.2, 1.0, 0.8) }, uKeyDir: { value: new THREE.Vector3(-0.5, 0.6, 0.6).normalize() },
    uWrap: { value: 0.35 }, uRim: { value: new THREE.Color(0.35, 0.3, 0.28) },
    uFog: { value: new THREE.Color(0.7, 0.6, 0.6) }, uFogNear: { value: 8 }, uFogFar: { value: 60 }, uFogAmt: { value: 0.6 },
    uLampPos: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uLampCol: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color(0, 0, 0)) },
    uBump: { value: 1.0 }, uExposure: { value: 1.0 }, uEmis: { value: 2.2 }, uTime: { value: 0 },
  };
}
export type StageUniforms = ReturnType<typeof makeStageUniforms>;

const VERT = /* glsl */ `
in vec2 tuv; in vec4 cell; in vec3 tint; in vec2 fx;
out vec2 vT; out vec4 vCell; out vec3 vTint; out vec2 vFx; out vec3 vW; out vec3 vN;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vT = tuv; vCell = cell; vTint = tint; vFx = fx;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tAlb, tNrm; uniform vec4 uNoiseCell; uniform float uAtlasSize;
uniform vec3 uSky, uGnd, uKeyCol, uKeyDir, uRim, uFog; uniform float uWrap, uFogNear, uFogFar, uFogAmt;
uniform vec4 uLampPos[${MAX_LAMPS}]; uniform vec3 uLampCol[${MAX_LAMPS}];
uniform float uBump, uExposure, uEmis, uTime;
in vec2 vT; in vec4 vCell; in vec3 vTint; in vec2 vFx; in vec3 vW; in vec3 vN;
out highp vec4 oC;

vec4 atlas(sampler2D t, vec4 rect, vec2 p){
  vec2 uv = rect.xy + fract(p) * rect.zw;
  vec2 dx = dFdx(p) * rect.zw, dy = dFdy(p) * rect.zw;
  // clamp the mip level (~4) so high mips never bleed across cells
  float foot = max(length(dx), length(dy)) * uAtlasSize;
  float k = min(1.0, 16.0 / max(foot, 1e-4));
  return textureGrad(t, uv, dx * k, dy * k);
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main(){
  vec3 n = normalize(vN);
#ifdef PAPER
  if (!gl_FrontFacing) n = -n;
#endif
  vec4 A = vec4(0.8, 0.8, 0.8, 0.2), Nt = vec4(0.5, 0.5, 1.0, 1.0);
  if (vCell.z > 0.0) { A = atlas(tAlb, vCell, vT); Nt = atlas(tNrm, vCell, vT); }
  // large-scale grime / variation from the noise cell in world space (breaks tiling)
  float g = atlas(tAlb, uNoiseCell, vW.xy * 0.045 + vW.z * 0.02).r;
  vec3 alb = A.rgb * vTint * mix(0.8, 1.12, g);
  float gloss = A.a;

  // tangent frame from the dominant axis of the face normal (must match the builder's tuv convention)
  vec3 an = abs(n); vec3 T, B;
  if (an.z >= an.x && an.z >= an.y) { T = vec3(sign(n.z), 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
  else if (an.x >= an.y) { T = vec3(0.0, 0.0, -sign(n.x)); B = vec3(0.0, 1.0, 0.0); }
  else { T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, -sign(n.y)); }
  vec3 tn = Nt.xyz * 2.0 - 1.0; tn.xy *= uBump;
  vec3 N = normalize(T * tn.x + B * tn.y + n * max(tn.z, 0.05));
  float cav = mix(0.45, 1.0, Nt.a);
  float ao = vFx.x;

  vec3 V = normalize(cameraPosition - vW);
  vec3 L = normalize(uKeyDir);
  float ndl = dot(N, L);
  float kd = max((ndl + uWrap) / (1.0 + uWrap), 0.0);
  vec3 amb = mix(uGnd, uSky, N.y * 0.5 + 0.5) * ao * cav;
  vec3 dif = uKeyCol * kd * mix(1.0, ao, 0.6) * mix(0.75, 1.0, cav);
  vec3 spec = uKeyCol * pow(max(dot(N, normalize(L + V)), 0.0), mix(6.0, 60.0, gloss)) * gloss * 0.6 * step(0.0, ndl) * ao;
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    vec4 lp = uLampPos[i]; if (lp.w <= 0.0) continue;
    vec3 d = lp.xyz - vW; float q = max(0.0, 1.0 - dot(d, d) / (lp.w * lp.w)); q *= q;
    vec3 ld = normalize(d);
    dif += uLampCol[i] * q * max(dot(N, ld) * 0.75 + 0.25, 0.0) * mix(1.0, ao, 0.5);
    spec += uLampCol[i] * q * pow(max(dot(N, normalize(ld + V)), 0.0), mix(6.0, 60.0, gloss)) * gloss * 0.5;
  }
#ifdef PAPER
  // paper translucency: light from behind glows warm through the sheet
  dif += uKeyCol * vec3(1.0, 0.85, 0.65) * max(-dot(n, L), 0.0) * 0.55;
#endif
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  vec3 col = alb * (amb + dif) + spec + uRim * rim * 0.35 * ao;
  col += alb * vFx.y * uEmis;

  // depth fog: things set back behind the gameplay plane sink into the zone's air
  float depth = max(0.0, -vW.z);
  float f = smoothstep(uFogNear, uFogFar, depth) * uFogAmt;
  col = mix(col, uFog, f);

#ifdef LINEAR_OUT
  oC = vec4(col, 1.0);
#else
  oC = vec4(pow(aces(col * uExposure), vec3(1.0 / 2.2)), 1.0);
#endif
}`;

export function makeStageMaterial(u: StageUniforms, opts: { paper?: boolean; linear?: boolean } = {}): THREE.ShaderMaterial {
  const defines: Record<string, string> = {};
  if (opts.paper) defines.PAPER = '';
  if (opts.linear) defines.LINEAR_OUT = '';
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VERT, fragmentShader: FRAG, defines,
    side: opts.paper ? THREE.DoubleSide : THREE.FrontSide,
  });
}
