// What quests, bounties and courses are written on. Quests are order tickets hanging from a kitchen's
// steel rail, bounties are wanted posters nailed to a wooden notice board, and a course is a strip of sea
// chart with a stop for every cook. Pixels by rule at one art pixel, shown at 2x.
import { BOAT, BOATP, CHART } from './chartart';
import { canvas, put, sprite } from './pix';
import { COURSE_COOKS } from './game/tables';

function draw(w: number, h: number, f: (x: number, y: number) => string | null): HTMLCanvasElement {
  const { cv, c } = canvas(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = f(x, y); if (col) put(c, x, y, col); }
  return cv;
}

/* ---------- order tickets ---------- */
const TOOTH = [0, 1, 2, 1];
/** Ticket paper with a torn lower edge. 14 x 13, slice 3 3 6 3, fill; the middle repeats every 8 px. */
const ticket = ([k, hi, f, lo]: string[]) => draw(14, 13, (x, y) => {
  const end = 12 - TOOTH[(x + 1) % 4];
  if (y > end) return null;
  if (y === end || y === 0 || x === 0 || x === 13) return k;
  return x === 1 || y === 1 ? hi : x === 12 || y === end - 1 ? lo : f;
});
/** The steel rail tickets hang from: a lit bar with a groove and its shadow on the paper. 8 x 9, repeat-x. */
const RAIL = ['#14171a', '#eef3f5', '#b9c3c9', '#98a4ab', '#5d686f', '#7f8b92', '#4a545a', '#14171a', 'rgba(20,12,6,.3)'];
const rail = () => draw(8, 9, (_, y) => RAIL[y]);

/* ---------- wanted posters ---------- */
const TORN = [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0];
/** Old paper with a few worn spots along its edges. 32 x 32, slice 4, fill; the middles repeat every 24 px. */
const poster = ([k, hi, f, lo]: string[]) => draw(32, 32, (x, y) => {
  const u = Math.min(x, 31 - x), v = Math.min(y, 31 - y);
  if (u + v < 3) return null;
  const d = Math.min(u - (v > 3 ? TORN[(x < 16 ? y : y + 9) % 24] : 0), v - (u > 3 ? TORN[(y < 16 ? x + 15 : x + 4) % 24] : 0));
  if (d < 0) return null;
  if (d === 0 || u + v === 3) return k;
  return d === 1 ? ((u < v ? x : y) < 16 ? hi : lo) : f;
});
/** Boards of the notice board, with seams and grain. 24 x 32, repeat. */
const boards = () => draw(24, 32, (x, y) => {
  const b = y >> 3, r = y % 8, seam = (b * 10 + 3) % 24;
  if (r === 7 || (x === seam && r < 7)) return '#432716';
  if (r === 0) return '#8d5f3a';
  if ((r === 3 && (x + b * 7) % 24 < 9) || (r === 5 && (x + b * 11) % 24 > 15)) return '#684125';
  return '#774c2c';
});
const nail = () => { const { cv, c } = canvas(5, 6); sprite(c, ['.kkk.', 'kHMMk', 'kMMDk', 'kMDDk', '.kkk.', '..s..'], { k: '#1c1a1a', H: '#f0f4f4', M: '#a8b0b4', D: '#6a7378', s: '#8a6236' }, 0, 0); return cv; };

