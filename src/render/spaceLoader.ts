// Loads one baked space: GLB (meshopt) + lightmap + JSON. Lightmapped meshes keep their PBR material and get
// the baked irradiance on UV channel 1; meshes named vl_* carry baked colour in COLOR_0 (unlit);
// emissive meshes (bulbs, sky card) are boosted above 1 so bloom picks only them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { spineTexture } from './bookSpines.ts';

export interface SpaceCam { name: string; pos: number[]; look: number[] }
export interface SpaceData {
  id: string; rail: number[][]; colliders: { name: string; kind: string; pos: number[]; quat: number[]; size: number[] }[];
  lightmap?: string; lightmapScale?: number; keyDir?: number[]; fog?: { color: string; density: number };
  palette?: { key: string; complement: string }; cams?: SpaceCam[];
}
export interface Space { data: SpaceData; root: THREE.Group; dispose(): void }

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
  const scale = data.lightmapScale ?? 1;
  const owned = new Set<THREE.Material | THREE.Texture | THREE.BufferGeometry>();
  if (lm) owned.add(lm);
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.name + ' ' + (m.parent?.name ?? ''));
    owned.add(m.geometry);
    const src = m.material as THREE.MeshStandardMaterial;
    if (name.includes('vl_')) {
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
      if (m.geometry.getAttribute('uv')) { mat.map = spineTexture(); mat.color.setScalar(scale / 0.72); } else mat.color.setScalar(scale);
      m.material = mat; owned.add(mat); owned.add(src);
      return;
    }
    for (const t of [src.map, src.normalMap, src.roughnessMap, src.metalnessMap, src.emissiveMap]) if (t) { t.anisotropy = anisotropy; owned.add(t); }
    owned.add(src);
    if (src.emissive && src.emissive.getHex() !== 0) {
      src.emissiveIntensity = 4; src.toneMapped = true;
      return;
    }
    if (lm && m.geometry.getAttribute('uv1')) {
      src.lightMap = lm;
      src.lightMapIntensity = scale * Math.PI;
      src.envMapIntensity = 0.35;
      // the bake already holds all diffuse light: keep the env for specular only, else it lifts every baked
      // surface evenly (shelves came out brighter than the vertex-lit books beside them)
      src.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>',
          THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', ''));
      };
      src.customProgramCacheKey = () => 'lm-no-ibl-diffuse';
    }
  });
  return {
    data, root: gltf.scene,
    dispose() { for (const x of owned) (x as { dispose(): void }).dispose(); gltf.scene.removeFromParent(); },
  };
}
