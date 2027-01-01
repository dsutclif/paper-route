// Flies the real game with the autopilot and reports: node tools/fly.mjs [tier=mid] [throttle=4] [size=844x390] [shotEverySec=0] [space=library]
// Prints frame-time p50/p95, draw calls, triangles; optional shots/fly-<n>.png for council sheets.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const [tier = 'mid', thr = '4', size = '844x390', every = '0', space = 'library'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number), PORT = 5197, BASE = `http://localhost:${PORT}`;
const up = async () => { try { return (await fetch(BASE + '/index.html')).ok; } catch { return false; } };
let server = null;
if (!(await up())) { server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' }); for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500)); }
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: { low: 1, mid: 1.5, high: 2 }[tier], isMobile: true, hasTouch: true });
const page = await ctx.newPage(); let errors = 0;
page.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('console error:', m.text().slice(0, 400)); } });
page.on('pageerror', (e) => { errors++; console.log('page error:', e.message); });
const t0 = Date.now();
await page.goto(`${BASE}/index.html?auto=1&q=${tier}&space=${space}`);
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 90000 });
console.log('ready in', Date.now() - t0, 'ms', await page.evaluate(() => window.__error ?? ''));
if (Number(thr) > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) }); }
await page.evaluate(() => { const f = (window.__f = []); let l = performance.now(); const k = (n) => { f.push(n - l); l = n; requestAnimationFrame(k); }; requestAnimationFrame(k); });
let maxCalls = 0, maxTris = 0, n = 0, st;
for (let i = 0; i < 300; i++) {
  await page.waitForTimeout(Number(every) ? Number(every) * 1000 : 250);
  st = await page.evaluate(() => window.__st);
  maxCalls = Math.max(maxCalls, st.calls); maxTris = Math.max(maxTris, st.tris);
  if (Number(every) && st.mode === 'fly') await page.screenshot({ path: `shots/fly-${n++}.png` });
  if (st.mode !== 'fly') break;
}
const f = (await page.evaluate(() => window.__f)).slice(5).sort((a, c) => a - c);
const pc = (p) => f[Math.floor(f.length * p)].toFixed(1);
console.log(`${tier} ${W}x${H} cpu/${thr}: ended ${st.mode} at s=${st.s.toFixed(1)} ${st.hit}; frames ${f.length}, p50 ${pc(0.5)} ms, p95 ${pc(0.95)} ms, p99 ${pc(0.99)} ms; max calls ${maxCalls}, max tris ${maxTris}, near ${st.near}`);
await b.close();
if (server) { spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { shell: true, stdio: 'ignore' }); }
process.exit(errors || st.mode !== 'done' ? 1 : 0);
