// One contact sheet of a space's stills: node tools/stills-sheet.mjs <space> <cams> <tier> [width=640]
import sharp from 'sharp';
const [id, cams, tier, w = '640'] = process.argv.slice(2), W = Number(w), H = Math.round(W * 390 / 844), c = cams.split(',');
const o = []; for (let i = 0; i < c.length; i++) o.push({ input: await sharp(`shots/still-${id}-${c[i]}-${tier}.png`).resize(W, H).toBuffer(), left: (i % 2) * (W + 4), top: (i >> 1) * (H + 4) });
await sharp({ create: { width: W * 2 + 4, height: Math.ceil(c.length / 2) * (H + 4), channels: 3, background: '#000' } }).composite(o).jpeg({ quality: 85 }).toFile('.tmp/v/s.jpg');
