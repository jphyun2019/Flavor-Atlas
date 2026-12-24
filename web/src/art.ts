// UI art: textures, frames and small assets, all drawn here pixel by pixel and shown at 2x.
// Dark, muted surfaces (warm charcoal linen) let the colourful food sprites carry the screen;
// paper pages carry text; brass and one patterned band are the only ornament.
// Every source is tiny and hand-placed: patterns are fixed grids, never random noise.
import { canvas, put, sprite, type Ctx } from './pix';

export const C = {
  // charcoal linen panels
  d0: '#2b2420', d1: '#2f2823', d2: '#26201c', dIn: '#211b18', dLine: '#120e0c', dHi: '#4a3f37', dLo: '#1a1512',
  // warm grey item tiles (cooked) and dark tiles (locked)
  tFace: '#9c928b', tHi: '#bbb1a9', tLo: '#7d736c', tOut: '#3a332f',
  lFace: '#3d3632', lHi: '#4b433e', lLo: '#2e2825', lOut: '#1a1614',
  // paper
  p0: '#efe6d4', pL: '#f7f0e3', pD: '#e3d8c2', pEdge: '#b9a684', rule: '#bccde6', margin: '#e1867b',
  // brass
  b0: '#c99a4a', bH: '#f2d48e', bD: '#7a5a24', bK: '#3a2a10',
  // band
  i0: '#2d3a63', i1: '#3a4a7a', i2: '#4a5d93', iK: '#1d2645',
  cream: '#f3e9d8', soft: '#b8a99a', ink: '#3a2e26', red: '#d9453a',
};

const urls = new Map<string, string>();
function memo(k: string, f: () => HTMLCanvasElement): string {
  let u = urls.get(k);
  if (!u) { u = f().toDataURL(); urls.set(k, u); }
  return u;
}
function grid(w: number, h: number, f: (x: number, y: number) => string | null): HTMLCanvasElement {
  const { cv, c } = canvas(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = f(x, y); if (col) put(c, x, y, col); }
  return cv;
}
/** Distance in from the nearest edge; -1 for the cut outer corner pixel. */
function depth(x: number, y: number, w: number, h: number, cut = 1): number {
  const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y);
  if (dx + dy < cut) return -1;
  return Math.min(dx, dy);
}

/* ---------- textures (repeat) ---------- */

/** Charcoal linen: a 2-over-2 twill, very low contrast. 8 x 8. */
export const linen = () => memo('linen', () => grid(8, 8, (x, y) => ((x + y) % 4 === 0 ? C.d1 : (x - y + 8) % 8 === 2 ? C.d2 : C.d0)));
/** Deeper linen for inset wells. */
export const linenIn = () => memo('linenIn', () => grid(8, 8, (x, y) => ((x + y) % 4 === 0 ? '#251f1b' : C.dIn)));

/** Paper with short fibres at fixed spots. 16 x 16. */
export const paper = () => memo('paper', () => {
  const light = [[1, 2, 3], [9, 1, 2], [5, 6, 3], [12, 8, 2], [2, 11, 2], [8, 13, 3], [14, 4, 1]];
  const dark = [[4, 3, 2], [11, 5, 1], [0, 8, 2], [7, 10, 2], [13, 12, 2], [3, 14, 1]];
  const cv = grid(16, 16, () => C.p0), c = cv.getContext('2d')!;
  for (const [x, y, n] of light) put(c, x, y, C.pL, n, 1);
  for (const [x, y, n] of dark) put(c, x, y, C.pD, n, 1);
  return cv;
});

/** Dark pantry wall: vertical planks with seams and grain. 16 x 32. */
export const planks = () => memo('planks', () => grid(16, 32, (x, y) => {
  if (x === 0) return '#120c09';
  if (x === 1) return '#2a1e17';
  if ((x === 6 && y % 11 < 5) || (x === 11 && (y + 7) % 13 < 6)) return '#1a120e';
  if (y === 20 && x > 2 && x < 9) return '#120c09';
  return '#1f1611';
}));

