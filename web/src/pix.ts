// Pixel-art drawing helpers for the HUD and map landmarks. Everything is drawn at one art pixel
// per canvas pixel and shown at 2x (the dish sprites' scale) with image-rendering: pixelated.
// Light comes from the upper left; outlines use the darkest tone of the same material.

export type Pal = Record<string, string>;
export type Ctx = CanvasRenderingContext2D;

/** Screen pixels per art pixel for everything in the HUD. */
export const UI_SCALE = 2;

export function canvas(w: number, h: number): { cv: HTMLCanvasElement; c: Ctx } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return { cv, c };
}

/** Show a canvas at UI scale as a pixelated element. */
export function asEl(cv: HTMLCanvasElement, cls = '', scale = UI_SCALE): HTMLCanvasElement {
  cv.className = ('px ' + cls).trim();
  cv.style.width = cv.width * scale + 'px';
  cv.style.height = cv.height * scale + 'px';
  return cv;
}

/** An <img> tag for HTML strings (a canvas loses its pixels when serialised). */
const imgCache = new WeakMap<HTMLCanvasElement, string>();
export function imgHtml(cv: HTMLCanvasElement, cls = ''): string {
  let u = imgCache.get(cv);
  if (!u) { u = cv.toDataURL(); imgCache.set(cv, u); }
  return `<img class="${('px ' + cls).trim()}" src="${u}" width="${cv.width * UI_SCALE}" height="${cv.height * UI_SCALE}" alt="">`;
}

export function put(c: Ctx, x: number, y: number, col: string, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

/** Rows of characters, one per pixel; '.' and characters missing from the palette are clear. */
export function sprite(c: Ctx, rows: string[], pal: Pal, x: number, y: number): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      const col = pal[r[i]];
      if (col) put(c, x + i, y + j, col);
    }
  });
}

export interface Tones { k: string; d: string; m: string; l: string; h: string }

/** Filled circle lit from the upper left: rim, shade, base, light, highlight. */
/** Whether pixel (x, y), counted from a centre on a pixel corner, is inside a circle of radius r.
 *  Each row is a whole run of pixels, rounded once, so edges step evenly with no lone pixels and
 *  every smaller circle sits inside every larger one (rings come out an even width). */
export function inDisc(r: number, x: number, y: number): boolean {
  const dy = y + 0.5;
  if (dy <= -r || dy >= r) return false;
  const h = Math.round(Math.sqrt(r * r - dy * dy));
  return x >= -h && x < h;
}

/** How many pixels in from the edge of a circle of radius r a pixel sits (0 = outline), or -1 outside. */
export function ringOf(r: number, x: number, y: number): number {
  if (!inDisc(r, x, y)) return -1;
  let k = 0;
  while (k < r && inDisc(r - k - 1, x, y)) k++;
  return k;
}

export function disc(c: Ctx, cx: number, cy: number, r: number, P: Tones): void {
  for (let y = -r; y < r; y++)
    for (let x = -r; x < r; x++) {
      const k = ringOf(r, x, y);
      if (k < 0) continue;
      let col = P.m;
      const s = x + y + 1;
      if (k === 0) col = P.k;
      else if (k === 1) col = s < 0 ? P.l : s > r * 0.6 ? P.d : P.m;
      else if (s < -r * 0.9 && k >= 2) col = P.h;
      else if (s < -r * 0.3) col = P.l;
      else if (s > r * 0.7) col = P.d;
      put(c, cx + x, cy + y, col);
    }
}

/** Solid drop shadow of a circle, offset down and right. */
export function discShadow(c: Ctx, cx: number, cy: number, r: number): void {
  c.fillStyle = 'rgba(20,12,6,.32)';
  for (let y = -r; y < r; y++)
    for (let x = -r; x < r; x++) if (inDisc(r, x, y)) c.fillRect(cx + x + 1, cy + y + 2, 1, 1);
}

/** Pixel text: draw with a pixel font at its native size, then snap alpha to fully on or off. */
export function textMask(str: string, font: string, col: string): HTMLCanvasElement {
  const probe = canvas(1, 1).c;
  probe.font = font;
  const w = Math.ceil(probe.measureText(str).width) + 4;
  const { cv, c } = canvas(w, 18);
  c.font = font;
  c.textBaseline = 'top';
  c.fillStyle = col;
  c.fillText(str, 1, 2);
  const d = c.getImageData(0, 0, w, 18);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
  c.putImageData(d, 0, 0);
  return cv;
}

/** Text with an 8-way outline, as a canvas cropped to its pixels plus the outline. */
export function outlinedText(str: string, font: string, col: string, outline: string): HTMLCanvasElement {
  const m = textMask(str, font, col), o = textMask(str, font, outline);
  const { cv, c } = canvas(m.width + 2, m.height + 2);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) c.drawImage(o, 1 + dx, 1 + dy);
  c.drawImage(m, 1, 1);
  return crop(cv);
}

