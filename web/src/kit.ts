// The pixel UI kit. Every piece is drawn at 1 art pixel and shown at 2x (UI_SCALE), the same
// scale as the dish sprites, so all frames, slots, icons and text share one pixel grid.
// Frames are 9-slice sources used as CSS border-images; icons are 16 x 16 hand-placed sprites.
// Light comes from the upper left; outlines are the darkest tone of each material.
import { canvas, inDisc, put, sprite, type Ctx, type Pal } from './pix';

/* ---------- palette ---------- */
export const K = {
  out: '#4f2510', woodH: '#f0b25c', wood: '#d68a36', woodD: '#a85a1c', inner: '#7a3a12',
  paper: '#f8dca0', paperS: '#e9bf77', paperL: '#fff0c8',
  slotO: '#9a5520', slotS: '#d9a058', slot: '#f3cd88', slotL: '#fff1c6',
  note: '#fbf3de', noteEdge: '#c9b089', rule: '#bcd0ea', margin: '#e58b80',
  ink: '#4a2a12', inkSoft: '#8a6038', red: '#c0392b',
  gold: '#f2b632', goldD: '#b87a12', goldL: '#ffe48a', goldK: '#5a3a0c',
};

/* ---------- 9-slice frame sources (data URLs) ---------- */
type Layer = (x: number, y: number, w: number, h: number) => string | null;

function nine(w: number, h: number, f: Layer): string {
  const { cv, c } = canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const col = f(x, y, w, h);
      if (col) put(c, x, y, col);
    }
  return cv.toDataURL();
}

/** Distance in from the nearest edge, with the outer corner pixel cut (a one-step rounded corner). */
function depth(x: number, y: number, w: number, h: number): number {
  const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y);
  if (dx === 0 && dy === 0) return -1;
  return Math.min(dx, dy);
}

const cacheURL = new Map<string, string>();
function memo(key: string, f: () => string): string {
  let u = cacheURL.get(key);
  if (!u) { u = f(); cacheURL.set(key, u); }
  return u;
}

/** Wood panel frame: outline, lit/shaded rim, wood band, inner dark line, paper with a top-left shadow. 16 x 16, slice 7. */
export const woodFrame = (): string => memo('wood', () => nine(16, 16, (x, y, w, h) => {
  const d = depth(x, y, w, h), topLeft = x < w / 2 && y < h / 2 ? true : x + y < w - 1;
  if (d < 0) return null;
  if (d === 0) return K.out;
  if (d === 1) return y === 1 || x === 1 ? K.woodH : K.woodD;
  if (d === 2 || d === 3) return y <= 3 && d === Math.min(y, h - 1 - y) && y < h / 2 ? (d === 2 ? K.woodH : K.wood) : K.wood;
  if (d === 4) return K.inner;
  if (d === 5) return (y === 5 || x === 5) && topLeft ? K.paperS : K.paper;
  return K.paper;
}));

/** Item slot: an inset box with a shadow on the top and left. 12 x 12, slice 5. */
export const slotFrame = (): string => memo('slot', () => nine(12, 12, (x, y, w, h) => {
  const d = depth(x, y, w, h);
  if (d < 0) return null;
  if (d === 0) return K.slotO;
  if (d === 1) return x === 1 || y === 1 ? K.slotS : K.slotL;
  return K.slot;
}));

/** Highlighted slot (the main action, or a staple): gold rim. 12 x 12, slice 5. */
export const slotGold = (): string => memo('slotGold', () => nine(12, 12, (x, y, w, h) => {
  const d = depth(x, y, w, h);
  if (d < 0) return null;
  if (d === 0) return K.goldK;
  if (d === 1) return x === 1 || y === 1 ? K.goldL : K.goldD;
  if (d === 2) return x === 2 || y === 2 ? K.slotS : K.slotL;
  return K.slot;
}));

