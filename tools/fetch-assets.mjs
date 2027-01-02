// Fetch CC0 assets listed in assets/manifest.json into assets/raw/ (gitignored).
// Poly Haven (textures, hdris, models) via api.polyhaven.com; ambientCG via zip.
// Usage: node tools/fetch-assets.mjs [id ...]   (no ids = everything missing)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'assets/raw');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
const only = new Set(process.argv.slice(2));
const TEX_MAPS = ['Diffuse', 'nor_gl', 'Rough', 'AO', 'arm', 'Displacement'];

async function get(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = await fetch(url, { headers: { 'User-Agent': 'paper-route-asset-fetch' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  return true;
}
const json = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'paper-route-asset-fetch' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

const credits = [];
for (const a of manifest.assets) {
  if (only.size && !only.has(a.id)) continue;
  const dir = path.join(RAW, a.kind, a.id);
  const res = a.res ?? '1k';
  let n = 0;
  if (a.source === 'polyhaven') {
    const files = await json(`https://api.polyhaven.com/files/${a.id}`);
    if (a.kind === 'sky') { // tonemapped panorama for the sky dome (tools/sky.mjs cuts it down)
      n += await get(files.tonemapped.url, path.join(dir, `${a.id}.jpg`));
    } else if (a.kind === 'hdri') {
      const f = files.hdri[res].hdr;
      n += await get(f.url, path.join(dir, `${a.id}_${res}.hdr`));
    } else if (a.kind === 'texture') {
      for (const m of TEX_MAPS) {
        const f = files[m]?.[res]?.jpg ?? files[m]?.[res]?.png;
        if (f) n += await get(f.url, path.join(dir, path.basename(f.url)));
      }
    } else if (a.kind === 'model') {
      const g = files.gltf?.[res]?.gltf;
      if (!g) { console.log(`${a.id}: no gltf at ${res}, skipped`); continue; }
      n += await get(g.url, path.join(dir, path.basename(g.url)));
      for (const [rel, f] of Object.entries(g.include)) n += await get(f.url, path.join(dir, rel));
    }
    credits.push(`- ${a.id} (${a.kind}) — Poly Haven, CC0 — https://polyhaven.com/a/${a.id}`);
  } else if (a.source === 'ambientcg') {
    const R = res.toUpperCase();
    const zip = path.join(dir, `${a.id}_${R}-JPG.zip`);
    n += await get(`https://ambientcg.com/get?file=${a.id}_${R}-JPG.zip`, zip);
    spawnSync('C:/Windows/System32/tar.exe', ['-xf', zip, '-C', dir], { stdio: 'inherit' });
    credits.push(`- ${a.id} (${a.kind}) — ambientCG, CC0 — https://ambientcg.com/view?id=${a.id}`);
  }
  console.log(`${a.id}: ${n} new file(s)`);
}
if (!only.size) {
  fs.writeFileSync(path.join(ROOT, 'CREDITS.md'),
    '# Credits\n\nAll third-party assets are CC0 (public domain). Thanks to their authors.\n\n' + credits.join('\n') + '\n');
}
