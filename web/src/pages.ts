// Page turns: a paper leaf folds over from one side of a panel to the other, uncovering what is
// under it. Forward peels the old page off to the left; back lays the new page down from the left.
// The leaf is drawn at one art pixel per 4 px block row, so its slanted edge steps cleanly.
import { UI_SCALE, canvas } from './pix';
import { RM } from './rm';
import { tween } from './motion';

const PAPER = ['#8f7a5a', '#cdb98f', '#efe6d4', '#f7f0e3', '#e3d8c2'];
const EDGE = '#3a2a1a';
/** How far the bottom of the fold runs ahead of the top, as a share of the height. */
const SLANT = 0.22;

let finish: (() => void) | null = null;
/** Jump a turn still in progress to its end. */
export function endTurn(): void { finish?.(); }

/**
 * Turn a leaf over `top` (the element being peeled off going forward, or laid down going back).
 * The caller has already put the other page underneath.
 */
export async function turn(top: HTMLElement, dir: 'forward' | 'back', ms = 460): Promise<void> {
  endTurn();
  if (RM) return;
  const r = top.getBoundingClientRect(), H = Math.ceil(r.height), W = Math.ceil(r.width);
  if (!W || !H) return;
  const { cv, c } = canvas(Math.ceil(W / UI_SCALE), Math.ceil(H / UI_SCALE));
  cv.className = 'leaf';
  cv.style.cssText = `left:${Math.round(r.left)}px;top:${Math.round(r.top)}px;width:${cv.width * UI_SCALE}px;height:${cv.height * UI_SCALE}px`;
  document.body.append(cv);
  const slant = H * SLANT;
  let stopped = false;
  finish = () => { stopped = true; };
  const mine = finish;
  const frame = (u: number) => {
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, k = dir === 'forward' ? e : 1 - e;
    // the fold at the top and bottom edges, from past the right side to past the left
    const ft = W + slant - (W + slant * 2) * k, fb = ft - slant;
    top.style.clipPath = `polygon(-40px -40px, ${ft}px -40px, ${ft}px 0, ${fb}px ${H}px, ${fb}px ${H + 40}px, -40px ${H + 40}px)`;
    c.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < cv.height; y += 2) {
      const f = Math.round((ft + (fb - ft) * (y / cv.height)) / UI_SCALE), w = Math.round((W / UI_SCALE - f) * 0.62);
      if (w <= 0) continue;
      const x0 = f - w;
      // shadows on the page still lying flat and on the one coming into view
      c.fillStyle = 'rgba(8,5,3,.35)'; c.fillRect(x0 - 5, y, 5, 2);
      c.fillStyle = 'rgba(8,5,3,.4)'; c.fillRect(f, y, 4, 2);
      c.fillStyle = 'rgba(8,5,3,.2)'; c.fillRect(f + 4, y, 6, 2);
      // the back of the leaf: outlined edge, flat paper, then it curls away into the fold
      c.fillStyle = PAPER[2]; c.fillRect(x0, y, w, 2);
      c.fillStyle = PAPER[4]; c.fillRect(x0 + Math.round(w * 0.35), y, Math.round(w * 0.2), 2);
      c.fillStyle = PAPER[3]; c.fillRect(x0 + Math.round(w * 0.68), y, Math.round(w * 0.14), 2);
      c.fillStyle = PAPER[1]; c.fillRect(f - Math.min(10, Math.round(w * 0.12)), y, 10, 2);
      c.fillStyle = PAPER[0]; c.fillRect(f - Math.min(4, w), y, Math.min(4, w), 2);
      c.fillStyle = EDGE; c.fillRect(x0, y, 1, 2); c.fillRect(f - 1, y, 1, 2);
      if (y === 0 || y >= cv.height - 2) c.fillRect(x0, y, w, 1);
    }
  };
  frame(0);
  await tween(ms, frame, () => stopped);
  cv.remove();
  top.style.clipPath = '';
  if (finish === mine) finish = null;
}
