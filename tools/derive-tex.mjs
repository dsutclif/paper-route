// Repainted finishes from scanned ones (same relief, new paint): node tools/derive-tex.mjs   (run after fetch-assets)
// assets/raw/texture/<src> -> <dst>: the colour map is re-centred on a target colour, its variation scaled by k.
import fs from 'node:fs';
import sharp from 'sharp';
const R = 'assets/raw/texture/';
for (const [src, dst, target, k] of [
  ['plastered_wall_03', 'plaster_white', [212, 206, 192], 1.0],
  ['terrazzo_tiles', 'terrazzo_light', [196, 188, 170], 1.35],
]) {
  fs.mkdirSync(R + dst, { recursive: true });
  for (const f of fs.readdirSync(R + src)) {
    const out = R + dst + '/' + f.replace(src, dst);
    if (!f.includes('_diff_')) { if (/_arm_|_nor_gl_/.test(f)) fs.copyFileSync(R + src + '/' + f, out); continue; }
    const s = await sharp(R + src + '/' + f).removeAlpha().stats(), m = s.channels.map((c) => c.mean);
    await sharp(R + src + '/' + f).removeAlpha().linear([k, k, k], m.slice(0, 3).map((v, i) => target[i] - v * k)).jpeg({ quality: 92 }).toFile(out);
  }
  console.log(dst);
}