/** Small plate for counters: thin wood rim around paper. 10 x 10, slice 4. */
export const plateFrame = (): string => memo('plate', () => nine(10, 10, (x, y, w, h) => {
  const d = depth(x, y, w, h);
  if (d < 0) return null;
  if (d === 0) return K.out;
  if (d === 1) return x === 1 || y === 1 ? K.woodH : K.woodD;
  if (d === 2) return K.wood;
  if (d === 3) return K.inner;
  return K.paper;
}));

/** Notebook page edge: a thin edge line and a 1 px drop shadow at the bottom right. 8 x 8, slice 3. */
export const noteFrame = (): string => memo('note', () => nine(8, 8, (x, y, w, h) => {
  if ((x === w - 1 && y === 0) || (y === h - 1 && x === 0)) return null;
  if (x === w - 1 || y === h - 1) return 'rgba(60,30,10,.35)';
  if (x === 0 || y === 0 || x === w - 2 || y === h - 2) return K.noteEdge;
  return K.note;
}));

/** CSS for each frame, as custom properties set once on :root. */
export function installKit(): void {
  const r = document.documentElement.style;
  r.setProperty('--f-wood', `url(${woodFrame()})`);
  r.setProperty('--f-slot', `url(${slotFrame()})`);
  r.setProperty('--f-gold', `url(${slotGold()})`);
  r.setProperty('--f-plate', `url(${plateFrame()})`);
  r.setProperty('--f-note', `url(${noteFrame()})`);
  r.setProperty('--f-rare', `url(${slotRare()})`);
  for (const k of ['common', 'rare', 'legendary']) r.setProperty('--e-' + k, `url(${entryFrame(k)})`);
  r.setProperty('--f-wall', `url(${wallTile()})`);
  r.setProperty('--f-plank', `url(${plank()})`);
}

/* ---------- icons, 16 x 16 ---------- */
function icon(rows: string[], pal: Pal): HTMLCanvasElement {
  const { cv, c } = canvas(16, 16);
  sprite(c, rows, pal, 0, 0);
  return cv;
}

const STEEL = { k: '#2f3238', H: '#eef2f4', L: '#b9c3ca', M: '#8d99a2', D: '#626d76' };

/** Stock pot with a red lid and steam: log a cook. */
export const iPot = (): HTMLCanvasElement => icon([
  '................',
  '.....w...w......',
  '......w...w.....',
  '.....w...w......',
  '................',
  '......kkkk......',
  '.....kRrrRk.....',
  '..kkkkkkkkkkkk..',
  '.kRRrrrrrrrrDDk.',
  'kkkkkkkkkkkkkkkk',
  'kMkHLLLLLLLLMkMk',
  'kkkHLLLLLLLLMkkk',
  '..kLLLLLLLLLMk..',
  '..kMLLLLLLLMMk..',
  '..kDMMMMMMMMDk..',
  '...kkkkkkkkkk...',
], { w: '#ffffff', k: STEEL.k, H: STEEL.H, L: STEEL.L, M: STEEL.M, D: STEEL.D, R: '#f0756a', r: '#d9453a' });

/** A rolled scroll: quests. */
export const iScroll = (): HTMLCanvasElement => icon([
  '................',
  '..kkkkkkkkkkkk..',
  '.kAAAAAAAAAAAAk.',
  '.kBBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
  '...kPPPPPPPPk...',
  '...kPllllllPk...',
  '...kPPPPPPPPk...',
  '...kPllllPPPk...',
  '...kPPPPPPPPk...',
  '...kPlllllPPk...',
  '...kPPPPPPPSk...',
  '..kkkkkkkkkkkk..',
  '.kAAAAAAAAAAAAk.',
  '.kBBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
], { k: '#5a3214', A: '#e0a861', B: '#a8662c', P: '#fff3d6', S: '#ead2a2', l: '#a08a6e' });

