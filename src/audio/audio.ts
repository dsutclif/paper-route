// Public audio API for Paper Route. All sound is procedural WebAudio (see engine.ts).
import type { ZoneId } from '../types.ts';
import { AudioEngine, type AudioFrame } from './engine.ts';

export type { AudioFrame };

export class GameAudio {
  private ctx: AudioContext | null = null;
  private eng: AudioEngine | null = null;
  private zone: ZoneId = 'bedroom';
  private muted = false;
  private mv = 0.6; private sv = 0.9;
  private suspended = false;

  constructor() {}

  /** Call inside a touchend/click handler: creates or resumes the AudioContext. */
  unlock(): void {
    if (!this.ctx) {
      const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      if (!AC) return;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
      this.eng = new AudioEngine(this.ctx);
      this.eng.setZone(this.zone, true); this.eng.setVolume(this.mv, this.sv); this.eng.setMuted(this.muted);
      // iOS: a silent buffer played inside the gesture fully unlocks output
      const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
      this.eng.start();
    }
    if (this.ctx.state !== 'running' && !this.suspended) void this.ctx.resume();
    else if (this.suspended) { this.suspended = false; void this.ctx.resume(); }
  }

  setZone(zone: ZoneId): void { this.zone = zone; this.eng?.setZone(zone); }
  update(f: AudioFrame): void { this.eng?.update(f); }
  flap(dir: -1 | 1): void { this.eng?.flap(dir); }
  turn(): void { this.eng?.turn(); }
  scrape(on: boolean): void { this.eng?.scrape(on); }
  nearMiss(): void { this.eng?.nearMiss(); }
  crash(): void { this.eng?.crash(); }
  respawn(): void { this.eng?.respawn(); }
  windowPass(): void { this.eng?.windowPass(); }
  checkpoint(): void { this.eng?.checkpoint(); }
  letterLine(): void { this.eng?.letterLine(); }
  uiTap(): void { this.eng?.uiTap(); }
  uiBack(): void { this.eng?.uiBack(); }
  ending(): void { this.eng?.ending(); }
  setMuted(m: boolean): void { this.muted = m; this.eng?.setMuted(m); }
  setVolume(music: number, sfx: number): void { this.mv = music; this.sv = sfx; this.eng?.setVolume(music, sfx); }
  suspend(): void { if (this.ctx && this.ctx.state === 'running') { this.suspended = true; void this.ctx.suspend(); } }
  resume(): void { if (this.ctx && this.suspended) { this.suspended = false; void this.ctx.resume(); } }
}