/* ---------- 9-slice frames ---------- */

/** Dark panel, bound like a cook's journal: lit edge, a stitched seam all round, and leather corner
 *  patches held by brass rivets. 26 x 26, slice 9 (middles repeat every 4 px), no fill. */
export const panel = () => memo('panel', () => grid(26, 26, (x, y) => {
  const W = 26, d = depth(x, y, W, W);
  if (d < 0) return null;
  if (d === 0) return C.dLine;
  if (d === 1) return x === 1 || y === 1 ? C.dHi : C.dLo;
  const u = Math.min(x, W - 1 - x), v = Math.min(y, W - 1 - y), s = u + v;
  const tl = x < 13 && y < 13, br = x >= 13 && y >= 13;
  if (u < 9 && v < 9 && s <= 12) {
    // leather corner patch with a stitched hem and a brass rivet
    if ((u === 3 || u === 4) && (v === 3 || v === 4)) return u === 3 && v === 3 ? C.bH : u === 4 && v === 4 ? C.bK : tl ? C.b0 : C.bD;
    if (s === 12) return '#1a0d07';
    if (s === 11) return tl ? '#a06a44' : '#5a3422';
    if (s === 10 && u % 2 === 0) return '#e0c090';
    return br ? '#5a3422' : '#7a4a30';
  }
  if (d === 3) {
    // stitched seam: 2 px dashes, 2 px gaps, running along each edge
    const along = u === 3 ? y : x;
    return (along - 1) % 4 < 2 ? '#7a6a5c' : null;
  }
  return null;
}));

/** Header strap: tooled leather with a stitch row along each edge. 16 x 26 tile (repeat-x). */
export const band = () => memo('band', () => grid(16, 26, (x, y) => {
  if (y === 0 || y === 25) return '#1e0f08';
  if (y === 1) return '#9a6a46';
  if (y === 24) return '#3a2016';
  if ((y === 3 || y === 22) && x % 4 < 2) return '#d8b48a';
  if (y === 2 || y === 23) return '#4e2c1e';
  // tooled diamond lattice, pressed (dark) with a lit lower edge
  const a = (x + y) % 8, b = (x - y + 64) % 8;
  if (y > 5 && y < 20 && (a === 0 || b === 0)) return '#4a2a1c';
  if (y > 5 && y < 20 && (a === 1 || b === 7)) return '#704634';
  return y < 13 ? '#62402c' : '#5a3826';
}));

/** A red ribbon bookmark marking the open cuisine, 6 x 14. */
export const ribbon = () => memo('ribbon', () => grid(6, 14, (x, y) => {
  if (x === 5) return y === 0 || y === 13 ? null : '#4a120c';
  if (y === 0 || y === 13) return x < 2 ? null : '#4a120c';
  if (x < 2 && Math.abs(y - 6.5) > 4.5 - x) return null; // notch on the left end
  if (x < 2 && Math.abs(y - 6.5) > 3.5 - x) return '#4a120c';
  return y === 1 ? '#ef7a62' : y > 10 ? '#8e2a1e' : '#c23a2c';
}));

/** Small dark plate for HUD counters and labels. 8 x 8, slice 3, fill. */
export const plate = () => memo('plate', () => grid(8, 8, (x, y) => {
  const d = depth(x, y, 8, 8);
  if (d < 0) return null;
  if (d === 0) return C.dLine;
  if (d === 1) return y === 1 ? C.dHi : x === 1 ? '#3a312b' : C.dLo;
  return C.d0;
}));

/** Glazed kitchen tile: grout outline, bevel, a gloss glint in the top-left corner. Cream when found,
 *  dark slate when locked. 12 x 12, slice 5, fill. */