/* ---------- the sea chart ---------- */
/** A chart's double border. 12 x 12, slice 5, no fill. */
const chartEdge = () => draw(12, 12, (x, y) => { const d = Math.min(x, 11 - x, y, 11 - y); return d === 0 || d === 2 ? CHART.ink : d < 5 ? CHART.sea : null; });
/** Open water: small waves on the chart paper. 32 x 20, repeat. */
const waves = () => {
  const { cv, c } = canvas(32, 20);
  put(c, 0, 0, CHART.sea, 32, 20);
  for (const [x, y] of [[4, 5], [20, 15]]) sprite(c, ['.ww...ww.', 'w..www..w'], { w: CHART.sea2 }, x, y);
  return cv;
};
const GAP = 12;
/** The way to a land: a stop for every cook, the part already sailed in red, the boat, and the cross at the end. */
export function route(n: number): HTMLCanvasElement {
  const { cv, c } = canvas(GAP * COURSE_COOKS + 17, 17), y = 13, at = (i: number) => 6 + i * GAP;
  for (let i = 0; i < COURSE_COOKS; i++) {
    const on = i < n;
    for (const d of [3, 7]) put(c, at(i) + d, y, on ? CHART.red : CHART.seam, 3, 1);
    if (i) put(c, at(i) - 1, y - 1, on ? CHART.red : CHART.seam, 3, 3);
  }
  sprite(c, ['kr...rk', 'rrr.rrr', '.rrrrr.', '..rrr..', '.rrrrr.', 'rrr.rrr', 'kr...rk'], { r: CHART.red, k: '#7c1f1a' }, at(COURSE_COOKS) - 3, y - 3);
  sprite(c, BOAT, BOATP, at(Math.min(n, COURSE_COOKS)) - 5, y - 9 + (n >= COURSE_COOKS ? -3 : 1));
  return cv;
}

/* ---------- small signs beside headings ---------- */
const sign = (rows: string[], pal: Record<string, string>) => { const { cv, c } = canvas(12, 12); sprite(c, rows, pal, 0, 0); return cv; };
export const sTicket = (): HTMLCanvasElement => sign(['kkkkkkkkkkkk', 'kSSSSSSSSSSk', 'kkkkkkkkkkkk', '..kPPPPPPk..', '..kPllllPk..', '..kPPPPPPk..', '..kPlllPPk..', '..kPPPPPPk..', '..kPrrPPPk..', '..kPPPPPPk..', '..kPkPPkPk..', '...k.kk.k...'],
  { k: '#2a2420', S: '#b9c3c9', P: '#fbf6ea', l: '#a89c8a', r: '#c9563c' });
export const sPoster = (): HTMLCanvasElement => sign(['....kkk.....', '.kkkkHkkkkk.', '.kPPkkkPPPk.', '.kPrrrrrrPk.', '.kPPPPPPPPk.', '.kPkkkkkkPk.', '.kPkooookPk.', '.kPkooookPk.', '.kPkkkkkkPk.', '.kPPllllPDk.', '.kPPPPPPDDk.', '.kkkkkkkkkk.'],
  { k: '#3e2412', H: '#e8eeee', P: '#e6c88f', D: '#c09a5e', r: '#a83224', o: '#f2b632', l: '#8a6236' });
export const sBoat = (): HTMLCanvasElement => { const { cv, c } = canvas(12, 12); sprite(c, BOAT, BOATP, 0, 1); put(c, 1, 10, '#7cb8e8', 3); put(c, 6, 10, '#7cb8e8', 4); put(c, 3, 11, '#4a86c8', 4); return cv; };

/** Installs the papers as CSS custom properties, like art.ts. */
export function installPapers(): void {
  const set = (k: string, cv: HTMLCanvasElement) => document.documentElement.style.setProperty(k, `url(${cv.toDataURL()})`);
  set('--a-ticket', ticket(['#6e6354', '#ffffff', '#f7f1e3', '#ddd2bc']));
  set('--a-ticket-gold', ticket(['#7a5410', '#fff8d0', '#ffe28a', '#e6b94a']));
  set('--a-ticket-old', ticket(['#4a4138', '#b3a897', '#a09584', '#877c6c']));
  set('--a-rail', rail());
  set('--a-poster', poster(['#4e2f16', '#f3dcab', '#e6c88f', '#c39d62']));
  set('--a-poster-gold', poster(['#5a3a0c', '#fff4c0', '#ffdc7c', '#dca338']));
  set('--a-boards', boards()); set('--a-nail', nail());
  set('--a-chart', chartEdge()); set('--a-waves', waves());
}
