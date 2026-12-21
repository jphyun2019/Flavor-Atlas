// The loading cover: a dark screen with a simmering pot, opened and closed as a pixel iris. It is in
// index.html from the first paint, so a save (which reloads the page) reads as one scene change:
// the iris closes on the kitchen and opens on the map. Must not import the player or the map.
import { canvas, inDisc } from './pix';
import { RM } from './rm';
import { simmer } from './icons';

/** Screen pixels per block of the iris edge. */
const BLOCK = 8;
const DARK = '#15100d';
const el = (): HTMLElement => document.getElementById('cover')!;
let shut = true;

let done: () => void = () => {};
/** Resolves once the map has been shown for the first time. */
export const revealed = new Promise<void>(res => { done = res; });

/** Put the pot on the cover that index.html already shows. */
export function startCover(): void {
  el().replaceChildren(simmer(5));
}

function iris(x: number, y: number, open: boolean, ms: number): Promise<void> {
  const host = el();
  const w = Math.ceil(innerWidth / BLOCK), h = Math.ceil(innerHeight / BLOCK), cx = Math.round(x / BLOCK), cy = Math.round(y / BLOCK);
  const far = Math.ceil(Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy))) + 2;
  const { cv, c } = canvas(w, h);
  cv.style.cssText = `width:${w * BLOCK}px;height:${h * BLOCK}px;image-rendering:pixelated`;
  const ring = (r: number) => {
    c.fillStyle = DARK;
    c.fillRect(0, 0, w, h);
    for (let j = -r; j < r; j++) {
      let half = 0;
      while (half < r && inDisc(r, half, j)) half++;
      c.clearRect(cx - half, cy + j, half * 2, 1);
    }
  };
  ring(open ? 0 : far);
  host.replaceChildren(cv);
  host.classList.add('iris');
  host.hidden = false;
  return new Promise(res => {
    const t0 = performance.now();
    const go = (now: number) => {
      const u = Math.max(0, Math.min(1, (now - t0) / ms));
      // opening pauses at a small circle first, so the eye lands on what is inside it
      const k = open ? (u < 0.45 ? 0.16 * (1 - (1 - u / 0.45) ** 3) : 0.16 + 0.84 * ((u - 0.45) / 0.55) ** 2) : 1 - u * (2 - u);
      ring(Math.round(far * k));
      if (u < 1) requestAnimationFrame(go); else res();
    };
    requestAnimationFrame(go);
  });
}

/** Open the iris at a point of the page. Does nothing when already open. */
export async function openCover(x = innerWidth / 2, y = innerHeight / 2): Promise<void> {
  if (!shut) return;
  shut = false;
  if (!RM) await iris(x, y, true, 900);
  el().hidden = true;
  done();
}

/** Close the iris before the page reloads, ending on the simmering pot. */
export async function closeCover(x = innerWidth / 2, y = innerHeight / 2): Promise<void> {
  if (shut) return;
  shut = true;
  if (!RM) await iris(x, y, false, 420);
  const h = el();
  h.classList.remove('iris');
  h.replaceChildren(simmer(5));
  h.hidden = false;
}