/** A recipe book with a bookmark ribbon. */
export const iBook = (): HTMLCanvasElement => icon([
  '................',
  '..kkkkkkkkkkk...',
  '.kRHHHHHHHHHRk..',
  '.kRrrrrrrrrrRkk.',
  '.kRrrkkkkkrrRkPk',
  '.kRrkYYYYYkrRkPk',
  '.kRrkYOOOYkrRkPk',
  '.kRrkYYYYYkrRkPk',
  '.kRrrkkkkkrrRkPk',
  '.kRrrrrrrrrrRkPk',
  '.kRrrrrrrrrrRkPk',
  '.kRrrrrrrrrrRkPk',
  '.kRDDDDDDDDDRkPk',
  '.kkkkkkkkkkkkkPk',
  '..kPPPPPPPPPPPPk',
  '...kkkkkkkkkkkk.',
], { k: '#3e1416', R: '#8e1f2c', H: '#e9766e', r: '#c23a3f', D: '#7a1822', Y: '#f2b632', O: '#fff0b8', P: '#fff3d6' });

/** A jar of red paste with a cloth lid: pantry. */
export const iJar = (): HTMLCanvasElement => icon([
  '................',
  '....kkkkkkkk....',
  '...kCcCcCcCck...',
  '...kkkkkkkkkk...',
  '....kWWWWWWk....',
  '...kGHGGGGGGk...',
  '..kGHGGGGGGGGk..',
  '..kGHkkkkkkGGk..',
  '..kGHkPPPPkGGk..',
  '..kGHkPrrPkGGk..',
  '..kGGkPPPPkGDk..',
  '..kGGkkkkkkGDk..',
  '..kGGGGGGGGDDk..',
  '...kGGGGGGDDk...',
  '....kkkkkkkk....',
  '................',
], { k: '#3e1a10', C: '#e9766e', c: '#fff3d6', W: '#d9c6a8', G: '#c8442e', H: '#f08a6a', D: '#8e2a1c', P: '#fff3d6', r: '#c8442e' });

/** A folded map with a dotted route: travel. */
export const iMap = (): HTMLCanvasElement => icon([
  '................',
  '.kkkkk.kkkk.kkk.',
  '.kAAAAkBBBBkAAk.',
  '.kAgAAkBBBBkAAk.',
  '.kAggAkBBrBkAAk.',
  '.kAAgAkBBBBkAAk.',
  '.kAAAAkBrBBkAgk.',
  '.kAAAAkBBBBkggk.',
  '.kAArAkBBBBkAgk.',
  '.kAAAAkBBBBkAAk.',
  '.kArAAkBBBBkAAk.',
  '.kAAAAkBBBBkXAk.',
  '.kAAAAkBBBBkAAk.',
  '.kAAAAkBBBBkAAk.',
  '.kkkkk.kkkk.kkk.',
  '................',
], { k: '#5a3a1a', A: '#fff0c8', B: '#e9cf98', g: '#7fae4a', r: '#c0392b', X: '#c0392b' });

/** A stall with a striped awning: the shop. */
export const iShop = (): HTMLCanvasElement => icon([
  '................',
  '..kkkkkkkkkkkk..',
  '.krrwwrrwwrrwwk.',
  '.krrwwrrwwrrwwk.',
  'krrrwwrrwwrrwwWk',
  'kRRRWWRRWWRRWWWk',
  '.kRRkWWkRRkWWkk.',
  '..kkkkkkkkkkkk..',
  '..kbkddddddkbk..',
  '..kbkdyodgodkk..',
  '..kbkyoogggkbk..',
  '.kkkkkkkkkkkkkk.',
  '.kBBBBBBBBBBBBk.',
  '.kbbbcbbbbcbbbk.',
  '.kbbbcbbbbcbbbk.',
  '.kkkkkkkkkkkkkk.',
], { k: '#3a1e10', r: '#d8433c', R: '#a82c34', w: '#fff6e0', W: '#dcc9a4', b: '#b0753c', B: '#e0aa6a', c: '#8a5628', d: '#4a2a18', y: '#ffd860', o: '#f0953a', g: '#7cba48' });

