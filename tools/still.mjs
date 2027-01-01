// Look-test stills rendered by the game (never Blender): ?still=<space>&cam=<n>&q=<tier> at phone size.
// Usage: node tools/still.mjs <space> [cams=0,1,2,3] [tiers=low,mid] [size=844x390]
// Writes shots/still-<space>-<cam>-<tier>.png and prints renderer stats per shot.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 5197;
const BASE = `http://localhost:${PORT}`;
const [space = 'library', camsArg = '0,1,2,3', tiersArg = 'low,mid', sizeArg = '844x390'] = process.argv.slice(2);
const [W, H] = sizeArg.split('x').map(Number);
mkdirSync('shots', { recursive: true });
async function up() { try { return (await fetch(BASE + '/index.html')).ok; } catch { return false; } }
let server = null;
if (!(await up())) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}
const DPR = { low: 1, mid: 1.5, high: 2 };
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let errors = 0;
for (const tier of tiersArg.split(',')) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR[tier], isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('console error:', m.text()); } });
  page.on('pageerror', (e) => { errors++; console.log('page error:', e.message); });
  page.on('response', (r) => { if (r.status() >= 400) console.log('http', r.status(), r.url()); });
  for (const cam of camsArg.split(',')) {
    await page.goto(`${BASE}/index.html?still=${space}&cam=${cam}&q=${tier}`);
    const ok = await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch((e) => ({ timeout: String(e) }));
    await page.waitForTimeout(300);
    const file = `shots/still-${space}-${cam}-${tier}.png`;
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify(ok));
  }
  await ctx.close();
}
await browser.close();
if (server) { server.kill(); spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true, stdio: 'ignore' }); }
console.log(errors ? `${errors} errors` : 'no errors');
process.exit(errors ? 1 : 0);
