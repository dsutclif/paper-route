// Paper Route audio graph. Targets any BaseAudioContext (realtime or Offline) so it can be rendered headless.
import type { ZoneId } from '../types.ts';
import {
  ZONE_CFG, IONIAN, type ZoneCfg,
  EV_TICK, EV_BIRD, EV_HORN, EV_KEY, EV_PHONE, EV_DRIP, EV_COO, EV_PAGE, EV_THUMP, EV_SQUEAL, EV_STEP, EV_CRICKET,
} from './zones.ts';

export interface AudioFrame { speed: number; vy: number; held: boolean; indoor: number; danger: number; dt: number }

const MAXV = 24;
const ROOT = 50;            // D3: the single tonal centre
const SPEED_REF = 14;       // world speed that counts as "full speed" for the wind bed
const LETTER = [0, 2, 4, 2, 5];           // the "letter" motif, scale degrees above the register root
const LETTER_OFF = [0, 1, 2, 4, 6];       // step offsets of the motif notes
const PIZZ = [1, 0, 0.55, 0, 0.9, 0, 0.55, 0.3];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  readonly ctx: BaseAudioContext;
  clockFn: (() => number) | null = null;
  bedsOn = true;

  // buses
  private sumIn!: GainNode; private userGain!: GainNode; private outGain!: GainNode;
  private reverbIn!: GainNode; private wetGain!: GainNode;
  private musicGroup!: GainNode; private sfxGroup!: GainNode; private musicBus!: GainNode;
  private melBus!: GainNode; private rhythmBus!: GainNode; private sfxBus!: GainNode; private envBus!: GainNode;
  private envSend!: GainNode;
  // beds
  private windBP!: BiquadFilterNode; private windLP!: BiquadFilterNode; private windGain!: GainNode;
  private humLP!: BiquadFilterNode; private humGain!: GainNode;
  private airBP!: BiquadFilterNode; private airGain!: GainNode; private airLfo!: OscillatorNode;
  private rumLP!: BiquadFilterNode; private rumGain!: GainNode; private rumTrem!: OscillatorNode; private rumDepth!: GainNode;
  private scrapeBP!: BiquadFilterNode; private scrapeGain!: GainNode;
  private padOsc: OscillatorNode[] = []; private padLP!: BiquadFilterNode; private padGain!: GainNode;
  private noiseW!: AudioBuffer; private noiseP!: AudioBuffer;

  // state
  private cfg: ZoneCfg = ZONE_CFG.bedroom;
  zone: ZoneId = 'bedroom';
  private vend = new Float64Array(MAXV);
  private rs = 12345;
  private musicVol = 0.6; private sfxVol = 0.9; private muted = false;
  private nextStepT = 0; private step = 0; private melDeg = 9; private motifUntil = -1;
  private evNext = new Float64Array(3); private evKind = new Int32Array(3); private evRate = new Float64Array(3); private evReg = new Uint8Array(3);
  private ended = false;
  private acc = 1;
  private rhythmLvl = 0; private danger = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(ctx: BaseAudioContext, seed = 12345) {
    this.ctx = ctx; this.rs = seed >>> 0;
    this.build();
  }

  // ---------------------------------------------------------------- utils
  now(): number { return this.clockFn ? this.clockFn() : this.ctx.currentTime; }
  private rnd(): number {
    this.rs = (this.rs + 0x6D2B79F5) >>> 0;
    let t = this.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  private rr(a: number, b: number) { return a + (b - a) * this.rnd(); }
  private sp(p: AudioParam, v: number, tau: number, t = this.now()) { p.setTargetAtTime(v, t, tau); }
  private take(t: number, dur: number, prio: boolean): boolean {
    let idx = 0, best = Infinity;
    for (let i = 0; i < MAXV; i++) {
      const v = this.vend[i]!;
      if (v <= t) { this.vend[i] = t + dur; return true; }
      if (v < best) { best = v; idx = i; }
    }
    if (prio) { this.vend[idx] = t + dur; return true; }
    return false;
  }
  private g(v: number, bus?: AudioNode): GainNode { const n = this.ctx.createGain(); n.gain.value = v; if (bus) n.connect(bus); return n; }

  // ---------------------------------------------------------------- build
  private makeNoise(pink: boolean): AudioBuffer {
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 4);
    const b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = this.rnd() * 2 - 1;
      if (!pink) { d[i] = w; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    const f = Math.floor(sr * 0.05);   // crossfade the loop seam
    for (let i = 0; i < f; i++) { const a = i / f; d[i] = d[i]! * a + d[n - f + i]! * (1 - a); }
    return b;
  }
  private makeIR(): AudioBuffer {
    const sr = this.ctx.sampleRate, len = Math.floor(sr * 2.8);
    const b = this.ctx.createBuffer(2, len, sr), pre = Math.floor(sr * 0.012);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / sr;
        const k = 0.78 - 0.6 * Math.min(1, t / 2.4);          // darker as it decays
        lp += ((this.rnd() * 2 - 1) - lp) * k;
        d[i] = lp * Math.exp(-t * 2.5) * Math.min(1, t * 90);
      }
    }
    return b;
  }
  private noiseSrc(buf: AudioBuffer): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; return s;
  }
  private build() {
    const c = this.ctx;
    this.noiseW = this.makeNoise(false); this.noiseP = this.makeNoise(true);

    // master chain: sum -> user gain -> compressor -> limiter -> tanh soft clip -> out (0.86 => always < -1 dBFS)
    this.sumIn = this.g(1);
    this.userGain = this.g(1);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.22;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -5; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 1.15);
    shaper.curve = curve;
    this.outGain = this.g(0.86);
    this.sumIn.connect(this.userGain); this.userGain.connect(comp); comp.connect(lim); lim.connect(shaper);
    shaper.connect(this.outGain); this.outGain.connect(c.destination);

    // shared reverb (procedural IR)
    this.reverbIn = this.g(1);
    const conv = c.createConvolver(); conv.normalize = true; conv.buffer = this.makeIR();
    this.wetGain = this.g(0.3, this.sumIn);
    this.reverbIn.connect(conv); conv.connect(this.wetGain);

    // music
    this.musicGroup = this.g(this.musicVol * 0.55, this.sumIn);
    this.musicGroup.connect(this.g(0.5, this.reverbIn));
    this.musicBus = this.g(1, this.musicGroup);
    const melLP = c.createBiquadFilter(); melLP.type = 'lowpass'; melLP.frequency.value = 5200; melLP.Q.value = 0.3;
    this.melBus = this.g(0.5); this.melBus.connect(melLP); melLP.connect(this.musicBus);
    this.rhythmBus = this.g(0, this.musicBus);

    // sfx + environment
    this.sfxGroup = this.g(this.sfxVol, this.sumIn);
    this.sfxGroup.connect(this.g(0.3, this.reverbIn));
    this.sfxBus = this.g(1, this.sfxGroup);
    this.envBus = this.g(0.8, this.sfxGroup);
    this.envSend = this.g(0.2, this.reverbIn); this.envBus.connect(this.envSend);

    // wind
    const ws = this.noiseSrc(this.noiseP); this.windBP = c.createBiquadFilter(); this.windBP.type = 'bandpass';
    this.windBP.frequency.value = 500; this.windBP.Q.value = 0.6;
    this.windLP = c.createBiquadFilter(); this.windLP.type = 'lowpass'; this.windLP.frequency.value = 9000;
    this.windGain = this.g(0);
    ws.connect(this.windBP); this.windBP.connect(this.windLP); this.windLP.connect(this.windGain); this.windGain.connect(this.envBus);
    ws.start(0, 0.3);

    // zone beds: hum (lowpassed pink), air (bandpassed white, slow LFO), rumble (lowpassed pink, tremolo)
    const hs = this.noiseSrc(this.noiseP); this.humLP = c.createBiquadFilter(); this.humLP.type = 'lowpass'; this.humLP.frequency.value = 200;
    this.humGain = this.g(0); hs.connect(this.humLP); this.humLP.connect(this.humGain); this.humGain.connect(this.envBus); hs.start(0, 1.1);
    const as = this.noiseSrc(this.noiseW); this.airBP = c.createBiquadFilter(); this.airBP.type = 'bandpass'; this.airBP.frequency.value = 1500;
    this.airGain = this.g(0); const airAm = this.g(0.7);
    this.airLfo = c.createOscillator(); this.airLfo.frequency.value = 0.1; const airDepth = this.g(0.3);
    this.airLfo.connect(airDepth); airDepth.connect(airAm.gain); this.airLfo.start();
    as.connect(this.airBP); this.airBP.connect(airAm); airAm.connect(this.airGain); this.airGain.connect(this.envBus); as.start(0, 2.0);
    const rs = this.noiseSrc(this.noiseP); this.rumLP = c.createBiquadFilter(); this.rumLP.type = 'lowpass'; this.rumLP.frequency.value = 100;
    this.rumLP.Q.value = 1.2; this.rumGain = this.g(0); const rumAm = this.g(0.7);
    this.rumTrem = c.createOscillator(); this.rumTrem.frequency.value = 5; this.rumDepth = this.g(0); this.rumTrem.connect(this.rumDepth);
    this.rumDepth.connect(rumAm.gain); this.rumTrem.start();
    rs.connect(this.rumLP); this.rumLP.connect(rumAm); rumAm.connect(this.rumGain); this.rumGain.connect(this.envBus); rs.start(0, 0.7);

    // scrape loop (paper on a surface)
    const ss = this.noiseSrc(this.noiseW); this.scrapeBP = c.createBiquadFilter(); this.scrapeBP.type = 'bandpass';
    this.scrapeBP.frequency.value = 2400; this.scrapeBP.Q.value = 1.1;
    const scAm = this.g(0.65); const scLfo = c.createOscillator(); scLfo.frequency.value = 17; const scDepth = this.g(0.35);
    scLfo.connect(scDepth); scDepth.connect(scAm.gain); scLfo.start();
    this.scrapeGain = this.g(0);
    ss.connect(this.scrapeBP); this.scrapeBP.connect(scAm); scAm.connect(this.scrapeGain); this.scrapeGain.connect(this.sfxBus); ss.start(0, 0.4);

    // pad: 3 voices x 2 detuned saws, persistent; chords glide
    this.padLP = c.createBiquadFilter(); this.padLP.type = 'lowpass'; this.padLP.frequency.value = 1500; this.padLP.Q.value = 0.5;
    this.padGain = this.g(0.07); this.padLP.connect(this.padGain); this.padGain.connect(this.musicBus);
    const breathe = c.createOscillator(); breathe.frequency.value = 0.07; const bd = this.g(260);
    breathe.connect(bd); bd.connect(this.padLP.frequency); breathe.start();
    for (let i = 0; i < 6; i++) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = i % 2 ? 7 : -7; o.frequency.value = mtof(ROOT + 4 * (i >> 1));
      const v = this.g(0.33); o.connect(v); v.connect(this.padLP); o.start(); this.padOsc.push(o);
    }
    this.applyZone('bedroom', true);
  }

  // ---------------------------------------------------------------- voices
  private degMidi(deg: number): number {
    const oct = Math.floor(deg / 7), idx = deg - oct * 7;
    return ROOT + 12 * oct + this.cfg.mode[idx]!;
  }
  private pluck(t: number, midi: number, vel: number, decay: number, bus: AudioNode, wet = 0) {
    const c = this.ctx, f = mtof(midi);
    const car = c.createOscillator(), mod = c.createOscillator();
    car.frequency.value = f; mod.frequency.value = f * 2;
    const mg = c.createGain(); mg.gain.setValueAtTime(f * vel * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * 0.04, t + decay * 0.45);
    mod.connect(mg); mg.connect(car.frequency);
    const env = c.createGain(); env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel * 0.5, t + 0.006); env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    car.connect(env); env.connect(bus);
    if (wet > 0) env.connect(this.g(wet, this.reverbIn));
    car.start(t); mod.start(t); car.stop(t + decay + 0.05); mod.stop(t + decay + 0.05);
  }
  private celesta(t: number, midi: number, vel: number, dur: number, bus: AudioNode, wet = 0.3) {
    const c = this.ctx, f = mtof(midi);
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.frequency.value = f; o2.frequency.value = f * 4;
    const e1 = c.createGain(), e2 = c.createGain();
    e1.gain.setValueAtTime(0.0001, t); e1.gain.linearRampToValueAtTime(vel * 0.4, t + 0.004); e1.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    e2.gain.setValueAtTime(0.0001, t); e2.gain.linearRampToValueAtTime(vel * 0.09, t + 0.003); e2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.25);
    o1.connect(e1); o2.connect(e2); e1.connect(bus); e2.connect(bus);
    if (wet > 0) e1.connect(this.g(wet, this.reverbIn));
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur * 0.3 + 0.05);
  }
  private bell(t: number, f: number, vel: number, dur: number, bus: AudioNode, wet = 0.3) {
    const c = this.ctx, P = [1, 2.76, 5.4], G = [1, 0.4, 0.12], D = [1, 0.55, 0.3];
    const mix = c.createGain(); mix.connect(bus); if (wet > 0) mix.connect(this.g(wet, this.reverbIn));
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * P[i]!;
      const d = dur * D[i]!;
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(vel * G[i]! * 0.5, t + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(e); e.connect(mix); o.start(t); o.stop(t + d + 0.05);
    }
  }
  private soft(t: number, midi: number, vel: number, att: number, dur: number, bus: AudioNode, wet = 0.5) {
    const c = this.ctx, f = mtof(midi);
    const o1 = c.createOscillator(), o2 = c.createOscillator(), e = c.createGain();
    o1.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f * 2.005;
    const g2 = this.g(0.25); o2.connect(g2); g2.connect(e); o1.connect(e);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(vel, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    e.connect(bus); if (wet > 0) e.connect(this.g(wet, this.reverbIn));
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  private burst(t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, gain: number,
    bus: AudioNode, pan = 0, att = 0.004, wet = 0, pink = false) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = pink ? this.noiseP : this.noiseW;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const e = c.createGain(); e.gain.setValueAtTime(0.0001, t);
    e.gain.linearRampToValueAtTime(gain, t + Math.min(att, dur * 0.5)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(e);
    let out: AudioNode = e;
    if (pan !== 0) { const p = c.createStereoPanner(); p.pan.value = pan; e.connect(p); out = p; }
    out.connect(bus); if (wet > 0) out.connect(this.g(wet, this.reverbIn));
    s.start(t, this.rnd() * 3.5, dur + 0.05);
  }
  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, att: number,
    bus: AudioNode, pan = 0, wet = 0) {
    const c = this.ctx, o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const e = c.createGain(); e.gain.setValueAtTime(0.0001, t);
    e.gain.linearRampToValueAtTime(gain, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e);
    let out: AudioNode = e;
    if (pan !== 0) { const p = c.createStereoPanner(); p.pan.value = pan; e.connect(p); out = p; }
    out.connect(bus); if (wet > 0) out.connect(this.g(wet, this.reverbIn));
    o.start(t); o.stop(t + dur + 0.05);
  }
  private duck(to: number, hold: number, rel: number) {
    const t = this.now(), p = this.musicBus.gain;
    p.cancelScheduledValues(t); p.setTargetAtTime(to, t, 0.04); p.setTargetAtTime(1, t + hold, rel);
  }

  // ---------------------------------------------------------------- zone
  private applyZone(z: ZoneId, instant: boolean) {
    this.zone = z; const c = ZONE_CFG[z]; this.cfg = c;
    const tau = instant ? 0.001 : 0.5, t = this.now(), b = this.bedsOn ? 1 : 0;
    this.sp(this.humLP.frequency, c.humF, tau, t); this.sp(this.humGain.gain, c.humG * b, tau, t);
    this.sp(this.airBP.frequency, c.airF, tau, t); this.sp(this.airBP.Q, c.airQ, tau, t);
    this.sp(this.airGain.gain, c.airG * b, tau, t); this.sp(this.airLfo.frequency, c.airLfo, tau, t);
    this.sp(this.rumLP.frequency, c.rumF, tau, t); this.sp(this.rumGain.gain, c.rumG * b, tau, t);
    if (c.rumTrem > 0) this.sp(this.rumTrem.frequency, c.rumTrem, tau, t);
    this.sp(this.rumDepth.gain, c.rumDepth, tau, t);
    this.sp(this.wetGain.gain, 0.1 + c.rev * 0.5, tau, t);
    this.sp(this.envSend.gain, 0.1 + c.rev * 0.5, tau, t);
    this.sp(this.padGain.gain, 0.07 * c.padGain * b, tau, t);
    this.ended = false;
    this.padChord(this.step >> 4, t, instant ? 0.001 : 0.4);
    for (let i = 0; i < 3; i++) {
      const ev = c.ev[i];
      if (ev) { this.evKind[i] = ev.kind; this.evRate[i] = ev.rate; this.evReg[i] = ev.regular ? 1 : 0; this.evNext[i] = t + 0.3 + this.rnd() / ev.rate; }
      else { this.evKind[i] = 0; this.evNext[i] = Infinity; }
    }
  }
  setZone(z: ZoneId, instant = false) { this.applyZone(z, instant); }

  private padChord(chordIdx: number, t: number, tau: number) {
    const c = this.cfg, root = c.chords[chordIdx % c.chords.length]!;
    for (let v = 0; v < 3; v++) {
      const f = mtof(this.degMidi(root + 2 * v));
      for (let k = 0; k < 2; k++) this.padOsc[v * 2 + k]!.frequency.setTargetAtTime(f, t, tau);
    }
  }

  // ---------------------------------------------------------------- scheduler ("tale of two clocks")
  start() {
    if (this.timer !== null) return;
    this.nextStepT = this.now() + 0.08;
    this.timer = setInterval(() => this.pump(this.ctx.currentTime + 0.16), 30);
  }
  stop() { if (this.timer !== null) { clearInterval(this.timer); this.timer = null; } }
  startOffline() { this.nextStepT = 0.05; }

  pump(horizon: number) {
    if (!this.bedsOn) return;
    const now = this.now();
    if (this.timer !== null && this.nextStepT < now - 0.3) this.nextStepT = now + 0.05;
    if (!this.ended) {
      while (this.nextStepT < horizon) {
        const sd = 60 / this.cfg.bpm / 2;
        const sw = (this.step & 1) ? this.cfg.swing * sd : 0;
        this.musicStep(this.step, this.nextStepT + sw, sd);
        this.nextStepT += sd; this.step++;
      }
    }
    for (let i = 0; i < 3; i++) {
      const k = this.evKind[i]!;
      if (k === 0) continue;
      while (this.evNext[i]! < horizon) {
        this.ambEvent(k, this.evNext[i]!);
        const mean = 1 / this.evRate[i]!;
        this.evNext[i] = this.evNext[i]! + (this.evReg[i] ? mean * this.rr(0.9, 1.1) : -Math.log(1 - this.rnd() * 0.98) * mean + 0.4);
      }
    }
  }

  private musicStep(step: number, t: number, sd: number) {
    const c = this.cfg, inBar = step & 7, bar = step >> 3;
    const chordIdx = (step >> 4) % c.chords.length, root = c.chords[chordIdx]!;
    if ((step & 15) === 0) this.padChord(chordIdx, t, 0.35);
    if (c.bass > 0 && inBar === 0 && this.take(t, 1, false)) {
      const f = mtof(this.degMidi(root - 7));
      this.tone(t, 'sine', f, f, 1.0, 0.22 * c.bass, 0.01, this.musicBus, 0, 0.1);
    }
    // the letter motif: every 4 bars on plucks, doubled by celesta every 8
    if ((bar & 3) === 3 && inBar === 0) {
      this.motifUntil = step + 8;
      for (let i = 0; i < LETTER.length; i++) {
        const tt = t + LETTER_OFF[i]! * sd, m = this.degMidi(7 + LETTER[i]!);
        if (this.take(tt, 2, false)) this.pluck(tt, m, 0.5 * c.melGain, Math.max(0.5, c.decay * 1.2), this.melBus, 0.3);
        if ((bar & 7) === 7 && this.take(tt, 2, false)) this.celesta(tt + 0.01, m + 12, 0.35, 1.6, this.melBus, 0.4);
      }
    }
    // wandering melody, drawn to chord tones
    if (step >= this.motifUntil && this.rnd() < c.melody * (0.3 + PIZZ[inBar]! * 0.5 + ((inBar & 1) ? 0 : 0.3)) * (1 - 0.3 * this.danger)) {
      let d = this.melDeg;
      if (this.rnd() < 0.55) {
        for (let tries = 0; tries < 6; tries++) {
          const cand = d + ((this.rnd() * 7) | 0) - 3;
          const r = (((cand - root) % 7) + 7) % 7;
          if (r === 0 || r === 2 || r === 4) { d = cand; break; }
        }
      } else d += this.rnd() < 0.5 ? -1 : 1;
      d = Math.max(7, Math.min(15, d)); this.melDeg = d;
      const vel = (0.3 + this.rnd() * 0.25) * c.melGain;
      if (this.take(t, c.decay, false)) this.pluck(t, this.degMidi(d), vel, c.decay, this.melBus, 0.25);
    }
    // celesta sparkle
    if (inBar !== 0 && this.rnd() < 0.035 && this.take(t, 1.5, false)) {
      this.celesta(t, this.degMidi(14 + ((this.rnd() * 5) | 0)), 0.22, 1.4, this.melBus, 0.5);
    }
    // rhythmic layer: soft pizzicato + ticks, level follows danger / zone pulse
    if (this.rhythmLvl > 0.04) {
      const p = PIZZ[inBar]!;
      if (p > 0) {
        if (this.take(t, 0.3, false)) this.pluck(t, this.degMidi(inBar === 4 ? root + 4 : root) + ((inBar === 2 || inBar === 6) ? 12 : 0), 0.45 * p, 0.2, this.rhythmBus, 0.08);
      } else if (this.take(t, 0.05, false)) this.burst(t, 0.035, 'highpass', 5200, 5200, 0.7, 0.05, this.rhythmBus);
    }
  }

  // ---------------------------------------------------------------- ambience events
  private lp(f: number, type: BiquadFilterType = 'lowpass', q = 0.7): BiquadFilterNode {
    const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(this.envBus); return n;
  }
  private ambEvent(k: number, t: number) {
    const env = this.envBus;
    switch (k) {
      case EV_TICK: if (this.take(t, 0.1, false)) {
        this.burst(t, 0.03, 'bandpass', 2400, 2000, 4, 0.05, env, -0.2, 0.001, 0.05);
        this.tone(t, 'sine', 900, 700, 0.03, 0.02, 0.001, env);
      } break;
      case EV_BIRD: if (this.take(t, 1.2, false)) {
        const n = 2 + ((this.rnd() * 4) | 0), f = this.rr(2600, 4200), pan = this.rr(-0.7, 0.7);
        for (let i = 0; i < n; i++)
          this.tone(t + i * this.rr(0.09, 0.15), 'sine', f * this.rr(0.9, 1.1), f * this.rr(1.15, 1.5), 0.07, 0.028, 0.008, env, pan, 0.25);
      } break;
      case EV_HORN: if (this.take(t, 1, false)) {
        const lp = this.lp(700);
        this.tone(t, 'sawtooth', 370, 368, 0.55, 0.035, 0.03, lp, 0.3); this.tone(t, 'sawtooth', 466, 464, 0.55, 0.03, 0.03, lp, 0.3);
      } break;
      case EV_KEY: if (this.take(t, 0.6, false)) {
        const n = 3 + ((this.rnd() * 6) | 0), pan = this.rr(-0.5, 0.5); let tt = t;
        for (let i = 0; i < n; i++) { this.burst(tt, 0.02, 'bandpass', this.rr(2800, 4200), 2500, 3, 0.07, env, pan, 0.001, 0.08); tt += this.rr(0.05, 0.16); }
      } break;
      case EV_PHONE: if (this.take(t, 1.4, false)) {
        const lp = this.lp(1800);
        for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) {
          this.tone(t + r * 0.7 + i * 0.16, 'square', 1400, 1400, 0.1, 0.012, 0.005, lp, 0.6, 0.3);
          this.tone(t + r * 0.7 + i * 0.16, 'square', 1100, 1100, 0.1, 0.012, 0.005, lp, 0.6, 0.3);
        }
      } break;
      case EV_DRIP: if (this.take(t, 1.6, false)) {
        const f = this.rr(1000, 1900);
        this.tone(t, 'sine', f * 1.3, f, 0.09, 0.05, 0.002, env, this.rr(-0.6, 0.6), 1.2);
        this.burst(t, 0.01, 'bandpass', 3500, 3500, 2, 0.03, env, 0, 0.001, 0.8);
      } break;
      case EV_COO: if (this.take(t, 1.5, false)) {
        const lp = this.lp(700), f = this.rr(330, 420);
        this.tone(t, 'triangle', f, f * 0.85, 0.16, 0.05, 0.03, lp, -0.4, 0.5);
        this.tone(t + 0.2, 'triangle', f * 1.05, f * 0.8, 0.22, 0.05, 0.03, lp, -0.4, 0.5);
        this.tone(t + 0.5, 'triangle', f, f * 0.82, 0.3, 0.04, 0.04, lp, -0.4, 0.5);
      } break;
      case EV_PAGE: if (this.take(t, 0.5, false)) {
        this.burst(t, 0.22, 'bandpass', 1800, 3600, 0.8, 0.05, env, this.rr(-0.4, 0.4), 0.06, 0.1);
        this.burst(t + 0.2, 0.02, 'bandpass', 3000, 3000, 2, 0.04, env, 0, 0.002, 0.1);
      } break;
      case EV_THUMP: if (this.take(t, 0.3, false)) {
        this.tone(t, 'sine', 90, 48, 0.18, 0.14, 0.004, env, 0, 0.05);
        this.burst(t, 0.1, 'lowpass', 300, 150, 0.7, 0.05, env, 0, 0.005, 0, true);
      } break;
      case EV_SQUEAL: if (this.take(t, 1.2, false)) {
        const lp = this.lp(2200, 'bandpass', 3), f = this.rr(1500, 2300);
        this.tone(t, 'sawtooth', f, f * 1.25, 1.0, 0.03, 0.15, lp, this.rr(-0.5, 0.5), 0.7);
      } break;
      case EV_STEP: if (this.take(t, 0.6, false)) {
        const pan = this.rr(-0.6, 0.6), n = 2 + ((this.rnd() * 3) | 0);
        for (let i = 0; i < n; i++) this.burst(t + i * 0.42, 0.06, 'lowpass', 400, 200, 0.7, 0.07, env, pan, 0.004, 1, true);
      } break;
      case EV_CRICKET: if (this.take(t, 0.3, false)) {
        const f = 4100 + this.rnd() * 300, pan = this.rr(-0.6, 0.6);
        for (let i = 0; i < 3; i++) this.tone(t + i * 0.055, 'sine', f, f, 0.03, 0.013, 0.004, env, pan);
      } break;
    }
  }

  // ---------------------------------------------------------------- per-frame (no allocation; params only, ~30 Hz)
  update(f: AudioFrame) {
    this.acc += f.dt; if (this.acc < 1 / 30) return; this.acc = 0;
    const t = this.now(), b = this.bedsOn ? 1 : 0, c = this.cfg;
    const spd = Math.max(0, Math.min(1.6, f.speed / SPEED_REF));
    const gust = Math.max(0, Math.min(1, -f.vy / 9));
    const ind = Math.max(0, Math.min(1, f.indoor)), dg = Math.max(0, Math.min(1, f.danger));
    this.danger = dg;
    this.sp(this.windGain.gain, (0.015 + 0.24 * Math.pow(spd, 1.6) + 0.1 * gust * (0.3 + spd)) * (f.held ? 1.1 : 1) * (1 - 0.6 * ind) * b, 0.12, t);
    this.sp(this.windBP.frequency, (350 + 1300 * spd + 900 * gust) * (f.held ? 1.12 : 1), 0.15, t);
    this.sp(this.windBP.Q, 0.5 + 0.5 * gust, 0.15, t);
    this.sp(this.windLP.frequency, 9000 - 8300 * ind, 0.25, t);
    this.rhythmLvl += (Math.max(c.baseRhythm, dg) - this.rhythmLvl) * 0.2;
    this.sp(this.rhythmBus.gain, this.rhythmLvl * 0.9, 0.25, t);
    this.sp(this.padLP.frequency, c.padCut * (1 + dg * 0.6), 0.3, t);
    this.sp(this.scrapeBP.frequency, 1800 + spd * 2200, 0.1, t);
    this.sp(this.wetGain.gain, 0.1 + c.rev * 0.5 + ind * 0.06, 0.4, t);
  }

  // ---------------------------------------------------------------- sfx
  flap(dir: -1 | 1) {
    const t = this.now() + 0.005, v = this.rr(0.8, 1.15), pan = dir * 0.35 + this.rr(-0.1, 0.1);
    this.take(t, 0.3, true);
    this.burst(t, 0.12, 'bandpass', 1300 * v, 2600 * v, 1.2, 0.32 * v, this.sfxBus, pan, 0.01, 0.08);
    this.burst(t + 0.07, 0.1, 'bandpass', 2200 * v, 1200 * v, 1.4, 0.2 * v, this.sfxBus, pan, 0.01, 0.08);
    this.burst(t, 0.2, 'lowpass', 500, 900, 0.7, 0.1, this.sfxBus, pan * 0.5, 0.05, 0, true);
  }
  turn() {
    const t = this.now() + 0.005;
    this.take(t, 0.5, true);
    this.burst(t, 0.22, 'bandpass', 700, 3800, 1.2, 0.3, this.sfxBus, -0.3, 0.07, 0.12);
    this.burst(t + 0.14, 0.24, 'bandpass', 3400, 900, 1.2, 0.26, this.sfxBus, 0.3, 0.05, 0.12);
  }
  scrape(on: boolean) { this.sp(this.scrapeGain.gain, on ? 0.2 : 0, 0.04); }
  nearMiss() {
    const t = this.now() + 0.005, pan = this.rr(-0.5, 0.5);
    this.take(t, 0.6, true);
    this.burst(t, 0.3, 'bandpass', 3000, 700, 0.9, 0.38, this.sfxBus, pan, 0.06, 0.15);
    this.bell(t + 0.05, 2349, 0.2, 0.55, this.sfxBus, 0.4);
  }
  crash() {
    const t = this.now() + 0.005;
    this.take(t, 0.8, true);
    for (let i = 0; i < 14; i++) {
      const tt = t + Math.pow(this.rnd(), 1.4) * 0.5;
      this.burst(tt, this.rr(0.02, 0.055), 'bandpass', this.rr(1500, 7000), this.rr(900, 4000), 2, 0.2 * (1 - i / 18), this.sfxBus, this.rr(-0.5, 0.5), 0.002, 0.05);
    }
    this.tone(t, 'sine', 140, 42, 0.3, 0.7, 0.004, this.sfxBus, 0, 0.1);
    this.burst(t, 0.3, 'lowpass', 500, 120, 0.8, 0.4, this.sfxBus, 0, 0.004, 0.05, true);
    this.duck(0.3, 0.9, 0.5);
  }
  respawn() {
    const t = this.now() + 0.005;
    this.take(t, 1, true);
    for (let i = 0; i < 9; i++) {
      const tt = t + i * 0.055 + this.rnd() * 0.03;
      this.burst(tt, this.rr(0.03, 0.07), 'bandpass', this.rr(1800, 5000), this.rr(1500, 4500), 2, 0.05 + i * 0.012, this.sfxBus, this.rr(-0.4, 0.4), 0.004, 0.08);
    }
    this.tone(t + 0.15, 'triangle', 330, 587, 0.6, 0.13, 0.1, this.sfxBus, 0, 0.45);
    this.tone(t + 0.15, 'sine', 660, 1175, 0.6, 0.04, 0.1, this.sfxBus, 0, 0.45);
  }
  windowPass() {
    const t = this.now() + 0.005;
    this.take(t, 3, true);
    this.burst(t, 0.75, 'bandpass', 300, 3600, 0.8, 0.42, this.sfxBus, 0, 0.3, 0.3);
    this.burst(t + 0.05, 0.6, 'highpass', 1500, 5000, 0.7, 0.12, this.sfxBus, 0, 0.28, 0.4);
    const ri = this.reverbIn.gain; ri.cancelScheduledValues(t); ri.setTargetAtTime(2.6, t, 0.12); ri.setTargetAtTime(1, t + 0.9, 0.9);
    const pg = this.padGain.gain, base = 0.07 * this.cfg.padGain * (this.bedsOn ? 1 : 0);
    pg.setTargetAtTime(base * 1.6, t, 0.2); pg.setTargetAtTime(base, t + 1.4, 0.8);
    const d = [4, 5, 7], off = [0.2, 0.45, 0.7], len = [1.2, 1.4, 2.6];
    for (let i = 0; i < 3; i++) {
      const m = this.degMidi(7 + d[i]!) + 12;
      this.celesta(t + off[i]!, m, 0.5, len[i]!, this.sfxBus, 0.8);
      this.soft(t + off[i]!, m - 12, 0.05, 0.04, len[i]! + 0.5, this.sfxBus, 0.9);
    }
  }
  checkpoint() {
    const t = this.now() + 0.005;
    this.take(t, 1.5, true);
    this.tone(t, 'sine', 190, 55, 0.14, 0.55, 0.002, this.sfxBus, 0, 0.05);
    this.burst(t, 0.09, 'lowpass', 1000, 200, 0.8, 0.4, this.sfxBus, 0, 0.002, 0.05, true);
    this.bell(t + 0.11, 1568, 0.3, 1.3, this.sfxBus, 0.4);
    this.bell(t + 0.22, 2093, 0.2, 1.1, this.sfxBus, 0.4);
  }
  letterLine() {
    const t = this.now() + 0.005;
    this.take(t, 2.4, true);
    for (let i = 0; i < 7; i++)
      this.burst(t + i * 0.055 + this.rnd() * 0.02, this.rr(0.025, 0.05), 'bandpass', this.rr(4500, 6500), this.rr(3500, 6000), 3, 0.05, this.sfxBus, this.rr(-0.2, 0.2), 0.003, 0.05);
    const tc = t + 0.42;
    for (let i = 0; i < 3; i++) this.soft(tc + i * 0.03, this.degMidi(7 + 2 * i), 0.09, 0.03, 2.2, this.sfxBus, 0.6);
    this.soft(tc, this.degMidi(14), 0.06, 0.03, 2.4, this.sfxBus, 0.6);
  }
  uiTap() { const t = this.now() + 0.003; this.take(t, 0.2, true); this.bell(t, 880, 0.2, 0.18, this.sfxBus, 0.1); }
  uiBack() {
    const t = this.now() + 0.003; this.take(t, 0.3, true);
    this.bell(t, 660, 0.18, 0.18, this.sfxBus, 0.1); this.bell(t + 0.07, 494, 0.15, 0.25, this.sfxBus, 0.1);
  }

  /** Music resolves into a full warm cadence (IV - V - I in D major) with a last statement of the letter motif. */
  ending() {
    const t = this.now() + 0.05;
    this.ended = true; this.cfg = { ...this.cfg, mode: IONIAN };
    const note = (d: number) => ROOT + 12 * Math.floor(d / 7) + IONIAN[((d % 7) + 7) % 7]!;
    const prog = [[3, 5, 7, 9], [4, 6, 8, 10], [0, 2, 4, 7]], lens = [2.6, 2.6, 8];
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 2.4;
      for (let k = 0; k < 4; k++) {
        this.take(tt, lens[i]!, true);
        this.soft(tt + k * 0.05, note(prog[i]![k]!), i === 2 ? 0.1 : 0.08, 0.35, lens[i]! + 0.5, this.musicBus, 0.6);
      }
    }
    const pt = t + 4.8;
    for (let v = 0; v < 3; v++) for (let k = 0; k < 2; k++) this.padOsc[v * 2 + k]!.frequency.setTargetAtTime(mtof(note(2 * v)), pt, 0.5);
    this.padLP.frequency.setTargetAtTime(2200, pt, 1); this.padGain.gain.setTargetAtTime(0.1, pt, 1);
    const mot = [0, 2, 4, 2, 7];
    for (let i = 0; i < mot.length; i++) {
      const tm = pt + 0.4 + i * 0.5;
      this.take(tm, 3, true);
      this.pluck(tm, note(7 + mot[i]!), 0.5, i === 4 ? 3.2 : 1.4, this.melBus, 0.6);
      this.celesta(tm + 0.01, note(14 + mot[i]!), 0.3, i === 4 ? 4 : 1.6, this.melBus, 0.7);
    }
    this.sp(this.wetGain.gain, 0.6, 1.2, pt);
  }

  // ---------------------------------------------------------------- mixer
  setMuted(m: boolean) { this.muted = m; this.sp(this.userGain.gain, m ? 0 : 1, 0.03); }
  setVolume(music: number, sfx: number) {
    this.musicVol = Math.max(0, Math.min(1, music)); this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.sp(this.musicGroup.gain, this.musicVol * 0.55, 0.05); this.sp(this.sfxGroup.gain, this.sfxVol, 0.05);
  }
  get isMuted() { return this.muted; }
}