/** An envelope with a red seal: share. */
export const iLetter = (): HTMLCanvasElement => icon([
  '................',
  '................',
  '................',
  'kkkkkkkkkkkkkkkk',
  'kWkPPPPPPPPPPkWk',
  'kPWkPPPPPPPPkWPk',
  'kPPWkPPPPPPkWPPk',
  'kPPPWkPPPPkWPPPk',
  'kPPPPWkRRkWPPPPk',
  'kPPPPPkRrkPPPPPk',
  'kPPPPWPkkPWPPPPk',
  'kPPPWPPPPPPWPPPk',
  'kSSSSSSSSSSSSSSk',
  'kkkkkkkkkkkkkkkk',
  '................',
  '................',
], { k: '#5a4a3a', W: '#d9cbb0', P: '#fffaf0', S: '#e6dcc4', R: '#d9453a', r: '#8e1f2c' });

/** A camera: add a photo to a cook. */
export const iCamera = (): HTMLCanvasElement => icon([
  '................',
  '................',
  '.....kkkkkk.....',
  '....kLLLLLMk....',
  '.kkkkMMMMMMkkkk.',
  'kHLLLLLLLLLLLLMk',
  'kLMMMMkkkkMMrRMk',
  'kLMMMkBBBGkMMMDk',
  'kbbbkBWGGGGkbbbk',
  'kbbbkBGGGGgkbbbk',
  'kbbbkGGGGggkbbbk',
  'kbbbkGGGgggkbbbk',
  'kLMMMkGgggkMMMDk',
  'kMDDDDkkkkDDDDDk',
  '.kkkkkkkkkkkkkk.',
  '................',
], { k: STEEL.k, H: STEEL.H, L: STEEL.L, M: STEEL.M, D: STEEL.D, b: '#6d4a34', r: '#8e1f2c', R: '#d9453a', W: '#ffffff', B: '#a9dcec', G: '#5b9fc4', g: '#38708f' });

/** A basket of produce: market. */
export const iBasket = (): HTMLCanvasElement => icon([
  '................',
  '.....kkkkkk.....',
  '....k......k....',
  '...k..gg....k...',
  '...k.gGGg.yy k..',
  '..kkrrkGkyYYyk..',
  '..krRRrkkyYYyk..',
  'kkkrRRrkkkyykkkk',
  'kLLkrrkLLLkkLLLk',
  'kLMMkkMMLMMMLMMk',
  '.kLLMLLMLLMLLMk.',
  '.kMMLMMLMMLMMLk.',
  '.kLLMLLMLLMLLMk.',
  '..kMMLMMLMMLMk..',
  '...kkkkkkkkkk...',
  '................',
], { k: '#4f2a10', g: '#3f7a2a', G: '#7fbf4a', r: '#8e1f2c', R: '#e2483a', y: '#b87a12', Y: '#ffd23a', L: '#e8b070', M: '#b87838' });

/** A small gold coin, 10 x 10. */
export const iCoin = (): HTMLCanvasElement => {
  const { cv, c } = canvas(10, 10);
  sprite(c, [
    '..kkkkkk..',
    '.kLHHHHMk.',
    'kLHMMMMHMk',
    'kHMLLLDHMk',
    'kHMLDDDHMk',
    'kHMLDDDHMk',
    'kHMDDDDHMk',
    'kMHHHHHHDk',
    '.kMMMMMDk.',
    '..kkkkkk..',
  ], { k: K.goldK, H: K.goldL, L: '#fff6c8', M: K.gold, D: K.goldD }, 0, 0);
  return cv;
};

