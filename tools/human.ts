// A sloppy human on the real sim: late, noisy taps around the solver's route. Gives deaths per obstacle, so difficulty is
// tuned from numbers. node tools/human.ts [space] [runs=200] [skill=1] [straight=0.3]
//   skill 1 = a new player (timing sigma 70 ms, aim sigma 0.10 m), 0.5 = practised. straight = share of two-thumb lifts when on line.
import { readFileSync } from 'node:fs';
import { Course, type CourseData } from '../src/sim/course.ts';
import { newState, step, type Cmd } from '../src/sim/flight.ts';
import { solveWide } from '../src/sim/solve.ts';
import { T } from '../src/sim/tuning.ts';

const [id = 'bedroom', runs = '200', sk = '1', str = '0.3'] = process.argv.slice(2);
const N = Number(runs), K = Number(sk), ST = Number(str);
const c = new Course(JSON.parse(readFileSync(`public/spaces/${id}.json`, 'utf8')) as CourseData);
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
function route(s0: number, t0: number) {
  const r = solveWide(c, s0, t0), path: [number, number][] = [], st = newState(c, s0, t0);
  if (!r.ok) return null;
  for (let i = 0; st.alive && !st.done;) {
    const tap = r.taps[i] && st.t >= r.taps[i].t - 1e-6 ? r.taps[i++].tap : 0;
    step(st, { tap, hold: false, holdSide: 0 }, c, T.RADIUS + r.margin);
    path[Math.round(st.s * 4)] = [st.x, st.y];
  }
  // the player aims at the middle of the hops, not at each hop
  const sm: [number, number][] = [];
  for (let k = 0; k < path.length; k++) { let x = 0, y = 0, n = 0; for (let j = k - 5; j <= k + 5; j++) if (path[j]) { x += path[j][0]; y += path[j][1]; n++; } sm[k] = n ? [x / n, y / n] : sm[k - 1]; }
  return sm;
}
const at = (p: [number, number][], s: number) => p[Math.max(0, Math.min(p.length - 1, Math.round(s * 4)))] ?? [0, 0];
const routes = new Map<string, [number, number][] | null>();
const deaths: Record<string, number> = {}, tries: Record<number, [number, number]> = {};
let clean = 0, totalDeaths = 0, scr = 0;
for (let run = 0; run < N; run++) {
  let check = c.start, died = 0;
  for (let life = 0; life < 40; life++) {
    const t0 = [0, 1.3, 2.9][Math.floor(rnd() * 3)], key = check + ':' + t0;
    if (!routes.has(key)) routes.set(key, route(check, t0));
    const p = routes.get(key); if (!p) { console.log('no route from', key); process.exit(1); }
    const st = newState(c, check, t0), cmd: Cmd = { tap: 0, hold: false, holdSide: 0 };
    let due = -1, next: 0 | 1 | 2 | 3 = 0, last = -9, ax = gauss() * 0.1 * K, ay = gauss() * 0.1 * K, na = 0;
    while (st.alive && !st.done) {
      if (st.t > na) { na = st.t + 1.2; ax = gauss() * 0.1 * K; ay = gauss() * 0.1 * K; } // misjudges the gap a little, again and again
      const look = at(p, st.s + st.speed * 0.25), lookX = at(p, st.s + st.speed * 0.55);
      if (due < 0 && st.t - last > 0.17 && st.y + st.vy * 0.12 < look[1] + ay - 0.1) {
        due = st.t + Math.max(0.02, 0.05 + gauss() * 0.07 * K);
        const ex = lookX[0] + ax - (st.x + st.vx * T.SIDE_TAU);
        next = Math.abs(ex) < 0.28 && rnd() < ST ? 3 : ex < 0 ? 1 : 2;
      }
      cmd.tap = 0;
      if (due >= 0 && st.t >= due) { cmd.tap = next; due = -1; last = st.t; }
      step(st, cmd, c); if (st.scraping) scr++;
      for (const k of c.checkpoints) if (st.s > k && k > check) check = k;
    }
    const sec = c.checkpoints.filter((k) => k <= check).length; tries[sec] ??= [0, 0]; tries[sec][0]++;
    if (st.done) break;
    died++; tries[sec][1]++; const key2 = `${st.hitName.replace('col_', '')}@${Math.round(st.s)}`; deaths[key2] = (deaths[key2] ?? 0) + 1;
  }
  totalDeaths += died; if (!died) clean++;
}
console.log(`${id}: ${N} runs, skill ${K}: ${(totalDeaths / N).toFixed(2)} deaths per run, ${(100 * clean / N).toFixed(0)}% clean, scrape ${(scr / 120 / N).toFixed(2)} s`);
console.log('sections (tries, died):', Object.entries(tries).map(([k, v]) => `${k}: ${v[0]} ${(100 * v[1] / v[0]).toFixed(0)}%`).join(' | '));
console.log(Object.entries(deaths).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(', '));
