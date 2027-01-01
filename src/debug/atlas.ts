// Debug viewer for the procedural texture atlas. Runs standalone from debug-atlas.html, or via ?debug=atlas.
// URL params: view=atlas|tiling|gloss|cavity, page=N (tiling pages of 12 cells), tier=low|mid|high, lit=0|1, tilepx=N
// After generation, window.__renderView(view, page, opts) redraws without regenerating (used by tools/shot-atlas.mjs).
import * as THREE from 'three';
import { generateAtlas, texgenStats, ATLAS_MAT_ORDER, type Atlas } from '../render/texgen.ts';
import type { MatId, QualityTier } from '../types.ts';

const VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function flatMat(tex: THREE.Texture, mode: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, depthTest: false,
    uniforms: { t: { value: tex }, mode: { value: mode } },
    fragmentShader: `precision highp float; in vec2 vUv; uniform sampler2D t; uniform int mode; out vec4 oC;
      void main(){ vec4 s = texture(t, vUv); vec3 c = s.rgb;
        if (mode == 0) c = pow(c, vec3(1.0/2.2));
        else if (mode == 2) c = vec3(s.a);
        oC = vec4(c, 1.0); }`,
  });
}

function tileMat(a: Atlas, id: MatId, lit: boolean, repeats: number): THREE.ShaderMaterial {
  const c = a.cells[id];
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, depthTest: false,
    uniforms: {
      alb: { value: a.albedo }, nrm: { value: a.normal },
      rect: { value: new THREE.Vector4(c.u, c.v, c.su, c.sv) }, lit: { value: lit ? 1 : 0 }, rep: { value: repeats },
    },
    fragmentShader: `precision highp float; in vec2 vUv; uniform sampler2D alb, nrm; uniform vec4 rect; uniform int lit; uniform float rep; out vec4 oC;
      void main(){
        vec2 p = vUv * rep;
        vec2 uv = rect.xy + fract(p) * rect.zw;
        vec2 dx = dFdx(p) * rect.zw, dy = dFdy(p) * rect.zw;
        vec4 a = textureGrad(alb, uv, dx, dy);
        vec4 n = textureGrad(nrm, uv, dx, dy);
        vec3 col = a.rgb;
        if (lit == 1){
          vec3 N = normalize(n.xyz * 2.0 - 1.0);
          vec3 L = normalize(vec3(-0.55, 0.6, 0.6));
          vec3 V = vec3(0.0, 0.0, 1.0);
          float d = max(dot(N, L), 0.0);
          float sp = pow(max(dot(N, normalize(L + V)), 0.0), 32.0) * a.a * 0.9;
          col = col * (0.30 + 0.95 * d) * mix(0.55, 1.0, n.a) + sp * vec3(1.0, 0.95, 0.85);
        }
        oC = vec4(pow(col, vec3(1.0/2.2)), 1.0);
      }`,
  });
}

export interface ViewOpts { lit?: boolean; tilepx?: number; ids?: MatId[] }

export function showAtlas(renderer: THREE.WebGLRenderer): Atlas {
  const q = new URLSearchParams(location.search);
  const tier = (q.get('tier') ?? 'high') as QualityTier;

  const gl = renderer.getContext();
  const t0 = performance.now();
  const atlas = generateAtlas(renderer, tier);
  gl.finish();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const genMs = performance.now() - t0;

  const canvas = renderer.domElement;
  const renderView = (view: string, page: number, o: ViewOpts = {}) => {
    const lit = o.lit ?? true, tilepx = o.tilepx ?? 140;
    const scene = new THREE.Scene();
    const place = (mat: THREE.ShaderMaterial, x: number, y: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x + w / 2, y + h / 2, 0);
      m.frustumCulled = false;
      scene.add(m);
    };
    let W = 1800, H = 900;
    if (view === 'tiling') {
      const cols = 4, rows = 3, cellW = tilepx * 3 + 12;
      W = cols * cellW; H = rows * cellW;
      const ids = o.ids ?? ATLAS_MAT_ORDER.slice(page * 12, page * 12 + 12);
      ids.forEach((id, i) => {
        const cx = (i % cols) * cellW + 6, cy = H - (Math.floor(i / cols) + 1) * cellW + 6;
        place(tileMat(atlas, id, lit, 3), cx, cy, tilepx * 3, tilepx * 3);
      });
    } else {
      const s = 900;
      place(flatMat(atlas.albedo, view === 'gloss' ? 2 : view === 'cavity' ? 1 : 0), 0, 0, s, s);
      place(flatMat(atlas.normal, view === 'cavity' ? 2 : 1), s, 0, s, s);
    }
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    canvas.width = W; canvas.height = H;
    const cam = new THREE.OrthographicCamera(0, W, H, 0, -1, 1);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x202020, 1);
    renderer.clear();
    renderer.render(scene, cam);
  };
  const w = window as unknown as Record<string, unknown>;
  w.__renderView = renderView;
  renderView(q.get('view') ?? 'atlas', parseInt(q.get('page') ?? '0', 10), { lit: q.get('lit') !== '0', tilepx: parseInt(q.get('tilepx') ?? '140', 10) });
  w.__atlasInfo = { genMs, stats: texgenStats, tier, size: atlas.size, pages: Math.ceil(ATLAS_MAT_ORDER.length / 12) };
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  if (dbg) console.log('GPU: ' + gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  console.log(`atlas generated in ${genMs.toFixed(1)} ms (${tier}, ${atlas.size}px)`);
  return atlas;
}
