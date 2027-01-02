// App entry. Title -> act -> postmark card -> next act. URL switches for tools and councils:
//   ?space=<id>  one space    ?auto=1  the solver flies it    ?s=<m>  start distance    ?q=low|mid|high  tier
//   ?still=<space>&cam=<n>  a fixed viewpoint    ?dart=0  hide the dart
import * as THREE from 'three';
import { makeRenderer, pickTier, fovFor, AutoRes } from './render/renderer.ts';
import { loadSpace, initTextureSupport, warmSpace, type Space } from './render/spaceLoader.ts';
import { makePost } from './render/post.ts';
import { makeAtmosphere } from './render/atmosphere.ts';
import { makeStamps } from './render/stamps.ts';
import { Dart } from './render/dart.ts';
import { Course, animAngle } from './sim/course.ts';
import { newState, step, worldPos, type Cmd, type State } from './sim/flight.ts';
import { newFrame } from './sim/rail.ts';
import { solveWide } from './sim/solve.ts';
import { T } from './sim/tuning.ts';
import { Input } from './input.ts';
import { GameAudio } from './audio/audio.ts';
import { Ui } from './ui.ts';
import { ACTS, ROUTE, type Act } from './journey.ts';
import { save, store, reduceMotion } from './save.ts';

const q = new URLSearchParams(location.search);
const tier = pickTier();
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = makeRenderer(canvas, tier);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 160);
const { composer, grade } = makePost(renderer, scene, camera, tier);
const w = window as unknown as Record<string, unknown>;
const dart = new Dart(), audio = new GameAudio(), input = new Input(canvas);
const pm = new THREE.PMREMGenerator(renderer);
const CRASH = ['Crumpled.', 'A bad crease.', 'Not that way.', 'Paper loses.', 'Dog-eared.'];
const axis = new THREE.Vector3(), stats = { calls: 0, tris: 0, textures: 0, geometries: 0, res: 1 };
const fr = newFrame(), ahead = newFrame();

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
}
const autoRes = new AutoRes(renderer, tier, resize);
addEventListener('resize', resize);
resize();
initTextureSupport(renderer);
scene.add(camera);

/** Everything that belongs to the space being flown. One space is resident at a time (phones). */
interface Stage { act: Act; space: Space; course: Course; atmo: ReturnType<typeof makeAtmosphere>; stamps: ReturnType<typeof makeStamps>; env: THREE.Texture }
let stage: Stage | null = null;

async function enter(act: Act): Promise<Stage> {
  if (stage?.act.id === act.id) return stage;
  if (stage) { stage.space.dispose(); stage.atmo.dispose(); stage.stamps.dispose(); stage.env.dispose(); stage = null; }
  const space = await loadSpace(act.id), data = space.data;
  scene.add(space.root);
  const course = new Course(data), atmo = makeAtmosphere(scene, data, tier);
  if (data.palette) grade.setPalette(data.palette.key, data.palette.complement);
  for (const [k, v] of Object.entries({ split: 0.3, contrast: 0.25, sat: 1.05, vig: 0.35, lift: 0.02, ...data.grade })) grade.set(k as 'sat', v);
  // reflections come from the room itself: one capture at the middle of the rail (session 6 review, item 5)
  course.rail.frame(course.rail.length * 0.5, fr);
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cube = new THREE.CubeCamera(0.1, 160, rt);
  cube.position.set(fr.p[0], fr.p[1] + 0.6, fr.p[2]);
  scene.environment = null;
  dart.root.removeFromParent();
  cube.update(renderer, scene);
  const env = pm.fromCubemap(rt.texture).texture;
  scene.environment = env; rt.dispose();
  const stamps = makeStamps(scene, data.stamps ?? [], save.stamps[act.id] ?? 0);
  dart.setSpace(data);
  if (q.get('dart') !== '0') dart.attachTo(camera);
  await renderer.compileAsync(scene, camera);
  return (stage = { act, space, course, atmo, stamps, env });
}

const CULL = { low: 32, mid: 60, high: 200 }[tier];
function draw(g: Stage, t: number, dt: number, taken: number) {
  g.atmo.update(t); g.stamps.update(t, dt, taken, camera);
  for (const c of g.course.data.colliders) {
    const a = c.anim, node = c.node && g.space.nodes.get(c.node);
    if (!a || !node) continue;
    const k = animAngle(a, t);
    if (a.type === 'slide') { const h = (node.userData.home ??= node.position.clone()) as THREE.Vector3; node.position.copy(h).addScaledVector(axis.fromArray(a.axis), k); }
    else node.quaternion.setFromAxisAngle(axis.fromArray(a.axis), k);
  }
  for (const d of g.space.detail) d.mesh.visible = d.box.distanceToPoint(camera.position) < CULL;
  renderer.info.reset();
  composer.render();
  const i = renderer.info;
  stats.calls = i.render.calls; stats.tris = i.render.triangles; stats.textures = i.memory.textures; stats.geometries = i.memory.geometries; stats.res = autoRes.scale;
}

