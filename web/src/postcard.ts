// The share cards, drawn on a grid 360 wide and shown at three times that: a postcard for a cook, one for a land,
// and a luggage label for a rank. A photo and any writing the pixel font lacks are laid on at full sharpness.
// Words come from game/postcard.ts, places from landpic.ts. Spec: docs/superpowers/specs/2026-12-23-sharing-design.md
import { planks } from './art';
import { FLAGS, flagColors, flagImg } from './flags';
import { flagCloth, flagPole, starRow } from './flagpole';
import { placeBig, wrap } from './game/postcard';
import { house, stageOf } from './houses';
import { hubOf, landPic, zoomFor } from './landpic';
import { GOLD, RED, canvas, crop, disc, levelDisc, outlinedText, put, textMask, type Ctx } from './pix';

export type CardSize = 'post' | 'story';
export interface Chef { name: string; /** Only when their map is open to others. */ username: string | null; level: number; rank: string }
export interface CookCard {
  kind: 'cook'; land: string; name: string; native: string | null; note: string | null; /** Null for a cook without a date. */ date: Date | null;
  /** Which cook of the dish this was. */ nth: number; stars: number; earned: string; sprite: HTMLCanvasElement; /** Pictures of what is in it, shown when there is no note. */ inside: HTMLCanvasElement[];
}
export interface LandCard {
  kind: 'land'; land: string; name: string; native: string | null; stars: number; /** Its first dish. */ first: boolean; earned: string; date: Date | null;
  /** Names of its dishes, most cooked first. */ dishes: string[]; sprite: HTMLCanvasElement; /** The sprite of a dish the map does not show yet. */ add?: HTMLCanvasElement;
}
export interface RankCard { kind: 'rank'; /** Charted lands, best first. */ lands: string[]; counts: string[]; date: Date | null }
export type Card = CookCard | LandCard | RankCard;

const W = 360, K = 3;
export const CARD = { post: { w: W * K, h: 450 * K }, story: { w: W * K, h: 640 * K } } as const;
export const B = '700 12px Galmuri11', M = '400 12px Galmuri11', S = '400 10px Galmuri9', T = '400 8px Galmuri7';
const INK = '#3a2e26', SOFT = '#8a7462', RULE = '#cdbf9f', PAPER = '#fbf4e2', BLUE = '#2f4a78', STAMPED = '#a83224';
const SMOOTH = "'Noto Sans','Segoe UI','Helvetica Neue',sans-serif";
type Align = 'l' | 'c' | 'r';

