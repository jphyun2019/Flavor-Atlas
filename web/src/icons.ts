// Moving versions of the toolbar icons (16 x 16 frames cut from the same hand-placed pixels), the
// simmering pot shown while something loads, and the serving dome of the reward scene.
import { K, iBasket, iBook, iJar, iLetter, iMap, iPot, iScroll, iShop } from './kit';
import { canvas, imgHtml, inDisc, put, sprite, up } from './pix';
import { RM } from './rm';

type Frames = HTMLCanvasElement[];

/** The envelope over a Post page with nothing on it. */
export const letter = (): string => imgHtml(up(iLetter()), 'px');

/** A copy with some rows (or columns) of the icon moved by whole pixels. */
function shift(src: HTMLCanvasElement, bands: [from: number, to: number, dx: number, dy: number][]): HTMLCanvasElement {
  const { cv, c } = canvas(src.width, src.height);
  for (const [a, b, dx, dy] of bands) c.drawImage(src, 0, a, src.width, b - a, dx, a + dy, src.width, b - a);
  return cv;
}
function columns(src: HTMLCanvasElement, bands: [from: number, to: number, dy: number][]): HTMLCanvasElement {
  const { cv, c } = canvas(src.width, src.height);
  for (const [a, b, dy] of bands) c.drawImage(src, a, 0, b - a, src.height, a, dy, b - a, src.height);
  return cv;
}

/** The lid lifts and drops while steam climbs. */
function potFrames(): Frames {
  const src = iPot(), W = '#ffffff';
  const wisps = [[[5, 3], [6, 2], [5, 1], [9, 3], [10, 2], [9, 1]], [[6, 3], [5, 2], [6, 1], [10, 3], [9, 2], [10, 1]], [[5, 2], [6, 1], [5, 0], [9, 2], [10, 1], [9, 0]], [[6, 2], [5, 1], [6, 0], [10, 2], [9, 1], [10, 0]]];
  return wisps.map((w, i) => {
    const up = i % 2, cv = shift(src, [[4, 9, 0, -up], [9, 16, 0, 0]]), c = cv.getContext('2d')!;
    if (up) put(c, 3, 8, '#2f3238', 10, 1); // the gap under the lid
    for (const [x, y] of w) put(c, x, y - up < 0 ? 0 : y - up, W);
    return cv;
  });
}

/** The scroll rolls shut and open again. */
function scrollFrames(): Frames {
  const src = iScroll();
  return [7, 4, 1, 4, 7].map(n => {
    const { cv, c } = canvas(16, 16), top = Math.floor((16 - (n + 9)) / 2);
    c.drawImage(src, 0, 1, 16, 4, 0, top, 16, 4);
    c.drawImage(src, 0, 5, 16, n, 0, top + 4, 16, n);
    c.drawImage(src, 0, 12, 16, 4, 0, top + 4 + n, 16, 4);
    return cv;
  });
}

/** The cover opens on a written page. */
function bookFrames(): Frames {
  const shut = iBook(), pal = { k: '#3e1416', r: '#c23a3f', D: '#7a1822', P: '#fff3d6', S: '#e0cba0', l: '#a08a6e' };
  const make = (rows: string[]) => { const { cv, c } = canvas(16, 16); sprite(c, rows, pal, 0, 0); return cv; };
  const half = make([
    '................', '....kkkkkkkkkk..', '...kPPPPPPPPPPk.', '.kkkPPPPPPPPPPk.', 'krrkPllllllPPPk.', 'krrkPPPPPPPPPPk.', 'krrkPlllllPPPPk.', 'krrkPPPPPPPPPPk.',
    'krrkPllllllPPPk.', 'krrkPPPPPPPPPPk.', 'krrkPllllPPPPPk.', 'kDrkPPPPPPPPPPk.', '.kDkPPPPPPPPSSk.', '..kkkkkkkkkkkkk.', '................', '................']);
  const open = make([
    '................', '................', '.kkkkkk..kkkkkk.', 'kPPPPPPkkPPPPPPk', 'kPllllPSkPllllPk', 'kPPPPPPSkPPPPPPk', 'kPlllPPSkPlllPPk', 'kPPPPPPSkPPPPPPk',
    'kPllllPSkPllllPk', 'kPPPPPPSkPPPPPPk', 'kPllPPPSkPlllPPk', 'kPPPPPPSkPPPPPPk', 'krrrrrrkkrrrrrrk', '.kkkkkkkkkkkkkk.', '................', '................']);
  const turn = make([
    '................', '.......kk.......', '.kkkkkkkPkkkkkk.', 'kPPPPPPkPkPPPPPk', 'kPllllPkPkllllPk', 'kPPPPPPkPkPPPPPk', 'kPlllPPkPkllPPPk', 'kPPPPPPkPkPPPPPk',
    'kPllllPkPkllllPk', 'kPPPPPPkPkPPPPPk', 'kPllPPPkPklllPPk', 'kPPPPPPSkPPPPPPk', 'krrrrrrkkrrrrrrk', '.kkkkkkkkkkkkkk.', '................', '................']);
  return [shut, half, open, turn, open, half];
}

