// Smoke: load the game, fly ~6 s with a simple flap rhythm (keyboard), report distance, crashes, console errors,
// frame time and JS heap growth. Usage: node tools/smoke.mjs
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';

const PORT = 5197, BASE = `http://localhost:${PORT}`;
async function up() { try { return (await fetch(BASE + '/index.html')).ok; } catch { return false; } }
let server = null;
if (!(await up())) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
let errors = 0; const out = {};
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) { errors++; console.log('[error]', m.text().slice(0, 500)); } });
  page.on('pageerror', (e) => { errors++; console.log('[pageerror]', String(e).slice(0, 500)); });
  await page.goto(`${BASE}/index.html`, { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const x0 = await page.evaluate('window.__game.cur.x');
  await page.keyboard.press('ArrowRight'); // starts the game
  let crashes = 0; let maxX = x0;
  const heap = async () => page.evaluate(() => { if (window.gc) window.gc(); return performance.memory ? performance.memory.usedJSHeapSize : 0; });
  await page.waitForTimeout(500); const h0 = await heap();
  for (let i = 0; i < 24; i++) { // keep altitude around the start height
    const s = await page.evaluate('({y: window.__game.cur.y, alive: window.__game.cur.alive, x: window.__game.cur.x})');
    if (!s.alive) crashes++;
    maxX = Math.max(maxX, s.x);
    if (s.y < 3.5) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
  }
  const h1 = await heap();
  Object.assign(out, { x0, maxX: +maxX.toFixed(1), crashSamples: crashes, heapStartKB: Math.round(h0 / 1024), heapEndKB: Math.round(h1 / 1024), stats: await page.evaluate('window.__game.stats') });
} finally {
  await browser.close();
  if (server) spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true });
}
console.log(JSON.stringify(out));
console.log(errors ? `errors: ${errors}` : 'no console errors');
process.exit(errors ? 1 : 0);
