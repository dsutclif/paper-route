// Offline audio check: renders every zone + every event through an OfflineAudioContext in headless Chrome.
// Usage: node tools/audio-check.mjs
import { chromium } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const PORT = 5196, URL = `http://localhost:${PORT}/debug-audio.html`;
const isUp = async () => { try { return (await fetch(URL)).ok; } catch { return false; } };

let server = null;
if (!(await isUp())) {
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await isUp()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await isUp())) { console.error('vite did not start'); server.kill(); process.exit(2); }
}
const stopServer = () => {
  if (!server) return;
  try { spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* ignore */ }
  try { // the vite child may outlive the shell wrapper: kill whatever still listens on our port
    const out = execSync('netstat -ano', { encoding: 'utf8' });
    for (const l of out.split('\n')) if (l.includes(':' + PORT + ' ') && l.includes('LISTENING')) execSync('taskkill /PID ' + l.trim().split(/\s+/).pop() + ' /T /F', { stdio: 'ignore' });
  } catch { /* ignore */ }
};

let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.log('  FAIL: ' + msg); } };
try {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); fail++; });
  await page.goto(URL);
  await page.waitForFunction(() => window.__audio && window.__audio.ready, null, { timeout: 20000 });

  const zones = await page.evaluate(() => window.__audio.zones);
  const f = (x) => x.toFixed(1).padStart(6);
  console.log('zone          peak dB  rms dB  minWin dB  nan');
  const zoneRms = {};
  for (const z of zones) {
    const r = await page.evaluate(async (zone) => {
      const a = window.__audio; const ch = await a.renderScenario(zone, 8, [], { danger: (t) => (t > 4 ? 0.7 : 0) });
      return a.analyse(ch);
    }, z);
    zoneRms[z] = r.rmsDb;
    console.log(`${z.padEnd(12)} ${f(r.peakDb)} ${f(r.rmsDb)} ${f(r.minWinRmsDb)}   ${r.nan}`);
    check(r.nan === 0, `${z}: NaN samples`);
    check(r.peakDb < -1, `${z}: peak ${r.peakDb.toFixed(1)} dBFS is not below -1`);
    check(r.minWinRmsDb > -60, `${z}: has a silent second (${r.minWinRmsDb.toFixed(1)} dB)`);
    check(r.rmsDb > -45 && r.rmsDb < -14, `${z}: rms ${r.rmsDb.toFixed(1)} outside -45..-14 dB`);
  }

  console.log('\nevent (alone, no beds)   peak dB  rms dB(1.5s)  vs office bed');
  const names = ['flap', 'turn', 'nearMiss', 'crash', 'respawn', 'windowPass', 'checkpoint', 'letterLine', 'uiTap', 'uiBack', 'ending'];
  for (const n of names) {
    const r = await page.evaluate(async (name) => {
      const a = window.__audio; const ch = await a.renderScenario('office', 4, [{ t: 0.5, name }], { beds: false });
      return { pre: a.analyse(ch, 0, 0.45), post: a.analyse(ch, 0.5, 2.0) };
    }, n);
    console.log(`${n.padEnd(22)} ${f(r.post.peakDb)} ${f(r.post.rmsDb)}     ${(r.post.rmsDb - zoneRms.office).toFixed(1).padStart(6)}`);
    check(r.post.nan === 0, `${n}: NaN`);
    check(r.post.rmsDb > -60, `${n}: silent (${r.post.rmsDb.toFixed(1)} dB)`);
    check(r.post.peakDb < -1, `${n}: peak ${r.post.peakDb.toFixed(1)} not below -1 dBFS`);
    check(r.pre.rmsDb < -90 || r.pre.rmsDb < r.post.rmsDb - 20, `${n}: output before trigger`);
  }

  // Office zone + every event, saved as WAV for listening.
  const wav = await page.evaluate(async () => {
    const a = window.__audio;
    const ev = [['flap', 2], ['flapL', 2.6], ['turn', 3.2], ['nearMiss', 4.2], ['windowPass', 5.5], ['checkpoint', 8.2], ['letterLine', 9.8],
      ['crash', 11.5], ['respawn', 13], ['uiTap', 14.5]].map(([name, t]) => ({ name, t }));
    const ch = await a.renderScenario('office', 16, ev, { danger: (t) => (t > 10 && t < 12.5 ? 0.9 : t > 3 && t < 5 ? 0.5 : 0) });
    return { b64: a.toWavBase64(ch), stats: a.analyse(ch) };
  });
  mkdirSync('shots', { recursive: true });
  writeFileSync('shots/audio-office.wav', Buffer.from(wav.b64, 'base64'));
  console.log(`\nshots/audio-office.wav  peak ${wav.stats.peakDb.toFixed(1)} dB  rms ${wav.stats.rmsDb.toFixed(1)} dB`);
  check(wav.stats.peakDb < -1, 'office+events peak not below -1 dBFS');
  await browser.close();
} finally {
  stopServer();
}
console.log(fail ? `\n${fail} check(s) FAILED` : '\nALL CHECKS PASSED');
process.exit(fail ? 1 : 0);
