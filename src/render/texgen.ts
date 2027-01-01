// GPU procedural texture atlas generator. Every material cell is drawn by a fragment shader from
// periodic noise, so each tile repeats seamlessly (the gutter is the wrapped continuation of the tile).
// Pass 1 (per cell): albedo+gloss and height -> scratch MRT target.
// Pass 2 (one full-atlas draw): tangent-space normal from height (wrapped Sobel) + cavity -> final mipmapped targets.
import * as THREE from 'three';
import type { MatId, QualityTier } from '../types.ts';

export interface AtlasCell { u: number; v: number; su: number; sv: number }
export interface Atlas {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  cells: Record<MatId, AtlasCell>;
  tileSize: Record<MatId, number>;
  size: number; cellPx: number; gutterPx: number;
  dispose(): void;
}

// ---------------------------------------------------------------------------------------------
// GLSL library
// ---------------------------------------------------------------------------------------------
const LIB = /* glsl */ `
precision highp float;
precision highp int;
#define PI 3.14159265359
#define TAU 6.28318530718
uniform vec2 uOrigin;
uniform float uGut;
uniform float uPer;
uniform float uMat;
uniform float uSeed;
layout(location = 0) out highp vec4 oA;
layout(location = 1) out highp vec4 oH;
vec3 gCol; float gGloss; float gH; float gCav;

uniform highp sampler2D tRand;
// random lattice values come from a 256x256 RGBA8 random table (keeps the shaders tiny to compile and cheap to run)
vec4 R(vec2 p, float s){
  vec2 o = vec2(floor(s * 97.0) + floor(uSeed) * 41.0, floor(s * 151.0) + floor(uSeed) * 73.0);
  return textureLod(tRand, (floor(p + 0.5) + o + 0.5) * (1.0 / 256.0), 0.0);
}
float h2(vec2 p, float s){ return R(p, s).x; }
float h1(float a, float s){ return R(vec2(a, 7.0), s).x; }
vec3 C(float r, float g, float b){ return vec3(r, g, b) * (1.0 / 255.0); }
vec3 C(int r, int g, int b){ return vec3(float(r), float(g), float(b)) * (1.0 / 255.0); }
float ss(float a, float b, float x){ return smoothstep(a, b, x); }
float fade5(float x){ return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }

// noise lookups: vn/gn/fbm/gfbm/vor calls with literal frequencies are rewritten by prep() into bank lookups
uniform highp sampler2DArray tBank;
vec2 soff(float s){ return vec2(fract(s * 0.61803398 + 0.137), fract(s * 0.75487767 + 0.291)); }
float pk(vec4 v, float s){ float c = mod(floor(s), 4.0); return c < 0.5 ? v.x : (c < 1.5 ? v.y : (c < 2.5 ? v.z : v.w)); }
float nz(vec2 t, float L, float s){ return pk(textureLod(tBank, vec3(t + soff(s), L), 0.0), s); }
vec4 nzr(vec2 t, float L, float s){ vec4 v = textureLod(tBank, vec3(t + soff(s), L), 0.0); return vec4(v.xy * 2.0, v.zw); }

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// brick-style grid (running bond): M per row, N rows (N even). f = 0..1 in brick, d = distance to brick edge (tile units)
void brickGrid(vec2 t, float M, float N, out vec2 f, out float id, out float d, out float row){
  vec2 g = vec2(t.x * M, t.y * N);
  row = floor(g.y);
  float gx = g.x + 0.5 * mod(row, 2.0);
  float col = floor(gx);
  f = vec2(gx - col, g.y - row);
  id = h2(vec2(mod(col, M), mod(row, N)), 3.0);
  vec2 e = min(f, 1.0 - f) * vec2(1.0 / M, 1.0 / N);
  d = min(e.x, e.y);
}

float paperFibre(vec2 t){
  float a = vn(t, vec2(3.0, 70.0), 901.0), b = vn(t, vec2(70.0, 3.0), 902.0), c = vn(t, vec2(48.0), 903.0);
  return 0.5 * a + 0.3 * b + 0.2 * c;
}

// woven cloth threads: returns thread height 0..1
float weave(vec2 t, float n, float s){
  vec2 g = t * n; vec2 id = floor(g); vec2 f = fract(g);
  float over = mod(id.x + id.y, 2.0);
  float a = 0.5 + 0.5 * sin(f.y * PI), b = 0.5 + 0.5 * sin(f.x * PI);
  float th = mix(a, b, over);
  float slub = 0.85 + 0.3 * h2(mod(id, n), s);
  return th * slub;
}

// wood grain: returns dark-line amount 0..1; (along x). rings per unit across, warp amount
float woodLines(vec2 t, float rings, float warp, float s, float off){
  float r = t.y * rings + off + warp * ((vn(t, vec2(2.0, 3.0), s) - 0.5) * 1.1 + (fbm(t, 6.0, 3, s + 2.0) - 0.5) * 0.8);
  float x = abs(fract(r) - 0.5) * 2.0;
  return ss(0.35, 1.0, x);
}

vec4 MAIN_OUT;
`;

// ---------------------------------------------------------------------------------------------
// Materials. Each body sets gCol (sRGB), gGloss, gH (0..1 height), gCav (1 = open). t = tile coord 0..1 (y up).
// ---------------------------------------------------------------------------------------------
interface MatDef { id: MatId; tile: number; str: number; ao: number; code: string }

const BRICK_FN = /* glsl */ `
void brickMat(vec2 t, vec3 cA, vec3 cB, vec3 cC, vec3 mort, float paint){
  vec2 f; float id, d, row; brickGrid(t, 4.0, 16.0, f, id, d, row);
  float n1 = fbm(t, 6.0, 4, 11.0);
  float n2 = vn(t, vec2(40.0), 12.0);
  float n3 = vn(t, vec2(64.0), 13.0);
  float chip = (n2 - 0.5) * 0.007 + (vn(t, 22.0, 14.0) - 0.5) * 0.007;
  float dd = d + chip;
  float mw = 0.0072;
  float face = ss(mw - 0.0012, mw + 0.0012, dd);
  float bev = ss(mw, mw + 0.010, dd);
  float r2 = fract(id * 17.13 + 0.31);
  vec3 bc = mix(mix(cA, cB, id), cC, ss(0.55, 1.0, r2) * 0.8);
  bc *= 0.84 + 0.30 * r2;
  bc *= 0.86 + 0.28 * n1;
  bc *= 0.93 + 0.14 * n3;
  bc *= mix(0.74, 1.0, bev);
  // dark iron-spot flecks
  bc = mix(bc, bc * 0.55, ss(0.78, 0.9, vn(t, 46.0, 15.0)) * 0.6);
  vec3 mc = mort * (0.82 + 0.32 * vn(t, 56.0, 16.0)) * (0.92 + 0.16 * n1) * 1.08;
  vec3 col = mix(mc, bc, face);
  float soot = pow(1.0 - t.y, 3.0) * (0.35 + 0.65 * fbm(t, 3.0, 3, 17.0));
  float streak = vn(t, vec2(34.0, 2.0), 18.0);
  col *= 1.0 - 0.20 * soot - 0.07 * ss(0.6, 0.9, streak);
  float h = mix(0.18 + 0.05 * n3, 0.52 + 0.30 * bev + 0.12 * (n2 - 0.5) + 0.05 * (n1 - 0.5), face);
  float gloss = 0.04 + 0.05 * n3;
  if (paint > 0.0){
    float cm = fbm(t, 5.0, 4, 21.0) + 0.30 * (vn(t, 26.0, 22.0) - 0.5) + 0.12 * (1.0 - bev) * face;
    float chipM = ss(0.62, 0.66, cm);
    vec3 pc = C(226, 220, 205) * (0.94 + 0.08 * vn(t, 30.0, 23.0)) * (1.0 - 0.10 * soot);
    pc *= mix(0.86, 1.0, ss(0.0, 0.02, dd));
    col = mix(pc, col, chipM);
    col = mix(col, col * 0.82, chipM * ss(0.6, 0.64, cm) * (1.0 - ss(0.66, 0.72, cm)));
    h += 0.06 * (1.0 - chipM);
    gloss = mix(0.30, gloss, chipM);
  }
  gCol = col; gH = h; gGloss = gloss;
  gCav = mix(0.5, 1.0, ss(mw, mw + 0.012, dd));
}
`;

const PLASTER_FN = /* glsl */ `
void plasterMat(vec2 t, vec3 base, float seed){
  float m1 = fbm(t, 3.0, 5, seed);
  vec2 w = vec2(gn(t, 3.0, seed + 3.0), gn(t, 3.0, seed + 4.0)) - 0.5;
  float tr = gn(t + w * 0.3, vec2(5.0, 3.0), seed + 5.0) * 0.6 + gn(t + w * 0.3, vec2(3.0, 6.0), seed + 6.0) * 0.4;
  vec3 c = base * (0.88 + 0.20 * m1) * (0.94 + 0.10 * tr);
  c *= 0.96 + 0.07 * vn(t, 64.0, seed + 7.0);
  c *= 0.96 + 0.08 * vn(t, vec2(14.0, 5.0), seed + 12.0) * (0.6 + 0.8 * vn(t, vec2(5.0, 14.0), seed + 13.0));
  // hairline cracks
  vec2 tw = t + (vec2(gn(t, 6.0, seed + 8.0), gn(t, 6.0, seed + 9.0)) - 0.5) * 0.06;
  vec4 v = vor(tw, 3.0, seed + 10.0);
  float e = v.y - v.x;
  float mask = ss(0.62, 0.82, vn(t, 3.0, seed + 11.0));
  float crack = (1.0 - ss(0.0, 0.014, e)) * mask;
  c *= 1.0 - 0.22 * crack;
  // damp stain near the bottom edge
  c *= 1.0 - 0.07 * pow(1.0 - t.y, 4.0) * m1;
  gCol = c;
  gH = 0.5 + 0.10 * (m1 - 0.5) + 0.08 * (tr - 0.5) - 0.12 * crack;
  gGloss = 0.05 + 0.04 * tr;
  gCav = 1.0 - 0.5 * crack;
}
`;

