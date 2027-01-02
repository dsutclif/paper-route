// Loads one baked space: GLB (meshopt) + lightmap + JSON. Lightmapped meshes keep their PBR material and get
// the baked irradiance on UV channel 1; meshes named vl_* carry baked colour in COLOR_0 (unlit);
// emissive meshes (bulbs, sky card) are boosted above 1 so bloom picks only them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { spineTexture } from './bookSpines.ts';
import { skyTexture } from './sky.ts';
import { makeDome, type DomeData } from './dome.ts';
import type { CourseData } from '../sim/course.ts';

export interface SpaceCam { name: string; pos: number[]; look: number[] }
export interface Shaft { c: number[]; dir: number[]; span: number[]; stack: number[]; len: number; n: number; k: number }
export interface SpaceData extends CourseData {
  id: string; zone?: string; probes?: number[][]; probeStep?: number; shafts?: Shaft[]; sky?: string;
  lightmap?: string; lightmapScale?: number; keyDir?: number[]; fog?: { color: string; density: number };
  palette?: { key: string; complement: string }; cams?: SpaceCam[];
  grade?: Partial<Record<'split' | 'contrast' | 'sat' | 'vig' | 'lift', number>>;
  dome?: DomeData; outside?: number[][];  // rail ranges [s0, s1] in open air
}
export interface Space { data: SpaceData; root: THREE.Group; nodes: Map<string, THREE.Object3D>; detail: { mesh: THREE.Mesh; box: THREE.Box3 }[]; dispose(): void }

/** Pull a space's files into the HTTP cache ahead of time; nothing is parsed, so flight never hitches. */
export function warmSpace(id: string, base = './spaces/') { for (const f of [`${id}.json`, `${id}.glb`, `${id}_lm.ktx2`]) void fetch(base + f).then((r) => r.arrayBuffer()).catch(() => {}); }

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
let ktx2: KTX2Loader | null = null;

/** KTX2 (Basis) textures need the renderer to pick a transcode target (ASTC/ETC2/BC7): call once before loadSpace. */
export function initTextureSupport(renderer: THREE.WebGLRenderer) {
  if (ktx2) return;
  ktx2 = new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer);
  loader.setKTX2Loader(ktx2);
}

