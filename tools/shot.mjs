// Game screenshots at fixed poses and viewports (390x844 portrait, 844x390 landscape) -> shots/.
// Usage: node tools/shot.mjs [name=x,y,f,t ...]   (defaults: the M1 test-chunk tour). env SCALE=1 for DPR 1.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 5197;
const BASE = `http://localhost:${PORT}`;
mkdirSync('shots', { recursive: true });
async function up() { try { return (await fetch(BASE + '/index.html')).ok; } catch { return false; } }
let server = null;
if (!(await up())) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

const poses = process.argv.slice(2).length
  ? process.argv.slice(2).map((a) => { const [n, v] = a.split('='); const [x, y, f, t] = v.split(',').map(Number); return { n, x, y, f: f || 1, t: t || 0 }; })
  : [
    { n: 'roof', x: -30, y: 4, f: 1, t: 0 },
    { n: 'line', x: -12, y: 3, f: 1, t: 0 },
    { n: 'gap', x: 17, y: 3.5, f: 1, t: 0 },
    { n: 'office', x: 36, y: 2, f: 1, t: 1.3 },
    { n: 'office2', x: 52, y: 3, f: 1, t: 0.4 },
    { n: 'exit', x: 66, y: 3, f: 1, t: 0 },
  ];
const views = [{ tag: 'p', w: 390, h: 844 }, { tag: 'l', w: 844, h: 390 }];

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let errors = 0;
try {
  for (const v of views) {
    const page = await browser.newPage({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: process.env.SCALE ? Number(process.env.SCALE) : 2 });
    page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && t.includes('404')) return; if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('atlas')) { console.log(`[${m.type()}] ${t.slice(0, 800)}`); if (m.type() === 'error') errors++; } });
    page.on('pageerror', (e) => { console.log('[pageerror]', String(e).slice(0, 800)); errors++; });
    await page.goto(`${BASE}/index.html?pause=1&shot=1`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
    for (const p of poses) {
      await page.evaluate((p) => window.__game.teleport(p.x, p.y, p.f, p.t), p);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `shots/${p.n}-${v.tag}.png` });
    }
    const st = await page.evaluate('JSON.stringify(window.__game.stats)');
    console.log(v.tag, 'stats', st);
    await page.close();
  }
} finally {
  await browser.close();
  if (server) spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true });
}
console.log(errors ? `errors: ${errors}` : 'no console errors');