const GLAZE = { k: '#4a3c30', hi: '#fffaf0', lo: '#c4b394', f: '#ece0c6', f2: '#e4d6b8', g: '#ffffff' };
const SLATE = { k: '#0f0c0b', hi: '#4a4542', lo: '#191615', f: '#2d2927', f2: '#292523', g: '#57514d' };
export const tile = (locked = false) => memo('tile' + locked, () => grid(12, 12, (x, y) => {
  const T = locked ? SLATE : GLAZE, d = depth(x, y, 12, 12, 2);
  if (d < 0) return null;
  if (d === 0) return T.k;
  if (d === 1) return x === 1 || y === 1 ? T.hi : T.lo;
  if ((x === 2 && y === 3) || (x === 3 && y === 2) || (x === 2 && y === 4) || (x === 4 && y === 2)) return T.g;
  return y > 8 ? T.f2 : T.f;
}));

/** Rarity tiles: the tile with a metal rim and cut gems on the corners. 14 x 14, slice 6, fill. */
const RIM = {
  rare: { k: '#16264a', hi: '#dcebff', m: '#8fb2e6', m2: '#6f94d0', lo: '#3f62a0', gem: ['#0e1a36', '#5fd0f0', '#e8fbff'] },
  legendary: { k: '#3a2206', hi: '#fff2a8', m: '#f2b632', m2: '#ffd86a', lo: '#a8700f', gem: ['#3a0c0c', '#e2483a', '#ffc4b8'] },
};
export const rarityTile = (kind: 'rare' | 'legendary', locked = false) => memo(`rt${kind}${locked}`, () => {
  const R = RIM[kind], T = locked ? SLATE : GLAZE, f = T.f, hi = T.hi, lo = T.lo;
  const cv = grid(14, 14, (x, y) => {
    const d = depth(x, y, 14, 14, 2);
    if (d < 0) return null;
    if (d === 0) return R.k;
    if (d === 1) return x === 1 || y === 1 ? R.hi : R.lo;
    if (d === 2) return (x + y) % 2 ? R.m2 : R.m;
    if (d === 3) return R.k;
    if (d === 4) return y === 4 ? hi : y === 9 ? lo : f;
    return f;
  });
  const c = cv.getContext('2d')!;
  const [k, m, l] = R.gem;
  for (const [gx, gy] of [[0, 0], [10, 0], [0, 10], [10, 10]]) sprite(c, ['.kk.', 'kmlk', 'kmmk', '.kk.'], { k, m, l }, gx, gy);
  return cv;
});

/** Paper page edge with a hard drop shadow. 8 x 8, slice 3, no fill. */
export const pageEdge = () => memo('page', () => grid(8, 8, (x, y) => {
  if ((x === 7 && y < 2) || (y === 7 && x < 2)) return null;
  if (x >= 6 || y >= 6) return x >= 6 && y >= 6 ? 'rgba(10,6,4,.5)' : x === 6 || y === 6 ? C.pEdge : 'rgba(10,6,4,.5)';
  if (x === 0 || y === 0) return C.pEdge;
  return null;
}));

/** Button: face, lit top, dark lip at the bottom. 10 x 10, slice 4, fill. */
export const button = (face: string, hi: string, lo: string, out: string) => memo(`btn${face}${out}`, () => grid(10, 10, (x, y) => {
  const d = depth(x, y, 10, 10, 2);
  if (d < 0) return null;
  if (d === 0) return out;
  if (y >= 8) return lo;
  if (y === 1) return hi;
  return face;
}));


/** Pantry cubby: a dark wooden box, lit on the top-left rails, with a deep shadow inside. 12 x 12, slice 5, no fill. */
export const cubby = () => memo('cubby', () => grid(12, 12, (x, y) => {
  const d = depth(x, y, 12, 12);
  if (d < 0) return null;
  if (d === 0) return '#0b0705';
  if (d === 1) return x === 1 || y === 1 ? '#8a6040' : '#4a3020';
  if (d === 2) return x === 2 || y === 2 ? '#6a4630' : '#563826';
  if (d === 3) return '#3a2618';
  if (d === 4) return y === 4 ? '#060403' : '#0e0907';
  return null;
}));

