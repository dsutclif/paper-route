// App entry. Normal: fly the space. URL switches for tools and councils:
//   ?still=<space>&cam=<n>  a fixed viewpoint     ?auto=1  the solver flies it     ?s=<m>  start distance
//   ?q=low|mid|high  tier                          ?dart=0  hide the dart
import * as THREE from 'three';
import { makeRenderer, pickTier, fovFor } from './render/renderer.ts';
import { loadSpace, initTextureSupport } from './render/spaceLoader.ts';
import { makePost } from './render/post.ts';
import { makeAtmosphere } from './render/atmosphere.ts';
import { Dart } from './render/dart.ts';
import { Course, animAngle } from './sim/course.ts';
import { newState, step, type Cmd, type State } from './sim/flight.ts';
import { newFrame } from './sim/rail.ts';
import { solve } from './sim/solve.ts';
import { T } from './sim/tuning.ts';
import { Input } from './input.ts';
import { GameAudio } from './audio/audio.ts';
import type { ZoneId } from './types.ts';

const q = new URLSearchParams(location.search);
const tier = pickTier();
const canvas = document.getElementById('c') as HTMLCanvasElement;
const card = document.getElementById('card')!;
const renderer = makeRenderer(canvas, tier);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 120);
const { composer, grade } = makePost(renderer, scene, camera, tier);
const w = window as unknown as Record<string, unknown>;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

