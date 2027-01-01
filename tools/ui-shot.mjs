// UI walk-through: title, flight, crash, pause, postmark card. node tools/ui-shot.mjs [size=844x390] [tier=mid] [url]
// Writes shots/ui-<step>-<size>.png; prints restart time (tap after a crash -> flying) and any page errors.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const [size = '844x390', tier = 'mid', url] = process.argv.slice(2), [W, H] = size.split('x').map(Number), BASE = url ?? 'http://localhost:5197';
const up = async () => { try { return (await fetch(BASE + '/index.html')).ok; } catch { return false; } };
let server = null;
if (!(await up())) { server = spawn('npx', ['vite', '--port', '5197', '--strictPort'], { shell: true, stdio: 'ignore' }); for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500)); }
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage();
let errors = 0;
page.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('console error:', m.text().slice(0, 300)); } });
page.on('pageerror', (e) => { errors++; console.log('page error:', e.message); });
const shot = (n) => page.screenshot({ path: `shots/ui-${n}-${size}.png` }), mode = (m) => page.waitForFunction((x) => window.__st?.mode === x, m, { timeout: 60000 });
const t0 = Date.now();
await page.goto(BASE + '/index.html?q=' + tier); await mode('title'); console.log('title in', Date.now() - t0, 'ms'); await page.waitForTimeout(700); await shot('title');
await page.tap('#title .go'); await mode('fly'); await page.waitForTimeout(450); await shot('fly');
await page.tap('#pauseb'); await mode('paused'); await page.waitForTimeout(400); await shot('pause');
await page.tap('#sheet .go'); await mode('dead'); await page.waitForTimeout(400); await shot('crash');
console.log('restart', await page.evaluate(async () => {
  const c = document.getElementById('c'), t = performance.now();
  c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1, bubbles: true })); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  while (window.__st.mode !== 'fly' || window.__st.s < 0.52) await new Promise(requestAnimationFrame);
  return Math.round(performance.now() - t);
}), 'ms');
await page.goto(BASE + '/index.html?auto=1&s=66&q=' + tier); await mode('done'); await page.waitForTimeout(1100); await shot('card');
await b.close(); if (server) spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true, stdio: 'ignore' });
console.log(errors ? errors + ' errors' : 'no errors'); process.exit(errors ? 1 : 0);
