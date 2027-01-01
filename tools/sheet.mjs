// Contact sheet: node tools/sheet.mjs out.png img1.png img2.png ... (env W = sheet width px, COLS)
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const [out, ...imgs] = process.argv.slice(2);
const W = Number(process.env.W ?? 1400), cols = Number(process.env.COLS ?? imgs.length);
const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;width:${W}px">` +
  imgs.map((f) => `<figure style="margin:0;color:#ddd;font:12px sans-serif"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${f}</figcaption></figure>`).join('') + '</body>';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: W, height: 400 } });
await p.setContent(html); await p.waitForTimeout(200);
await p.screenshot({ path: out, fullPage: true }); await b.close();