export async function loadSpace(id: string, base = './spaces/', anisotropy = 8): Promise<Space> {
  const data: SpaceData = await (await fetch(`${base}${id}.json`)).json();
  const [gltf, lm] = await Promise.all([
    loader.loadAsync(`${base}${id}.glb`),
    !data.lightmap ? Promise.resolve(null)
      : data.lightmap.endsWith('.ktx2') ? ktx2!.loadAsync(base + data.lightmap) : texLoader.loadAsync(base + data.lightmap),
  ]);
  if (lm) { if (!(lm as THREE.CompressedTexture).isCompressedTexture) lm.flipY = false; lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace; lm.anisotropy = 4; }
  const dome = data.dome ? await makeDome(data.dome) : null;
  const scale = data.lightmapScale ?? 1;
  // keyDir is the direction the key light travels; the relief patch wants the direction it comes from
  const keyFrom = new THREE.Vector3(...((data.keyDir ?? [0, -1, 0]) as [number, number, number])).normalize().negate();
  const owned = new Set<THREE.Material | THREE.Texture | THREE.BufferGeometry>();
  if (lm) owned.add(lm);
  const waxed = new Set<THREE.Material>();
  const nodes = new Map<string, THREE.Object3D>(), detail: Space['detail'] = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (o.name.startsWith('anim_') && !nodes.has(o.name)) nodes.set(o.name, o);
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.name + ' ' + (m.parent?.name ?? ''));
    owned.add(m.geometry);
    const src = m.material as THREE.MeshStandardMaterial;
    if (name.includes('sky_')) { // painted evening city, world-planar so the two cards share one panorama
      const sky = new THREE.MeshBasicMaterial({ map: skyTexture(data.sky ?? 'evening'), fog: false });
      sky.color.setScalar(1.5);
      planarUV(m.geometry);
      m.material = sky; owned.add(sky); owned.add(src);
      return;
    }
    if (name.includes('vl_')) {
      m.geometry.computeBoundingBox();
      detail.push({ mesh: m, box: m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld) });
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
      if (m.geometry.getAttribute('uv')) { mat.map = spineTexture(); mat.color.setScalar(scale / 0.72); } else mat.color.setScalar(scale);
      m.material = mat; owned.add(mat); owned.add(src);
      return;
    }
    for (const t of [src.map, src.normalMap, src.roughnessMap, src.metalnessMap, src.emissiveMap]) if (t) { t.anisotropy = anisotropy; owned.add(t); }
    owned.add(src);
    if (src.emissive && src.emissive.getHex() !== 0) {
      src.emissiveIntensity = Math.min(src.emissiveIntensity, 6);
      // a glowing globe is a shaded ball, not a white disc: dim it toward the limb
      src.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float limb = clamp( dot( normalize( vNormal ), normalize( vViewPosition ) ), 0.0, 1.0 );\n totalEmissiveRadiance *= mix( 0.16, 0.62, limb * limb );'); };
      src.customProgramCacheKey = () => 'limb';
      return;
    }
    if (lm && m.geometry.getAttribute('uv1')) {
      src.lightMap = lm;
      src.lightMapIntensity = scale * Math.PI;
      src.envMapIntensity = 1;
      if (src.name.startsWith('wax_') && !waxed.has(src)) { waxed.add(src); src.roughness *= 0.3; } // waxed wood: long soft window reflections
      // the bake already holds all diffuse light: keep the env for specular only, else it lifts every baked
      // surface evenly (shelves came out brighter than the vertex-lit books beside them)
      // Directional normal-map fix (tech-artist change 3): a lightmap has no direction, so normal maps went flat.
      // Scale the baked light by how the perturbed normal faces the space's key light relative to the flat
      // surface normal: flat areas are unchanged, grain/plaster relief returns. Blended 50 %, clamped.
      const hasRelief = !!src.normalMap;
      src.onBeforeCompile = (sh) => {
        let maps = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '');
        if (hasRelief) {
          sh.uniforms.keyFrom = { value: keyFrom };
          sh.fragmentShader = 'uniform vec3 keyFrom;\n' + sh.fragmentShader;
          maps = maps.replace('irradiance += lightMapIrradiance;', `
            vec3 kd = normalize( ( viewMatrix * vec4( keyFrom, 0.0 ) ).xyz );
            float relief = ( dot( normal, kd ) * 0.5 + 0.5 ) / max( dot( nonPerturbedNormal, kd ) * 0.5 + 0.5, 0.15 );
            irradiance += lightMapIrradiance * clamp( mix( 1.0, relief, 0.5 ), 0.6, 1.5 );`);
        }
        // the env is one capture of this room: reflections in spots the bake left dark would glow, so mask them
        maps += '\n#if defined( USE_LIGHTMAP ) && defined( RE_IndirectSpecular )\n radiance *= clamp( dot( lightMapIrradiance, vec3( 0.333 ) ) * 1.1 + 0.06, 0.0, 1.0 );\n#endif\n';
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', maps);
      };
      src.customProgramCacheKey = () => (hasRelief ? 'lm-relief' : 'lm-no-ibl-diffuse');
    }
  });
  if (dome) { gltf.scene.add(dome); owned.add(dome.geometry); owned.add(dome.material as THREE.Material); owned.add((dome.material as THREE.MeshBasicMaterial).map!); }
  return {
    data, root: gltf.scene, nodes, detail,
    dispose() { for (const x of owned) (x as { dispose(): void }).dispose(); gltf.scene.removeFromParent(); },
  };
}

function planarUV(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const b = g.boundingBox!, p = g.getAttribute('position'), sz = b.getSize(new THREE.Vector3());
  const ax = sz.x > sz.z ? 'x' : 'z', uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const a = ax === 'x' ? p.getX(i) : p.getZ(i);
    uv[i * 2] = (a - b.min[ax]) / sz[ax]; uv[i * 2 + 1] = (p.getY(i) - b.min.y) / sz.y;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