/** Paper tag for labels on dark wood. 8 x 8, slice 3, fill. */
export const tag = () => memo('tag', () => grid(8, 8, (x, y) => {
  const d = depth(x, y, 8, 8);
  if (d < 0) return null;
  if (d === 0) return '#5a4630';
  if (d === 1) return y === 6 ? C.pD : C.pL;
  return C.p0;
}));

/** Small dark tab for entry numbers. 6 x 6, slice 2, fill. */
export const tab = () => memo('tab', () => grid(6, 6, (x, y) => {
  const d = depth(x, y, 6, 6);
  if (d < 0) return null;
  if (d === 0) return C.dLine;
  if (y === 1) return '#3e352f';
  return C.d2;
}));

/** One shelf level: 56 rows of open space, then a board seen from the front (lit top edge, grain,
 *  dark lip, shadow). 16 x 64 repeat, so shelves fall every 128 css px. */
export const board = () => memo('board', () => grid(16, 64, (x, y) => {
  y -= 56;
  if (y < 0) return null;
  if (y === 0) return '#9a6c46';
  if (y === 1) return '#6e4a30';
  if (y < 5) return y === 3 && (x % 7 === 2 || x % 7 === 3) ? '#4a3020' : '#5a3c28';
  if (y === 5) return '#24160e';
  if (y === 6) return 'rgba(0,0,0,.55)';
  return 'rgba(0,0,0,.28)';
}));

/** Install every asset as a CSS custom property. */
export function installArt(): void {
  const r = document.documentElement.style, set = (k: string, u: string) => r.setProperty(k, `url(${u})`);
  set('--a-linen', linen()); set('--a-linen-in', linenIn()); set('--a-paper', paper()); set('--a-band', band());
  set('--a-planks', planks()); set('--a-panel', panel()); set('--a-plate', plate());
  set('--a-tile', tile()); set('--a-tile-lock', tile(true));
  set('--a-rare', rarityTile('rare')); set('--a-rare-lock', rarityTile('rare', true));
  set('--a-leg', rarityTile('legendary')); set('--a-leg-lock', rarityTile('legendary', true));
  set('--a-page', pageEdge());
  set('--a-btn', button('#c9563c', '#e8836a', '#8a3020', '#3a1408'));
  set('--a-cubby', cubby()); set('--a-ribbon', ribbon()); set('--a-tag', tag()); set('--a-tab', tab()); set('--a-board', board());
  set('--a-btn-dark', button('#4a3f37', '#62554b', '#2a231f', C.dLine));
  set('--a-btn-lit', button('#4a3f37', '#62554b', '#2a231f', '#c99a4a'));   // a field being typed in
  set('--a-x', closeX().toDataURL()); set('--a-down', downMark().toDataURL());
}

