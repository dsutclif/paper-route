// App entry (docs/ARCHITECTURE.md > App): rAF -> fixed 120 Hz sim (max 8 catch-up) -> interpolated render.
// Input: tap/press the right or left half = flap that way, hold = glide; keyboard arrows/AD/space. 100 ms buffer.
// Debug URL params: x, y, f (start pose), pause=1 (freeze sim), t (sim time for animated props), tier, noui=1.
import * as THREE from 'three';
import { generateAtlas } from './render/texgen.ts';
import { makeStageUniforms } from './render/stageMaterial.ts';
import { Stage } from './render/stage.ts';
import { PlaneMesh } from './render/planeMesh.ts';
import { CameraRig } from './render/camera.ts';
import { PaletteMixer } from './render/palette.ts';
import { Sky } from './render/sky.ts';
import { buildTestChunk } from './world/chunks/test.ts';
import { newPlane, copyPlane, step, EV, type Cmd, type PlaneState } from './sim/plane.ts';
import { T } from './sim/tuning.ts';
import type { Space, Checkpoint } from './sim/level.ts';
import { GameAudio } from './audio/audio.ts';
import type { QualityTier } from './types.ts';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? parseFloat(q.get(k)!) : d);
const tier = (q.get('tier') ?? 'high') as QualityTier;

// ---- renderer -----------------------------------------------------------------------------------
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('shot') });
const DPR_CAP = tier === 'low' ? 1 : tier === 'mid' ? 1.5 : 2;
renderer.setPixelRatio(Math.min(devicePixelRatio, DPR_CAP));
renderer.autoClear = true;

const t0 = performance.now();
const atlas = generateAtlas(renderer, tier);
const genMs = performance.now() - t0;
const u = makeStageUniforms(atlas);

// ---- world ----------------------------------------------------------------------------------------
const { level, ao } = buildTestChunk();
const stage = new Stage(level, ao, atlas, u);
const planeMesh = new PlaneMesh(atlas, u);
const sky = new Sky();
const scene = new THREE.Scene();
scene.add(sky.mesh, stage.group, planeMesh.root);
const rig = new CameraRig();
const pal = new PaletteMixer();
const audio = new GameAudio();

// ---- sim state ------------------------------------------------------------------------------------
let cp: { sx: number; sy: number; facing: 1 | -1 } = { sx: num('x', level.start.x), sy: num('y', level.start.y), facing: (num('f', level.start.facing) < 0 ? -1 : 1) };
const cur: PlaneState = newPlane(cp.sx, cp.sy, cp.facing);
const prev: PlaneState = newPlane(cp.sx, cp.sy, cp.facing);
const cmd: Cmd = { flap: 0, held: false };
let paused = q.get('pause') === '1';
let started = paused || q.has('noui');
if (q.has('t')) cur.t = prev.t = num('t', 0);

function spaceAt(x: number, y: number): Space | undefined {
  let best: Space | undefined;
  for (const s of level.spaces) if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) { if (!best || (s.indoor && !best.indoor)) best = s; }
  return best;
}
function checkpointAt(x: number, y: number): Checkpoint | undefined {
  for (const c of level.checkpoints) if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) return c;
  return undefined;
}
function respawn() {
  const s = newPlane(cp.sx, cp.sy, cp.facing); s.t = cur.t; copyPlane(cur, s); copyPlane(prev, s);
  rig.snap(cur.x, cur.y, cur.facing, spaceAt(cur.x, cur.y)?.view ?? 14, aspect());
  audio.respawn();
}

