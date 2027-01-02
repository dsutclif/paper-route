// Cut a CC0 pure-sky panorama down to the dome strip the game ships: node tools/sky.mjs <raw id> <name>
// Keeps the zenith down to 9 degrees under the horizon; prints the sun's column (0..1) for the space JSON.
import sharp from 'sharp';
const [raw, name, sat = '1'] = process.argv.slice(2), src = `assets/raw/sky/${raw}/${raw}.jpg`;
const im = sharp(src, { limitInputPixels: false }), { width: W, height: H } = await im.metadata();
const strip = im.extract({ left: 0, top: 0, width: W, height: Math.round(H * 0.55) }).resize(2048, 563, { fit: 'fill' }).modulate({ saturation: Number(sat) });
await strip.clone().webp({ quality: 88 }).toFile(`public/sky/${name}.webp`);
const { data, info } = await strip.blur(6).raw().toBuffer({ resolveWithObject: true });
let best = -1, at = 0;
for (let i = 0; i < info.width * info.height; i++) { const l = data[i * 3] * 2 + data[i * 3 + 1] + data[i * 3 + 2] * 0.2; if (l > best) { best = l; at = i; } }
console.log(name, 'sun u', ((at % info.width) / info.width).toFixed(4), 'v', (Math.floor(at / info.width) / info.height).toFixed(3));
