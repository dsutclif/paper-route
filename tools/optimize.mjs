// Optimize built spaces: assets/build/<id>.glb -> public/spaces/<id>.glb (+ lightmap, json).
// dedup, prune, weld, 16-bit positions (tech-artist: 14-bit kills 1 cm bevels), meshopt, textures resized then KTX2
// (D13 revised, ktx2-encoder): ETC1S for colour/ORM, UASTC for normal maps and the lightmap (smooth gradients band in ETC1S).
// Decoded size is estimated at 1 byte/texel + mips (BC7/ASTC 4x4 transcode targets); --webp keeps the old WebP path.
// Usage: node tools/optimize.mjs <id> [--tex 1024] [--webp]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { ktx2 } from 'ktx2-encoder/gltf-transform';
import { encodeToKTX2 } from 'ktx2-encoder';
import { mergeStatic } from './merge.mjs';
const WEBP = process.argv.includes('--webp');
const imageDecoder = async (buffer) => {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};

const ROOT = path.resolve(import.meta.dirname, '..');
const id = process.argv[2];
const texArg = process.argv.indexOf('--tex');
const TEX = texArg > 0 ? Number(process.argv[texArg + 1]) : 1024;
if (!id) throw new Error('usage: node tools/optimize.mjs <id>');
const src = path.join(ROOT, 'assets/build', `${id}.glb`);
const outDir = path.join(ROOT, 'public/spaces');
fs.mkdirSync(outDir, { recursive: true });

await MeshoptEncoder.ready;
// Basis and gltf-transform narrate every mip level; keep only our own lines and errors
const say = console.log.bind(console);
console.log = console.info = console.debug = console.warn = () => {};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const doc = await io.read(src);
// props pass by in a blink: colour only, 512 px (the shell's scanned finishes keep their full sets)
const SHELL = new Set(fs.readdirSync(path.join(ROOT, 'assets/raw/texture')));
if (id !== 'library') for (const m of doc.getRoot().listMaterials()) {
  if (SHELL.has(m.getName().replace(/\.\d+$/, '')) || !m.getBaseColorTexture()) continue;
  m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.65);
  const t = m.getBaseColorTexture();
  t.setImage(new Uint8Array(await sharp(t.getImage()).resize(512, 512, { fit: 'inside' }).png().toBuffer())).setMimeType('image/png');
}
// UASTC normal maps are most of the download: only the surfaces flown closest to keep 1024
const SHARP_NORMALS = /red_brick|clay_roof|tarred_gravel/;
if (id !== 'library') for (const m of doc.getRoot().listMaterials()) {
  const t = m.getNormalTexture();
  if (t && !SHARP_NORMALS.test(m.getName())) t.setImage(new Uint8Array(await sharp(t.getImage()).resize(512, 512, { fit: 'inside' }).png().toBuffer())).setMimeType('image/png');
}
await doc.transform(
  dedup(), mergeStatic(id === 'library' ? 24 : 40), prune({ keepAttributes: true }), weld(),
  quantize({ quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10, quantizeColor: 16 }),
  textureCompress({ encoder: sharp, targetFormat: WEBP ? 'webp' : 'png', resize: [TEX, TEX], quality: 82 }),
);
if (!WEBP) {
  await doc.transform(
    ktx2({ slots: /normal/i, isUASTC: true, isNormalMap: true, isPerceptual: false, needSupercompression: true, generateMipmap: true, imageDecoder }),
    ktx2({ isUASTC: false, qualityLevel: 160, compressionLevel: 2, generateMipmap: true, imageDecoder }),
  );
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const dst = path.join(outDir, `${id}.glb`);
await io.write(dst, doc);

// stats: download size, triangles, decoded texture MB (RGBA8 + mips = w*h*4*4/3)
let tris = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
let texMB = 0;
const BPP = WEBP ? 4 : 1;
for (const t of doc.getRoot().listTextures()) { const s = t.getSize(); if (s) texMB += (s[0] * s[1] * BPP * 4) / 3 / 1e6; }
// lightmap at full size: UASTC KTX2 (or WebP with --webp)
const lmSrc = path.join(ROOT, 'assets/build', `${id}_lm.png`);
const lmName = `${id}_lm.${WEBP ? 'webp' : 'ktx2'}`;
let lmMB = 0;
if (fs.existsSync(lmSrc)) {
  const meta = await sharp(lmSrc).metadata();
  if (WEBP) await sharp(lmSrc).webp({ quality: 90 }).toFile(path.join(outDir, lmName));
  else {
    const k = await encodeToKTX2(new Uint8Array(fs.readFileSync(lmSrc)), { isUASTC: true, isPerceptual: true, needSupercompression: true, generateMipmap: true, imageDecoder });
    fs.writeFileSync(path.join(outDir, lmName), k);
  }
  for (const old of [`${id}_lm.webp`, `${id}_lm.ktx2`]) if (old !== lmName) fs.rmSync(path.join(outDir, old), { force: true });
  lmMB = (meta.width * meta.height * BPP * 4) / 3 / 1e6;
}
const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/build', `${id}.json`), 'utf8'));
if (json.lightmap) json.lightmap = lmName;
fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(json));
const dl = (fs.statSync(dst).size + (lmMB ? fs.statSync(path.join(outDir, lmName)).size : 0)) / 1e6;
const gate = { dl: 25, tex: 128, tris: 350000 };
say(`${id}: download ${dl.toFixed(2)} MB (gate ${gate.dl}), triangles ${Math.round(tris)} (gate ${gate.tris}), decoded textures ${(texMB + lmMB).toFixed(1)} MB (gate ${gate.tex})`);
if (dl > gate.dl || tris > gate.tris || texMB + lmMB > gate.tex) { console.error('SIZE GATE FAILED'); process.exitCode = 1; }
