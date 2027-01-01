// Starts vite (or reuses a running one), opens debug-atlas.html in Chrome, saves shots/atlas.png + shots/tiling*.png.
// Usage: node tools/shot-atlas.mjs [tier=low] ; env PAGES=0,1 limits tiling pages, VIEWS=gloss,cavity adds extra views.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 5197;
const BASE = `http://localhost:${PORT}`;
const extra = process.argv.slice(2).join('&');
mkdirSync('shots', { recursive: true });

async function up() { try { return (await fetch(BASE + '/debug-atlas.html')).ok; } catch { return false; } }

let server = null;
if (!(await up())) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let errors = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && t.includes('404')) return; // favicon
    if (m.type() === 'error' || m.type() === 'warning' || /^(atlas|mat |compile|GPU)/.test(t)) { console.log(`[${m.type()}] ${t.slice(0, 1500)}`); if (m.type() === 'error') errors++; }
  });
  page.on('pageerror', (e) => { console.log('[pageerror]', String(e).slice(0, 1500)); errors++; });
  await page.goto(`${BASE}/debug-atlas.html?${extra}`, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }).catch(() => console.log('timeout waiting for ready'));
  const info = await page.evaluate('window.__atlasInfo');
  console.log('generation ms:', info && Math.round(info.genMs), 'stats:', JSON.stringify(info && info.stats));
  const shot = async (view, pageNo, file) => {
    await page.evaluate(([v, p]) => window.__renderView(v, p, {}), [view, pageNo]);
    await page.locator('canvas').screenshot({ path: file });
  };
  await shot('atlas', 0, 'shots/atlas.png');
  const pages = (process.env.PAGES ?? '0,1,2,3').split(',').map(Number);
  for (const p of pages) await shot('tiling', p, p === 0 ? 'shots/tiling.png' : `shots/tiling-${p + 1}.png`);
  for (const v of (process.env.VIEWS ?? '').split(',').filter(Boolean)) await shot(v, 0, `shots/${v}.png`);
} finally {
  await browser.close();
  if (server) spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true });
}
console.log(errors ? `errors: ${errors}` : 'no console errors');
