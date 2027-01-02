// All screens are post: a title letter, a postmark card between acts, a crumple slip, a pause sheet. Crisp DOM text.
import './ui.css';
import { ROUTE, type Act } from './journey.ts';
import { save, store, reduceMotion } from './save.ts';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { cls?: string } = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag), { cls, ...rest } = props;
  Object.assign(e, rest); if (cls) e.className = cls; e.append(...kids);
  return e;
};
function postmark(place: string, time: string) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 120 120'); s.setAttribute('class', 'mark'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<defs><path id="pa" d="M60 60m-41 0a41 41 0 1 1 82 0a41 41 0 1 1 -82 0"/></defs><g fill="none" stroke="currentColor"><circle cx="60" cy="60" r="55" stroke-width="3"/><circle cx="60" cy="60" r="34" stroke-width="2"/><path d="M26 52H94M26 69H94" stroke-width="2"/></g>
    <g fill="currentColor" font-family="Post, monospace"><text font-size="12.5"><textPath href="#pa"></textPath></text><text x="60" y="65.5" font-size="14" text-anchor="middle"></text></g>`;
  const t = s.querySelectorAll('text');
  const tp = t[0].firstElementChild!; tp.textContent = `${place.toUpperCase()} · PAPER ROUTE ·`; tp.setAttribute('textLength', '250');
  t[1].textContent = time;
  return s;
}

export interface UiHooks { start(act: number): void; next(): void; pause(): void; resume(): void; restartAct(): void; changed(): void; tap(): void }

export class Ui {
  private root = el('div', { id: 'ui' });
  private title = el('div', { id: 'title', cls: 'post hide' });
  private hint = el('div', { id: 'hint', cls: 'hide' });
  private hud = el('div', { id: 'hud', cls: 'hide' });
  private crashEl = el('div', { id: 'crash', cls: 'post hide' });
  private card = el('div', { id: 'card', cls: 'post hide' });
  private sheet = el('div', { id: 'sheet', cls: 'post hide' });
  private dart = el('i'); private route = el('div', { id: 'route' }); private st: HTMLElement[] = [];
  private bannerEl = el('div', { id: 'banner', cls: 'hide' });
  private h: UiHooks; private shown = 0; private bt = 0;

  constructor(h: UiHooks) {
    this.h = h;
    const pb = el('button', { id: 'pauseb', ariaLabel: 'Pause', onclick: () => h.pause() });
    this.hud.append(this.route, pb);
    this.root.append(this.hud, this.bannerEl, this.hint, this.title, this.crashEl, this.card, this.sheet);
    document.body.append(this.root);
  }
  private show(e: HTMLElement, on: boolean) { e.classList.toggle('hide', !on); e.inert = !on; }

  loading(msg: string) { this.hint.textContent = msg; this.show(this.hint, !!msg); }
  titleScreen() {
    const go = save.act > 0 ? 'Keep flying' : 'Let it go';
    this.title.replaceChildren(
      el('h1', {}, 'Paper Route'),
      el('p', {}, 'A letter for Grandma, folded into a dart. Carry it across the city before the light goes.'),
      el('div', { cls: 'row' }, el('button', { cls: 'go', onclick: () => this.h.start(save.act) }, go), el('button', { cls: 'link', onclick: () => this.h.pause() }, 'Settings')),
    );
    this.show(this.title, true); this.show(this.hud, false);
  }
  /** Opens an act: its postmark place and hour, then the handwriting, over the first safe seconds. */
  banner(act: Act) {
    this.bannerEl.replaceChildren(el('span', {}, `${act.place} · ${act.time}`), el('div', { cls: 'hand' }, act.name));
    this.show(this.bannerEl, true);
    clearTimeout(this.bt); this.bt = window.setTimeout(() => this.show(this.bannerEl, false), 2600);
  }
  /** Two good taps and the lesson is over. */
  learned() { this.show(this.hint, false); }
  flying(stamps: number, checks: number[], first: boolean) {
    for (const e of [this.title, this.crashEl, this.card, this.sheet]) this.show(e, false);
    for (const s of this.st) s.remove();
    this.st = Array.from({ length: stamps }, () => el('span', { cls: 'st' }));
    this.hud.lastElementChild!.before(...this.st);
    this.route.replaceChildren(...checks.map((c) => { const b = el('b'); b.style.left = `${c * 100}%`; return b; }), this.dart);
    this.show(this.hud, true);
    if (first) {
      this.hint.textContent = save.oneButton ? 'Tap anywhere to lift. Hold to glide.' : 'Tap left or right to lift that way. Hold to glide.';
      this.show(this.hint, true);
      clearTimeout(this.shown); this.shown = window.setTimeout(() => this.show(this.hint, false), 6000);
    } else this.show(this.hint, false);
  }
  progress(u: number, stamps: number) {
    this.dart.style.left = `${(u * 100).toFixed(1)}%`;
    this.st.forEach((s, i) => s.classList.toggle('on', !!(stamps & (1 << i))));
  }
  crash(text: string) {
    this.show(this.bannerEl, false);
    this.crashEl.replaceChildren(el('div', { cls: 'hand' }, text), el('small', {}, 'Tap to fold it again'));
    this.show(this.crashEl, true); this.show(this.hint, false);
  }
  clearCrash() { this.show(this.crashEl, false); }
  postcard(act: Act, folds: number, stamps: number, total: number, last: boolean) {
    const count = `${folds} ${folds === 1 ? 'fold' : 'folds'} · ${stamps} of ${total} stamps`;
    this.card.replaceChildren(el('p', { cls: 'hand' }, act.line), postmark(act.place, act.time),
      el('div', { cls: 'meta' }, count, el('button', { cls: 'go', onclick: () => this.h.next() }, last ? 'Home' : 'Fly on')));
    this.show(this.hint, false); this.show(this.hud, false); this.show(this.card, true);
    this.card.classList.remove('stampin'); void this.card.offsetWidth; this.card.classList.add('stampin');
  }
  pauseSheet(inFlight: boolean) {
    const row = (name: string, val: () => string, tap: () => void) => {
      const v = el('span', { cls: 'v' }, val());
      return el('button', { onclick: () => { tap(); store(); v.textContent = val(); this.h.changed(); this.h.tap(); } }, name, v);
    };
    const on = (b: boolean) => (b ? 'On' : 'Off');
    const kids: Node[] = [el('h2', {}, inFlight ? 'Caught on a ledge' : 'Settings')];
    kids.push(el('button', { cls: 'go', onclick: () => this.h.resume() }, inFlight ? 'Fly on' : 'Done'));
    if (inFlight) kids.push(el('button', { onclick: () => this.h.restartAct() }, 'Start this act again'));
    kids.push(
      row('Sound', () => on(!save.mute), () => { save.mute = !save.mute; }),
      row('One-thumb flying', () => on(save.oneButton), () => { save.oneButton = !save.oneButton; }),
      row('Calm camera', () => on(reduceMotion()), () => { save.reduce = !reduceMotion(); }),
      row('Vibration', () => on(save.haptics), () => { save.haptics = !save.haptics; }),
    );
    ROUTE.forEach((a, i) => { if (ROUTE.length > 1) kids.push(el('button', { disabled: i > save.act && !save.finished, onclick: () => this.h.start(i) }, a.name, el('span', { cls: 'v' }, a.time))); });
    this.sheet.replaceChildren(...kids);
    this.show(this.hint, false); this.show(this.title, false); this.show(this.sheet, true);
  }
  closeSheet() { this.show(this.sheet, false); }
}
