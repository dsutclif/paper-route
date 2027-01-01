// Touch, keyboard and optional one-button input -> flight commands. Landscape: screen halves. Portrait: 40/20/40.
// Two thumbs within 80 ms (or the centre strip, Space, W, Up) = a straight lift. Holding after a tap glides.
import { T } from './sim/tuning.ts';
import type { Cmd } from './sim/flight.ts';

type Tap = 0 | 1 | 2 | 3;
export class Input {
  oneButton = false;
  onTap: (() => void) | null = null;
  private held = new Map<number | string, { side: -1 | 0 | 1; t: number }>();
  private queue: { tap: Tap; t: number }[] = [];

  constructor(el: HTMLElement) {
    const side = (x: number): -1 | 0 | 1 => {
      if (this.oneButton) return 0;
      const u = x / innerWidth, c = innerWidth < innerHeight ? 0.1 : 0;
      return u < 0.5 - c ? -1 : u > 0.5 + c ? 1 : 0;
    };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.press(e.pointerId, side(e.clientX)); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(ev, (e) => this.held.delete(e.pointerId));
    const keys: Record<string, -1 | 0 | 1> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, Space: 0, KeyW: 0, ArrowUp: 0 };
    addEventListener('keydown', (e) => { if (e.code in keys) { e.preventDefault(); if (!e.repeat) this.press(e.code, this.oneButton ? 0 : keys[e.code]); } });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }

  private press(id: number | string, side: -1 | 0 | 1) {
    const now = performance.now() / 1000;
    this.onTap?.();
    for (const h of this.held.values()) if (h.side && side && h.side !== side && now - h.t < T.BOTH_WINDOW) { // second thumb landed: make it straight
      this.queue.length = 0; this.queue.push({ tap: 3, t: now }); this.held.set(id, { side: 0, t: now }); h.side = 0; return;
    }
    this.held.set(id, { side, t: now });
    this.queue.push({ tap: side < 0 ? 1 : side > 0 ? 2 : 3, t: now });
  }

  clear() { this.queue.length = 0; this.held.clear(); }

  read(cmd: Cmd) {
    const now = performance.now() / 1000, q = this.queue.shift();
    cmd.tap = q && now - q.t < 0.1 + 0.05 ? q.tap : 0;
    cmd.hold = false; cmd.holdSide = 0;
    for (const h of this.held.values()) if (now - h.t > T.HOLD_DELAY) { cmd.hold = true; cmd.holdSide = h.side; }
  }
}