/** The lid pops off the jar and settles. */
const jarFrames = (): Frames => { const s = iJar(); return [0, -1, 0, -1].map((d, i) => shift(s, [[0, 4, i === 3 ? 1 : 0, d], [4, 16, 0, 0]])); };
/** A ripple runs across the folds of the map. */
const mapFrames = (): Frames => { const s = iMap(); return [0, 1, 2, 3].map(k => columns(s, [[0, 6, k === 0 ? -1 : 0], [6, 11, k === 1 ? -1 : 0], [11, 16, k === 2 ? -1 : 0]])); };
/** The awning flaps along its edge. */
const shopFrames = (): Frames => { const s = iShop(); return [0, 1, 2, 1].map(k => { const cv = shift(s, [[0, 7, 0, 0], [7, 16, 0, 0]]), c = cv.getContext('2d')!; if (k) { const x = k === 1 ? 1 : 8; c.clearRect(x, 1, 7, 6); c.drawImage(s, x, 1, 7, 5, x, 2, 7, 5); c.drawImage(s, x, 1, 7, 1, x, 1, 7, 1); } return cv; }); };
const letterFrames = (): Frames => { const s = iLetter(); return [[0, 0], [0, -1], [1, -2], [0, -1]].map(([dx, dy]) => shift(s, [[2, 16, dx, dy]])); };
/** The produce bounces in the basket. */
const basketFrames = (): Frames => { const s = iBasket(); return [0, -1, 0, 0].map((d, i) => { const { cv, c } = canvas(16, 16); c.drawImage(s, 0, 0); if (d) { c.clearRect(4, 2, 9, 5); c.drawImage(s, 4, 3, 9, 5, 4, 2, 9, 5); } if (i === 2) c.drawImage(s, 0, 0); return cv; }); };

const MAKE: Record<string, () => Frames> = { E: potFrames, '1': scrollFrames, '2': bookFrames, '3': jarFrames, '4': mapFrames, '5': shopFrames, '6': letterFrames, '7': basketFrames };

/** A toolbar icon that plays while its button is hovered or focused, and once when used. */
export function liveIcon(key: string, still: HTMLCanvasElement): { el: HTMLCanvasElement; bind: (b: HTMLElement) => void; once: () => void } {
  const { cv, c } = canvas(16, 16);
  c.drawImage(still, 0, 0);
  let frames: Frames | null = null, timer = 0, i = 0, left = 0;
  const show = (f: HTMLCanvasElement) => { c.clearRect(0, 0, 16, 16); c.drawImage(f, 0, 0); };
  const stop = () => { clearInterval(timer); timer = 0; show(still); };
  const start = (loops: number) => {
    if (RM) return;
    frames ??= MAKE[key]?.() ?? null;
    if (!frames) return;
    left = loops * frames.length;
    if (timer) return;
    i = 0;
    timer = window.setInterval(() => { if (left-- <= 0) { stop(); return; } show(frames![i++ % frames!.length]); }, 110);
  };
  return {
    el: cv, once: () => start(1),
    bind: b => {
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') start(Infinity); });
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) start(2); });
      for (const ev of ['pointerleave', 'blur']) b.addEventListener(ev, () => { if (timer) stop(); });
    },
  };
}