/* ---------- writing ---------- */
export const bigger = (cv: HTMLCanvasElement, k: number): HTMLCanvasElement => { const o = canvas(cv.width * k, cv.height * k); o.c.drawImage(cv, 0, 0, o.cv.width, o.cv.height); return o.cv; };
const inFont = new Map<string, boolean>();
/** Whether the pixel font draws all of this. Its letters fall exactly on pixels; those of a fallback font leave soft edges. */
export function pixelated(s: string, font: string): boolean {
  const key = font + s, hit = inFont.get(key);
  if (hit !== undefined) return hit;
  const { cv, c } = canvas(Math.max(1, s.length * 16 + 8), 24);
  c.font = font;
  c.textBaseline = 'top';
  c.fillText(s, 1, 3);
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let soft = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 50 && d[i] < 205) soft++;
  inFont.set(key, soft < 3);
  return soft < 3;
}
export const smoothFont = (font: string, k: number) => font.replace(/(\d+)px .*/, (_, n) => `${Number(n) * k}px ${SMOOTH}`);
const probe = canvas(1, 1).c;
export function widthOf(s: string, font: string, k = 1): number {
  if (!s) return 0;
  if (pixelated(s, font)) return crop(textMask(s, font, '#000')).width * k;
  probe.font = smoothFont(font, k);
  return Math.ceil(probe.measureText(s).width);
}
/** A card being drawn: the pixel grid, and what is laid on after it was enlarged (`c` is then in grid units). */
class Sheet {
  readonly cv: HTMLCanvasElement;
  readonly c: Ctx;
  private late: ((c: Ctx) => void)[] = [];
  /** Where a photo shows through. */
  window: { x: number; y: number; w: number; h: number } | null = null;
  constructor(readonly h: number) { ({ cv: this.cv, c: this.c } = canvas(W, h)); }
  text(s: string, font: string, col: string, x: number, y: number, k = 1, al: Align = 'l'): void {
    if (!s) return;
    const w = widthOf(s, font, k), left = Math.round(x - (al === 'c' ? w / 2 : al === 'r' ? w : 0));
    if (pixelated(s, font)) {
      const m = textMask(s, font, col);
      // cropped sideways only, so baselines stay put
      this.c.drawImage(bigger(m, k), left - firstCol(m) * k, y - 2 * k);
      return;
    }
    const px = Number(/(\d+)px/.exec(font)![1]) * k;
    this.late.push(c => { c.font = smoothFont(font, k); c.fillStyle = col; c.textBaseline = 'alphabetic'; c.fillText(s, left, y + px * 0.86); });
  }
  /** Lettering with an outline, centred on x or from it. */
  sign(s: string, col: string, line: string, x: number, y: number, k: number, al: Align = 'c'): void {
    const o = bigger(outlinedText(s, B, col, line), k);
    this.c.drawImage(o, al === 'c' ? Math.round(x - o.width / 2) : x, y);
  }
  /** Its writing did not all fit. */
  cut = false;
  done(K: number): HTMLCanvasElement {
    const o = canvas(W * K, this.h * K);
    o.c.drawImage(this.cv, 0, 0, o.cv.width, o.cv.height);
    o.c.scale(K, K);
    o.c.imageSmoothingEnabled = true;
    for (const f of this.late) f(o.c);
    return o.cv;
  }
}
function firstCol(m: HTMLCanvasElement): number {
  const d = m.getContext('2d')!.getImageData(0, 0, m.width, m.height).data;
  for (let x = 0; x < m.width; x++) for (let y = 0; y < m.height; y++) if (d[(y * m.width + x) * 4 + 3]) return x;
  return 0;
}

