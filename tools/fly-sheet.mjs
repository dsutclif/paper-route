// Compact sheet of chosen fly shots: node tools/fly-sheet.mjs <out.jpg> <n,n,...> [width=560] [dir=shots]
import sharp from 'sharp';
const [out, ns, w = '560', dir = 'shots'] = process.argv.slice(2), c = ns.split(','), W = Number(w), H = Math.round(W * 390 / 844), o = [];
for (let i = 0; i < c.length; i++) o.push({ input: await sharp(`${dir}/fly-${c[i]}.png`).resize(W, H).toBuffer(), left: (i % 2) * (W + 4), top: (i >> 1) * (H + 4) });
await sharp({ create: { width: W * 2 + 4, height: Math.ceil(c.length / 2) * (H + 4), channels: 3, background: '#000' } }).composite(o).jpeg({ quality: 84 }).toFile(out);