const BOOKS_FN = /* glsl */ `
vec3 bookPal(float r, int pal){
  if (pal == 0){
    if (r < 0.14) return C(132, 46, 42);
    if (r < 0.28) return C(40, 54, 88);
    if (r < 0.42) return C(50, 86, 64);
    if (r < 0.55) return C(178, 134, 54);
    if (r < 0.66) return C(214, 200, 168);
    if (r < 0.78) return C(104, 68, 46);
    if (r < 0.89) return C(92, 52, 72);
    return C(62, 100, 108);
  }
  if (r < 0.14) return C(196, 86, 62);
  if (r < 0.28) return C(46, 108, 118);
  if (r < 0.42) return C(212, 172, 64);
  if (r < 0.55) return C(228, 218, 196);
  if (r < 0.66) return C(56, 58, 68);
  if (r < 0.78) return C(124, 152, 112);
  if (r < 0.89) return C(176, 98, 120);
  return C(74, 96, 150);
}
void booksMat(vec2 t, float n, float sb, int pal){
  float S = 0.0;
  for (int i = 0; i < 16; i++){ if (float(i) >= n) break; S += 0.55 + 0.9 * h1(float(i), sb); }
  float acc = 0.0, bx0 = 0.0, bw = 1.0, bi = 0.0;
  for (int i = 0; i < 16; i++){
    if (float(i) >= n) break;
    float w = (0.55 + 0.9 * h1(float(i), sb)) / S;
    if (t.x >= acc && t.x < acc + w){ bx0 = acc; bw = w; bi = float(i); }
    acc += w;
  }
  float u = (t.x - bx0) / bw;
  float du = min(t.x - bx0, bx0 + bw - t.x);
  float r0 = h1(bi + 40.0, sb), r1 = h1(bi + 80.0, sb), r2 = h1(bi + 120.0, sb), r3 = h1(bi + 160.0, sb);
  float y0 = 0.075;
  float top = 0.70 + 0.26 * r1;
  bool paper = (pal == 1) && r2 > 0.35;
  vec3 bc = bookPal(r0, pal);
  float y = t.y;
  // back of the shelf
  vec3 back = C(70, 50, 38) * (0.55 + 0.45 * ss(0.0, 0.9, y)) * (0.9 + 0.2 * fbm(t, 8.0, 3, 5.0));
  vec3 col = back; float h = 0.15; float gloss = 0.05; float cav = 0.35;
  if (y > y0 && y < top){
    float bodyY = (y - y0) / (top - y0);
    float cyl = sin(clamp(u, 0.0, 1.0) * PI);
    vec3 c = bc * (0.62 + 0.55 * pow(cyl, 0.7));
    float wv = weave(t, 64.0, 7.0);
    c *= paper ? (0.96 + 0.08 * vn(t, 50.0, 8.0)) : (0.88 + 0.22 * wv);
    c *= 0.90 + 0.16 * vn(t, vec2(4.0, 30.0), 9.0);
    // wear at bottom
    c *= 1.0 - 0.18 * ss(0.10, 0.0, bodyY) * vn(t, 30.0, 10.0);
    vec3 gold = C(204, 168, 80);
    vec3 trim = mix(gold, C(226, 216, 190), step(0.5, r3));
    float band = 0.0; float hb = 0.0;
    // headbands (top and bottom)
    float hbTop = ss(0.935, 0.945, bodyY) * (1.0 - ss(0.975, 0.985, bodyY));
    float hbBot = ss(0.015, 0.025, bodyY) * (1.0 - ss(0.05, 0.06, bodyY));
    if (!paper){ c = mix(c, trim * 0.85 * (0.7 + 0.3 * cyl), max(hbTop, hbBot) * 0.9); }
    // gold title bands
    float nb = step(0.25, r2);
    float b1 = (ss(0.80, 0.805, bodyY) - ss(0.83, 0.835, bodyY));
    float b2 = (ss(0.745, 0.75, bodyY) - ss(0.765, 0.77, bodyY));
    float b3 = (ss(0.24, 0.245, bodyY) - ss(0.265, 0.27, bodyY));
    band = (b1 + b2 + b3) * nb * (paper ? 0.0 : 1.0);
    c = mix(c, gold * (0.75 + 0.3 * cyl), band * 0.95);
    // title label + emboss lines
    float lab = step(0.5, r3) + (paper ? 1.0 : 0.0);
    float inLab = (ss(0.40, 0.405, bodyY) - ss(0.72, 0.725, bodyY)) * step(0.22, u) * step(u, 0.78);
    float txt = step(0.5, fract(bodyY * 60.0 + r0 * 9.0)) * step(0.45, vn(t, vec2(8.0, 40.0), 11.0 + bi));
    if (lab > 0.5){
      vec3 lc = paper ? mix(C(232, 224, 200), C(34, 36, 44), 0.0) : C(222, 210, 178);
      c = mix(c, lc * (0.8 + 0.2 * cyl), inLab * 0.95);
      c = mix(c, C(52, 44, 40), inLab * txt * 0.7);
    } else {
      // embossed lines
      float em = (1.0 - ss(0.0, 0.006, abs(bodyY - 0.55))) + (1.0 - ss(0.0, 0.006, abs(bodyY - 0.58)));
      c = mix(c, c * 0.7, em * 0.6);
    }
    // paperback colour block
    if (paper){ c = mix(c, bookPal(fract(r0 * 5.7 + 0.3), 1) * (0.7 + 0.3 * cyl), ss(0.02, 0.03, bodyY) * (1.0 - ss(0.18, 0.19, bodyY))); }
    col = c;
    h = 0.55 + 0.35 * cyl + 0.1 * band + 0.1 * (max(hbTop, hbBot));
    gloss = paper ? 0.22 : 0.12 + 0.55 * band;
    cav = 1.0;
    // gap / spine edge darkening
    float gap = 1.0 - ss(0.0, 0.012, du);
    col = mix(col, col * 0.25, gap);
    h = mix(h, 0.2, gap); cav = 1.0 - 0.7 * gap;
    cav *= mix(0.5, 1.0, ss(0.0, 0.25, bodyY));
  } else if (y <= y0){
    // shelf board
    float gr = woodLines(t, 3.0, 0.4, 19.0, 0.0);
    col = C(120, 84, 56) * (0.85 + 0.2 * vn(t, vec2(4.0, 40.0), 20.0)) * (1.0 - 0.15 * gr);
    col *= 0.6 + 0.4 * ss(0.0, 0.07, y) ;
    h = 0.6; gloss = 0.35; cav = mix(0.6, 1.0, ss(y0 - 0.02, y0, y));
  } else {
    cav = 0.45;
  }
  // deep shadow under the shelf above
  col *= mix(1.0, 0.7, ss(0.92, 1.0, y));
  gCol = col; gH = h; gGloss = gloss; gCav = cav;
}
`;

const CONCRETE_FN = /* glsl */ `
void concreteMat(vec2 t, float stain){
  float rows = 6.0; float r = floor(t.y * rows); float fy = fract(t.y * rows);
  float bt = 0.94 + 0.10 * h1(r, 91.0);
  float m1 = fbm(t, 3.0, 5, 92.0);
  vec3 c = C(150, 148, 142) * (0.86 + 0.24 * m1) * bt;
  float grain = vn(t, vec2(3.0, 72.0), 93.0);
  c *= 0.96 + 0.08 * grain;
  vec4 v = vor(t, 40.0, 94.0);
  float pore = (1.0 - ss(0.05, 0.22, v.x)) * step(0.82, v.z);
  c *= 1.0 - 0.28 * pore;
  float seam = 1.0 - ss(0.0, 0.05, min(fy, 1.0 - fy));
  c *= 1.0 - 0.22 * seam;
  float blot = ss(0.55, 0.85, fbm(t, 4.0, 4, 95.0));
  c = mix(c, c * vec3(0.84, 0.82, 0.78), blot * 0.6);
  if (stain > 0.0){
    float sx = vn(t, vec2(34.0, 1.0), 96.0) * 0.6 + vn(t, vec2(12.0, 2.0), 97.0) * 0.4;
    float streak = ss(0.55, 0.85, sx) * (0.3 + 0.7 * vn(t, vec2(2.0, 2.0), 98.0));
    // darker at the top of a streak, fading down
    float fall = 0.55 + 0.45 * ss(0.0, 1.0, fract(t.y * 1.0 + vn(t, vec2(34.0, 1.0), 99.0)));
    c = mix(c, C(96, 88, 74) * (0.8 + 0.3 * m1), streak * 0.55 * fall);
    c = mix(c, c * 1.12, ss(0.75, 0.95, sx) * 0.3 * (1.0 - streak));
    blot = max(blot, streak);
  }
  gCol = c; gH = 0.5 + 0.10 * (m1 - 0.5) + 0.06 * (grain - 0.5) - 0.25 * pore - 0.2 * seam;
  gGloss = 0.05 + 0.10 * (1.0 - blot);
  gCav = 1.0 - 0.6 * pore - 0.35 * seam;
}
`;

const TILEMAT_FN = /* glsl */ `
void woodGrainMat(vec2 t, vec3 lightC, vec3 darkC, float rings, float warp, float gl, float seed){
  float lines = woodLines(t, rings, warp, seed, 0.0);
  float fib = vn(t, vec2(4.0, 56.0), seed + 5.0);
  float fib2 = vn(t, vec2(9.0, 26.0), seed + 6.0);
  vec3 c = mix(lightC, darkC, 0.55 * lines * (0.55 + 0.45 * fib2));
  c *= 0.88 + 0.22 * fib;
  c *= 0.92 + 0.16 * fbm(t, 3.0, 3, seed + 7.0);
  // small pores
  c *= 1.0 - 0.18 * ss(0.78, 0.92, vn(t, vec2(28.0, 45.0), seed + 8.0));
  gCol = c; gH = 0.5 + 0.10 * (fib - 0.5) - 0.07 * lines; gGloss = gl * (0.75 + 0.35 * vn(t, 3.0, seed + 9.0)); gCav = 1.0 - 0.18 * lines;
}
`;