/** Paperclip for the notebook page, 7 x 18. */
export const iClip = (): HTMLCanvasElement => {
  const { cv, c } = canvas(7, 18);
  sprite(c, [
    '..kkk..',
    '.kLLLk.',
    'kL...Lk',
    'kL.k.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.L.Lk',
    'kL.k.Lk',
    'kL...Lk',
    'kL...Lk',
    '.kLLLk.',
    '..kkk..',
    '.......',
  ], { k: '#4a5058', L: '#c9d0d8' }, 0, 0);
  return cv;
};

/** Tally marks, 1 to 3, 11 x 9; a staple's three marks are red. */
export function iTally(n: number): HTMLCanvasElement {
  const { cv, c } = canvas(11, 9);
  const col = n >= 3 ? '#f2b632' : '#d8c8b4'; // drawn on the dark card panels
  for (let i = 0; i < Math.min(3, n); i++)
    for (let j = 0; j < 9; j++) put(c, i * 4 + Math.floor((8 - j) / 3), j, col);
  return cv;
}

export type { Ctx };

/* ---------- tiny 3 x 5 digits for key hints ---------- */
const GLYPH: Record<string, string[]> = {
  '1': ['.k.', 'kk.', '.k.', '.k.', 'kkk'], '2': ['kk.', '..k', '.k.', 'k..', 'kkk'], '3': ['kk.', '..k', '.k.', '..k', 'kk.'],
  '4': ['k.k', 'k.k', 'kkk', '..k', '..k'], '5': ['kkk', 'k..', 'kk.', '..k', 'kk.'], '6': ['.kk', 'k..', 'kk.', 'k.k', '.k.'],
  E: ['kkk', 'k..', 'kk.', 'k..', 'kkk'],
};

function drawNine(c: Ctx, src: (x: number, y: number, w: number, h: number) => string | null, w: number, h: number): void {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = src(x, y, w, h); if (col) put(c, x, y, col); }
}

/** A toolbar slot, 26 x 26: inset box (gold rim for the main action) and its key. The icon is its
 *  own layer on top (icons.ts), so it can move. */
export function slotCanvas(key: string, gold = false): HTMLCanvasElement {
  // warm grey tile (the same as the dish book's), brass rim for the main action
  const { cv, c } = canvas(26, 26);
  drawNine(c, (x, y, w, h) => {
    const d = depth(x, y, w, h);
    if (d < 0) return null;
    if (gold) {
      if (d === 0) return '#3a2a10';
      if (d === 1) return x === 1 || y === 1 ? '#f2d48e' : '#7a5a24';
      if (d === 2) return x === 2 || y === 2 ? '#c99a4a' : '#a07a36';
      if (d === 3) return '#3a332f';
      if (d === 4) return y === 4 ? '#bbb1a9' : '#9c928b';
      return '#9c928b';
    }
    if (d === 0) return '#1a1614';
    if (d === 1) return y === 1 ? '#bbb1a9' : y === h - 2 ? '#7d736c' : '#9c928b';
    return '#9c928b';
  }, 26, 26);
  const g = GLYPH[key];
  if (g) sprite(c, g, { k: gold ? '#3a2a10' : '#3a332f' }, gold ? 4 : 2, gold ? 4 : 2);
  return cv;
}

/* ---------- dish book and pantry pieces ---------- */

/** Slot with a rarity rim: rare is blue, legendary is gold. 12 x 12, slice 5. */
export const slotRare = (): string => memo('slotRare', () => nine(12, 12, (x, y, w, h) => {
  const d = depth(x, y, w, h);
  if (d < 0) return null;
  if (d === 0) return '#1f3a6e';
  if (d === 1) return x === 1 || y === 1 ? '#9cc4f2' : '#3f6fb8';
  if (d === 2) return x === 2 || y === 2 ? K.slotS : K.slotL;
  return K.slot;
}));

/** Pantry wall: plaster with a faint tile grid, 16 x 16 repeat. */
export const wallTile = (): string => memo('wall', () => nine(16, 16, (x, y) => {
  if (y === 15 || x === 15) return '#d9b98a';
  if ((x + y * 3) % 11 === 0) return '#ecd2a8';
  return '#f0dab4';
}));