async function stillMode(id: string) {
  const g = await enter({ ...ACTS[0], id }), cam = (g.space.data.cams ?? [])[Number(q.get('cam') ?? 0)];
  camera.position.fromArray(cam.pos); camera.lookAt(new THREE.Vector3().fromArray(cam.look));
  dart.light(g.space.data, -cam.pos[2], 0);
  let n = 0;
  renderer.setAnimationLoop(() => { draw(g, 1.1, 0, 0); if (++n === 10) w.__ready = { ...stats }; });
}

type Mode = 'title' | 'fly' | 'dead' | 'done' | 'paused';
async function play() {
  const one = q.get('space'), route: Act[] = one ? [ACTS.find((a) => a.id === one) ?? { ...ACTS[0], id: one }] : ROUTE;
  let idx = one ? 0 : Math.min(save.act, route.length - 1), busy = false;
  let g!: Stage, st!: State, mode: Mode = 'title', check = 0, auto: ReturnType<typeof solveWide> | null = null, autoI = 0;
  let acc = 0, last = performance.now(), modeT = 0, camY = 0, bank = 0, pitch = 0, fade = 1, clock = 0, near = 0, folds = 1, taken = 0, frames = 0;
  let flaps = 0, drop = 0; const at: [number, number, number] = [0, 0, 0]; // how far the crumpled letter can fall before something is under it
  const prev = { s: 0, x: 0, y: 0 }, cmd: Cmd = { tap: 0, hold: false, holdSide: 0 };

  const settings = () => { audio.setMuted(save.mute); input.oneButton = save.oneButton; };
  const buzz = (ms: number) => { if (save.haptics && !auto && navigator.vibrate) navigator.vibrate(ms); };
  const spawn = () => {
    st = newState(g.course, check, clock); st.stamps = taken;
    prev.s = st.s; prev.x = prev.y = 0; camY = 0; acc = 0; mode = 'fly'; fade = Math.max(fade, 0.6); near = 0; input.clear();
  };
  const ui = new Ui({
    async start(i) { audio.unlock(); audio.uiTap(); await goTo(i); begin(); },
    async next() {
      audio.unlock(); audio.uiTap();
      if (busy) return;
      if (idx >= route.length - 1) { await goTo(0); title(); return; }
      await goTo(idx + 1); begin();
    },
    pause, resume() { ui.closeSheet(); if (st && mode === 'paused') { mode = 'fly'; last = performance.now(); audio.resume(); input.clear(); } else title(); },
    restartAct() { audio.resume(); begin(); },
    changed: settings, tap() { audio.unlock(); audio.uiTap(); },
  });
  async function goTo(i: number) {
    if (busy) return;
    busy = true; idx = i;
    if (stage?.act.id !== route[i].id) { fade = 1; mode = 'title'; ui.loading('Folding…'); }
    g = await enter(route[i]);
    busy = false; ui.loading(''); audio.setZone(g.act.zone);
    st = newState(g.course); prev.s = st.s; prev.x = prev.y = 0; camY = 0; acc = 0;
  }
  function title() { mode = 'title'; fade = Math.max(fade, 0.5); st = newState(g.course); prev.s = st.s; camY = 0; ui.titleScreen(); }
  function begin() {
    const c = g.course;
    check = Number(q.get('s') ?? c.start); folds = 1; taken = 0; g.stamps.reset();
    auto = q.get('auto') ? solveWide(c, check) : null; autoI = 0;
    if (auto) clock = 0;
    fade = 1; spawn();
    ui.flying((c.data.stamps ?? []).length, c.checkpoints.slice(1).map((x) => x / c.rail.length), !save.flew);
    ui.banner(g.act); flaps = 0;
    const nx = route[idx + 1]; if (nx) setTimeout(() => warmSpace(nx.id), 3000); // network only: no parsing hitch in flight
  }
  function pause() { if (mode === 'fly' || mode === 'title') { if (mode === 'fly') { mode = 'paused'; audio.suspend(); } ui.pauseSheet(mode === 'paused'); } }
  function finish() {
    mode = 'done'; modeT = 0; audio.letterLine();
    save.stamps[g.act.id] = (save.stamps[g.act.id] ?? 0) | taken;
    save.act = Math.max(save.act, Math.min(idx + 1, route.length - 1)); save.flew = true;
    if (idx === route.length - 1) save.finished = true;
    if (!one) store();
    ui.postcard(g.act, folds, [0, 1, 2, 3, 4].filter((b) => taken & (1 << b)).length, (g.course.data.stamps ?? []).length, idx === route.length - 1);
  }
  input.onTap = () => {
    audio.unlock();
    if (mode === 'dead' && modeT > 0.3) { folds++; audio.respawn(); ui.clearCrash(); spawn(); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'fly' && !auto) pause(); else audio.suspend(); } else if (mode !== 'paused') audio.resume(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ui.loading('One moment…'); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  settings();
  ui.loading('Folding…');
  await goTo(idx);
  if (one || q.get('auto')) begin(); else title();

  function stepSim() {
    const c = g.course;
    while (acc >= T.STEP && mode === 'fly') {
      acc -= T.STEP;
      prev.s = st.s; prev.x = st.x; prev.y = st.y;
      if (auto) { cmd.tap = 0; if (auto.taps[autoI] && st.t >= auto.taps[autoI].t - 1e-6) cmd.tap = auto.taps[autoI++].tap; }
      else input.read(cmd);
      const line = c.data.line;
      cmd.steer = input.oneButton && !auto && line ? (line[Math.min(line.length - 1, Math.round(st.s + 0.9))] - st.x) * 2.6 : undefined;
      if (cmd.tap) { if (++flaps === 6) ui.learned(); dart.flap(); audio.flap(cmd.tap === 1 ? -1 : 1); buzz(8); }
      step(st, cmd, c);
      if (st.stamps !== taken) { taken = st.stamps; audio.checkpoint(); buzz(20); }
      if (st.nearMiss > near) { near = st.nearMiss; audio.nearMiss(); }
      for (const k of c.checkpoints) if (st.s > k && k > check) { check = k; audio.windowPass(); }
      if (!st.alive) { mode = 'dead'; modeT = 0; worldPos(c, st, at); at[1] -= 0.25; drop = c.clearance(at, st.t) > 0.05 ? 0.25 : 0.02; audio.crash(); buzz(60); ui.crash(CRASH[folds % CRASH.length]); dart.crumple(); }
      else if (st.done) finish();
    }
  }

  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (w.__st) (w.__st as { mode: Mode }).mode = mode;
    if (!g || stage !== g || mode === 'paused') return;
    clock += dt; modeT += dt;
    if (mode === 'fly') { acc = Math.min(acc + dt, T.STEP * 12); stepSim(); audio.scrape(st.scraping); autoRes.frame(dt); }
    const a = mode === 'fly' ? acc / T.STEP : 1, s = prev.s + (st.s - prev.s) * a, x = prev.x + (st.x - prev.x) * a, y = prev.y + (st.y - prev.y) * a;
    camY += (y - camY) * (1 - Math.exp(-dt / 0.06));
    g.course.rail.frame(s, fr); g.course.rail.frame(s + st.speed * 0.6, ahead);
    const calm = reduceMotion() ? 0 : 1, sink = mode === 'dead' ? Math.min(drop, modeT * 0.5) * calm : 0;
    const bob = mode === 'title' ? Math.sin(clock * 0.9) * 0.04 * calm : 0;
    camera.position.set(fr.p[0] + fr.r[0] * x, fr.p[1] + camY + 0.03 - sink + bob, fr.p[2] + fr.r[2] * x);
    const kb = 1 - Math.exp(-dt / 0.14);
    bank += (THREE.MathUtils.clamp(st.vx * 0.075, -0.105, 0.105) * calm - bank) * kb;
    pitch += (THREE.MathUtils.clamp(st.vy * 0.03, -0.085, 0.06) * calm * (mode === 'fly' ? 1 : 0) - pitch) * kb;
    camera.rotation.set(ahead.slope * 0.5 + pitch, ahead.yaw, -bank - sink * 1.2, 'YXZ');
    dart.frame(camera.fov);
    dart.light(g.space.data, s, dt);
    dart.pose(st.vx * 0.32, mode === 'fly' ? st.vy * 0.1 - pitch : 0, mode === 'fly' ? 1 : 0.2, dt, mode === 'dead');
    fade = Math.max(0, fade - dt * 3);
    grade.set('fade', mode === 'done' ? Math.min(0.55, modeT * 0.8) : fade);
    audio.update({ speed: mode === 'fly' ? st.speed : 0, vy: st.vy * 3, held: cmd.hold, indoor: (g.space.data.outside ?? []).some(([a, b]) => st.s > a && st.s < b) ? 0 : 1, danger: 0, dt });
    draw(g, mode === 'fly' ? st.t : clock, dt, taken);
    ui.progress(st.s / g.course.rail.length, taken);
    if (++frames === 10) w.__ready = { ...stats };
    w.__st = { s: st.s, x: st.x, y: st.y, mode, hit: st.hitName, near, ...stats };
  });
}
const still = q.get('still');
(still ? stillMode(still) : play()).catch((e) => { console.error(e); w.__error = String(e); });