/* ---------- pantry silhouettes for ingredients not used yet (24 x 24) ---------- */
const SIL: Record<string, string[]> = {
  bottle: ['.........kk.........', '........kHHk........', '........kHkk........', '........kHk.........', '.......kkHkk........', '......kHHkkkk.......',
    '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kHkkkkkkk......',
    '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kHkkkkkkk......', '.....kkkkkkkkk......'],
  jar: ['....................', '.....kkkkkkkkk......', '.....kHHHHHHHk......', '.....kkkkkkkkk......', '......kHkkkkk.......', '....kkHkkkkkkkk.....',
    '...kHHkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....',
    '...kkkkkkkkkkkkk....', '....kkkkkkkkkkk.....'],
  crock: ['....................', '....................', '......kkkkkkkk......', '.....kHHHHHHHHk.....', '....kkkkkkkkkkkk....', '...kHHkkkkkkkkkkk...',
    '..kHkkkkkkkkkkkkkk..', '..kHkkkkkkkkkkkkkk..', '..kHkkkkkkkkkkkkkk..', '..kHkkkkkkkkkkkkkk..', '...kkkkkkkkkkkkkk...', '....kkkkkkkkkkkk....'],
  sack: ['.......kk..kk.......', '........kkkk........', '.......kHkkk........', '......kHkkkkk.......', '.....kHkkkkkkk......', '....kHkkkkkkkkk.....',
    '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '...kHkkkkkkkkkkk....', '....kkkkkkkkkkkk....', '.....kkkkkkkkkk.....'],
  bundle: ['.....k...k...k......', '.....kH..kH..k......', '......kH.kH.k.......', '......kHkkHkk.......', '.......kkkkk........', '.......kBBBk........',
    '.......kkkkk........', '........kkk.........', '........kkk.........', '........kkk.........', '........kkk.........', '.........k..........'],
  tin: ['....................', '....................', '....................', '....................', '....kkkkkkkkkkkk....', '...kHHHHHHHHHHHHk...',
    '...kkkkkkkkkkkkkk...', '...kHkkkkkkkkkkkk...', '...kHkBBBBBBBBkkk...', '...kHkkkkkkkkkkkk...', '...kHkkkkkkkkkkkk...', '...kkkkkkkkkkkkkk...'],
  tall: ['.......kkkkkk.......', '.......kHHHHk.......', '.......kkkkkk.......', '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......',
    '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......',
    '......kHkkkkkk......', '......kHkkkkkk......', '......kHkkkkkk......', '......kkkkkkkk......'],
  box: ['....................', '....................', '....................', '...kkkkkkkkkkkkkk...', '...kHHHHHHHHHHHHk...', '...kkkkkkkkkkkkkk...',
    '...kHkkkkkkkkkkkk...', '...kHkkkkkkkkkkkk...', '...kHkkkkkkkkkkkk...', '...kHkkkkkkkkkkkk...', '...kkkkkkkkkkkkkk...'],
  short: ['....................', '....................', '....................', '....................', '.....kkkkkkkkk......', '.....kHHHHHHHk......',
    '.....kkkkkkkkk......', '....kHkkkkkkkkk.....', '....kHkkkkkkkkk.....', '....kHkkkkkkkkk.....', '....kkkkkkkkkkk.....'],
};
/** Shapes an unknown ingredient of each type may take; one is picked per ingredient so shelves vary. */
const SHAPE_FOR: Record<string, string[]> = {
  spice: ['jar', 'tin', 'short', 'sack'], sauce: ['bottle', 'tall', 'jar'], paste: ['crock', 'jar', 'short'],
  fat: ['bottle', 'tall', 'tin'], stock: ['crock', 'box'], herb: ['bundle', 'short'], aromatic: ['bundle', 'sack'],
  garnish: ['bundle', 'short'], citrus: ['sack', 'bottle'], pickle: ['jar', 'crock', 'tall'], sweetener: ['jar', 'sack', 'box'],
  nut: ['sack', 'jar', 'tin'], cheese: ['box', 'crock'], dairy: ['bottle', 'box'], cured_meat: ['bundle', 'box'],
  other: ['jar', 'box', 'tin', 'sack'],
};
/** Body, light side and label band for each type, for ingredients in use that have no drawing yet. */
const TINT: Record<string, [body: string, light: string, band: string]> = {
  spice: ['#b8622c', '#e79a52', '#f6e6c0'], sauce: ['#5a2c18', '#a8623a', '#f0d9a0'], paste: ['#8f3a24', '#cf7048', '#f6e6c0'], fat: ['#d9a83a', '#f8dc80', '#fff6dc'],
  stock: ['#a8804a', '#d9b67a', '#f6e6c0'], herb: ['#4f7f38', '#8fbf62', '#c9a05a'], aromatic: ['#a8794a', '#dcb47c', '#f6e6c0'], garnish: ['#5f8f42', '#a4cc74', '#c9a05a'],
  citrus: ['#c9a22e', '#f4dc6a', '#fff6dc'], pickle: ['#7f8f3a', '#bccb70', '#f6e6c0'], sweetener: ['#c98a3a', '#f0c070', '#fff6dc'], nut: ['#a87844', '#d8ac74', '#f6e6c0'],
  cheese: ['#e0b848', '#fbe290', '#fff6dc'], dairy: ['#d8dcd4', '#ffffff', '#7fa6c8'], cured_meat: ['#a84840', '#dc7c6c', '#f6e6c0'], other: ['#8a7a68', '#bcae9a', '#f6e6c0'],
};
const silCache = new Map<string, HTMLCanvasElement>();
/** One of the shapes for this type, picked by the ingredient's id, in the given colours. */
function vessel(type: string, id: string, look: string, [k, H, B]: [string, string, string], line: string): HTMLCanvasElement {
  const opts = SHAPE_FOR[type] ?? SHAPE_FOR.other;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const s = opts[h % opts.length], key = `${s}:${look}`;
  let cv = silCache.get(key);
  if (!cv) {
    const r = SIL[s];
    ({ cv } = canvas(24, 24));
    const c = cv.getContext('2d')!;
    sprite(c, r, { k, H, B }, 2, 24 - r.length);
    outline(c, line);
    silCache.set(key, cv);
  }
  return cv;
}
/** A dark silhouette for an ingredient of this type, with a faint rim of light on the upper left and
 *  a near-black outline, so it reads against the dark cubby. */
export const silhouette = (type: string, id = ''): HTMLCanvasElement => vessel(type, id, 'dark', ['#2a1c14', '#5a4232', '#3a2a1f'], '#080504');
/** A plain container in the type's colour: an ingredient in use that has no drawing of its own yet. */
export const container = (type: string, id = ''): HTMLCanvasElement => vessel(type, id, type, TINT[type] ?? TINT.other, '#2a160c');

function outline(c: Ctx, col: string): void {
  const w = c.canvas.width, h = c.canvas.height, d = c.getImageData(0, 0, w, h).data;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) put(c, x, y, col);
}

