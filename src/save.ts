// Progress and settings in localStorage. Every read survives blocked storage or an old shape.
export interface Save {
  act: number; stamps: Record<string, number>; bestFolds: number; finished: boolean; flew: boolean;
  oneButton: boolean; reduce: boolean | null; mute: boolean; haptics: boolean;
}
const KEY = 'paper-route.1';
const base: Save = { act: 0, stamps: {}, bestFolds: 0, finished: false, flew: false, oneButton: false, reduce: null, mute: false, haptics: true };
export const save: Save = { ...base };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* private mode: play without saving */ }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } }
export const reduceMotion = () => save.reduce ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