// ---- input ----------------------------------------------------------------------------------------
let pendFlap: 0 | 1 | -1 | 2 = 0; let pendAt = 0; let pointers = 0; const keys = new Set<string>();
function press(dir: 1 | -1 | 2) {
  audio.unlock();
  if (!started) { started = true; hideCard(); }
  if (!cur.alive) { if (cur.deathT > 0.45) respawn(); return; }
  pendFlap = dir; pendAt = performance.now();
}
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); pointers++; canvas.setPointerCapture(e.pointerId); press(e.clientX < innerWidth / 2 ? -1 : 1); });
const up = (e: PointerEvent) => { pointers = Math.max(0, pointers - 1); try { canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const KEYDIR: Record<string, 1 | -1 | 2> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, Space: 2, ArrowUp: 2, KeyW: 2 };
addEventListener('keydown', (e) => { const d = KEYDIR[e.code]; if (d === undefined) return; e.preventDefault(); if (!e.repeat) press(d); keys.add(e.code); });
addEventListener('keyup', (e) => { keys.delete(e.code); });
addEventListener('blur', () => { keys.clear(); pointers = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else { audio.resume(); last = performance.now(); } });

// ---- UI card (M4 replaces this) -------------------------------------------------------------------
const card = document.getElementById('card')!;
function hideCard() { card.classList.add('gone'); }
if (started) hideCard();

// ---- loop -----------------------------------------------------------------------------------------
const aspect = () => innerWidth / innerHeight;
function resize() { renderer.setSize(innerWidth, innerHeight, false); sky.u.uAspect.value = aspect(); }
addEventListener('resize', resize); resize();
rig.snap(cur.x, cur.y, cur.facing, spaceAt(cur.x, cur.y)?.view ?? 14, aspect());

let last = performance.now(); let acc = 0; let lastWindowT = -9; let frames = 0; let zone = '';
const stats = { genMs, frameMs: 0, steps: 0, draws: 0, tris: 0 };

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = Math.max(last, now); frames++;
  if (started && !paused) {
    acc += dt; let n = 0;
    while (acc >= T.STEP && n < 8) {
      copyPlane(prev, cur);
      cmd.flap = pendFlap !== 0 && now - pendAt <= T.INPUT_BUFFER * 1000 + 50 ? pendFlap : 0; pendFlap = 0;
      cmd.held = pointers > 0 || keys.size > 0;
      cur.events = 0;
      step(cur, cmd, level);
      const ev = cur.events;
      if (ev & EV.FLAP) { if (ev & EV.TURN) audio.turn(); else audio.flap(cur.facing); }
      if (ev & EV.CRASH) { rig.shake(); audio.crash(); }
      if (ev & EV.SCRAPE_START) audio.scrape(true);
      if (!cur.scraping && prev.scraping) audio.scrape(false);
      if (ev & EV.NEAR_MISS && !(prev.events & EV.NEAR_MISS)) audio.nearMiss();
      if (ev & EV.WINDOW && cur.t - lastWindowT > 1.0) { lastWindowT = cur.t; audio.windowPass(); }
      if (ev & EV.CHECKPOINT) { const c = checkpointAt(cur.x, cur.y); if (c && (c.sx !== cp.sx || c.sy !== cp.sy)) { cp = { sx: c.sx, sy: c.sy, facing: c.facing }; audio.checkpoint(); } }
      if (ev & EV.FINISH) { cp = { sx: level.start.x, sy: level.start.y, facing: level.start.facing }; respawn(); }
      if (!cur.alive && cur.deathT > 2.0) respawn();
      acc -= T.STEP; n++;
    }
    if (n === 8) acc = 0;
    stats.steps = n;
  }
  const a = started && !paused ? acc / T.STEP : 1;
  const ix = prev.x + (cur.x - prev.x) * a, iy = prev.y + (cur.y - prev.y) * a;
  const sp = spaceAt(ix, iy);
  if (sp && sp.zone !== zone) { zone = sp.zone; audio.setZone(sp.zone); }
  rig.update(dt, ix, iy, cur.vy, cur.facing, sp?.view ?? 14, aspect());
  planeMesh.update(ix, iy, cur, dt);
  const simT = prev.t + (cur.t - prev.t) * a;
  stage.update(simT, rig.x, rig.y);
  u.uTime.value = simT;
  pal.apply(level.spaces, rig.x, rig.y, u);
  sky.u.uTop.value.copy(pal.skyTop); sky.u.uMid.value.copy(pal.skyMid); sky.u.uBot.value.copy(pal.skyBot); sky.u.uSun.value.copy(pal.sun);
  sky.u.uSunPos.value.copy(pal.sunPos); sky.u.uExposure.value = pal.exposure;
  audio.update({ speed: Math.hypot(cur.vx, cur.vy), vy: cur.vy, held: cmd.held, indoor: sp?.indoor ? 1 : 0, danger: cur.events & EV.NEAR_MISS ? 1 : 0, dt });
  renderer.render(scene, rig.cam);
  stats.frameMs = stats.frameMs * 0.95 + dt * 1000 * 0.05;
  stats.draws = renderer.info.render.calls; stats.tris = renderer.info.render.triangles;
  if (frames === 3) (window as unknown as Record<string, unknown>).__ready = true;
}
requestAnimationFrame(frame);

// ---- debug hooks (used by tools/shot.mjs) ---------------------------------------------------------
Object.assign(window as unknown as Record<string, unknown>, {
  __game: {
    cur, level, stats, rig, planeMesh,
    setPaused: (p: boolean) => { paused = p; },
    teleport: (x: number, y: number, f: 1 | -1 = 1, t?: number) => {
      const s = newPlane(x, y, f); s.t = t ?? cur.t; copyPlane(cur, s); copyPlane(prev, s);
      rig.snap(x, y, f, spaceAt(x, y)?.view ?? 14, aspect());
    },
    start: () => { started = true; hideCard(); },
  },
});
console.log(`atlas ${genMs.toFixed(0)} ms · tris ${stage.tris} · renderer ${(() => { const gl = renderer.getContext(); const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; })()}`);