const lits = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** The shape of a sprite one pixel larger all round, in the light colour of a selection. Drawn behind it. */
export function litShape(cv: HTMLCanvasElement): HTMLCanvasElement {
  const hit = lits.get(cv);
  if (hit) return hit;
  const { cv: out, c } = canvas(cv.width + 2, cv.height + 2);
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) c.drawImage(cv, x, y);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#fff6d0';
  c.fillRect(0, 0, out.width, out.height);
  lits.set(cv, out);
  return out;
}

/** Trim fully clear rows and columns. */
export function crop(cv: HTMLCanvasElement): HTMLCanvasElement {
  const c = cv.getContext('2d')!;
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++)
    for (let x = 0; x < cv.width; x++)
      if (d[(y * cv.width + x) * 4 + 3]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return cv;
  const out = canvas(x1 - x0 + 1, y1 - y0 + 1);
  out.c.drawImage(cv, -x0, -y0);
  return out.cv;
}

export const GOLD: Tones = { k: '#5a3d12', d: '#c98a1a', m: '#f2b632', l: '#ffd86a', h: '#fff4c0' };
export const RED: Tones = { k: '#2a1a12', d: '#b8323c', m: '#d9534f', l: '#e9766e', h: '#f6a49a' };

/* ---------- icons (each draws into a fresh canvas) ---------- */

function icon(w: number, h: number, f: (c: Ctx) => void): HTMLCanvasElement {
  const { cv, c } = canvas(w, h);
  f(c);
  return cv;
}

export const coin = (): HTMLCanvasElement => icon(17, 17, c => {
  disc(c, 8, 8, 8, GOLD);
  for (let a = 0; a < 360; a += 6) {
    const t = (a * Math.PI) / 180;
    put(c, Math.round(8 + Math.sin(t) * 4.6 - 0.5), Math.round(8 - Math.cos(t) * 4.6 - 0.5), Math.sin(t) - Math.cos(t) > 0 ? GOLD.d : GOLD.h);
  }
  put(c, 7, 5, GOLD.d, 2, 6);
});

const box = (c: Ctx, x: number, y: number, w: number, h: number, P: { k: string; m: string; l: string; d: string }): void => {
  put(c, x, y, P.k, w, h);
  put(c, x + 1, y + 1, P.m, w - 2, h - 2);
  put(c, x + 1, y + 1, P.l, w - 2, 1);
  put(c, x + 1, y + 1, P.l, 1, h - 2);
  put(c, x + 1, y + h - 2, P.d, w - 2, 1);
  put(c, x + w - 2, y + 1, P.d, 1, h - 2);
};

/** Steaming stock pot: the main action, logging a cook. */
export const potIcon = (): HTMLCanvasElement => icon(22, 18, c => {
  sprite(c, ['...w...w...w..', '..w...w...w...', '...w...w...w..'], { w: '#ffffff' }, 4, 0);
  sprite(c, [
    '........kkkkkk........',
    '......kkLLLLLLkk......',
    '...kkkkkkkkkkkkkkkk...',
    'kkkkHHLLLLLLLLLLLMkkkk',
    'k..kHLLLLLLLLLLLLMk..k',
    'kkkkLLLLLLLLLLLLLMkkkk',
    '...kLLLLLLLLLLLLLMk...',
    '...kLLLLLLLLLLLLMMk...',
    '...kMLLLLLLLLLLMMDk...',
    '...kMMLLLLLLLLMMDDk...',
    '....kkkkkkkkkkkkkk....',
  ], { k: '#2e2a30', L: '#a2acb4', H: '#e6ecef', M: '#7d8a91', D: '#5a646a' }, 0, 6);
});

export const scrollIcon = (): HTMLCanvasElement => icon(18, 18, c => {
  put(c, 2, 2, '#2a1a12', 14, 14);
  put(c, 3, 3, '#fffaef', 12, 12);
  for (let r = 0; r < 4; r++) put(c, 5, 5 + r * 3, '#9a8a76', r === 3 ? 5 : 8, 1);
  const wood = { k: '#5a3a1a', m: '#c98a5a', l: '#e8b080', d: '#8a5a34' };
  box(c, 0, 0, 18, 4, wood);
  box(c, 0, 14, 18, 4, wood);
});

export const bookIcon = (): HTMLCanvasElement => icon(20, 18, c => {
  box(c, 0, 0, 20, 18, { k: '#4a1a1a', m: '#b8323c', l: '#e9766e', d: '#8e1f2c' });
  put(c, 16, 2, '#fffaef', 2, 14);
  put(c, 16, 2, '#d9c39a', 1, 14);
  put(c, 3, 1, '#8e1f2c', 1, 16);
  put(c, 6, 5, '#5a3d12', 8, 6);
  put(c, 7, 6, '#f2c14a', 6, 4);
  put(c, 7, 6, '#fff0b8', 2, 1);
});