/** A hanging oil lantern with a lit flame, 14 x 26. */
export function lantern(): HTMLCanvasElement {
  const { cv, c } = canvas(14, 26);
  put(c, 6, 0, '#6a5a4a', 2, 6);
  sprite(c, [
    '....kkkkkk....',
    '...kBBBBBBk...',
    '..kkkkkkkkkk..',
    '..kYYYYYYYYk..',
    '..kYWWWWWWYk..',
    '..kYWOOOOWYk..',
    '..kYWORROWYk..',
    '..kYWORROWYk..',
    '..kYWOOOOWYk..',
    '..kYYYYYYYYk..',
    '..kkkkkkkkkk..',
    '...kBBBBBBk...',
    '....kkkkkk....',
    '.....kBBk.....',
    '......kk......',
  ], { k: C.bK, B: C.b0, Y: '#ffd36b', W: '#fff0b8', O: '#ffb43a', R: '#e8682a' }, 0, 6);
  return cv;
}

export type { Ctx };

/** Arrow on a field that opens a list, 9 x 6. */
function downMark(): HTMLCanvasElement {
  const { cv, c } = canvas(9, 6);
  sprite(c, [
    'kkkkkkkkk',
    'kXXXXXXXk',
    '.kXXXXXk.',
    '..kXXXk..',
    '...kXk...',
    '....k....',
  ], { k: C.iK, X: C.cream }, 0, 0);
  return cv;
}

/** Close mark for panel headers, 10 x 10: a cream X with a dark outline. */
export function closeX(): HTMLCanvasElement {
  const { cv, c } = canvas(10, 10);
  sprite(c, [
    'kk......kk',
    'kXk....kXk',
    '.kXk..kXk.',
    '..kXkkXk..',
    '...kXXk...',
    '...kXXk...',
    '..kXkkXk..',
    '.kXk..kXk.',
    'kXk....kXk',
    'kk......kk',
  ], { k: C.iK, X: C.cream }, 0, 0);
  return cv;
}
