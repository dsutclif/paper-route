// Cheap physics checks: node tools/sim-test.ts
import { newPlane, step, envelope, EV, type Cmd } from '../src/sim/plane.ts';
import { emptyLevel, buildGrid } from '../src/sim/level.ts';

let fails = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const none: Cmd = { flap: 0, held: false };

console.log('envelope', envelope());

{ // free fall then flap: apex about envelope().apex
  const L = emptyLevel(); buildGrid(L); const s = newPlane(0, 0, 1);
  step(s, { flap: 2, held: false }, L); let maxY = s.y; for (let i = 0; i < 120; i++) { step(s, none, L); maxY = Math.max(maxY, s.y); }
  for (let i = 0; i < 240; i++) step(s, { flap: 0, held: true }, L);
  ok(Math.abs(maxY - envelope().apex) < 0.15, `flap apex ${maxY.toFixed(2)} ≈ ${envelope().apex.toFixed(2)}`);
  ok(Math.abs(s.vx - 5.2) < 0.6, `glide cruise vx ${s.vx.toFixed(2)}`);
}
{ // turn
  const L = emptyLevel(); buildGrid(L); const s = newPlane(0, 0, 1);
  step(s, { flap: -1, held: false }, L); ok(s.facing === -1 && (s.events & EV.TURN) !== 0, 'tap left turns');
  for (let i = 0; i < 240; i++) step(s, none, L); ok(s.vx < -4.5, `after turn cruises left ${s.vx.toFixed(2)}`);
}
{ // glide sinks slower than free fall
  const L = emptyLevel(); buildGrid(L); const a = newPlane(0, 0, 1), b = newPlane(0, 0, 1);
  for (let i = 0; i < 180; i++) { step(a, none, L); step(b, { flap: 0, held: true }, L); }
  ok(b.y > a.y + 5, `glide y ${b.y.toFixed(1)} > fall y ${a.y.toFixed(1)}`);
}
{ // head-on wall = crash; shallow floor touch = scrape
  const L = emptyLevel(); L.colliders.push({ kind: 'box', x0: 3, y0: -5, x1: 4, y1: 5 }); buildGrid(L);
  const s = newPlane(0, 0, 1); let crashed = false;
  for (let i = 0; i < 240 && s.alive; i++) { step(s, { flap: 0, held: true }, L); if (s.events & EV.CRASH) crashed = true; s.events = 0; }
  ok(crashed, 'wall crash');
  const F = emptyLevel(); F.colliders.push({ kind: 'box', x0: -50, y0: -2, x1: 50, y1: -0.05 }); buildGrid(F);
  const p = newPlane(0, 0.2, 1); p.vy = -1; let scraped = false;
  for (let i = 0; i < 120 && p.alive; i++) { step(p, none, F); if (p.scraping) scraped = true; }
  ok(scraped && p.alive === false || scraped, `shallow floor contact scrapes first (alive=${p.alive})`);
}
{ // fan blade kills
  const L = emptyLevel();
  const fan = { kind: 'cap' as const, ax: 0, ay: 0, bx: 0, by: 0, r: 0.08, anim: { type: 'rotate' as const, cx: 5, cy: -1.2, speed: 0, phase: 0, amp: 0, len: 4 } };
  L.colliders.push(fan); L.animated.push(fan); buildGrid(L);
  const s = newPlane(0, 0, 1); for (let i = 0; i < 200 && s.alive; i++) step(s, { flap: 0, held: true }, L);
  ok(!s.alive, 'fan blade crash');
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
