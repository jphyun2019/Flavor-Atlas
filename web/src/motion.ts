// Small motion helpers shared by every screen: play keyframes, press buttons, count numbers.
// One feel throughout: quick (90 to 320 ms), a small overshoot, positions on the 2 px grid.
import { burst, mid } from './fx';
import { RM } from './rm';

/** Overshoots a little and settles. */
export const SPRING = 'cubic-bezier(.3,1.6,.5,1)';
export const OUT = 'cubic-bezier(.2,.8,.3,1)';

/** Play keyframes on an element; resolves when done (or at once with reduced motion). */
export function play(el: Element, frames: Keyframe[], ms: number, o: KeyframeAnimationOptions = {}): Promise<void> {
  if (RM) return Promise.resolve();
  return el.animate(frames, { duration: ms, easing: OUT, fill: 'backwards', ...o }).finished.then(() => {}, () => {});
}

/** Land with a squash: for things that arrive (sprites, stars, tags). */
export const pop = (el: Element, delay = 0): Promise<void> => play(el, [
  { transform: 'scale(0)', offset: 0 }, { transform: 'scale(1.2,.9)', offset: 0.45 }, { transform: 'scale(.94,1.08)', offset: 0.7 }, { transform: 'scale(1)', offset: 1 },
], 300, { delay, easing: 'ease-out' });

/** A hop in place, for things that were poked. */
export const hop = (el: Element, h = 10, delay = 0): Promise<void> => play(el, [
  { transform: 'translateY(0) scale(1.12,.86)', offset: 0 }, { transform: `translateY(${-h}px) scale(.94,1.08)`, offset: 0.4 },
  { transform: 'translateY(0) scale(1.08,.9)', offset: 0.75 }, { transform: 'none', offset: 1 },
], 340, { delay, easing: 'ease-out' });

/** Bring a list in one after another; only the first `max` wait their turn. */
export function stagger(els: Iterable<Element>, step = 28, max = 12): void {
  let i = 0;
  for (const el of els) {
    void play(el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 200, { delay: Math.min(i, max) * step });
    i++;
  }
}

/** Fill a bar from empty (or `from`, in percent) to the width it already has. */
export function fillBar(i: HTMLElement | null, delay = 120, from = 0): void {
  if (i) void play(i, [{ width: from + '%' }, { width: i.style.width || '100%' }], 520, { delay });
}

/** Run f(0..1) every frame for ms; resolves at the end. `stop` ends it early at 1. */
export function tween(ms: number, f: (u: number) => void, stop: () => boolean = () => false): Promise<void> {
  if (RM || ms <= 0) { f(1); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const go = (now: number) => {
      const u = stop() ? 1 : Math.max(0, Math.min(1, (now - t0) / ms));
      f(u);
      if (u < 1) requestAnimationFrame(go); else res();
    };
    requestAnimationFrame(go);
  });
}

/* ---------- buttons ---------- */
/** Push a button down for a moment (a quick tap would otherwise never show it). */
export function press(b: HTMLElement): void {
  b.classList.add('press');
  setTimeout(() => b.classList.remove('press'), 110);
}

/** Every button in the game sinks when pressed; the main ones throw a few sparks from their edge. */
export function initPress(): void {
  // which hand is on the game: the focus ring shows only once keys are used (styles.css)
  const hand = (h: 'pointer' | 'keys') => { document.documentElement.dataset.hand = h; };
  hand('pointer');
  addEventListener('pointerdown', () => hand('pointer'), true);
  addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) hand('keys'); }, true);
  document.addEventListener('pointerdown', e => {
    const b = (e.target as Element).closest?.<HTMLElement>('button');
    if (!b || (b as HTMLButtonElement).disabled) return;
    press(b);
    if (b.matches('.mb.main, .dk.main')) {
      const r = mid(b);
      burst(r.x - r.w * 0.3, r.y - r.h / 2, { n: 2, speed: 90, arc: 0.5, life: 0.35 });
      burst(r.x + r.w * 0.3, r.y - r.h / 2, { n: 2, speed: 90, arc: 0.5, life: 0.35 });
    }
  });
}