/** Shelf plank: lit top edge, wood body, dark underside and a shadow; 12 x 8, slice 3 left/right. */
export const plank = (): string => memo('plank', () => nine(12, 8, (x, y, w) => {
  if (y === 0) return K.out;
  if (y === 1) return K.woodH;
  if (y === 2 || y === 3) return x % 5 === 2 && y === 3 ? K.woodD : K.wood;
  if (y === 4) return K.woodD;
  if (y === 5) return K.out;
  if (y === 6) return x === 0 || x === w - 1 ? null : 'rgba(60,30,10,.35)';
  return x === 0 || x === w - 1 ? null : 'rgba(60,30,10,.15)';
}));

/** An empty jar outline for an ingredient not used yet, 24 x 24. */
export function iJarOutline(): HTMLCanvasElement {
  const { cv, c } = canvas(24, 24);
  sprite(c, [
    '........................',
    '........................',
    '.......kkkkkkkkkk.......',
    '.......k........k.......',
    '.......kkkkkkkkkk.......',
    '........k......k........',
    '......kk........kk......',
    '.....k............k.....',
    '....k..............k....',
    '....k..............k....',
    '....k..kkkkkkkkkk..k....',
    '....k..k........k..k....',
    '....k..k........k..k....',
    '....k..k........k..k....',
    '....k..kkkkkkkkkk..k....',
    '....k..............k....',
    '....k..............k....',
    '....k..............k....',
    '.....k............k.....',
    '......kkkkkkkkkkkk......',
    '........................',
    '........................',
    '........................',
    '........................',
  ], { k: 'rgba(110,80,50,.55)' }, 0, 0);
  return cv;
}

/** A string of dried chilies, 9 x 26. */
export const iChilies = (): HTMLCanvasElement => {
  const { cv, c } = canvas(9, 26);
  put(c, 4, 0, '#7a5a3a', 1, 26);
  for (let i = 0; i < 6; i++) {
    const y = 3 + i * 4, left = i % 2 === 0;
    const x = left ? 0 : 5;
    put(c, x, y, '#5a1410', 4, 3);
    put(c, x + (left ? 1 : 0), y, '#c8322a', 3, 2);
    put(c, x + (left ? 1 : 1), y, '#e86a52', 1, 1);
    put(c, left ? 3 : 4, y, '#3f6a22', 2, 1);
  }
  return cv;
};

/** A garlic braid, 11 x 22. */
export const iGarlic = (): HTMLCanvasElement => {
  const { cv, c } = canvas(11, 22);
  put(c, 5, 0, '#a08050', 1, 6);
  for (let i = 0; i < 4; i++) {
    const y = 5 + i * 4, x = i % 2 ? 4 : 1;
    sprite(c, ['.kkkk.', 'kWWWLk', 'kWWLLk', '.kkkk.'], { k: '#8a7a60', W: '#fbf6ea', L: '#e2d6bc' }, x, y);
  }
  return cv;
};

/** A small window with a sky and a plant, 30 x 24. */
export const iWindow = (): HTMLCanvasElement => {
  const { cv, c } = canvas(30, 24);
  put(c, 0, 0, K.out, 30, 22);
  put(c, 1, 1, K.wood, 28, 20);
  put(c, 3, 3, '#8fd0f0', 24, 14);
  put(c, 3, 3, '#bfe6f8', 24, 4);
  put(c, 14, 3, K.wood, 2, 14);
  put(c, 3, 9, K.wood, 24, 2);
  put(c, 6, 5, '#ffffff', 4, 1); put(c, 19, 13, '#ffffff', 5, 1);
  put(c, 0, 19, K.out, 30, 4); put(c, 1, 20, K.woodH, 28, 1); put(c, 1, 21, K.wood, 28, 1);
  sprite(c, ['..g.g..', '.gGgGg.', '..gGg..', '.kkkkk.', '.kTTTk.'], { g: '#3f7a2a', G: '#7fbf4a', k: '#5a2a10', T: '#c06a3a' }, 20, 14);
  return cv;
};