const M: MatDef[] = [
  { id: 'brickRed', tile: 4, str: 5.0, ao: 0.6, code: `brickMat(t, C(160,76,54), C(136,62,46), C(182,102,68), C(186,176,156), 0.0);` },
  { id: 'brickBrown', tile: 4, str: 5.0, ao: 0.6, code: `brickMat(t, C(112,72,52), C(86,56,44), C(134,94,66), C(140,130,116), 0.0);` },
  { id: 'brickPainted', tile: 4, str: 5.0, ao: 0.6, code: `brickMat(t, C(160,78,56), C(136,64,48), C(180,100,70), C(220,214,200), 1.0);` },
  { id: 'plasterWhite', tile: 4, str: 0.9, ao: 0.3, code: `plasterMat(t, C(222,218,206), 30.0);` },
  { id: 'plasterWarm', tile: 4, str: 0.9, ao: 0.3, code: `plasterMat(t, C(206,172,118), 40.0);` },
  { id: 'plasterGreen', tile: 4, str: 0.9, ao: 0.3, code: `plasterMat(t, C(168,194,160), 50.0);` },
  { id: 'wallpaperStripe', tile: 3, str: 1.4, ao: 0.2, code: `
    float x = t.x * 8.0; float idx = floor(x); float sp = fract(x);
    float a = step(1.0, mod(idx, 2.0)); // 1 = sage stripe
    vec3 cream = C(230,218,188), sage = C(168,182,148);
    vec3 c = mix(cream, sage, a);
    float pin = 1.0 - ss(0.0, 0.05, min(sp, 1.0 - sp));
    c = mix(c, c * 0.84, pin * 0.7);
    // thin tone-on-tone line in the cream stripe
    float fine = (1.0 - ss(0.0, 0.025, abs(sp - 0.5))) * (1.0 - a);
    c = mix(c, C(214,200,168), fine * 0.6);
    float fib = paperFibre(t);
    float fade = fbm(t, 2.0, 3, 61.0);
    c *= 0.90 + 0.18 * fib;
    c = mix(c, c * 1.08 + 0.03, ss(0.45, 0.8, fade) * 0.5);
    c *= 1.0 - 0.12 * ss(0.5, 0.95, 1.0 - fade) * pow(1.0 - t.y, 2.0);
    gCol = c; gH = 0.5 + 0.05 * (fib - 0.5) + 0.04 * a; gGloss = 0.10 + 0.08 * fine; gCav = 1.0 - 0.3 * pin;` },
  { id: 'wallpaperDamask', tile: 3, str: 1.6, ao: 0.2, code: `
    vec2 g = t * 2.0;
    float col = floor(g.x);
    vec2 gg = vec2(g.x, g.y + 0.5 * mod(col, 2.0));
    vec2 p = (fract(gg) - 0.5) * 2.0;
    p += (vec2(vn(t, 5.0, 71.0), vn(t, 5.0, 72.0)) - 0.5) * 0.05;
    float ax = abs(p.x); float y = p.y;
    // central onion body with a carved inner shape
    float wy = 0.27 * pow(max(1.0 - y * y, 0.0), 0.75) * (1.0 + 0.45 * y);
    float body = (1.0 - ss(-0.015, 0.015, ax - wy)) * step(abs(y), 0.88);
    float inner = 1.0 - ss(-0.01, 0.02, length(vec2(ax / 0.10, (y - 0.08) / 0.34)) - 1.0);
    float dot0 = 1.0 - ss(0.03, 0.05, length(vec2(ax, y + 0.38)));
    // lower side petals curling outward
    vec2 q1 = rot(0.55) * (vec2(ax, y) - vec2(0.36, -0.34));
    float petal = 1.0 - ss(0.92, 1.0, length(vec2(q1.x / 0.11, q1.y / 0.36)));
    // upper curls (open rings)
    float ringD = abs(length(vec2(ax - 0.44, y - 0.36)) - 0.15);
    float curl = (1.0 - ss(0.025, 0.05, ringD)) * step(0.0, (ax - 0.44) * 0.8 - (y - 0.36) * 0.6 + 0.14);
    // stem and crown
    float stem = (1.0 - ss(0.012, 0.028, ax)) * step(0.80, y) * step(y, 0.98);
    float crown = 1.0 - ss(0.07, 0.10, ax * 1.2 + abs(y - 0.92));
    float bottom = 1.0 - ss(0.05, 0.08, ax * 1.5 + abs(y + 0.94));
    float m = clamp(body * (1.0 - inner * 0.9) + dot0 + petal + curl + stem + crown + bottom, 0.0, 1.0);
    vec3 bg = C(206,190,158), fg = C(172,150,116);
    float fib = paperFibre(t);
    vec3 c = mix(bg, fg, m);
    c *= 0.93 + 0.13 * fib;
    c *= 0.95 + 0.09 * fbm(t, 3.0, 3, 73.0);
    gCol = c; gH = 0.5 + 0.16 * m + 0.03 * (fib - 0.5); gGloss = 0.08 + 0.38 * m; gCav = 1.0 - 0.15 * (1.0 - m);` },
  { id: 'wallpaperKids', tile: 3, str: 1.2, ao: 0.2, code: `
    vec3 c = C(176,204,224);
    // tone-on-tone dots
    vec2 dg = fract(t * 12.0) - 0.5;
    vec2 di = floor(t * 12.0);
    float off = mod(di.y, 2.0) * 0.5;
    vec2 dg2 = fract(t * 12.0 + vec2(off, 0.0)) - 0.5;
    c = mix(c, C(190,214,230), 1.0 - ss(0.10, 0.16, length(dg2)));
    // jittered stars and clouds on a 4x4 grid
    vec2 g = t * 4.0; vec2 ci = floor(g); vec2 f = fract(g) - 0.5;
    float r = h2(mod(ci, 4.0), 75.0);
    vec2 jit = (vec2(h2(mod(ci, 4.0), 76.0), h2(mod(ci, 4.0), 77.0)) - 0.5) * 0.25;
    vec2 q = f - jit;
    float sc = 0.24 + 0.08 * h2(mod(ci, 4.0), 78.0);
    float star = 0.0, cloud = 0.0;
    if (r < 0.5){
      q = rot(h2(mod(ci, 4.0), 79.0) * 1.2) * q;
      float a = atan(q.y, q.x); float rr = length(q) / sc;
      float lim = 0.42 + 0.58 * pow(0.5 + 0.5 * cos(5.0 * a), 1.0);
      star = 1.0 - ss(lim - 0.05, lim + 0.02, rr * 1.6);
      star = 1.0 - ss(lim * 0.85 - 0.02, lim * 0.85 + 0.06, rr * 1.2);
    } else if (r < 0.82){
      vec2 cq = q / (sc * 1.5);
      float d1 = length(cq - vec2(-0.55, -0.1)) - 0.38;
      float d2 = length(cq - vec2(0.0, 0.12)) - 0.55;
      float d3 = length(cq - vec2(0.55, -0.1)) - 0.40;
      float d4 = max(abs(cq.x) - 0.7, abs(cq.y + 0.25) - 0.2);
      float d = min(min(d1, d2), min(d3, d4));
      cloud = 1.0 - ss(-0.03, 0.03, d);
    }
    vec3 sCol = C(238,214,132), cCol = C(244,244,240);
    c = mix(c, cCol * (0.94 + 0.06 * q.y), cloud);
    c = mix(c, sCol, star);
    float fib = paperFibre(t);
    c *= 0.94 + 0.10 * fib;
    gCol = c; gH = 0.5 + 0.08 * (star + cloud) + 0.03 * (fib - 0.5); gGloss = 0.08 + 0.1 * (star + cloud); gCav = 1.0 - 0.15 * (star + cloud);` },
  { id: 'woodPlank', tile: 6, str: 2.2, ao: 0.6, code: `
    float rows = 10.0; float r = floor(t.y * rows); float fy = fract(t.y * rows);
    float jx = h1(r, 51.0);
    float u = fract(t.x - jx);
    float pid = h1(r + 20.0, 52.0);
    vec3 base = mix(mix(C(176,128,80), C(150,102,62), pid), C(198,152,100), h1(r + 40.0, 53.0) * 0.6);
    float lines = woodLines(t + vec2(0.0, 0.0), 6.0 * rows * 0.5 + 1.0, 0.8, 54.0 + r, h1(r, 55.0) * 5.0);
    float fib = vn(t, vec2(3.0, 60.0), 56.0 + r);
    float fib2 = vn(t, vec2(8.0, 22.0), 57.0 + r);
    vec3 c = mix(base, base * 0.55, 0.50 * lines * (0.5 + 0.5 * fib2));
    c *= 0.88 + 0.22 * fib;
    float seamR = 1.0 - ss(0.0, 0.07, min(fy, 1.0 - fy));
    float seamJ = 1.0 - ss(0.0, 0.0045, min(u, 1.0 - u));
    float seam = max(seamR, seamJ);
    // worn lighter patches + dirt in the seams
    float wear = fbm(t, 4.0, 4, 58.0);
    c *= 0.90 + 0.20 * wear;
    c = mix(c, c * 0.32, seam * 0.85);
    // nails
    float uu = min(u, 1.0 - u);
    float nd = min(length(vec2(uu - 0.02, (fy - 0.26) / rows)), length(vec2(uu - 0.02, (fy - 0.74) / rows)));
    float nail = 1.0 - ss(0.0018, 0.0034, nd);
    c = mix(c, C(60,52,48), nail * 0.9);
    gCol = c; gH = 0.6 - 0.40 * seam + 0.05 * (fib - 0.5) - 0.06 * lines - 0.15 * nail;
    gGloss = (0.40 + 0.35 * wear) * (1.0 - 0.8 * seam) * (1.0 - 0.3 * lines); gCav = 1.0 - 0.7 * seam - 0.2 * nail;` },
  { id: 'woodDark', tile: 2, str: 0.9, ao: 0.3, code: `woodGrainMat(t, C(112,72,48), C(58,34,24), 7.0, 1.3, 0.62, 100.0);` },
  { id: 'woodLight', tile: 2, str: 0.8, ao: 0.3, code: `woodGrainMat(t, C(214,172,118), C(160,108,66), 9.0, 0.8, 0.40, 110.0);` },
  { id: 'woodPanel', tile: 4, str: 3.5, ao: 0.8, code: `
    vec2 g = vec2(t.x * 2.0, t.y);
    vec2 f = fract(g);
    float sx = 0.13, ry = 0.08;
    vec2 q = vec2(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float field = min(ss(sx, sx + 0.06, q.x), ss(ry, ry + 0.06, q.y));   // 0 frame .. 1 recessed field
    bool rail = q.y < ry + 0.03 && q.x > sx - 0.02 ? true : (q.y < ry);
    float lnH = woodLines(t, 6.0, 1.0, 120.0, 0.0);
    float lnV = woodLines(t.yx, 5.0, 1.0, 121.0, 0.0);
    float lines = (q.y < ry) ? lnH : lnV;
    float fib = (q.y < ry) ? vn(t, vec2(3.0, 60.0), 122.0) : vn(t, vec2(60.0, 3.0), 123.0);
    vec3 base = C(140,94,58) * (0.93 + 0.14 * h2(floor(g), 124.0));
    vec3 c = mix(base, base * 0.55, 0.5 * lines);
    c *= 0.88 + 0.22 * fib;
    float edge = field * (1.0 - field) * 4.0;
    float lit = (q.x / sx < q.y / ry) ? ((f.x < 0.5) ? -1.0 : 1.0) : ((f.y < 0.5) ? -1.0 : 1.0);
    c *= 1.0 + 0.14 * lit * edge;
    c *= 0.94 + 0.08 * fbm(t, 4.0, 3, 125.0);
    gCol = c; gH = mix(0.80, 0.42, field) + 0.03 * (fib - 0.5);
    gGloss = 0.32 + 0.2 * (1.0 - field); gCav = mix(1.0, 0.7, edge * 0.5);` },
  { id: 'parquet', tile: 3, str: 3.0, ao: 0.5, code: `
    // herringbone, 1x4 blocks on a 16x16 cell grid. class k = (X - Y) mod 8: 0..3 horizontal block, 4..7 vertical
    vec2 g = t * 16.0;
    vec2 cI = floor(g); vec2 f = g - cI;
    float k = mod(cI.x - cI.y, 8.0);
    float horiz = step(k, 3.5);
    float along, across, id;
    if (horiz > 0.5){
      along = k + f.x; across = f.y;
      vec2 anchor = vec2(cI.x - k, cI.y);
      id = h2(mod(anchor, 16.0), 131.0);
    } else {
      float kk = 7.0 - k;              // 0 at bottom cell
      along = kk + f.y; across = f.x;
      vec2 anchor = vec2(cI.x, cI.y - kk);
      id = h2(mod(anchor, 16.0) + vec2(0.0, 0.5), 132.0);
    }
    float dEdge = min(min(along, 4.0 - along), min(across, 1.0 - across)); // in cells
    float seam = 1.0 - ss(0.04, 0.16, dEdge);
    vec3 base = mix(C(186,138,88), C(146,98,60), id);
    base = mix(base, C(206,160,104), ss(0.7, 1.0, fract(id * 9.7)) * 0.6);
    vec2 tt = (horiz > 0.5) ? vec2(along / 4.0, across) : vec2(across, along / 4.0);
    float lines = woodLines(vec2(tt.x + id * 3.0, tt.y), 4.0, 1.1, 133.0 + floor(id * 5.0), 0.0) ;
    float fib = vn(vec2(along * 0.25 + id * 5.0, across), vec2(4.0, 40.0), 134.0);
    if (horiz < 0.5) fib = vn(vec2(across + id * 5.0, along * 0.25), vec2(40.0, 4.0), 135.0);
    vec3 c = mix(base, base * 0.58, 0.45 * lines);
    c *= 0.88 + 0.22 * fib;
    c *= 0.92 + 0.16 * fbm(t, 5.0, 3, 136.0);
    c = mix(c, c * 0.35, seam * 0.9);
    float bevl = ss(0.0, 0.2, dEdge);
    c *= 0.9 + 0.12 * bevl;
    gCol = c; gH = 0.6 - 0.4 * seam + 0.04 * (fib - 0.5); gGloss = (0.5 + 0.2 * id) * (1.0 - seam); gCav = 1.0 - 0.7 * seam;` },
  { id: 'carpetOffice', tile: 2, str: 1.4, ao: 0.8, code: `
    float n = 48.0; vec2 g = t * n; vec2 id = floor(g); vec2 fp = fract(g) - 0.5;
    float tuft = h2(mod(id, n), 61.0);
    float dome = 1.0 - ss(0.15, 0.62, length(fp + (vec2(h2(mod(id, n), 62.0), h2(mod(id, n), 63.0)) - 0.5) * 0.3));
    vec3 c = C(98,112,130) * (0.80 + 0.32 * tuft);
    c *= 0.90 + 0.20 * fbm(t, 4.0, 3, 64.0);
    float fl = h2(mod(id, n), 65.0);
    if (fl > 0.94) c = mix(c, C(182,172,160), 0.55);
    else if (fl < 0.05) c *= 0.62;
    else if (fl > 0.90) c = mix(c, C(120,132,110), 0.35);
    c *= 0.72 + 0.34 * dome;
    c *= 0.95 + 0.08 * vn(t, vec2(2.0, 48.0), 66.0);
    gCol = c; gH = 0.4 + 0.4 * dome * (0.6 + 0.4 * tuft); gGloss = 0.0; gCav = 0.55 + 0.45 * dome;` },
  { id: 'rugPattern', tile: 4, str: 1.8, ao: 0.5, code: `
    vec2 c0 = abs(t - 0.5);
    float dE = 0.5 - max(c0.x, c0.y);
    vec2 wob = (vec2(gn(t, 6.0, 141.0), gn(t, 6.0, 142.0)) - 0.5) * 0.004;
    dE += wob.x;
    vec3 navy = C(52,62,96), red = C(150,52,46), ochre = C(196,150,74), cream = C(224,208,170), rust = C(170,88,58), teal = C(60,104,108);
    vec3 c = red;
    float along = (c0.x > c0.y) ? t.y : t.x;
    float m = 0.0;
    if (dE < 0.022){ c = cream; }
    else if (dE < 0.034){ c = navy; }
    else if (dE < 0.050){ c = red; }
    else if (dE < 0.135){
      // main border: navy with a repeating diamond/flower chain
      c = navy;
      float bd = (dE - 0.050) / 0.085;
      vec2 cf = vec2(fract(along * 16.0), bd) - 0.5;
      float dm = abs(cf.x) + abs(cf.y) * 1.0;
      float dia = 1.0 - ss(0.30, 0.36, dm);
      float dia2 = 1.0 - ss(0.13, 0.18, dm);
      c = mix(c, ochre, dia);
      c = mix(c, red, dia2);
      vec2 cg = vec2(fract(along * 16.0 + 0.5), bd) - 0.5;
      c = mix(c, teal, (1.0 - ss(0.08, 0.13, length(cg * vec2(1.0, 1.4)))) * 0.9);
    }
    else if (dE < 0.148){ c = cream; }
    else if (dE < 0.158){ c = navy; }
    else {
      // field
      vec2 p = t - 0.5;
      float dm = abs(p.x) + abs(p.y);
      c = red * (0.92 + 0.10 * vn(t, 8.0, 143.0));
      // lattice of small motifs
      vec2 lf = fract(t * 9.0) - 0.5;
      vec2 lfo = fract(t * 9.0 + 0.5) - 0.5;
      float small = 1.0 - ss(0.10, 0.16, abs(lfo.x) + abs(lfo.y));
      float cross = (1.0 - ss(0.04, 0.07, min(abs(lf.x), abs(lf.y)))) * (1.0 - ss(0.16, 0.22, length(lf)));
      c = mix(c, rust, small * 0.8);
      c = mix(c, ochre, cross * 0.5);
      // corner spandrels
      float corner = ss(0.30, 0.31, length(abs(p) - 0.5) ) ;
      float cs = 1.0 - ss(0.26, 0.275, length(abs(p) - 0.5) + 0.0);
      c = mix(c, navy, cs * 0.85);
      c = mix(c, ochre, (1.0 - ss(0.0, 0.012, abs(length(abs(p) - 0.5) - 0.275))) * 0.9);
      // medallion
      float md = dm;
      float rings = abs(fract(md * 9.0) - 0.5);
      if (md < 0.27){
        c = navy;
        c = mix(c, ochre, 1.0 - ss(0.02, 0.05, abs(md - 0.255)));
        c = mix(c, red, ss(0.30, 0.0, abs(md - 0.14) * 3.0) * 0.0 + (1.0 - ss(0.07, 0.10, md)) * 1.0);
        float ang = atan(p.y, p.x);
        float petals = 0.5 + 0.5 * cos(ang * 8.0);
        float ring2 = 1.0 - ss(0.0, 0.02, abs(length(p) - (0.12 + 0.04 * petals)));
        c = mix(c, cream, ring2 * 0.9 * step(0.07, md));
        c = mix(c, ochre, (1.0 - ss(0.0, 0.02, abs(md - 0.07))) * 0.9);
        c = mix(c, teal, (1.0 - ss(0.025, 0.04, md)));
      }
    }
    // knotted wool weave and wear
    float thread = weave(t, 64.0, 144.0);
    c *= 0.82 + 0.28 * thread;
    float fade = fbm(t, 3.0, 4, 145.0);
    c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 1.0, 0.92), 0.30 + 0.25 * fade);
    c *= 0.86 + 0.22 * fbm(t, 6.0, 3, 146.0);
    gCol = c; gH = 0.5 + 0.35 * (thread - 0.5); gGloss = 0.04; gCav = 0.75 + 0.25 * thread;` },
  { id: 'tileWhite', tile: 2, str: 1.3, ao: 0.7, code: `
    vec2 g = t * 5.0; vec2 id = floor(g); vec2 f = fract(g);
    float tid = h2(mod(id, 5.0), 71.0);
    vec2 e = min(f, 1.0 - f); float d = min(e.x, e.y);
    float grout = 1.0 - ss(0.035, 0.065, d);
    vec3 gl = mix(C(216,220,214), C(226,220,204), tid);
    gl *= 0.97 + 0.06 * fbm(t, 6.0, 3, 72.0);
    // crazing
    vec4 v = vor(t + id * 0.0, 11.0, 73.0);
    float craze = (1.0 - ss(0.0, 0.03, v.y - v.x)) * ss(0.6, 0.9, h2(floor(t * 11.0), 74.0));
    gl *= 1.0 - 0.10 * craze;
    // edge bevel light from top-left
    float lit = (e.x < e.y) ? ((f.x < 0.5) ? 1.0 : -1.0) : ((f.y > 0.5) ? 1.0 : -1.0);
    float bevel = 1.0 - ss(0.04, 0.16, d);
    gl *= 1.0 + 0.08 * lit * bevel;
    vec3 gr = C(150,146,134) * (0.82 + 0.3 * vn(t, 56.0, 75.0));
    gr *= 1.0 - 0.3 * fbm(t, 5.0, 3, 76.0) * pow(1.0 - t.y, 2.0);
    gCol = mix(gl, gr, grout);
    gH = mix(0.70 + 0.12 * ss(0.05, 0.3, d), 0.28, grout);
    gGloss = mix(0.88 - 0.25 * craze, 0.04, grout); gCav = 1.0 - 0.7 * grout;` },
  { id: 'tileSubway', tile: 2, str: 1.6, ao: 0.7, code: `
    vec2 f; float id, d, row; brickGrid(t, 3.0, 6.0, f, id, d, row);
    float grout = 1.0 - ss(0.0035, 0.0075, d);
    float bev = ss(0.0075, 0.026, d);
    vec3 gl = C(226,228,222) * (0.95 + 0.07 * id);
    gl *= 0.97 + 0.05 * fbm(t, 6.0, 3, 81.0);
    float lit = (f.y > 0.5) ? 1.0 : -1.0;
    float edgeY = min(f.y, 1.0 - f.y) / 6.0; float edgeX = min(f.x, 1.0 - f.x) / 3.0;
    float sideSel = step(edgeY, edgeX);
    float l2 = mix((f.x > 0.5) ? -0.6 : 0.6, lit, sideSel);
    gl *= 1.0 + 0.10 * l2 * (1.0 - bev);
    vec3 gr = C(96,92,84) * (0.7 + 0.5 * vn(t, 64.0, 82.0));
    float grime = fbm(t, 8.0, 3, 83.0);
    gr *= 0.8 + 0.3 * grime;
    gCol = mix(gl, gr, grout);
    gCol *= 1.0 - 0.10 * ss(0.5, 0.9, grime) * (1.0 - grout) * 0.0;
    gH = mix(0.5 + 0.3 * bev, 0.2, grout);
    gGloss = mix(0.92, 0.05, grout); gCav = 1.0 - 0.75 * grout;` },
  { id: 'tileChecker', tile: 2, str: 0.8, ao: 0.2, code: `
    vec2 g = t * 4.0; vec2 id = floor(g); vec2 f = fract(g);
    float chk = mod(id.x + id.y, 2.0);
    vec3 c = mix(C(216,208,188), C(52,48,50), chk);
    float sc = vn(t, vec2(3.0, 60.0), 86.0) * 0.5 + vn(t, vec2(60.0, 3.0), 87.0) * 0.5;
    float sc2 = ss(0.62, 0.85, fbm(t, 6.0, 3, 88.0));
    c = mix(c, mix(C(170,160,142), C(92,86,84), chk), sc2 * 0.5);
    c += (sc - 0.5) * mix(-0.07, 0.10, chk);
    c *= 0.95 + 0.10 * fbm(t, 3.0, 3, 89.0);
    vec2 e = min(f, 1.0 - f); float d = min(e.x, e.y);
    c *= 1.0 - 0.18 * (1.0 - ss(0.0, 0.015, d));
    gCol = c; gH = 0.5 + 0.03 * (sc - 0.5) - 0.2 * (1.0 - ss(0.0, 0.012, d)); gGloss = 0.42 * (1.0 - 0.6 * sc2) ; gCav = 1.0 - 0.3 * (1.0 - ss(0.0, 0.015, d));` },
  { id: 'terrazzo', tile: 4, str: 1.2, ao: 0.3, code: `
    vec3 c = C(214,204,186) * (0.93 + 0.10 * fbm(t, 4.0, 3, 150.0));
    float chipAcc = 0.0;
    { vec4 v = vor(t + (vec2(vn(t, 9.0, 151.0), vn(t, 9.0, 161.0)) - 0.5) * 0.02, 6.0, 152.0);
      float rad = 0.30 * (0.55 + 0.6 * v.w);
      float chip = (1.0 - ss(rad - 0.04, rad, v.x)) * step(0.55, v.z);
      float pick = fract(v.z * 7.13);
      vec3 cc = (pick < 0.2) ? C(118,114,110) : ((pick < 0.4) ? C(170,98,72) : ((pick < 0.6) ? C(72,86,76) : ((pick < 0.8) ? C(238,234,224) : C(52,54,60))));
      cc *= 0.85 + 0.3 * v.w; c = mix(c, cc, chip); chipAcc = max(chipAcc, chip); }
    { vec4 v = vor(t + (vec2(vn(t, 9.0, 152.0), vn(t, 9.0, 162.0)) - 0.5) * 0.02, 12.0, 162.0);
      float rad = 0.27 * (0.55 + 0.6 * v.w);
      float chip = (1.0 - ss(rad - 0.04, rad, v.x)) * step(0.5, v.z);
      float pick = fract(v.z * 7.13);
      vec3 cc = (pick < 0.2) ? C(118,114,110) : ((pick < 0.4) ? C(170,98,72) : ((pick < 0.6) ? C(72,86,76) : ((pick < 0.8) ? C(238,234,224) : C(52,54,60))));
      cc *= 0.85 + 0.3 * v.w; c = mix(c, cc, chip); chipAcc = max(chipAcc, chip); }
    { vec4 v = vor(t + (vec2(vn(t, 9.0, 153.0), vn(t, 9.0, 163.0)) - 0.5) * 0.02, 24.0, 172.0);
      float rad = 0.25 * (0.55 + 0.6 * v.w);
      float chip = (1.0 - ss(rad - 0.04, rad, v.x)) * step(0.55, v.z);
      float pick = fract(v.z * 7.13);
      vec3 cc = (pick < 0.2) ? C(118,114,110) : ((pick < 0.4) ? C(170,98,72) : ((pick < 0.6) ? C(72,86,76) : ((pick < 0.8) ? C(238,234,224) : C(52,54,60))));
      cc *= 0.85 + 0.3 * v.w; c = mix(c, cc, chip); chipAcc = max(chipAcc, chip); }
    c *= 0.97 + 0.05 * vn(t, 56.0, 155.0);
    gCol = c; gH = 0.5 + 0.02 * (fbm(t, 8.0, 2, 156.0) - 0.5); gGloss = 0.62 + 0.25 * chipAcc; gCav = 1.0;` },
  { id: 'concrete', tile: 6, str: 1.6, ao: 0.4, code: `concreteMat(t, 0.0);` },
  { id: 'concreteStained', tile: 6, str: 1.6, ao: 0.4, code: `concreteMat(t, 1.0);` },
  { id: 'asphalt', tile: 6, str: 2.0, ao: 0.6, code: `
    vec3 c = C(72,72,74) * (0.80 + 0.40 * fbm(t, 3.0, 4, 170.0));
    float stone = 0.0;
    { vec4 v = vor(t, 32.0, 171.0);
      float rad = 0.26 + 0.30 * v.w;
      float st = (1.0 - ss(rad - 0.06, rad, v.x)) * step(0.15, v.z);
      float pick = fract(v.z * 5.3);
      vec3 cc = (pick < 0.35) ? C(124,120,114) : ((pick < 0.65) ? C(96,96,100) : ((pick < 0.85) ? C(150,138,124) : C(84,80,78)));
      cc *= 0.8 + 0.4 * v.w; c = mix(c, cc, st * 0.85); stone = max(stone, st); }
    { vec4 v = vor(t, 56.0, 180.0);
      float rad = 0.26 + 0.30 * v.w;
      float st = (1.0 - ss(rad - 0.06, rad, v.x)) * step(0.15, v.z);
      float pick = fract(v.z * 5.3);
      vec3 cc = (pick < 0.35) ? C(124,120,114) : ((pick < 0.65) ? C(96,96,100) : ((pick < 0.85) ? C(150,138,124) : C(84,80,78)));
      cc *= 0.8 + 0.4 * v.w; c = mix(c, cc, st * 0.7); stone = max(stone, st); }
    c *= 1.0 - 0.22 * ss(0.55, 0.85, fbm(t, 5.0, 4, 172.0));
    float cn = fbm(t, 3.0, 4, 173.0);
    float cm = ss(0.35, 0.7, vn(t, 2.0, 174.0));
    float crack = (1.0 - ss(0.0, 0.018, abs(cn - 0.5))) * cm;
    c *= 1.0 - 0.55 * crack;
    gCol = c; gH = 0.4 + 0.3 * stone + 0.05 * (fbm(t, 12.0, 2, 175.0) - 0.5) - 0.3 * crack; gGloss = 0.04 + 0.16 * stone; gCav = 1.0 - 0.8 * crack;` },
  { id: 'roofTar', tile: 6, str: 2.0, ao: 0.4, code: `
    float m1 = fbm(t, 3.0, 5, 180.0);
    vec3 c = C(62,60,62) * (0.75 + 0.45 * m1);
    float weather = ss(0.60, 0.85, fbm(t, 4.0, 3, 181.0));
    c = mix(c, C(96,92,90), weather * 0.5);
    float stone = 0.0;
    { vec4 v = vor(t, 28.0, 182.0);
      float st = (1.0 - ss(0.22 - 0.06, 0.22, v.x)) * step(0.86, v.z);
      vec3 cc = mix(C(140,134,126), C(188,178,164), v.w);
      c = mix(c, cc * (0.8 + 0.3 * v.w), st); stone = max(stone, st); }
    { vec4 v = vor(t, 56.0, 193.0);
      float st = (1.0 - ss(0.28 - 0.06, 0.28, v.x)) * step(0.62, v.z);
      vec3 cc = mix(C(140,134,126), C(188,178,164), v.w);
      c = mix(c, cc * (0.8 + 0.3 * v.w), st); stone = max(stone, st); }
    float sx = abs(fract(t.x * 3.0 + 0.5) - 0.5) / 3.0;
    float seam = 1.0 - ss(0.0, 0.006, sx);
    c *= 1.0 - 0.3 * seam;
    float sheen = ss(0.45, 0.2, m1);
    gCol = c; gH = 0.45 + 0.25 * stone + 0.10 * (m1 - 0.5) - 0.2 * seam; gGloss = 0.10 + 0.22 * sheen * (1.0 - stone); gCav = 1.0 - 0.4 * seam;` },
  { id: 'roofTin', tile: 4, str: 5.0, ao: 0.6, code: `
    float ph = t.x * 12.0;
    float prof = 0.5 + 0.5 * sin(ph * TAU);
    float crest = pow(prof, 2.0);
    vec3 c = C(140,152,150);
    c *= 0.82 + 0.34 * prof;
    float m = fbm(t, 4.0, 5, 190.0);
    float streak = vn(t, vec2(24.0, 3.0), 191.0);
    float rust = ss(0.58, 0.78, m + 0.25 * (streak - 0.5) + 0.12 * (1.0 - prof));
    float dark = ss(0.42, 0.7, streak) * 0.5;
    c *= 1.0 - 0.18 * dark * (1.0 - rust);
    // scratches exposing bright metal on crests
    float sc = ss(0.86, 0.95, vn(t, vec2(24.0, 40.0), 192.0)) * crest;
    c = mix(c, C(190,196,196), sc * 0.6);
    vec3 rc = mix(C(150,82,44), C(110,60,40), vn(t, 40.0, 193.0));
    c = mix(c, rc * (0.85 + 0.3 * prof), rust * 0.85);
    // screws on crest rows
    vec2 sg = vec2(fract(t.x * 12.0 + 0.5) - 0.5, (fract(t.y * 4.0) - 0.5) / 12.0 * 4.0 * 0.25);
    gCol = c; gH = 0.15 + 0.7 * prof + 0.03 * (m - 0.5);
    gGloss = mix(0.62, 0.10, rust) * (0.85 + 0.3 * crest); gCav = 0.55 + 0.45 * prof;` },
  { id: 'slate', tile: 4, str: 3.0, ao: 0.8, code: `
    vec2 f; float id, d, row; brickGrid(t, 3.0, 6.0, f, id, d, row);
    float fy = f.y + (vn(t, vec2(24.0, 12.0), 200.0) - 0.5) * 0.04 * step(f.y, 0.5);
    vec3 base = mix(C(96,108,126), C(118,112,128), id);
    base = mix(base, C(112,122,112), ss(0.8, 1.0, fract(id * 7.7)) * 0.5);
    float cleft = vn(t, vec2(3.0, 36.0), 201.0);
    float m = fbm(t, 6.0, 4, 202.0);
    vec3 c = base * (0.80 + 0.36 * m) * (0.92 + 0.14 * cleft);
    c *= mix(0.82, 1.14, ss(1.0, 0.2, fy));
    float ex = min(f.x, 1.0 - f.x) / 3.0;
    float gapV = 1.0 - ss(0.0, 0.005, ex);
    c *= 1.0 - 0.55 * gapV;
    c = mix(c, C(140,148,120), ss(0.78, 0.9, vn(t, 22.0, 203.0)) * 0.30);
    float lip = 1.0 - ss(0.0, 0.05, f.y);
    c = mix(c, c * 1.18, lip * 0.5);
    gCol = c; gH = mix(0.92, 0.42, fy) - 0.3 * gapV + 0.04 * (cleft - 0.5);
    gGloss = 0.22 + 0.22 * (1.0 - m); gCav = mix(1.0, 0.45, ss(0.7, 1.0, fy)) * (1.0 - 0.5 * gapV);` },
  { id: 'metalBrushed', tile: 2, str: 0.8, ao: 0.1, code: `
    float s1 = vn(t, vec2(1.0, 90.0), 210.0), s2 = vn(t, vec2(4.0, 40.0), 211.0), s3 = vn(t, vec2(2.0, 128.0), 212.0);
    float s = 0.45 * s1 + 0.3 * s2 + 0.25 * s3;
    vec3 c = C(172,174,176) * (0.80 + 0.36 * s);
    c *= 0.94 + 0.12 * fbm(t, 2.0, 3, 213.0);
    float scr = ss(0.92, 0.98, vn(t, vec2(1.0, 160.0), 214.0)) * 0.5;
    c += scr * 0.2;
    gCol = c; gH = 0.5 + 0.05 * (s - 0.5); gGloss = 0.78 + 0.2 * s - 0.3 * scr; gCav = 1.0;` },
  { id: 'metalPainted', tile: 3, str: 2.5, ao: 0.6, code: `
    vec2 g = t * 2.0; vec2 f = fract(g);
    vec2 e = min(f, 1.0 - f); float dseam = min(e.x, e.y) * 0.5;
    float seam = 1.0 - ss(0.0, 0.006, dseam);
    vec3 paint = C(76,112,88) * (0.92 + 0.14 * fbm(t, 5.0, 3, 220.0));
    float near = 1.0 - ss(0.0, 0.05, dseam);
    float cn = fbm(t, 7.0, 4, 221.0);
    float v = cn + 0.14 * near + 0.1 * (vn(t, 30.0, 222.0) - 0.5);
    float halo = ss(0.58, 0.68, v);
    float chip = ss(0.68, 0.73, v);
    float streak = vn(t, vec2(30.0, 2.0), 223.0);
    paint *= 1.0 - 0.10 * ss(0.6, 0.85, streak);
    vec3 c = mix(paint, paint * vec3(1.15, 0.85, 0.7) + vec3(0.04, 0.0, -0.02), halo * 0.6);
    vec3 under = mix(C(150,80,42), C(92,86,82), ss(0.3, 0.8, vn(t, 20.0, 224.0)));
    c = mix(c, under * (0.8 + 0.4 * vn(t, 50.0, 225.0)), chip);
    // rivets along seams
    vec2 rv = vec2(abs(fract(t.x * 16.0) - 0.5) / 16.0, dseam);
    float riv = 1.0 - ss(0.006, 0.010, length(vec2(rv.x, dseam - 0.028)));
    c = mix(c, paint * 1.15, riv * 0.8);
    c *= 1.0 - 0.35 * seam;
    float thick = 0.6 - 0.15 * chip;
    gCol = c; gH = thick - 0.3 * seam + 0.15 * riv; gGloss = mix(0.58, 0.12, chip) * (1.0 - 0.5 * halo); gCav = 1.0 - 0.6 * seam - 0.3 * chip;` },
  { id: 'metalRust', tile: 3, str: 3.0, ao: 0.6, code: `
    float m1 = fbm(t, 4.0, 5, 230.0);
    float m2 = fbm(t, 9.0, 4, 231.0);
    vec3 c = mix(C(104,56,34), C(176,98,46), ss(0.3, 0.75, m1));
    c = mix(c, C(62,38,30), ss(0.55, 0.85, m2) * 0.6);
    c = mix(c, C(194,142,70), ss(0.72, 0.9, vn(t, 14.0, 232.0)) * 0.4);
    vec4 v = vor(t, 20.0, 233.0);
    float pit = 1.0 - ss(0.06, 0.24, v.x);
    float flake = ss(0.0, 0.10, v.y - v.x);
    c *= 0.78 + 0.32 * flake;
    c *= 1.0 - 0.4 * pit * step(0.5, v.z);
    c *= 0.92 + 0.14 * vn(t, 60.0, 234.0);
    gCol = c; gH = 0.5 + 0.3 * (m1 - 0.5) + 0.3 * (flake - 0.5) - 0.3 * pit; gGloss = 0.05 + 0.08 * (1.0 - m2); gCav = 1.0 - 0.5 * pit * step(0.5, v.z);` },
  { id: 'glass', tile: 4, str: 0.0, ao: 0.0, code: `
    float m = fbm(t, 3.0, 3, 240.0);
    vec3 c = C(150,168,178) * (0.92 + 0.10 * m);
    float wipe = vn(t, vec2(1.0, 36.0), 241.0);
    c += 0.09 * (wipe - 0.5);
    float sm = ss(0.58, 0.82, fbm(t, 5.0, 4, 242.0));
    float arc = 1.0 - ss(0.0, 0.05, abs(fract(t.y * 2.0 + gn(t, 2.0, 243.0) * 0.5) - 0.5));
    c = mix(c, C(190,200,204), sm * 0.35);
    gCol = c; gH = 0.5; gGloss = 0.95 - 0.5 * sm - 0.2 * arc * 0.0; gCav = 1.0;` },
  { id: 'letterPaper', tile: 2, str: 0.9, ao: 0.2, code: `
    vec3 c = C(236,226,198);
    float fib = paperFibre(t);
    c *= 0.92 + 0.14 * fib;
    c *= 0.95 + 0.08 * fbm(t, 3.0, 3, 250.0);
    float lines = 12.0;
    float ly = t.y * lines; float lf = fract(ly); float li = floor(ly);
    float rule = 1.0 - ss(0.0, 0.035, abs(lf - 0.22));
    c = mix(c, C(132,158,204) * (0.95 + 0.1 * fib), rule * 0.85 * step(0.03, t.x) * step(t.x, 0.98));
    float mar = 1.0 - ss(0.0, 0.004, abs(t.x - 0.13));
    c = mix(c, C(196,90,88), mar * 0.7);
    // cursive scribble: one stroke shape per letter cell, in line-spacing units (y = 0 on the rule)
    float lineOn = step(0.22, h1(li, 251.0));
    float xEnd = 0.58 + 0.38 * h1(li, 252.0);
    float cells = 16.0;
    float cx = t.x * cells; float ci = floor(cx); float xn = fract(cx) - 0.5;
    float lr = h2(vec2(ci, li), 253.0);
    float word = step(0.15, h2(vec2(floor(ci / 5.0), li), 254.0));
    float y = lf - 0.22;
    float xs = xn * 0.75;
    float d = 1.0;
    if (lr < 0.28){ d = abs(length(vec2(xs * 1.2, y - 0.13)) - 0.15); d += step(y, 0.10) * 0.3; }
    else if (lr < 0.52){ d = abs(length(vec2(xs * 1.2, y - 0.20)) - 0.15); d += step(0.20, y) * 0.3; }
    else if (lr < 0.74){ d = abs(length(vec2(xs * 2.4, (y - 0.32) * 0.55)) - 0.19); }
    else if (lr < 0.9){ d = abs(length(vec2(xs * 1.4, y - 0.15)) - 0.09); }
    else { d = abs(y - 0.10 - 0.3 * xs); d += step(0.3, abs(xs)) * 0.3; }
    float base = abs(y - 0.02 - 0.015 * sin(cx * 2.3));
    float inkMask = word * lineOn * step(0.16, t.x) * step(t.x, xEnd) * step(-0.05, y);
    float ink = max(1.0 - ss(0.03, 0.07, d), (1.0 - ss(0.018, 0.04, base)) * 0.85) * inkMask;
    vec3 inkC = C(40,58,140) * (0.85 + 0.3 * vn(t, 40.0, 255.0));
    c = mix(c, inkC, ink * 0.9);
    gCol = c; gH = 0.5 + 0.06 * (fib - 0.5) - 0.02 * ink; gGloss = 0.10 + 0.10 * ink; gCav = 1.0;` },
  { id: 'paperWhite', tile: 2, str: 0.8, ao: 0.2, code: `
    float fib = paperFibre(t);
    vec3 c = C(238,236,228) * (0.92 + 0.12 * fib) * (0.96 + 0.06 * fbm(t, 3.0, 3, 260.0));
    gCol = c; gH = 0.5 + 0.08 * (fib - 0.5); gGloss = 0.10; gCav = 1.0;` },
  { id: 'cardboard', tile: 3, str: 2.2, ao: 0.4, code: `
    float fl = t.x * 20.0;
    float ridge = 0.5 + 0.5 * sin(fl * TAU);
    float fib = paperFibre(t);
    vec3 c = C(178,136,90) * (0.82 + 0.22 * ridge);
    c *= 0.88 + 0.22 * fib;
    c *= 0.92 + 0.14 * fbm(t, 4.0, 4, 270.0);
    // dark fibre specks
    c = mix(c, C(110,80,52), ss(0.80, 0.93, vn(t, vec2(56.0, 14.0), 271.0)) * 0.5);
    // scuffed lighter patches
    c = mix(c, C(206,172,124), ss(0.64, 0.82, fbm(t, 5.0, 3, 272.0)) * 0.35);
    gCol = c; gH = 0.5 + 0.3 * (ridge - 0.5) + 0.04 * (fib - 0.5); gGloss = 0.05; gCav = 0.8 + 0.2 * ridge;` },
  { id: 'cork', tile: 2, str: 2.5, ao: 0.6, code: `
    vec4 v = vor(t, 28.0, 280.0);
    vec4 v2 = vor(t, 56.0, 281.0);
    vec3 a = mix(C(190,146,98), C(158,112,72), v.w);
    a = mix(a, C(208,168,118), step(0.7, v.z) * 0.6);
    vec3 b = mix(C(170,126,82), C(132,90,58), v2.w);
    float g2 = ss(0.5, 0.8, v2.z);
    vec3 c = mix(a, b, g2 * 0.5);
    float edge = 1.0 - ss(0.0, 0.16, v.y - v.x);
    c *= 1.0 - 0.45 * edge;
    c *= 0.88 + 0.22 * vn(t, 48.0, 282.0);
    c = mix(c, C(96,64,44), ss(0.86, 0.95, vn(t, 40.0, 283.0)) * 0.5);
    gCol = c; gH = 0.6 - 0.35 * edge + 0.1 * (v.w - 0.5); gGloss = 0.05; gCav = 1.0 - 0.7 * edge;` },
  { id: 'bookSpines', tile: 4, str: 3.0, ao: 0.8, code: `booksMat(t, 10.0, 290.0, 0);` },
  { id: 'bookSpines2', tile: 4, str: 3.0, ao: 0.8, code: `booksMat(t, 14.0, 300.0, 1);` },
  { id: 'bookCloth', tile: 2, str: 1.4, ao: 0.6, code: `
    float th = weave(t, 40.0, 310.0);
    vec3 c = C(124,46,46) * (0.72 + 0.42 * th);
    c *= 0.92 + 0.14 * fbm(t, 4.0, 3, 311.0);
    c *= 0.95 + 0.08 * vn(t, vec2(80.0, 12.0), 312.0);
    gCol = c; gH = 0.3 + 0.5 * th; gGloss = 0.08; gCav = 0.6 + 0.4 * th;` },
  { id: 'fabricLinen', tile: 3, str: 1.0, ao: 0.5, code: `
    float th = weave(t, 48.0, 320.0);
    vec2 w = vec2(gn(t, 3.0, 321.0), gn(t, 3.0, 322.0)) - 0.5;
    float fold = gn(t + w * 0.2, vec2(3.0, 2.0), 323.0) * 0.6 + gn(t, vec2(6.0, 5.0), 324.0) * 0.4;
    vec3 c = C(226,216,194) * (0.80 + 0.30 * th);
    c *= 0.90 + 0.18 * fold;
    c *= 0.95 + 0.07 * vn(t, vec2(60.0, 6.0), 325.0) * (0.5 + vn(t, vec2(6.0, 60.0), 326.0));
    gCol = c; gH = 0.3 + 0.22 * fold + 0.18 * (th - 0.5); gGloss = 0.06; gCav = 0.75 + 0.25 * fold;` },
  { id: 'fabricStripe', tile: 3, str: 1.0, ao: 0.5, code: `
    float x = t.x * 6.0; float idx = floor(x); float sp = fract(x);
    float a = step(1.0, mod(idx, 2.0));
    vec3 c = mix(C(224,212,184), C(190,84,64), a);
    float th = weave(t, 48.0, 330.0);
    c = mix(c, C(232,226,208), (1.0 - ss(0.0, 0.03, abs(sp - 0.5))) * 0.0 + (1.0 - ss(0.0, 0.05, min(sp, 1.0 - sp))) * (1.0 - a) * 0.0);
    c *= 0.80 + 0.30 * th;
    c *= 0.90 + 0.16 * fbm(t, 4.0, 4, 331.0);
    float edge = 1.0 - ss(0.0, 0.03, min(sp, 1.0 - sp));
    gCol = c * (1.0 - 0.10 * edge); gH = 0.2 + 0.5 * th + 0.1 * a; gGloss = 0.06; gCav = 0.7 + 0.3 * th;` },
  { id: 'curtain', tile: 4, str: 2.2, ao: 0.5, code: `
    float ph = t.x * 5.0 + (vn(t, vec2(2.0, 3.0), 340.0) - 0.5) * 0.35 + 0.10 * (vn(t, vec2(1.0, 2.0), 342.0) - 0.5);
    float f1 = cos(ph * TAU);
    float f2 = 0.22 * cos(ph * TAU * 2.0 + 1.3 + (vn(t, 2.0, 341.0) - 0.5) * 2.0);
    float fold = clamp(0.5 + 0.40 * f1 + 0.22 * f2, 0.0, 1.0);
    vec3 c = C(146,58,72) * (0.50 + 0.72 * fold);
    c = mix(c, C(206,120,120), pow(fold, 4.0) * 0.30);
    c *= 0.94 + 0.10 * vn(t, vec2(48.0, 8.0), 343.0);
    gCol = c; gH = fold; gGloss = 0.10 + 0.30 * pow(fold, 3.0); gCav = 0.55 + 0.45 * fold;` },
  { id: 'stone', tile: 4, str: 3.0, ao: 0.7, code: `
    vec2 f; float id, d, row; brickGrid(t, 2.0, 4.0, f, id, d, row);
    float dd = d + (vn(t, 30.0, 350.0) - 0.5) * 0.004;
    float joint = 1.0 - ss(0.005, 0.009, dd);
    float cham = ss(0.009, 0.026, dd);
    vec3 c = mix(C(198,184,160), C(176,164,142), id);
    c *= 0.86 + 0.26 * fbm(t, 5.0, 4, 351.0);
    float chisel = 0.5 + 0.5 * sin((t.x * 1.0 + t.y * 3.0) * 40.0 * TAU * 0.5 + id * 8.0);
    c *= 0.97 + 0.04 * chisel;
    vec4 v = vor(t, 32.0, 352.0);
    float pit = (1.0 - ss(0.04, 0.2, v.x)) * step(0.7, v.z);
    c *= 1.0 - 0.35 * pit;
    float streak = ss(0.55, 0.85, vn(t, vec2(16.0, 2.0), 353.0));
    c = mix(c, c * vec3(0.78, 0.76, 0.70), streak * 0.5);
    c = mix(c, C(98,90,80) * (0.8 + 0.4 * vn(t, 40.0, 354.0)), joint);
    c *= 0.92 + 0.10 * cham;
    gCol = c; gH = mix(0.5 + 0.3 * cham + 0.05 * (chisel - 0.5) - 0.2 * pit, 0.15, joint); gGloss = 0.08 * (1.0 - joint); gCav = mix(0.5, 1.0, ss(0.005, 0.02, dd)) * (1.0 - 0.3 * pit);` },
  { id: 'noise', tile: 8, str: 0.0, ao: 0.0, code: `
    float r = fbm(t, 3.0, 4, 360.0);
    float g = fbm(t, 10.0, 4, 361.0);
    float b = fbm(t, 32.0, 3, 362.0);
    float a = clamp(0.55 * vn(t, vec2(3.0, 48.0), 363.0) + 0.45 * vn(t, vec2(6.0, 16.0), 364.0), 0.0, 1.0);
    gCol = vec3(r, g, b); gGloss = a; gH = 0.5; gCav = 1.0;` },
];

