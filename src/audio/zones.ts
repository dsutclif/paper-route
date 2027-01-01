// Per-zone audio palette: mode, tempo, chord loop, ambience beds and random ambience events.
import type { ZoneId } from '../types.ts';

export const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
export const IONIAN = [0, 2, 4, 5, 7, 9, 11];
export const MIXO = [0, 2, 4, 5, 7, 9, 10];
export const DORIAN = [0, 2, 3, 5, 7, 9, 10];
export const AEOL = [0, 2, 3, 5, 7, 8, 10];

// ambience event kinds
export const EV_TICK = 1, EV_BIRD = 2, EV_HORN = 3, EV_KEY = 4, EV_PHONE = 5, EV_DRIP = 6,
  EV_COO = 7, EV_PAGE = 8, EV_THUMP = 9, EV_SQUEAL = 10, EV_STEP = 11, EV_CRICKET = 12;

export interface EvCfg { kind: number; rate: number; regular: boolean }

export interface ZoneCfg {
  bpm: number; mode: number[]; chords: number[]; swing: number;
  melody: number;      // melody density 0..1
  melGain: number; decay: number; bass: number; baseRhythm: number;
  padCut: number; padGain: number; rev: number; indoor: boolean;
  humF: number; humG: number;
  airF: number; airQ: number; airG: number; airLfo: number;
  rumF: number; rumG: number; rumTrem: number; rumDepth: number;
  ev: EvCfg[];
}

const e = (kind: number, rate: number, regular = false): EvCfg => ({ kind, rate, regular });

export const ZONE_CFG: Record<ZoneId, ZoneCfg> = {
  bedroom: { bpm: 66, mode: LYDIAN, chords: [0, 4, 1, 4], swing: 0, melody: 0.32, melGain: 1, decay: 1.6, bass: 0, baseRhythm: 0,
    padCut: 1700, padGain: 1, rev: 0.25, indoor: true, humF: 260, humG: 0.05, airF: 3200, airQ: 0.6, airG: 0.012, airLfo: 0.1,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_TICK, 1, true), e(EV_BIRD, 0.4)] },
  rooftop: { bpm: 76, mode: MIXO, chords: [0, 3, 6, 4], swing: 0, melody: 0.4, melGain: 1, decay: 1.4, bass: 0, baseRhythm: 0,
    padCut: 1900, padGain: 1, rev: 0.3, indoor: false, humF: 220, humG: 0.09, airF: 1000, airQ: 0.5, airG: 0.05, airLfo: 0.17,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_BIRD, 0.45)] },
  street: { bpm: 84, mode: IONIAN, chords: [0, 5, 3, 4], swing: 0.1, melody: 0.42, melGain: 1, decay: 1.2, bass: 0.3, baseRhythm: 0.1,
    padCut: 1700, padGain: 0.9, rev: 0.2, indoor: false, humF: 300, humG: 0.16, airF: 1600, airQ: 0.5, airG: 0.03, airLfo: 0.12,
    rumF: 100, rumG: 0.06, rumTrem: 0.7, rumDepth: 0.2, ev: [e(EV_HORN, 0.04), e(EV_BIRD, 0.06)] },
  office: { bpm: 100, mode: IONIAN, chords: [0, 2, 3, 4], swing: 0.05, melody: 0.5, melGain: 0.95, decay: 0.32, bass: 0.35, baseRhythm: 0.3,
    padCut: 1500, padGain: 0.8, rev: 0.12, indoor: true, humF: 140, humG: 0.1, airF: 4200, airQ: 0.5, airG: 0.02, airLfo: 0.05,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_KEY, 0.55), e(EV_PHONE, 0.04)] },
  lightwell: { bpm: 60, mode: DORIAN, chords: [0, 3, 0, 6], swing: 0, melody: 0.3, melGain: 1, decay: 1.8, bass: 0, baseRhythm: 0,
    padCut: 1300, padGain: 1, rev: 0.85, indoor: false, humF: 160, humG: 0.05, airF: 700, airQ: 0.6, airG: 0.04, airLfo: 0.13,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_DRIP, 0.7), e(EV_COO, 0.16)] },
  library: { bpm: 58, mode: AEOL, chords: [0, 5, 2, 6], swing: 0, melody: 0.26, melGain: 0.9, decay: 1.7, bass: 0, baseRhythm: 0,
    padCut: 1100, padGain: 0.9, rev: 0.4, indoor: true, humF: 120, humG: 0.04, airF: 2200, airQ: 0.5, airG: 0.012, airLfo: 0.08,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_TICK, 0.8, true), e(EV_PAGE, 0.14)] },
  laundromat: { bpm: 104, mode: IONIAN, chords: [0, 3, 0, 4], swing: 0.2, melody: 0.52, melGain: 1, decay: 0.5, bass: 0.35, baseRhythm: 0.3,
    padCut: 1600, padGain: 0.8, rev: 0.22, indoor: true, humF: 220, humG: 0.05, airF: 2000, airQ: 0.5, airG: 0.012, airLfo: 0.07,
    rumF: 140, rumG: 0.26, rumTrem: 5.5, rumDepth: 0.35, ev: [e(EV_THUMP, 1.4, true)] },
  stairwell: { bpm: 72, mode: AEOL, chords: [0, 5, 3, 6], swing: 0, melody: 0.26, melGain: 0.9, decay: 1.2, bass: 0.6, baseRhythm: 0.35,
    padCut: 1000, padGain: 1, rev: 0.8, indoor: true, humF: 110, humG: 0.06, airF: 600, airQ: 0.7, airG: 0.04, airLfo: 0.09,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_STEP, 0.22), e(EV_DRIP, 0.1)] },
  subway: { bpm: 88, mode: AEOL, chords: [0, 0, 5, 6], swing: 0, melody: 0.2, melGain: 0.85, decay: 1, bass: 0.7, baseRhythm: 0.45,
    padCut: 900, padGain: 1, rev: 0.6, indoor: true, humF: 140, humG: 0.04, airF: 1300, airQ: 0.6, airG: 0.05, airLfo: 0.15,
    rumF: 110, rumG: 0.34, rumTrem: 3.2, rumDepth: 0.25, ev: [e(EV_SQUEAL, 0.07)] },
  nightroof: { bpm: 62, mode: IONIAN, chords: [0, 5, 3, 4], swing: 0, melody: 0.34, melGain: 1, decay: 1.9, bass: 0, baseRhythm: 0,
    padCut: 1800, padGain: 1.05, rev: 0.32, indoor: false, humF: 180, humG: 0.06, airF: 500, airQ: 0.5, airG: 0.045, airLfo: 0.1,
    rumF: 100, rumG: 0, rumTrem: 0, rumDepth: 0, ev: [e(EV_CRICKET, 2.1, true)] },
};