/* ---------- pieces ---------- */
let wood: HTMLImageElement | null = null;
/** Fonts, the table and the flags of these lands, all of which arrive on their own time. */
export async function ready(lands: string[]): Promise<void> {
  if (!wood) {
    const im = new Image();
    im.src = planks().replace(/^url\("?|"?\)$/g, '');
    await im.decode();
    wood = im;
  }
  await Promise.all([B, M, S, T].map(f => document.fonts.load(f)));
  const codes = lands.flatMap(l => FLAGS[l] ?? []), until = performance.now() + 4000;
  while (codes.map(flagImg).some(f => !f) && performance.now() < until) await new Promise(r => setTimeout(r, 40));
}
export const frame = (c: Ctx, x: number, y: number, w: number, h: number, cols: string[]): void => cols.forEach((q, i) => {
  put(c, x + i, y + i, q, w - 2 * i, 1); put(c, x + i, y + h - 1 - i, q, w - 2 * i, 1);
  put(c, x + i, y + i, q, 1, h - 2 * i); put(c, x + w - 1 - i, y + i, q, 1, h - 2 * i);
});
function table(s: Sheet): void {
  for (let y = 0; y < s.h; y += wood!.height) for (let x = 0; x < W; x += wood!.width) s.c.drawImage(wood!, x, y);
  put(s.c, 0, 0, 'rgba(24,12,6,.45)', W, s.h);
}
const sat = (q: string) => { const v = [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
/** The two strongest colours of a land's flag; gold once it has five stars. */
function edgeColors(land: string, stars: number): [string, string] {
  if (stars >= 5) return [GOLD.d, GOLD.l];
  const cols = flagColors(land, 4).filter(q => q !== '#ffffff').sort((a, b) => sat(b) - sat(a));
  return [cols[0] ?? STAMPED, cols[1] ?? cols[0] ?? STAMPED];
}
/** Letter paper with an airmail edge. */
function paper(c: Ctx, x: number, y: number, w: number, h: number, cols: [string, string]): void {
  const t = 7;
  put(c, x + 3, y + 4, 'rgba(10,6,4,.4)', w, h);
  put(c, x, y, PAPER, w, h);
  for (let j = 0; j + 13 < h; j += 16) for (let i = 0; i + 13 < w; i += 16) { put(c, x + i + 3, y + j + 5, '#f4ead1', 3); put(c, x + i + 11, y + j + 12, '#f4ead1', 2); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (i >= t && i < w - t && j >= t && j < h - t) { i = w - t - 1; continue; }
    const s = Math.floor(((i + j) % 48) / 12);
    if (s === 0 || s === 2) put(c, x + i, y + j, cols[s >> 1]);
  }
  frame(c, x, y, w, h, ['#5a4632']);
}
/** A postage stamp with toothed edges. */
function stamp(pic: HTMLCanvasElement, land: string, value: string): HTMLCanvasElement {
  const w = 64, h = 72, { cv, c } = canvas(w, h), lead = flagColors(land).find(q => q !== '#ffffff') ?? STAMPED;
  put(c, 0, 0, '#fffaf0', w, h);
  for (let i = 3; i < w - 2; i += 6) { c.clearRect(i, 0, 3, 2); c.clearRect(i, h - 2, 3, 2); }
  for (let j = 3; j < h - 2; j += 6) { c.clearRect(0, j, 2, 3); c.clearRect(w - 2, j, 2, 3); }
  put(c, 5, 5, lead, w - 10, h - 10);
  put(c, 6, 6, '#f6ead0', w - 12, h - 21);
  for (let y = 9; y < h - 16; y += 5) for (let x = 8 + (y % 2) * 3; x < w - 8; x += 6) put(c, x, y, '#ead8b0', 2);
  const k = Math.max(1, Math.floor(Math.min(48 / pic.width, 48 / pic.height)));
  c.drawImage(bigger(pic, k), Math.round((w - pic.width * k) / 2), 7 + Math.round((48 - pic.height * k) / 2));
  const m = crop(textMask(value, T, '#fffaf0'));
  c.drawImage(m, Math.round((w - m.width) / 2), h - 13);
  return cv;
}
/** A round postmark, with the wavy lines that run over the stamp. */
function postmark(lines: [string, string, string]): HTMLCanvasElement {
  const { cv, c } = canvas(118, 46), col = 'rgba(58,46,38,.72)', mid = 22;
  for (let y = 0; y < 46; y++) for (let x = 0; x < 46; x++) { const r = Math.hypot(x + 0.5 - mid, y + 0.5 - 23); if ((r <= 22 && r > 20.6) || (r <= 18.4 && r > 17.4)) put(c, x, y, col); }
  ([[T, 11], [S, 19], [T, 31]] as const).forEach(([f, y], i) => { const m = crop(textMask(lines[i], f, INK)); c.drawImage(m, Math.round(mid - m.width / 2), y); });
  for (let i = 0; i < 5; i++) for (let x = 46; x < 118; x++) put(c, x, 9 + i * 7 + Math.round(Math.sin(x / 5) * 1.6), col);
  return cv;
}
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dayMark = (d: Date): [string, string, string] => [MON[d.getMonth()], String(d.getDate()), String(d.getFullYear())];
/** The name of the game and where to find the chef, on the table under the card. */
function under(s: Sheet, chef: Chef, y: number): void {
  s.text('Flavor Atlas', B, '#f3e9d8', 18, y);
  if (chef.username) s.text(`Cook with me @${chef.username}`, M, '#c9b89c', W - 18, y, 1, 'r');
}
const greet = (land: string, most: number, big: number): { lines: string[]; k: number } => {
  const name = placeBig(land), wide = (t: string, k: number) => (crop(outlinedText(t, B, '#000', '#000')).width) * k <= most;
  const k1 = [4, 3].find(k => k <= big && wide(name, k));
  if (k1) return { lines: [name], k: k1 };
  const words = name.split(' '), cut = words.includes('&') ? words.indexOf('&') + 1 : Math.ceil(words.length / 2);
  if (words.length < 2) return { lines: [name], k: 2 };
  const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  return { lines, k: lines.every(l => wide(l, 3)) ? 3 : 2 };
};

/* ---------- the postcard ---------- */
function postcard(d: CookCard | LandCard, chef: Chef, size: CardSize, photo: boolean): Sheet {
  const story = size === 'story', s = new Sheet(story ? 640 : 450), c = s.c;
  table(s);
  // a story keeps clear of the bars that apps lay over its top and foot
  const x = 14, y = story ? 66 : 14, w = W - 28, ph = story ? 276 : 206, h = ph + 196;
  paper(c, x, y, w, h, edgeColors(d.land, d.stars));
  const px = x + 14, py = y + 14, pw = w - 28;
  const g = greet(d.land, pw - 24, d.kind === 'cook' || story ? 4 : 3), step = 11 * g.k + 3, head = 25 + g.lines.length * step + 2;
  if (photo) { s.window = { x: px + 2, y: py + 2, w: pw - 4, h: ph - 4 }; c.clearRect(px + 2, py + 2, pw - 4, ph - 4); }
  else if (d.kind === 'cook') c.drawImage(landPic({ land: d.land, w: pw, h: ph, k: 2, stars: d.stars }), px, py);
  else c.drawImage(landPic({ land: d.land, w: pw, h: ph, k: zoomFor(d.land, pw, ph - head + 24), stars: d.stars, head, full: { add: d.add } }), px, py);
  if (photo) {
    const name = placeBig(d.land), mid = px + 12;
    s.sign(name, '#ffe08a', '#7a1f1a', mid, py + ph - 32, 2, 'l');
    s.sign('Greetings from', '#fff6d8', '#3a1e10', mid + 1, py + ph - 46, 1, 'l');
  } else {
    s.sign('Greetings from', '#fff6d8', '#3a1e10', px + pw / 2, py + 10, 1);
    g.lines.forEach((l, i) => s.sign(l, '#ffe08a', '#7a1f1a', px + pw / 2, py + 25 + i * step, g.k));
    if (d.kind === 'cook') {
      // the dish stands in what is left under the lettering
      const top = head, k = Math.min(story ? 8 : 6, Math.floor((ph - top - 4) / 21)), sp = d.sprite, sx = Math.round(px + pw / 2 - 12 * k), sy = py + top + Math.round((ph - top - 24 * k) / 2);
      const sh = canvas(24, 24);
      sh.c.drawImage(sp, 0, 0);
      sh.c.globalCompositeOperation = 'source-in';
      put(sh.c, 0, 0, 'rgba(20,10,6,.38)', 24, 24);
      c.save();
      c.beginPath();
      c.rect(px, py, pw, ph);
      c.clip();
      c.drawImage(bigger(sh.cv, k), sx + k, sy + k);
      c.drawImage(bigger(sp, k), sx, sy);
      c.restore();
    }
  }
  frame(c, px, py, pw, ph, [INK, '#fffaf0']);

  // the written side
  const ty = py + ph + 12, room = pw - 72;
  const one = widthOf(d.name, B, 2) <= room, two = one ? [d.name] : wrap(d.name, 9, t => widthOf(t, B, 2) <= room);
  const k = two.length <= 2 ? 2 : 1, names = k === 2 ? two : wrap(d.name, 2, t => widthOf(t, B) <= room), tall = names.length * (k === 2 ? 26 : 16);
  names.forEach((l, i) => s.text(l, B, INK, px, ty + i * (k === 2 ? 26 : 16), k));
  let at = ty + tall + 3;
  const native = d.native && d.native !== d.name ? wrap(d.native, 1, t => widthOf(t, M) <= 156)[0] : '';
  if (native) { s.text(native, M, SOFT, px, at); }
  at += native ? 27 : 14;
  const foot = ty + 118, rows = Math.min(3, Math.floor((foot - 8 - at) / 17)), wide = 168;
  const say = (d.kind === 'cook' ? d.note : null)?.trim();
  if (say || d.kind === 'land') {
    const lines = d.kind === 'land' ? listed(d.dishes, rows, wide) : wrap(say!, rows, t => widthOf(t, M) <= wide);
    s.cut = !!say && lines.join(' ') !== say.split(/\s+/).join(' ');
    lines.forEach((l, i) => s.text(l, M, BLUE, px, at + i * 17));
    for (let i = 0; i < rows; i++) for (let q = 0; q < wide; q += 3) put(c, px + q, at + 14 + i * 17, RULE, 2);
  } else if (d.kind === 'cook') d.inside.slice(0, 6).forEach((p, i) => c.drawImage(p, px + i * 28 - 1, foot - 38));
  const hs = d.kind === 'land' && d.stars ? house(hubOf(d.land).c.region, stageOf(d.stars)).cv : d.sprite;
  const st = stamp(hs, d.land, d.kind === 'cook' ? `x${d.nth}` : String(d.dishes.length)), sx = x + w - 14 - st.width, sy = ty + 2;
  c.drawImage(st, sx, sy);
  const first = d.kind === 'land' && d.first, mark: [string, string, string] | null = first ? ['FIRST', 'VISIT', d.date ? `${MON[d.date.getMonth()]} ${d.date.getDate()}` : ''] : d.date ? dayMark(d.date) : null;
  if (mark) c.drawImage(postmark(mark), sx - 52, sy + 22);

  // who sent it, and what it earned
  put(c, px, foot - 6, RULE, pw);
  c.drawImage(flagPole(d.land, true, 0, d.stars >= 4), px, foot - 1);
  c.drawImage(bigger(starRow(d.stars), 2), px + 36, foot + 6);
  s.text(d.earned, M, STAMPED, px + 36, foot + 23);
  c.drawImage(levelDisc(chef.level), x + w - 32, foot + 7);
  const end = x + w - 38, room2 = end - px - 46;
  s.text(wrap(chef.name, 1, t => widthOf(t, B) <= room2 - 80)[0] ?? '', B, INK, x + w - 38, foot + 4, 1, 'r');
  // a long line of what was earned takes the place of the rank, whose level stays in the seal
  if (widthOf(d.earned, M) + widthOf(chef.rank, M) <= room2) s.text(chef.rank, M, SOFT, end, foot + 19, 1, 'r');
  under(s, chef, y + h + (story ? 12 : 9));
  return s;
}
/** Dish names, one to a line; the last line counts the rest. */
function listed(names: string[], rows: number, wide: number): string[] {
  const fit = (n: string) => wrap(n, 1, t => widthOf(t, M) <= wide)[0] ?? '';
  return names.length <= rows ? names.map(fit) : [...names.slice(0, rows - 1).map(fit), `and ${names.length - rows + 1} more`];
}

/* ---------- the luggage label ---------- */
function label(d: RankCard, chef: Chef, size: CardSize): Sheet {
  const story = size === 'story', s = new Sheet(story ? 640 : 450), c = s.c, x = 44, w = W - 88, y = story ? 78 : 26, h = story ? 456 : 384, cut = 44, mid = W / 2;
  table(s);
  const inset = (j: number, i: number) => j < cut - i ? cut - i - j : 0;   // the two corners cut from the top
  const shape = (i: number, col: string, dx = 0, dy = 0) => { for (let j = i; j < h - i; j++) { const e = Math.max(i, inset(j, i) + i); put(c, x + e + dx, y + j + dy, col, w - 2 * e); } };
  // the string runs up off the card
  for (let j = 0; j < y + 26; j++) for (const q of [-1, 1]) { const u = Math.round(q * (3 + (y + 26 - j) * 0.22)); put(c, mid + u - 1, j, '#5a3a1a', 4); put(c, mid + u, j, (j >> 1) % 2 ? '#e8cf9a' : '#c9a566', 2); }
  shape(0, 'rgba(10,6,4,.4)', 4, 5);
  shape(0, '#5a3a1a'); shape(1, '#f0d3a0'); shape(3, '#dcb87c');
  for (let j = 12; j < h - 8; j += 14) for (let i = 10 + ((j / 14) % 2) * 9; i < w - 14; i += 18) if (i > inset(j, 0) + 6 && i < w - inset(j, 0) - 14) put(c, x + i, y + j, '#cfa968', 5);
  shape(8, '#8a5a34'); shape(9, '#dcb87c');
  for (let j = 14; j < h - 8; j += 14) for (let i = 16 + ((j / 14) % 2) * 9; i < w - 20; i += 18) if (i > inset(j, 0) + 12 && i < w - inset(j, 0) - 18) put(c, x + i, y + j, '#cfa968', 5);
  disc(c, mid, y + 26, 11, RED);
  disc(c, mid, y + 26, 6, { k: '#5a3d12', d: '#15100d', m: '#15100d', l: '#15100d', h: '#15100d' });
  for (const q of [-1, 1]) for (let j = 0; j < 6; j++) put(c, mid + q * 3 - 1, y + 20 + j, '#c9a566', 2);

  // the medal
  const my = y + 88;
  for (const [q, a, b] of [[-1, '#b8323c', '#8e1f2c'], [1, '#d9534f', '#b8323c']] as const) for (let j = 0; j < 52; j++) { const u = Math.round(q * (14 + j * 0.34)); const cutIn = j > 44 ? j - 44 : 0; put(c, mid + u - 11, my + 8 + j, '#4a1218', 22); put(c, mid + u - 10, my + 8 + j, cutIn ? b : a, 20); put(c, mid + u - 2, my + 8 + j, b, 4); }
  disc(c, mid + 1, my + 2, 40, { k: 'rgba(60,34,12,.4)', d: 'rgba(60,34,12,.4)', m: 'rgba(60,34,12,.4)', l: 'rgba(60,34,12,.4)', h: 'rgba(60,34,12,.4)' });
  disc(c, mid, my, 40, GOLD);
  disc(c, mid, my, 32, RED);
  s.sign(String(chef.level), '#fff6c8', '#5a1218', mid, my - (chef.level > 9 ? 17 : 17), 3);

  // the band with the rank
  const by = y + 156, k = widthOf(chef.rank, B, 3) <= w - 20 ? 3 : 2;
  put(c, x - 6, by - 1, '#4a1218', w + 12, 44); put(c, x - 6, by, RED.d, w + 12, 42); put(c, x - 6, by + 3, '#e9c46a', w + 12); put(c, x - 6, by + 38, '#e9c46a', w + 12); put(c, x - 6, by, RED.l, w + 12);
  const title = bigger(crop(outlinedText(chef.rank, B, '#fff6d8', '#4a1218')), k);
  c.drawImage(title, Math.round(mid - title.width / 2), by + Math.round((42 - title.height) / 2));
  s.text(wrap(chef.name, 1, t => widthOf(t, B, 2) <= w - 32)[0] ?? '', B, INK, mid, by + 54, 2, 'c');

  // a flag for every land cooked from, twice the size while there is room
  const from = by + 88, deep = y + h - 60 - from, n0 = d.lands.length, two = Math.ceil(n0 / 4) * 42 <= deep, f = two ? 2 : 1, per = two ? 4 : 7, fw = 24 * f, gap = two ? 12 : 10, line = two ? 42 : 24;
  const max = per * Math.floor(deep / line), over = n0 > max, n = over ? max - 1 : n0, cells = over ? max : n, rows = Math.ceil(cells / per), fy = from + Math.max(0, Math.floor((deep - rows * line) / 2));
  const at = (i: number) => { const row = Math.floor(i / per), inRow = Math.min(per, cells - row * per); return [Math.round(mid - (inRow * fw + (inRow - 1) * gap) / 2) + (i % per) * (fw + gap), fy + row * line]; };
  d.lands.slice(0, n).forEach((l, i) => {
    const [fx, ry] = at(i), cloth = bigger(flagCloth(l), f);
    put(c, fx, ry + 1, 'rgba(60,34,12,.35)', fw + 2, 16 * f + 2); put(c, fx - 1, ry - 1, '#5a3a1a', fw + 2, 16 * f + 2); c.drawImage(cloth, fx, ry);
  });
  if (over) { const [fx, ry] = at(max - 1); s.text(`+${n0 - n}`, B, INK, fx + fw / 2, ry + 1, 1, 'c'); }

  // counts, ruled like the back of a ticket
  const cy = y + h - 48, cw = (w - 40) / d.counts.length;
  put(c, x + 20, cy - 6, '#8a5a34', w - 40);
  d.counts.forEach((t, i) => { const [num, ...word] = t.split(' '), cx = Math.round(x + 20 + cw * (i + 0.5)); s.text(num, B, STAMPED, cx, cy, 1, 'c'); s.text(word.join(' '), S, INK, cx, cy + 16, 1, 'c'); if (i) put(c, Math.round(x + 20 + cw * i), cy, '#b58a52', 1, 28); });
  under(s, chef, story ? y + h + 14 : 425);
  return s;
}

/* ---------- a finished card ---------- */
export interface Photo { img: CanvasImageSource; w: number; h: number }
export interface Drawn { cv: HTMLCanvasElement; /** The note is longer than the card has room for. */ cut: boolean; /** Lays the photo in again, moved to `at` (0 to 1 along the side that is cut; 0.5 is the middle). */ place: (at: number) => void; /** The side of the photo that is cut, and by how many canvas pixels; null when nothing is. */ slack: { axis: 'x' | 'y'; px: number } | null }

export async function drawCard(card: Card, chef: Chef, size: CardSize, photo: Photo | null, k = K): Promise<Drawn> {
  await ready(card.kind === 'rank' ? card.lands : [card.land]);
  const s = card.kind === 'rank' ? label(card, chef, size) : postcard(card, chef, size, !!photo), layer = s.done(k), win = s.window;
  if (!photo || !win) return { cv: layer, cut: s.cut, place: () => {}, slack: null };
  const { cv, c } = canvas(layer.width, layer.height), w = win.w * k, h = win.h * k, zoom = Math.max(w / photo.w, h / photo.h), dx = photo.w * zoom - w, dy = photo.h * zoom - h;
  const place = (at: number) => {
    c.clearRect(0, 0, cv.width, cv.height);
    c.save();
    c.beginPath();
    c.rect(win.x * k, win.y * k, w, h);
    c.clip();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(photo.img, win.x * k - dx * (dx > 1 ? at : 0.5), win.y * k - dy * (dy > 1 ? at : 0.5), photo.w * zoom, photo.h * zoom);
    c.restore();
    c.drawImage(layer, 0, 0);
  };
  place(0.5);
  return { cv, cut: s.cut, place, slack: dy > 1 ? { axis: 'y', px: dy } : dx > 1 ? { axis: 'x', px: dx } : null };
}

/** The size of a postcard's paper on the card grid. */
export const PAPER_W = W - 28, PAPER_H = 402;
/** A cook's postcard alone, without the table it lies on: how a feed shows it. */
export async function drawPaper(card: CookCard, chef: Chef, photo: Photo | null, k: number): Promise<{ cv: HTMLCanvasElement; cut: boolean }> {
  const d = await drawCard(card, chef, 'post', photo, k), { cv, c } = canvas(PAPER_W * k, PAPER_H * k);
  c.drawImage(d.cv, -14 * k, -14 * k);
  return { cv, cut: d.cut };
}
