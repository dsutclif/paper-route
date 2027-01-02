// Envelope solver: proves a course can be flown with human-rate taps, and with a safety margin.
// Beam over (x, y, vx, vy) bins every DT; `radius` above the real hitbox = spatial margin for human error.
// Also gives the autopilot its inputs (?auto), so perf runs and screenshots fly the real course.
import { T } from './tuning.ts';
import { newState, step, type Cmd, type State } from './flight.ts';
import type { Course } from './course.ts';

export interface Solution { ok: boolean; reach: number; blocked: string; taps: { t: number; tap: 1 | 2 | 3 }[]; seconds: number; minWidth: number }
const DT = 0.1, SUB = Math.round(DT / T.STEP), MIN_GAP = 2; // no faster than one tap per 0.2 s

interface Node { st: State; parent: Node | null; tap: 0 | 1 | 2 | 3; since: number; cost: number }

export function solve(c: Course, radius = T.RADIUS + 0.07, s0 = c.start, t0 = 0, beam = 500): Solution {
  let layer: Node[] = [{ st: newState(c, s0, t0), parent: null, tap: 0, since: 9, cost: 0 }];
  let reach = s0, blocked = '', minWidth = 1e9;
  const cmd: Cmd = { tap: 0, hold: false, holdSide: 0 };
  for (let k = 0; k < 2400; k++) {
    const next = new Map<number, Node>();
    for (const nd of layer) {
      for (const tap of [0, 1, 2, 3] as const) {
        if (tap && nd.since < MIN_GAP) continue;
        const st = { ...nd.st };
        cmd.tap = tap;
        let graze = false; // a nudge off the padded hitbox would not happen to the real one, so such a route proves nothing
        for (let i = 0; i < SUB && st.alive && !st.done; i++) { step(st, cmd, c, radius); cmd.tap = 0; graze ||= st.scraping; }
        if (graze) { if (st.s >= reach - 0.2) blocked = 'graze'; continue; }
        if (!st.alive) { if (st.s >= reach - 0.2) blocked = st.hitName; continue; }
        const cost = nd.cost + (tap ? (tap === 3 ? 1 : 1.3) : 0) + st.x * st.x * 0.02 + st.y * st.y * 0.04;
        const n2: Node = { st, parent: nd, tap, since: tap ? 1 : nd.since + 1, cost };
        if (st.done) {
          const taps: Solution['taps'] = [];
          for (let q: Node | null = n2; q; q = q.parent) if (q.tap) taps.push({ t: q.parent!.st.t, tap: q.tap });
          return { ok: true, reach: st.s, blocked: '', taps: taps.reverse(), seconds: st.t - t0, minWidth };
        }
        const key = (Math.round(st.x / 0.12) + 50) * 1e6 + (Math.round(st.y / 0.1) + 50) * 1e4 + (Math.round(st.vx / 0.5) + 10) * 100 + Math.round(st.vy / 0.4) + 20;
        const old = next.get(key);
        if (!old || old.cost > cost) next.set(key, n2);
        reach = Math.max(reach, st.s);
      }
    }
    layer = [...next.values()].sort((a, b) => a.cost - b.cost);
    if (layer.length > beam) layer = layer.filter((_, i) => i < beam / 2 || i % Math.ceil(layer.length / (beam / 2)) === 0);
    minWidth = Math.min(minWidth, next.size);
    if (!layer.length) return { ok: false, reach, blocked, taps: [], seconds: 0, minWidth: 0 };
  }
  return { ok: false, reach, blocked: 'timeout', taps: [], seconds: 0, minWidth };
}

/** The most comfortable route: the widest margin that still gets through (bots, one-thumb line, human model). */
export function solveWide(c: Course, s0 = c.start, t0 = 0, beam = 300): Solution & { margin: number } {
  for (const m of [0.24, 0.19, 0.15, 0.11]) { const r = solve(c, T.RADIUS + m, s0, t0, beam); if (r.ok) return { ...r, margin: m }; }
  return { ...solve(c, T.RADIUS + 0.07, s0, t0, beam), margin: 0.07 };
}