export const compassIcon = (): HTMLCanvasElement => icon(21, 21, c => {
  disc(c, 10, 10, 10, { k: '#5a3d12', d: '#a37a2c', m: '#d2a04a', l: '#f2c14a', h: '#fff0b8' });
  disc(c, 10, 10, 7, { k: '#5a3d12', d: '#e6dcc4', m: '#fbf3e0', l: '#fffaef', h: '#ffffff' });
  sprite(c, ['..k..', '.kRk.', '.kRk.', 'kRRDk', 'kRDDk'], { k: '#5a2a2a', R: '#e2483a', D: '#a8323a' }, 7, 4);
  sprite(c, ['kSSDk', 'kSDDk', '.kSk.', '.kSk.', '..k..'], { k: '#3e484e', S: '#a2acb4', D: '#66727a' }, 7, 10);
  put(c, 9, 9, '#5a3d12', 2, 2);
});

export const cardIcon = (): HTMLCanvasElement => icon(22, 15, c => {
  box(c, 0, 0, 22, 15, { k: '#8a7a5c', m: '#fffaef', l: '#ffffff', d: '#e6dcc4' });
  put(c, 15, 2, '#2e4a7a', 5, 6);
  put(c, 16, 3, '#4a7ac8', 3, 4);
  put(c, 17, 4, '#f2c14a');
  for (let r = 0; r < 3; r++) put(c, 3, 5 + r * 3, '#9fb7cf', r === 1 ? 9 : 7, 1);
});

export const basketIcon = (): HTMLCanvasElement => icon(22, 17, c => {
  for (let i = 0; i < 14; i++) {
    const t = (i / 13) * Math.PI;
    put(c, Math.round(10.5 - Math.cos(t) * 7), Math.round(6 - Math.sin(t) * 6), '#5a3a1a', 2, 2);
  }
  sprite(c, ['.gg.', 'gGGg', '.gg.'], { g: '#3f7a2a', G: '#6fae4a' }, 5, 4);
  sprite(c, ['.rr.', 'rRRr', '.rr.'], { r: '#8e1f2c', R: '#e2483a' }, 11, 4);
  sprite(c, ['.yy.', 'yYYy', '.yy.'], { y: '#c98a1a', Y: '#ffd23a' }, 15, 5);
  for (let j = 0; j < 9; j++) {
    const ins = j > 5 ? j - 5 : 0;
    for (let i = ins; i < 22 - ins; i++) {
      let col = (i + j) % 4 < 2 ? '#e0b070' : '#b8864a';
      if (j === 0 || j === 8 || i === ins || i === 21 - ins) col = '#5a3a1a';
      else if (j === 1) col = '#f0c890';
      put(c, i, 7 + j, col);
    }
  }
});

/** Small 9 x 9 star used in panels. */
export function star(c: Ctx, x: number, y: number, on: boolean): void {
  sprite(c, ['....k....', '...kYk...', '...kYk...', 'kkkkYYkkk', 'kYYYYYYMk', '.kYYYYMk.', '..kYMYk..', '.kYk.kMk.', '.kk...kk.'],
    on ? { k: '#5a3d12', Y: '#ffd23a', M: '#d99a1e' } : { k: '#b8a888', Y: '#ece2cc', M: '#ddd0b4' }, x, y);
}

const ups = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Scale2x (EPX): doubles a sprite's resolution by rounding stair-step corners. A fixed rule, so the
 *  result is the same every time; shown at 2x it keeps the UI's 2 px grid. Cached per source. */
export function up(src: HTMLCanvasElement): HTMLCanvasElement {
  const hit = ups.get(src);
  if (hit) return hit;
  const w = src.width, h = src.height;
  const s = src.getContext('2d')!.getImageData(0, 0, w, h).data;
  const { cv, c } = canvas(w * 2, h * 2);
  const out = c.createImageData(w * 2, h * 2), o = out.data;
  const at = (x: number, y: number) => ((Math.min(Math.max(y, 0), h - 1) * w + Math.min(Math.max(x, 0), w - 1)) * 4);
  const eq = (a: number, b: number) => s[a] === s[b] && s[a + 1] === s[b + 1] && s[a + 2] === s[b + 2] && s[a + 3] === s[b + 3];
  const copy = (to: number, from: number) => { o[to] = s[from]; o[to + 1] = s[from + 1]; o[to + 2] = s[from + 2]; o[to + 3] = s[from + 3]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    const i0 = ((2 * y) * w * 2 + 2 * x) * 4, i1 = i0 + 4, i2 = i0 + w * 8, i3 = i2 + 4;
    copy(i0, eq(C, A) && !eq(C, D) && !eq(A, B) ? A : P);
    copy(i1, eq(A, B) && !eq(A, C) && !eq(B, D) ? B : P);
    copy(i2, eq(D, C) && !eq(D, B) && !eq(C, A) ? C : P);
    copy(i3, eq(B, D) && !eq(B, A) && !eq(D, C) ? D : P);
  }
  c.putImageData(out, 0, 0);
  ups.set(src, cv);
  return cv;
}

/** The chef's level on a small red disc, 20 x 20. */
export function levelDisc(level: number): HTMLCanvasElement {
  const { cv, c } = canvas(20, 20);
  discShadow(c, 9, 9, 8);
  disc(c, 9, 9, 8, RED);
  const t = outlinedText(String(level), '8px Galmuri7', '#ffffff', '#3a1010');
  c.drawImage(t, 9 - Math.floor(t.width / 2), 9 - Math.floor(t.height / 2));
  return cv;
}