async function main() {
  const still = q.get('still');
  const id = still ?? q.get('space') ?? 'library';
  initTextureSupport(renderer);
  const space = await loadSpace(id), data = space.data;
  scene.add(space.root);
  const atmo = makeAtmosphere(scene, data, tier);
  if (data.palette) grade.setPalette(data.palette.key, data.palette.complement);
  const course = new Course(data), fr = newFrame(), ahead = newFrame();

  // reflections come from the room itself: one capture at the middle of the rail (session 6 review, item 5)
  course.rail.frame(course.rail.length * 0.5, fr);
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cube = new THREE.CubeCamera(0.1, 100, cubeRT);
  cube.position.set(fr.p[0], fr.p[1] + 0.6, fr.p[2]);
  cube.update(renderer, scene);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromCubemap(cubeRT.texture).texture;
  cubeRT.dispose(); pm.dispose();

  const dart = new Dart();
  dart.setSpace(data);
  scene.add(camera);
  if (q.get('dart') !== '0') dart.attachTo(camera);

  const swing = (t: number) => {
    for (const b of course.data.colliders) {
      const a = b.anim, node = b.node && space.nodes.get(b.node);
      if (a && node) node.quaternion.setFromAxisAngle(axis.fromArray(a.axis), animAngle(a, t));
    }
  };
  const axis = new THREE.Vector3(), stats = { calls: 0, tris: 0, textures: 0, geometries: 0 };
  const draw = (t: number) => {
    atmo.update(t); swing(t);
    renderer.info.reset();
    composer.render();
    const i = renderer.info;
    stats.calls = i.render.calls; stats.tris = i.render.triangles; stats.textures = i.memory.textures; stats.geometries = i.memory.geometries;
  };
  let frames = 0;

  if (still) {
    card.remove();
    const cam = (data.cams ?? [])[Number(q.get('cam') ?? 0)];
    camera.position.fromArray(cam.pos); camera.lookAt(new THREE.Vector3().fromArray(cam.look));
    dart.light(data, -cam.pos[2], 0);
    await renderer.compileAsync(scene, camera);
    renderer.setAnimationLoop(() => { draw(1.1); if (++frames === 10) w.__ready = { ...stats }; });
    return;
  }

  const audio = new GameAudio(), input = new Input(canvas);
  audio.setZone((data.zone ?? 'library') as ZoneId);
  const cmd: Cmd = { tap: 0, hold: false, holdSide: 0 };
  let check = Number(q.get('s') ?? course.start), st: State = newState(course, check), mode: 'ready' | 'fly' | 'dead' | 'done' = 'ready';
  let acc = 0, last = performance.now(), deadT = 0, camY = 0, bank = 0, pitch = 0, fade = 1, clock = 0, near = 0, tries = 1;
  const prev = { s: st.s, x: 0, y: 0 };
  const auto = q.get('auto') ? solve(course, T.RADIUS + 0.07, check, 0, 300) : null;
  let autoI = 0;
  const say = (big: string, small: string) => { card.innerHTML = ''; card.append(big); const e = document.createElement('small'); e.textContent = small; card.append(e); card.classList.remove('gone'); };
  const respawn = () => {
    st = newState(course, check, clock); prev.s = st.s; prev.x = prev.y = 0; camY = 0; mode = 'fly'; fade = 0.85; near = 0;
    card.classList.add('gone');
  };
  input.onTap = () => {
    audio.unlock();
    if (mode === 'ready') respawn();
    else if (mode === 'dead' && deadT > 0.35) { tries++; audio.respawn(); respawn(); }
    else if (mode === 'done' && deadT > 1) { check = course.start; respawn(); }
  };
  await renderer.compileAsync(scene, camera);
  if (auto) { clock = 0; respawn(); }

  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now; clock += dt;
    if (mode === 'fly') {
      acc = Math.min(acc + dt, T.STEP * 12);
      while (acc >= T.STEP) {
        acc -= T.STEP;
        prev.s = st.s; prev.x = st.x; prev.y = st.y;
        if (auto) { cmd.tap = 0; if (auto.taps[autoI] && st.t >= auto.taps[autoI].t - 1e-6) cmd.tap = auto.taps[autoI++].tap; }
        else input.read(cmd);
        if (cmd.tap) { dart.flap(); audio.flap(cmd.tap === 1 ? -1 : 1); if (navigator.vibrate && !auto) navigator.vibrate(8); }
        const stampsBefore = st.stamps;
        step(st, cmd, course);
        if (st.stamps !== stampsBefore) audio.checkpoint();
        if (st.nearMiss > near) { near = st.nearMiss; audio.nearMiss(); }
        for (const c of course.checkpoints) if (st.s > c && c > check) { check = c; audio.windowPass(); }
        if (!st.alive) { mode = 'dead'; deadT = 0; audio.crash(); if (navigator.vibrate) navigator.vibrate(60); say('Crumpled.', 'Tap to fold it again'); break; }
        if (st.done) { mode = 'done'; deadT = 0; audio.letterLine(); say('Out of the window.', `${tries} ${tries === 1 ? 'fold' : 'folds'} · ${near} near misses`); break; }
      }
      audio.scrape(st.scraping);
    } else deadT += dt;

    const a = mode === 'fly' ? acc / T.STEP : 1, s = prev.s + (st.s - prev.s) * a, x = prev.x + (st.x - prev.x) * a, y = prev.y + (st.y - prev.y) * a;
    camY += (y - camY) * (1 - Math.exp(-dt / 0.06));
    course.rail.frame(s, fr); course.rail.frame(s + st.speed * 0.6, ahead);
    const sink = mode === 'dead' ? Math.min(0.25, deadT * 0.5) : 0;
    camera.position.set(fr.p[0] + fr.r[0] * x, fr.p[1] + camY + 0.03 - sink, fr.p[2] + fr.r[2] * x);
    const kb = 1 - Math.exp(-dt / 0.14), m = reduce ? 0 : 1;
    bank += (THREE.MathUtils.clamp(st.vx * 0.075, -0.105, 0.105) * m - bank) * kb;
    pitch += (THREE.MathUtils.clamp(st.vy * 0.03, -0.085, 0.06) * m - pitch) * kb;
    camera.rotation.set(ahead.slope * 0.5 + pitch, ahead.yaw, -bank - (mode === 'dead' ? sink * 1.2 : 0), 'YXZ');
    dart.light(data, s, dt);
    dart.pose(st.vx * 0.32, st.vy * 0.1 - pitch, mode === 'fly' ? 1 : 0, dt);
    fade = Math.max(0, fade - dt * 3.2);
    grade.set('fade', mode === 'done' ? Math.min(0.9, deadT * 0.8) : fade);
    audio.update({ speed: mode === 'fly' ? st.speed : 0, vy: st.vy * 3, held: cmd.hold, indoor: 1, danger: 0, dt });
    draw(mode === 'fly' ? st.t : clock);
    if (++frames === 10) w.__ready = { ...stats };
    w.__st = { s: st.s, x: st.x, y: st.y, mode, hit: st.hitName, near, ...stats };
  });
}
main().catch((e) => { console.error(e); w.__error = String(e); });