const BANK_FS = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D tRand;
uniform float uRes;
uniform int uKind;
uniform vec2 uF;
uniform int uOct;
out highp vec4 oC;
vec4 R4(vec2 p, float s){
  vec2 o = vec2(floor(s * 97.0), floor(s * 151.0));
  return textureLod(tRand, (floor(p + 0.5) + o + 0.5) * (1.0 / 256.0), 0.0);
}
float fade5(float x){ return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
float vnB(vec2 t, vec2 f, float s){
  vec2 p = t * f; vec2 i = floor(p); vec2 u = p - i;
  u = vec2(fade5(u.x), fade5(u.y));
  vec2 i1 = mod(i + 1.0, f); i = mod(i, f);
  float a = R4(i, s).x, b = R4(vec2(i1.x, i.y), s).x, c = R4(vec2(i.x, i1.y), s).x, d = R4(i1, s).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbmB(vec2 t, float f, int oct, float s){
  float a = 0.5, sum = 0.0, nr = 0.0;
  for (int i = 0; i < 6; i++){ if (i >= oct) break; sum += a * vnB(t, vec2(f), s + float(i) * 7.0); nr += a; a *= 0.5; f *= 2.0; }
  return sum / nr;
}
vec4 vorB(vec2 t, float f, float s){
  vec2 p = t * f; vec2 ip = floor(p); vec2 fp = p - ip;
  float d1 = 9.0, d2 = 9.0, id = 0.0, r2 = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 w = mod(ip + g, f);
    vec4 rr = R4(w, s);
    vec2 d = g + rr.xy - fp; float dd = dot(d, d);
    if (dd < d1){ d2 = d1; d1 = dd; id = rr.z; r2 = rr.w; }
    else if (dd < d2) d2 = dd;
  }
  return vec4(sqrt(d1), sqrt(d2), id, r2);
}
void main(){
  vec2 t = gl_FragCoord.xy / uRes;
  if (uKind == 0){
    oC = vec4(vnB(t, uF, 100.0), vnB(t, uF, 113.0), vnB(t, uF, 126.0), vnB(t, uF, 139.0));
  } else if (uKind == 1){
    oC = vec4(fbmB(t, uF.x, uOct, 200.0), fbmB(t, uF.x, uOct, 233.0), fbmB(t, uF.x, uOct, 266.0), fbmB(t, uF.x, uOct, 299.0));
  } else {
    vec4 v = vorB(t, uF.x, 7.0);
    oC = vec4(v.x * 0.5, v.y * 0.5, v.z, v.w);
  }
}
`;

// Noise bank registry: every literal-frequency noise call in the material code becomes one layer of a baked
// texture array (periodic, so lookups wrap seamlessly). This keeps the material shaders tiny to compile.
interface BankLayer { kind: number; fx: number; fy: number; oct: number }
const bankLayers: BankLayer[] = [];
const bankIndex = new Map<string, number>();
function bankReg(kind: number, fx: number, fy: number, oct: number): number {
  const key = kind + ':' + fx + ':' + fy + ':' + oct;
  let i = bankIndex.get(key);
  if (i === undefined) { i = bankLayers.length; bankLayers.push({ kind, fx, fy, oct }); bankIndex.set(key, i); }
  return i;
}
function splitArgs(src: string, open: number): { args: string[]; end: number } {
  const args: string[] = []; let depth = 0; let cur = '';
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '(') { depth++; if (depth === 1) continue; }
    else if (ch === ')') { depth--; if (depth === 0) { args.push(cur.trim()); return { args, end: i + 1 }; } }
    else if (ch === ',' && depth === 1) { args.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  throw new Error('texgen: unbalanced parentheses');
}
const NUM = '(\\d+(?:\\.\\d*)?)';
const RE_F1 = new RegExp('^' + NUM + '$');
const RE_F2 = new RegExp('^vec2\\(\\s*' + NUM + '\\s*(?:,\\s*' + NUM + '\\s*)?\\)$');
function parseFreq(a: string): [number, number] {
  let m = RE_F1.exec(a); if (m) return [parseFloat(m[1]), parseFloat(m[1])];
  m = RE_F2.exec(a); if (m) return [parseFloat(m[1]), parseFloat(m[2] ?? m[1])];
  throw new Error('texgen: noise frequency must be a literal: ' + a);
}
function prep(src: string): string {
  const re = /\b(vn|gn|fbm|gfbm|vor)\s*\(/g;
  let out = ''; let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    if (m.index < last) continue;
    const open = m.index + m[0].length - 1;
    const { args, end } = splitArgs(src, open);
    const a = args.map(prep);
    let rep: string;
    if (m[1] === 'vn' || m[1] === 'gn') { const [fx, fy] = parseFreq(args[1]); rep = `nz(${a[0]}, ${bankReg(0, fx, fy, 0)}.0, ${a[2]})`; }
    else if (m[1] === 'fbm' || m[1] === 'gfbm') { const [fx] = parseFreq(args[1]); rep = `nz(${a[0]}, ${bankReg(1, fx, fx, parseInt(args[2], 10))}.0, ${a[3]})`; }
    else { const [fx] = parseFreq(args[1]); rep = `nzr(${a[0]}, ${bankReg(2, fx, fx, 0)}.0, ${a[2]})`; }
    out += src.slice(last, m.index) + rep; last = end; re.lastIndex = end;
  }
  return out + src.slice(last);
}

// ---------------------------------------------------------------------------------------------

const MAT_IDS: MatId[] = M.map((m) => m.id);
const NOISE_IDX = MAT_IDS.indexOf('noise');
const GROUPS = 8; // separate programs so compilation stays small / can run in parallel

const LIBP = prep(LIB), BRICKP = prep(BRICK_FN), PLASTERP = prep(PLASTER_FN), BOOKSP = prep(BOOKS_FN), CONCRETEP = prep(CONCRETE_FN), WOODMATP = prep(TILEMAT_FN);
const PREP_CODE = M.map((m) => prep(m.code));

function fragSource(group: number): string {
  const mine: number[] = [];
  for (let i = 0; i < M.length; i++) if (i % GROUPS === group) mine.push(i);
  const fns = mine.map((i) => `void m${i}(vec2 t){\n${PREP_CODE[i]}\n}`).join('\n');
  const sw = mine.map((i) => `if (mi == ${i}) m${i}(t);`).join('\n  else ');
  const need = (s: string) => mine.some((i) => M[i].code.includes(s));
  return [
    LIBP,
    need('brickMat') ? BRICKP : '',
    need('plasterMat') ? PLASTERP : '',
    need('booksMat') ? BOOKSP : '',
    need('concreteMat') ? CONCRETEP : '',
    need('woodGrainMat') ? WOODMATP : '',
    fns,
    `void main(){
  vec2 q = gl_FragCoord.xy - uOrigin;
  vec2 t = (q - vec2(uGut)) / uPer;
  int mi = int(uMat + 0.5);
  gCol = vec3(0.5); gGloss = 0.0; gH = 0.5; gCav = 1.0;
  ${sw}
  gCol = clamp(gCol, 0.0, 1.0);
  oA = vec4(gCol, clamp(gGloss, 0.0, 1.0));
  float hh = floor(clamp(gH, 0.0, 1.0) * 65535.0 + 0.5);
  float hi = floor(hh / 256.0); float lo = hh - hi * 256.0;
  oH = vec4(hi / 255.0, lo / 255.0, clamp(gCav, 0.0, 1.0), 1.0);
}`,
  ].join('\n');
}

const VERT = /* glsl */ `
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG2 = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D tAlb;
uniform sampler2D tH;
uniform float uCell;
uniform float uGut;
uniform float uPer;
uniform float uGrid;
uniform float uNoise;
uniform float uCount;
uniform float uStr[64];
uniform float uAO[64];
layout(location = 0) out highp vec4 oAlb;
layout(location = 1) out highp vec4 oNrm;

vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }

ivec2 gBase; ivec2 gLocal; int gPer;
float H(int dx, int dy){
  ivec2 l = gLocal + ivec2(dx, dy) - ivec2(int(uGut));
  l = ((l % gPer) + gPer) % gPer;
  vec4 s = texelFetch(tH, gBase + ivec2(int(uGut)) + l, 0);
  return (s.r * 255.0 * 256.0 + s.g * 255.0) / 65535.0;
}

void main(){
  ivec2 P = ivec2(gl_FragCoord.xy);
  int cp = int(uCell);
  ivec2 cell = P / cp;
  int idx = cell.y * int(uGrid) + cell.x;
  gBase = cell * cp; gLocal = P - gBase; gPer = int(uPer);
  vec4 alb = texelFetch(tAlb, P, 0);
  if (float(idx) >= uCount){ oAlb = vec4(0.5, 0.5, 0.5, 0.0); oNrm = vec4(0.5, 0.5, 1.0, 1.0); return; }
  bool isNoise = idx == int(uNoise);
  oAlb = vec4(isNoise ? alb.rgb : toLin(alb.rgb), alb.a);
  float str = uStr[idx] * (uPer / 224.0);
  // wide + fine Sobel
  float h00 = H(-1,-1), h10 = H(0,-1), h20 = H(1,-1), h01 = H(-1,0), h21 = H(1,0), h02 = H(-1,1), h12 = H(0,1), h22 = H(1,1);
  float dx1 = ((h20 + 2.0 * h21 + h22) - (h00 + 2.0 * h01 + h02)) * 0.125;
  float dy1 = ((h02 + 2.0 * h12 + h22) - (h00 + 2.0 * h10 + h20)) * 0.125;
  float g00 = H(-3,-3), g10 = H(0,-3), g20 = H(3,-3), g01 = H(-3,0), g21 = H(3,0), g02 = H(-3,3), g12 = H(0,3), g22 = H(3,3);
  float dx2 = ((g20 + 2.0 * g21 + g22) - (g00 + 2.0 * g01 + g02)) * 0.125 / 3.0;
  float dy2 = ((g02 + 2.0 * g12 + g22) - (g00 + 2.0 * g10 + g20)) * 0.125 / 3.0;
  float dx = mix(dx1, dx2, 0.4), dy = mix(dy1, dy2, 0.4);
  vec3 n = normalize(vec3(-dx * str * 8.0, -dy * str * 30.0, 1.0));
  if (str <= 0.0) n = vec3(0.0, 0.0, 1.0);
  // cavity: centre vs ring average
  float c0 = h10 * 0.0 + H(0, 0);
  float ring = 0.0;
  ring += H(4,0) + H(-4,0) + H(0,4) + H(0,-4);
  ring += H(3,3) + H(-3,3) + H(3,-3) + H(-3,-3);
  ring *= 0.125;
  float cav = clamp(1.0 - (ring - c0) * uAO[idx] * 6.0, 0.0, 1.0);
  cav *= texelFetch(tH, P, 0).b;
  if (str <= 0.0) cav = texelFetch(tH, P, 0).b;
  oNrm = vec4(n * 0.5 + 0.5, cav);
}
`;

export const texgenStats = { bankLayers: 0, programs: 0, halfFloat: false };

export function generateAtlas(renderer: THREE.WebGLRenderer, tier: QualityTier, seed = 1337): Atlas {
  const low = tier === 'low';
  const cellPx = low ? 128 : 256;
  const gutterPx = low ? 8 : 16;
  const period = cellPx - 2 * gutterPx;
  const grid = 8;
  const size = cellPx * grid;
  const bankRes = low ? 128 : 256;

  // save renderer state
  const prevRT = renderer.getRenderTarget();
  const prevAuto = renderer.autoClear;
  const prevClear = new THREE.Color(); renderer.getClearColor(prevClear);
  const prevAlpha = renderer.getClearAlpha();
  const prevVp = new THREE.Vector4(); renderer.getViewport(prevVp);
  const prevScissor = renderer.getScissorTest();

  const ext = renderer.extensions;
  const halfFloat = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
  if (ext.has('EXT_color_buffer_float')) ext.get('EXT_color_buffer_float');
  if (ext.has('EXT_color_buffer_half_float')) ext.get('EXT_color_buffer_half_float');
  texgenStats.halfFloat = halfFloat;

  const base = { depthBuffer: false, stencilBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, count: 2 };
  const p1 = new THREE.WebGLRenderTarget(size, size, {
    ...base, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false,
  });
  const fin = new THREE.WebGLRenderTarget(size, size, {
    ...base, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
  });
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const tx of fin.textures) tx.anisotropy = tier === 'high' ? Math.min(4, maxAniso) : 1;
  fin.textures[0].colorSpace = THREE.SRGBColorSpace;
  fin.textures[1].colorSpace = THREE.NoColorSpace;
  fin.textures[0].name = 'atlas.albedo';
  fin.textures[1].name = 'atlas.normal';

  const nLayers = bankLayers.length;
  texgenStats.bankLayers = nLayers;
  const bank = new THREE.WebGLArrayRenderTarget(bankRes, bankRes, nLayers, {
    depthBuffer: false, stencilBuffer: false, format: THREE.RGBAFormat,
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
  });
  bank.texture.wrapS = THREE.RepeatWrapping; bank.texture.wrapT = THREE.RepeatWrapping;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geo);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // 256x256 random table (hash source for lattices and per-cell ids)
  const rnd = new Uint8Array(256 * 256 * 4);
  let st = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  for (let i = 0; i < rnd.length; i++) {
    st = (st + 0x6d2b79f5) >>> 0; let z = st;
    z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    rnd[i] = ((z ^ (z >>> 14)) >>> 0) & 255;
  }
  const randTex = new THREE.DataTexture(rnd, 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType);
  randTex.wrapS = THREE.RepeatWrapping; randTex.wrapT = THREE.RepeatWrapping;
  randTex.minFilter = THREE.NearestFilter; randTex.magFilter = THREE.NearestFilter; randTex.needsUpdate = true;

  const uOrigin = { value: new THREE.Vector2() };
  const uMat = { value: 0 };
  const sharedUniforms = {
    uOrigin, uMat, tRand: { value: randTex }, tBank: { value: bank.texture },
    uGut: { value: gutterPx }, uPer: { value: period }, uSeed: { value: Math.floor(seed) % 100000 },
  };
  const mats: THREE.ShaderMaterial[] = [];
  for (let g = 0; g < GROUPS; g++) {
    mats.push(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fragSource(g), uniforms: sharedUniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    }));
  }
  const uKind = { value: 0 }, uF = { value: new THREE.Vector2() }, uOct = { value: 1 };
  const bankMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: BANK_FS,
    uniforms: { tRand: { value: randTex }, uRes: { value: bankRes }, uKind, uF, uOct },
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
  texgenStats.programs = GROUPS + 2;

  // Issue every program's compile/link up front: the driver then builds them in parallel, and the noise bank bake
  // below overlaps with it. Program keys depend on the target's colour space, so compile against the real target.
  const warm = new THREE.Scene();
  for (const mt of [...mats, bankMat]) { const m = new THREE.Mesh(geo, mt); m.frustumCulled = false; warm.add(m); }
  renderer.setRenderTarget(p1);
  renderer.compile(warm, cam);

  renderer.autoClear = false;
  renderer.setScissorTest(false);
  renderer.setClearColor(0x000000, 0);

  // pass 0: noise bank (one periodic noise field per layer)
  mesh.material = bankMat;
  for (let l = 0; l < nLayers; l++) {
    const L = bankLayers[l];
    uKind.value = L.kind; uF.value.set(L.fx, L.fy); uOct.value = L.oct;
    renderer.setRenderTarget(bank, l);
    renderer.render(scene, cam);
  }

  renderer.setRenderTarget(p1);
  renderer.clear(true, false, false);

  // pass 1: every material cell (albedo+gloss, height+cavity)
  for (let i = 0; i < M.length; i++) {
    const col = i % grid, row = Math.floor(i / grid);
    uOrigin.value.set(col * cellPx, row * cellPx);
    uMat.value = i;
    mesh.material = mats[i % GROUPS];
    p1.viewport.set(col * cellPx, row * cellPx, cellPx, cellPx);
    renderer.setRenderTarget(p1);
    renderer.render(scene, cam);
  }
  p1.viewport.set(0, 0, size, size);

  // pass 2: normals + cavity from height, into the final mipmapped targets
  const uStr = new Float32Array(64), uAO = new Float32Array(64);
  M.forEach((m, i) => { uStr[i] = m.str; uAO[i] = m.ao; });
  const mat2 = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG2,
    uniforms: {
      tAlb: { value: p1.textures[0] }, tH: { value: p1.textures[1] },
      uCell: { value: cellPx }, uGut: { value: gutterPx }, uPer: { value: period }, uGrid: { value: grid },
      uNoise: { value: NOISE_IDX }, uCount: { value: M.length }, uStr: { value: uStr }, uAO: { value: uAO },
    },
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
  mesh.material = mat2;
  renderer.setRenderTarget(fin);
  renderer.render(scene, cam); // mipmaps of both attachments are generated after this draw

  // restore
  renderer.setRenderTarget(prevRT);
  renderer.autoClear = prevAuto;
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.setViewport(prevVp);
  renderer.setScissorTest(prevScissor);

  // free scratch resources
  for (const m of mats) m.dispose();
  bankMat.dispose(); mat2.dispose(); geo.dispose(); p1.dispose(); bank.dispose(); randTex.dispose();

  const cells = {} as Record<MatId, AtlasCell>;
  const tileSize = {} as Record<MatId, number>;
  M.forEach((m, i) => {
    const col = i % grid, row = Math.floor(i / grid);
    cells[m.id] = { u: (col * cellPx + gutterPx) / size, v: (row * cellPx + gutterPx) / size, su: period / size, sv: period / size };
    tileSize[m.id] = m.tile;
  });

  return {
    albedo: fin.textures[0], normal: fin.textures[1], cells, tileSize, size, cellPx, gutterPx,
    dispose() { fin.dispose(); },
  };
}

export const ATLAS_MAT_ORDER: readonly MatId[] = MAT_IDS;
