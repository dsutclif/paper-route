// Offline (headless) rendering of the audio graph, used by tools/audio-check.mjs and debug-audio.html.
import type { ZoneId } from '../types.ts';
import { AudioEngine } from './engine.ts';
import { ZONE_CFG } from './zones.ts';

export type EventName = 'flap' | 'flapL' | 'turn' | 'nearMiss' | 'crash' | 'respawn' | 'windowPass' | 'checkpoint' | 'letterLine' | 'uiTap' | 'uiBack' | 'ending';
export interface TimedEvent { t: number; name: EventName }
export interface RenderOpts { beds?: boolean; danger?: (t: number) => number; speed?: (t: number) => number; sampleRate?: number }

export async function renderScenario(zone: ZoneId, seconds: number, events: TimedEvent[], opts: RenderOpts = {}): Promise<Float32Array[]> {
  const sr = opts.sampleRate ?? 44100;
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * sr), sr);
  let clock = 0;
  const eng = new AudioEngine(ctx, 777);
  eng.clockFn = () => clock;
  eng.bedsOn = opts.beds !== false;
  eng.setZone(zone, true);
  eng.startOffline();
  const indoor = ZONE_CFG[zone].indoor ? 1 : 0;
  const evs = events.slice().sort((a, b) => a.t - b.t);
  let ei = 0;
  for (let t = 0; t < seconds; t += 0.1) {
    clock = t;
    while (ei < evs.length && evs[ei]!.t <= t + 1e-6) {
      const e = evs[ei++]!;
      switch (e.name) {
        case 'flap': eng.flap(1); break; case 'flapL': eng.flap(-1); break;
        case 'turn': eng.turn(); break; case 'nearMiss': eng.nearMiss(); break; case 'crash': eng.crash(); break;
        case 'respawn': eng.respawn(); break; case 'windowPass': eng.windowPass(); break; case 'checkpoint': eng.checkpoint(); break;
        case 'letterLine': eng.letterLine(); break; case 'uiTap': eng.uiTap(); break; case 'uiBack': eng.uiBack(); break;
        case 'ending': eng.ending(); break;
      }
    }
    const sp = opts.speed ? opts.speed(t) : 8 + Math.min(10, t * 1.2);
    eng.update({ speed: sp, vy: Math.sin(t * 0.9) * 6, held: false, indoor, danger: opts.danger ? opts.danger(t) : 0, dt: 0.1 });
    eng.pump(Math.min(seconds, t + 0.1 + 0.16));
  }
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

export function analyse(ch: Float32Array[], from = 0, to = Infinity, sr = 44100) {
  const a = Math.max(0, Math.floor(from * sr)), b = Math.min(ch[0]!.length, Math.floor(to * sr));
  let peak = 0, sum = 0, n = 0, nan = 0, winMin = Infinity;
  const win = sr; let ws = 0, wn = 0;
  for (let i = a; i < b; i++) for (let c = 0; c < ch.length; c++) {
    const v = ch[c]![i]!;
    if (!Number.isFinite(v)) { nan++; continue; }
    const av = Math.abs(v); if (av > peak) peak = av;
    sum += v * v; n++; ws += v * v; wn++;
    if (wn >= win * ch.length) { winMin = Math.min(winMin, Math.sqrt(ws / wn)); ws = 0; wn = 0; }
  }
  const rms = n ? Math.sqrt(sum / n) : 0;
  const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -200);
  return { peakDb: db(peak), rmsDb: db(rms), nan, minWinRmsDb: db(winMin === Infinity ? rms : winMin) };
}

export function toWavBase64(ch: Float32Array[], sr = 44100): string {
  const n = ch[0]!.length, ncs = ch.length, bytes = new Uint8Array(44 + n * ncs * 2), dv = new DataView(bytes.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * ncs * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, ncs, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * ncs * 2, true);
  dv.setUint16(32, ncs * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ncs * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ncs; c++) {
    const v = Math.max(-1, Math.min(1, ch[c]![i]!)); dv.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2;
  }
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode(...bytes.subarray(i, i + CH));
  return btoa(s);
}