/* ---------- dish book entry frames (14 x 14, slice 6; the middle is left clear for CSS) ---------- */
type Rim = { o: string; hi: string; lo: string; band: string; band2: string; line: string; gem?: [string, string, string] };
const RIMS: Record<string, Rim> = {
  common: { o: '#6a3a14', hi: '#e9b26a', lo: '#a8622a', band: '#d08a42', band2: '#d08a42', line: '#4a260c' },
  rare: { o: '#16264a', hi: '#dcebff', lo: '#4f72b0', band: '#8fb2e6', band2: '#6f94d0', line: '#16264a', gem: ['#16264a', '#5fd0f0', '#e8fbff'] },
  legendary: { o: '#4a2a06', hi: '#fff2a8', lo: '#b87a12', band: '#f2b632', band2: '#ffd86a', line: '#4a2a06', gem: ['#4a1010', '#e2483a', '#ffc4b8'] },
};
export function entryFrame(kind: string): string {
  return memo('entry' + kind, () => {
    const R = RIMS[kind] ?? RIMS.common;
    const { cv, c } = canvas(14, 14);
    drawNine(c, (x, y, w, h) => {
      const d = depth(x, y, w, h);
      if (d < 0) return null;
      if (d === 0) return R.o;
      if (d === 1) return x === 1 || y === 1 ? R.hi : R.lo;
      if (d === 2) return (x + y) % 2 ? R.band2 : R.band;
      if (d === 3) return R.line;
      return null;
    }, 14, 14);
    if (R.gem) {
      // a cut gem on each corner: dark rim, colour, a lit facet
      const [k, m, l] = R.gem;
      for (const [gx, gy] of [[0, 0], [10, 0], [0, 10], [10, 10]]) {
        sprite(c, ['.kk.', 'kmlk', 'kmmk', '.kk.'], { k, m, l }, gx, gy);
      }
    }
    return cv.toDataURL();
  });
}

/** A small padlock, 10 x 12: dark for undiscovered entries, brass for things a level opens. */
/** A moon over a small sun, for day and night. */
export function iMoon(): HTMLCanvasElement {
  const { cv, c } = canvas(18, 18);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const round = inDisc(9, x - 9, y - 9), rim = round && !inDisc(8, x - 9, y - 9);
    if (!round) continue;
    // day in the upper left, night in the lower right
    const day = x + y < 17;
    put(c, x, y, rim ? (day ? '#8a4f14' : '#1c2448') : day ? (inDisc(4, x - 6, y - 6) ? '#fff0a0' : x + y < 13 ? '#ffd24a' : '#f2a63a') : inDisc(3, x - 12, y - 11) && !inDisc(3, x - 11, y - 10) ? '#fff8e0' : '#3a4a8c');
  }
  put(c, 8, 14, '#fff8e0'); put(c, 14, 6, '#fff8e0');
  return cv;
}
export function iLock(brass = false): HTMLCanvasElement {
  const { cv, c } = canvas(10, 12);
  sprite(c, [
    '..kkkkkk..',
    '.kLLLLLLk.',
    '.kL....Lk.',
    '.kL....Lk.',
    'kkkkkkkkkk',
    'kHMMMMMMDk',
    'kMMMkkMMDk',
    'kMMMkkMMDk',
    'kMMMMkMMDk',
    'kMMMMMMMDk',
    'kDDDDDDDDk',
    'kkkkkkkkkk',
  ], brass ? { k: '#3a2410', L: '#b9b2a4', H: '#f2cc78', M: '#cf9a3c', D: '#94641f' } : { k: '#0c0806', L: '#5a4a40', H: '#7a6a5c', M: '#4a3c32', D: '#2e241e' }, 0, 0);
  return cv;
}
