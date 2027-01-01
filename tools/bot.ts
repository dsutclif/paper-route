// Proves courses fair: node tools/bot.ts [space ...]. Each space JSON must be solvable with a 0.07 m margin from the
// start AND from every checkpoint at several hazard phases. Also checks the sim basics (hop height, drift).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Course, type CourseData } from '../src/sim/course.ts';
import { newState, step } from '../src/sim/flight.ts';
import { solve } from '../src/sim/solve.ts';
import { T } from '../src/sim/tuning.ts';

let fail = 0;
const check = (name: string, ok: boolean, info: string) => { if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${info}`); };
{
  const c = new Course({ rail: [[0, 0, 0], [0, 0, -100]], colliders: [] });
  const st = newState(c); st.vy = 0;
  step(st, { tap: 2, hold: false, holdSide: 0 }, c);
  let top = 0; while (st.vy > -T.TAP_V) { step(st, { tap: 0, hold: false, holdSide: 0 }, c); top = Math.max(top, st.y); }
  check('hop', top > 0.25 && top < 0.33, `${top.toFixed(3)} m high, side drift ${st.x.toFixed(2)} m, ${st.t.toFixed(2)} s`);
}
const args = process.argv.slice(2).filter((a) => a !== '--write');
const ids = args.length ? args : readdirSync('public/spaces').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const id of ids) {
  const c = new Course(JSON.parse(readFileSync(`public/spaces/${id}.json`, 'utf8')) as CourseData);
  if (process.argv.includes('--write')) { // one-thumb mode follows this: the solved x per metre, lightly smoothed
    const r = solve(c, undefined, c.start, 0, 300);
    if (r.ok) {
      const line: number[] = [], st = newState(c);
      let i = 0;
      while (st.alive && !st.done) {
        const tap = r.taps[i] && st.t >= r.taps[i].t - 1e-6 ? r.taps[i++].tap : 0;
        step(st, { tap, hold: false, holdSide: 0 }, c, T.RADIUS + 0.07);
        const m = Math.round(st.s); if (line[m] === undefined) line[m] = Number(st.x.toFixed(2));
      }
      for (let k = 0; k < line.length; k++) line[k] ??= line[k - 1] ?? 0;
      c.data.line = line;
      writeFileSync(`public/spaces/${id}.json`, JSON.stringify(c.data));
    }
  }
  for (const s0 of c.checkpoints) for (const t0 of [0, 1.3, 2.9]) {
    const t = Date.now(), r = solve(c, undefined, s0, t0, 300);
    check(`${id} from ${s0} t0 ${t0}`, r.ok, r.ok ? `${r.seconds.toFixed(1)} s, ${r.taps.length} taps, narrowest ${r.minWidth} states, ${Date.now() - t} ms` : `stuck at s=${r.reach.toFixed(1)} of ${c.rail.length.toFixed(1)} on ${r.blocked}`);
  }
}
process.exit(fail ? 1 : 0);