/* ---------- waiting ---------- */
/** The pot simmering, `px` screen pixels per art pixel. Stops by itself once it leaves the page. */
export function simmer(px = 6): HTMLCanvasElement {
  const { cv, c } = canvas(16, 16), f = potFrames();
  cv.className = 'px simmer';
  cv.style.width = cv.style.height = 16 * px + 'px';
  loop(cv, 150, i => { c.clearRect(0, 0, 16, 16); c.drawImage(f[RM ? 0 : i % f.length], 0, 0); });
  return cv;
}
/** The recipe book leafing through its pages. */
export function leafing(px = 6): HTMLCanvasElement {
  const { cv, c } = canvas(16, 16), f = bookFrames(), seq = [2, 3, 2, 2, 3, 2];
  cv.className = 'px simmer';
  cv.style.width = cv.style.height = 16 * px + 'px';
  loop(cv, 180, i => { c.clearRect(0, 0, 16, 16); c.drawImage(f[RM ? 2 : seq[i % seq.length]], 0, 0); });
  return cv;
}
const FOOD = ['#c9563c', '#e8a05a', '#f2d48e', '#7f9e4a', '#8a3020', '#f3e9d8'];
/** A 24 x 24 tile being painted: a round dish appears pixel row by pixel row, then starts over in
 *  other colours. It shows that drawing is under way, not how far along it is. */
export function painting(k: number): HTMLCanvasElement {
  const { cv, c } = canvas(24, 24);
  cv.className = 'px';
  cv.style.width = cv.style.height = '96px';
  loop(cv, 45, i => {
    const n = RM ? 200 : i + k * 60, pass = Math.floor(n / 150), at = n % 150;
    c.clearRect(0, 0, 24, 24);
    for (let y = -8; y < 8; y++) for (let x = -10; x < 10; x++) {
      if (!inDisc(10, x, Math.round(y * 1.2))) continue;
      const order = (y + 8) * 7 + ((x + 10) * 5 + y * 3 + 40) % 16;
      if (order > at) continue;
      const rim = !inDisc(8, x, Math.round(y * 1.45));
      put(c, 12 + x, 12 + y, rim ? (y < 0 ? '#f3e9d8' : '#b9a684') : FOOD[(Math.floor((x + 10) / 4) + Math.floor((y + 8) / 3) * 2 + pass + k) % FOOD.length]);
    }
    // the brush tip at the row being painted, kept inside the tile
    const by = Math.min(21, 4 + Math.floor(at / 7)), bx = 3 + (at * 3) % 15;
    if (at < 112) { put(c, bx, by, '#f3e9d8', 2, 2); put(c, bx + 2, by - 2, '#8a5a2a', 2, 2); put(c, bx + 4, by - 4, '#c98a4a', 2, 2); }
  });
  return cv;
}
function loop(cv: HTMLCanvasElement, ms: number, f: (i: number) => void): void {
  let i = 0, seen = false;
  f(0);
  if (RM) return;
  const t = setInterval(() => {
    if (cv.isConnected) seen = true; else if (seen || i > 100) { clearInterval(t); return; }
    f(++i);
  }, ms);
}

/* ---------- the serving dome, 60 x 40: polished steel with a brass knob and rim ---------- */
export function dome(): HTMLCanvasElement {
  const { cv, c } = canvas(60, 40), R = 26, cx = 30, by = 35;
  for (let y = -R; y < 0; y++) for (let x = -R; x < R; x++) {
    if (!inDisc(R, x, y)) continue;
    const edge = !inDisc(R - 1, x, y), n = x / Math.sqrt(R * R - (y + 0.5) ** 2);
    put(c, cx + x, by + y, edge ? '#2f3238' : n < -0.86 ? '#8d99a2' : n < -0.66 ? '#b9c3ca' : n < -0.42 ? '#eef2f4' : n < -0.3 ? '#d6dde2' : n < 0.3 ? '#b9c3ca' : n < 0.62 ? '#8d99a2' : n < 0.86 ? '#626d76' : '#8d99a2');
  }
  put(c, 1, by, K.goldK, 58, 5);
  put(c, 2, by + 1, K.goldL, 56, 1); put(c, 2, by + 2, K.gold, 56, 1); put(c, 2, by + 3, K.goldD, 56, 1);
  sprite(c, ['.kkkkkk.', 'kLLMMMDk', 'kLMMMMDk', '.kMMDDk.', '..kDDk..', '.kLMMDk.'], { k: K.goldK, L: K.goldL, M: K.gold, D: K.goldD }, 26, 4);
  return cv;
}
