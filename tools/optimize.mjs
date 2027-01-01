// Optimize built spaces: assets/build/<id>.glb -> public/spaces/<id>.glb (+ lightmap, json).
// dedup, prune, weld, 16-bit positions (tech-artist: 14-bit kills 1 cm bevels), meshopt, textures resized + WebP.
// KTX2 (D13 revised) is the next step via ktx2-encoder; WebP is the working fallback.
// Usage: node tools/optimize.mjs <id> [--tex 1024]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const id = process.argv[2];
const texArg = process.argv.indexOf('--tex');
const TEX = texArg > 0 ? Number(process.argv[texArg + 1]) : 1024;
if (!id) throw new Error('usage: node tools/optimize.mjs <id>');
const src = path.join(ROOT, 'assets/build', `${id}.glb`);
const outDir = path.join(ROOT, 'public/spaces');
fs.mkdirSync(outDir, { recursive: true });

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const doc = await io.read(src);
await doc.transform(
  dedup(), prune({ keepAttributes: true }), weld(),
  quantize({ quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10, quantizeColor: 16 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEX, TEX], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
const dst = path.join(outDir, `${id}.glb`);
await io.write(dst, doc);

// stats: download size, triangles, decoded texture MB (RGBA8 + mips = w*h*4*4/3)
let tris = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
let texMB = 0;
for (const t of doc.getRoot().listTextures()) { const s = t.getSize(); if (s) texMB += (s[0] * s[1] * 4 * 4) / 3 / 1e6; }
// lightmap: webp copy at full size
const lmSrc = path.join(ROOT, 'assets/build', `${id}_lm.png`);
let lmMB = 0;
if (fs.existsSync(lmSrc)) {
  const meta = await sharp(lmSrc).metadata();
  await sharp(lmSrc).webp({ quality: 90 }).toFile(path.join(outDir, `${id}_lm.webp`));
  lmMB = (meta.width * meta.height * 4 * 4) / 3 / 1e6;
}
const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/build', `${id}.json`), 'utf8'));
if (json.lightmap) json.lightmap = `${id}_lm.webp`;
fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(json));
const dl = (fs.statSync(dst).size + (lmMB ? fs.statSync(path.join(outDir, `${id}_lm.webp`)).size : 0)) / 1e6;
const gate = { dl: 25, tex: 128, tris: 250000 };
console.log(`${id}: download ${dl.toFixed(2)} MB (gate ${gate.dl}), triangles ${Math.round(tris)} (gate ${gate.tris}), decoded textures ${(texMB + lmMB).toFixed(1)} MB (gate ${gate.tex})`);
if (dl > gate.dl || tris > gate.tris || texMB + lmMB > gate.tex) { console.error('SIZE GATE FAILED'); process.exitCode = 1; }
