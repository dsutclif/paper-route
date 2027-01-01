// App entry (first-person restart). R2: look-test still mode.
// URL: ?still=<space>&cam=<n>&q=low|mid|high[&dart=0]  -> loads one baked space, puts the camera at a named viewpoint
// from the space JSON, renders through the shipped post stack. window.__ready is set when the frame is stable.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeRenderer, pickTier, fovFor } from './render/renderer.ts';
import { loadSpace, initTextureSupport } from './render/spaceLoader.ts';
import { makePost } from './render/post.ts';
import { makeAtmosphere } from './render/atmosphere.ts';
import { Dart } from './render/dart.ts';

const q = new URLSearchParams(location.search);
const tier = pickTier();
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = makeRenderer(canvas, tier);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 80);
const { composer, grade } = makePost(renderer, scene, camera, tier);
document.getElementById('card')?.remove();
const w = window as unknown as Record<string, unknown>;

function resize() {
  const wd = innerWidth, ht = innerHeight;
  renderer.setSize(wd, ht, false);
  composer.setSize(wd, ht);
  camera.aspect = wd / ht;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

async function main() {
  const id = q.get('still') ?? 'library';
  initTextureSupport(renderer);
  const space = await loadSpace(id);
  scene.add(space.root);
  const atmo = makeAtmosphere(scene, space.data, tier);
  if (space.data.palette) grade.setPalette(space.data.palette.key, space.data.palette.complement);
  // specular environment: dim neutral room env so varnish and brass catch light
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;
  const cams = space.data.cams ?? [];
  const cam = cams[Number(q.get('cam') ?? 0)] ?? { pos: [0, 1.3, 0], look: [0, 1.3, -10] };
  camera.position.fromArray(cam.pos);
  camera.lookAt(new THREE.Vector3().fromArray(cam.look));
  if (q.get('dart') !== '0') {
    const dart = new Dart();
    dart.attachTo(camera);
    scene.add(camera);
    dart.setTint(space.data.palette?.key ?? '#ffd0a0', space.data.fog?.color ?? '#333333', 0.72);
  }
  await renderer.compileAsync(scene, camera);
  let frames = 0;
  const t0 = performance.now();
  renderer.setAnimationLoop(() => {
    atmo.update((performance.now() - t0) / 1000);
    composer.render();
    if (++frames === 20) {
      const info = renderer.info;
      w.__ready = { calls: info.render.calls, tris: info.render.triangles, textures: info.memory.textures, geometries: info.memory.geometries };
    }
  });
}
main().catch((e) => { console.error(e); w.__error = String(e); });
