// The 24 x 24 sprite engine: a grid of hex colours (null = empty), drawing primitives, the dish
// templates (bowl, pot, plate, curry plate, tray), small food motifs and the outline pass.
// Pure (no DOM), so the server can draw AI sprites from steps with the same code as the site.

export const SZ = 24;
/** Outline colour around every sprite. */
export const OUT = '#2a1a10';

export type Grid = (string | null)[];
export type Rand = () => number;
export type Cond = (x: number, y: number) => boolean;
export type Col = string | ((x: number, y: number) => string);
export type Motif = (g: Grid, x: number, y: number, R: Rand) => void;

export const G = (): Grid => new Array(SZ * SZ).fill(null);
export const px = (g: Grid, x: number, y: number, c: string | null | undefined): void => {
  x = Math.floor(x); y = Math.floor(y);
  if (c && x >= 0 && y >= 0 && x < SZ && y < SZ) g[y * SZ + x] = c;
};
export const at = (g: Grid, x: number, y: number): string | null => (x < 0 || y < 0 || x >= SZ || y >= SZ) ? null : g[y * SZ + x];
export const cf = (c: Col, x: number, y: number): string => typeof c === 'function' ? c(x, y) : c;

export function el(g: Grid, cx: number, cy: number, rx: number, ry: number, c: Col, cond?: Cond): void {
  for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
    const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
    if (dx * dx + dy * dy <= 1 && (!cond || cond(x, y))) px(g, x, y, cf(c, x, y));
  }
}
export function rc(g: Grid, x: number, y: number, w: number, h: number, c: Col): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, x + i, y + j, cf(c, x + i, y + j));
}
export const hx = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** Lighten (t > 0) or darken (t < 0) a colour. */
export function sh(c: string, t: number): string {
  return '#' + hx(c).map(v => Math.round(Math.max(0, Math.min(255, t > 0 ? v + (255 - v) * t : v * (1 + t)))).toString(16).padStart(2, '0')).join('');
}
export const inE = (cx: number, cy: number, rx: number, ry: number): Cond => (x, y) => {
  const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
  return dx * dx + dy * dy <= 1;
};
export function rng(seed: number): Rand { let s = (seed % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
export function seedOf(s: string): number { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 2147483646; return h; }
export function hash(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Place n copies of a w x h motif at random spots fully inside inC (gives up after 600 tries). */
export function scat(g: Grid, R: Rand, inC: Cond, n: number, f: Motif, w = 1, h = 1): void {
  let k = 0, t = 0;
  while (k < n && t++ < 600) {
    const x = Math.floor(R() * SZ), y = Math.floor(R() * SZ);
    if (inC(x, y) && inC(x + w - 1, y) && inC(x, y + h - 1) && inC(x + w - 1, y + h - 1)) { f(g, x, y, R); k++; }
  }
}
/** Wavy noodle or seaweed strands across the area, between rows y0 and y1. */
export function strands(g: Grid, R: Rand, inC: Cond, n: number, cols: string[], y0: number, y1: number, thick?: boolean): void {
  for (let k = 0; k < n; k++) {
    const b = y0 + R() * (y1 - y0), ph = R() * 6, c = cols[k % cols.length];
    for (let x = 0; x < SZ; x++) {
      const y = Math.round(b + Math.sin(x * .75 + ph) * 1.1);
      if (inC(x, y)) { px(g, x, y, c); if (thick && inC(x, y + 1)) px(g, x, y + 1, sh(c, -.12)); }
    }
  }
}
export const dot = (c: string): Motif => (g, x, y) => px(g, x, y, c);
export const swirl = (x: number, y: number): number => Math.sin(x * 1.4 + y * 2.3) + Math.sin(x * .7 - y * 1.9) * .5;
/** A heaped dome with a lit top and shaded base; pat gives texture (> .9 light, < -.9 dark). */
export function mound(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string, pat?: (x: number, y: number) => number): void {
  el(g, cx, cy, rx, ry, (x, y) => {
    const v = pat ? pat(x, y) : 0;
    let k = v > .9 ? sh(c, .22) : v < -.9 ? sh(c, -.16) : c;
    if (y + .5 > cy + ry * .45) k = sh(k, -.14);
    return k;
  });
}

/** A heap of noodles: wavy rows of strands, light on the upper left, shaded underneath, with a
 *  dark gap between strands so loops read at 24 px. hi is the strand highlight (default lighter c). */
export function noodles(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string, hi?: string): Cond {
  const light = hi || sh(c, .28), gap = sh(c, -.3), edge = sh(c, -.42);
  // the darkest tone of the noodles as the heap's edge, so it stands off the plate
  el(g, cx, cy + .4, rx + .6, ry + .5, edge);
  el(g, cx, cy, rx, ry, (x, y) => {
    // strands: two-row bands (lit row, body row) split by a one-row gap, waving slowly
    const band = y + Math.sin(x * .55 + Math.floor((y + 1) / 3) * 2.1) * .9;
    const row = ((Math.floor(band) % 3) + 3) % 3;
    const low = y + .5 > cy + ry * .45;
    if (row === 2) return low ? edge : gap;
    const lit = (x + .5 - cx) / rx * .8 + (y + .5 - cy) / ry < -.2;
    if (low) return row === 0 ? sh(c, -.12) : sh(c, -.2);
    return row === 0 ? (lit ? light : sh(light, -.1)) : c;
  });
  return inE(cx, cy - ry * .25, rx * .75, ry * .55);
}
/** A folded half-moon (taco, dumpling, wrap) seen from the side: the shell curves under, the
 *  filling shows along the open top edge. Returns the filling strip for scatter. */
export function fold(g: Grid, cx: number, cy: number, rx: number, ry: number, shell: string, fill: string): Cond {
  const edge = sh(shell, -.4);
  // the far wall of the shell, peeking above the filling
  el(g, cx, cy - 1.2, rx - .4, 2.2, sh(shell, -.08), (_x, y) => y < cy - 1);
  // filling heaped in the opening: lit top, shaded where it meets the shell
  el(g, cx, cy - .6, rx - 1, 2.2, (x, y) => (x * 2 + y) % 5 === 0 ? sh(fill, .22) : y > cy - 1.2 ? sh(fill, -.14) : fill);
  // the near half of the shell, a deep curve under the filling: lit left, toasted underside
  el(g, cx, cy, rx, ry, (x, y) => {
    const t = (x + .5 - cx) / rx, v = (y + .5 - cy) / ry;
    if (v > .78) return edge;
    if (v > .55) return sh(shell, -.2);
    return t < -.4 ? sh(shell, .2) : t > .45 ? sh(shell, -.12) : shell;
  }, (_x, y) => y >= cy);
  // a few char spots
  for (let x = Math.ceil(cx - rx + 2); x < cx + rx - 2; x += 3) px(g, x, cy + Math.round(ry * .35) + (x % 2), sh(shell, -.28));
  return inE(cx, cy - 1, rx - 1.8, 1.4);
}

/** An open flatbread seen at an angle (soft taco, tostada, flatbread): a round with its back edge
 *  curled up, a darker rim, light on the upper left and a few char spots. Returns its middle,
 *  where the filling goes. */
export function flatbread(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string): Cond {
  // toasted tones lean brown, not grey: mix the dough colour with a toast brown
  const toast = (t: number) => '#' + hx(c).map((v, i) => Math.round(v * (1 - t) + [138, 88, 42][i] * t).toString(16).padStart(2, '0')).join('');
  const edge = toast(.6), char = toast(.85);
  el(g, cx, cy + .5, rx + .5, ry + .5, edge);
  el(g, cx, cy, rx, ry, (x, y) => {
    const t = (x + .5 - cx) / rx, v = (y + .5 - cy) / ry;
    if (t * .7 + v < -.55) return sh(c, .18);
    if (v > .6 || t > .7) return toast(.22);
    return c;
  });
  // the back edge curls up: a lit lip just above the round
  el(g, cx, cy - ry + .9, rx * .78, 1.3, (_x, y) => (y + .5 < cy - ry + .9 ? sh(c, .22) : toast(.3)), (_x, y) => y + .5 <= cy - ry + 1.6);
  // char spots near the rim, from a hash so they never clump
  for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
    const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry, d = dx * dx + dy * dy;
    if (d > .45 && d < .9 && hash(x, y) > .86) px(g, x, y, char);
  }
  return inE(cx, cy - .2, rx * .55, ry * .5);
}

/** Small food motifs, each drawn with its top-left at (x, y). */
export const K = {
  tofu: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 2, '#fbf7ea'); rc(g, x, y + 2, 3, 1, '#d8cfb6'); },
  yolk: (g: Grid, x: number, y: number) => { rc(g, x, y, 2, 2, '#f5a01b'); px(g, x, y, '#ffd067'); },
  green: (g: Grid, x: number, y: number) => { px(g, x, y, '#4f9e35'); px(g, x + 1, y, '#9ad35c'); },
  chili: (g: Grid, x: number, y: number) => { px(g, x, y, '#7e140d'); px(g, x + 1, y, '#b8261a'); },
  meat: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 2, '#73401f'); rc(g, x, y, 3, 1, '#9c5a33'); },
  shrimp: (g: Grid, x: number, y: number) => { px(g, x, y, '#e0673e'); px(g, x + 1, y, '#f6a77a'); px(g, x + 2, y, '#f08a5a'); px(g, x, y + 1, '#e0673e'); px(g, x + 2, y + 1, '#fbd0b4'); },
  fish: (g: Grid, x: number, y: number) => { rc(g, x, y, 4, 2, '#f7f1e6'); rc(g, x, y + 1, 4, 1, '#ddd2be'); },
  weed: (g: Grid, x: number, y: number) => { px(g, x, y, '#2d5a2b'); px(g, x + 1, y + 1, '#3f7a37'); px(g, x + 2, y, '#2d5a2b'); },
  tteok: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 2, '#fffdf6'); px(g, x + 2, y + 1, '#ddd6c6'); },
  spam: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 3, '#e58e83'); rc(g, x, y, 3, 1, '#f4b8ad'); },
  saus: (g: Grid, x: number, y: number) => { rc(g, x, y, 2, 2, '#b04a33'); px(g, x, y, '#d7735a'); },
  potato: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 2, '#ecc673'); px(g, x, y, '#f8e0a6'); },
  nut: (g: Grid, x: number, y: number) => { px(g, x, y, '#c4904f'); px(g, x + 1, y, '#e0b476'); },
  mush: (g: Grid, x: number, y: number) => { rc(g, x, y, 3, 1, '#7b5233'); px(g, x + 1, y + 1, '#efe3c6'); },
  tom: (g: Grid, x: number, y: number) => { rc(g, x, y, 2, 2, '#d63a2a'); px(g, x, y, '#f37a62'); },
  cuke: (g: Grid, x: number, y: number) => { px(g, x, y, '#3e8a3a'); px(g, x + 1, y, '#c8eca2'); },
  leaf: (g: Grid, x: number, y: number) => { px(g, x, y, '#3c8a2e'); px(g, x + 1, y, '#6cbc4c'); px(g, x, y + 1, '#6cbc4c'); px(g, x + 1, y + 1, '#2f6e25'); },
  lime: (g: Grid, x: number, y: number) => { px(g, x, y, '#5fae35'); px(g, x + 1, y, '#e2f4b0'); px(g, x + 2, y, '#5fae35'); px(g, x + 1, y + 1, '#5fae35'); },
  egg: (g: Grid, x: number, y: number) => { rc(g, x, y, 4, 3, '#fbf8ee'); rc(g, x + 1, y + 1, 2, 1, '#f08a1a'); px(g, x + 1, y, '#fffdf7'); },
};
export type MotifName = keyof typeof K;
/** Footprint (w, h) of each motif, for scattering it inside an area. */
export const K_SIZE: Record<MotifName, [number, number]> = {
  tofu: [3, 3], yolk: [2, 2], green: [2, 1], chili: [2, 1], meat: [3, 2], shrimp: [3, 2], fish: [4, 2], weed: [3, 2], tteok: [3, 2],
  spam: [3, 3], saus: [2, 2], potato: [3, 2], nut: [2, 1], mush: [3, 2], tom: [2, 2], cuke: [2, 1], leaf: [2, 2], lime: [3, 2], egg: [4, 3],
};

export interface BowlOpts { body?: string; rim?: string; band?: string; fill: string }
/** A deep bowl seen from the front; returns the area of its contents. */
export function bowl(g: Grid, o: BowlOpts): Cond {
  const b = o.body || '#f4efe4', cy = 10, rim = o.rim || sh(b, -.12);
  el(g, 12, cy, 10.5, 10, x => x < 5 ? sh(b, .25) : x > 16 ? sh(b, -.22) : b, (_x, y) => y >= cy);
  if (o.band) for (let x = 0; x < SZ; x++) if (at(g, x, cy + 4)) px(g, x, cy + 4, o.band);
  rc(g, 9, cy + 10, 6, 2, sh(b, -.32));
  el(g, 12, cy, 10.5, 5, rim);
  el(g, 12, cy, 9, 4, (x, y) => at(g, x, y - 1) === rim || y < cy - 2.6 ? sh(o.fill, -.16) : o.fill);
  return inE(12, cy, 8.4, 3.5);
}
export interface PotOpts { body?: string; fill: string }
/** A stone or clay pot (jjigae style); with R its body gets a few lighter specks. */
export function pot(g: Grid, o: PotOpts, R?: Rand): Cond {
  const b = o.body || '#4a3127', cy = 10, rim = sh(b, -.32);
  rc(g, 3, cy, 18, 9, x => x < 6 ? sh(b, .2) : x > 17 ? sh(b, -.25) : b);
  el(g, 12, cy + 9, 9, 2.4, sh(b, -.22), (_x, y) => y >= cy + 9);
  if (R) scat(g, R, (x, y) => at(g, x, y) === b, 5, dot(sh(b, .3)));
  el(g, 12, cy, 9.6, 4.6, rim);
  el(g, 12, cy, 8.2, 3.5, (x, y) => at(g, x, y - 1) === rim ? sh(o.fill, -.16) : o.fill);
  return inE(12, cy, 7.6, 3);
}
/** A flat plate; returns the area food sits on. */
export function plate(g: Grid, o: { body?: string } = {}): Cond {
  const p = o.body || '#f6f2ea';
  el(g, 12, 16.2, 11.5, 5.5, sh(p, -.3)); el(g, 12, 15.2, 11.5, 5.5, sh(p, -.08)); el(g, 12, 15, 9, 4, p);
  return inE(12, 14.4, 8, 3.4);
}
/** Thai curry served at home: jasmine rice on one side of a plate, the curry pooled beside it. */
export function curryPlate(g: Grid, fill: string, hi: string): Cond {
  plate(g);
  el(g, 14.8, 15, 7.6, 3.6, sh(fill, -.22)); el(g, 14.8, 14.6, 7.2, 3.2, (x, y) => swirl(x, y) > .8 ? hi : fill);
  // a domed scoop of jasmine rice resting on the curry's edge, with its own shadow
  el(g, 7.6, 13.6, 5, 3, '#b9b09c');
  el(g, 7.6, 11.8, 4.8, 3.6, (x, y) => y > 13.4 ? '#e2dbc9' : x < 6 && y < 11 ? '#ffffff' : (x * 3 + y * 2) % 7 == 0 ? '#e9e3d4' : '#f8f5ec');
  return inE(16, 14.6, 5.6, 2.6);
}
/** A metal tray (banchan, street food); returns its inner area. */
export function tray(g: Grid, fill: string): Cond {
  rc(g, 1, 9, 22, 11, '#8f979c'); rc(g, 1, 9, 22, 1, '#c9d0d3'); rc(g, 1, 19, 22, 1, '#6d7478'); rc(g, 2, 10, 20, 8, fill);
  ([[1, 9], [22, 9], [1, 19], [22, 19]] as const).forEach(([x, y]) => { g[y * SZ + x] = null; });
  return inE(12, 14, 9.6, 4);
}

// The shared serving pieces beside the bowl, pot, plate and tray: same angle and about the same width
// as the plate, so dishes look like one set. A sleeve, basket and steamer also have a front wall
// (FRONT), painted after the food so the food sits inside.

/** Letters to colours at (x0, y0), one row of pixels per string; '.' is empty. */
export function stamp(g: Grid, x0: number, y0: number, rows: readonly string[], pal: Record<string, string>, flip = false): void {
  const w = Math.max(...rows.map(r => r.length));
  rows.forEach((r, y) => [...r].forEach((k, x) => px(g, x0 + (flip ? w - 1 - x : x), y0 + y, pal[k])));
}
/** A one-pixel line. */
export function line(g: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void {
  const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let t = 0; t <= m; t++) px(g, Math.round(x0 + (x1 - x0) * t / m), Math.round(y0 + (y1 - y0) * t / m), c);
}
/** A cast-iron skillet, its handle on the right; fill floods it (sauce, eggs). */
export function skillet(g: Grid, fill?: string): Cond {
  rc(g, 19, 13, 4, 3, '#4a4d57'); rc(g, 19, 13, 4, 1, '#6d7280');
  el(g, 11, 15.6, 9.9, 5.6, '#2b2d35'); el(g, 11, 14.4, 9.9, 5.4, '#6d7280'); el(g, 11, 14.6, 8.9, 4.5, '#363944');
  if (fill) el(g, 11, 14.6, 8.4, 3.9, fill);
  return inE(11, 14.4, 7.8, 3.5);
}
/** A thick wooden board. */
export function board(g: Grid): Cond {
  rc(g, 1, 11, 22, 8, '#d79a58'); rc(g, 1, 11, 22, 1, '#efbf80'); rc(g, 1, 19, 22, 2, '#8f5a2c');
  ([[3, 14, 9], [13, 13, 20], [5, 17, 13], [16, 16, 21]] as const).forEach(([x0, y, x1]) => line(g, x0, y, x1, y, '#bf8145'));
  ([[1, 11], [22, 11], [1, 20], [22, 20]] as const).forEach(([x, y]) => { g[y * SZ + x] = null; });
  return inE(12, 14, 9.6, 3.8);
}
/** A clear glass bowl on a foot; fill shows through its sides. */
export function glassBowl(g: Grid, fill: string): Cond {
  el(g, 12, 10, 10, 9, (x, y) => (x > 17 ? sh(fill, -.18) : x < 5 ? sh(fill, .3) : y > 16 ? sh(fill, .12) : fill), (_x, y) => y >= 10);
  rc(g, 8, 19, 8, 2, '#a5cbbb'); rc(g, 8, 19, 5, 1, '#d9efe4');
  el(g, 12, 9.4, 10, 4.4, (x, y) => (x + y < 22 ? '#d9efe4' : '#a5cbbb')); el(g, 12, 9.2, 8.6, 3.4, fill);
  rc(g, 4, 13, 1, 3, '#ffffff');
  return inE(12, 9.2, 8, 3);
}
/** A woven basket lined with paper (call basketFront after the food). */
export function basket(g: Grid): Cond {
  el(g, 12, 13, 10.6, 4.4, '#8a5426'); el(g, 12, 13, 9.8, 3.7, '#efe6d2');
  for (let x = 3; x < 21; x += 4) rc(g, x, x < 6 || x > 16 ? 10 : 9, 2, 2, '#fbf5e6');
  return inE(12, 12, 9, 3);
}
export function basketFront(g: Grid): void {
  el(g, 12, 13, 10.6, 8, (x, y) => {
    const c = Math.floor((x + Math.floor((y - 14) / 2) % 2 * 2) / 2) % 2 === 0 ? '#d99a52' : '#a9682f';
    return x > 17 ? sh(c, -.18) : x < 5 ? sh(c, .12) : c;
  }, (_x, y) => y >= 15);
  const hole = inE(12, 13, 9.7, 3.6);
  el(g, 12, 13, 10.6, 4.6, '#e9b36c', (x, y) => y >= 14 && !hole(x, y));
}
/** A bamboo steamer, open (call steamerFront after the food). */
export function steamer(g: Grid): Cond {
  el(g, 12, 13, 11, 3.8, '#b9803e'); el(g, 12, 13.2, 9.9, 3, '#8a5a28'); el(g, 12, 13.6, 9.6, 2.7, '#d9b878');
  return inE(12, 12, 9.4, 2.8);
}
export function steamerFront(g: Grid): void {
  const lip = (x: number) => Math.floor(13 + 3.2 * Math.sqrt(1 - ((x + .5 - 12) / 11) ** 2));
  // a bright rim over two bands of bamboo with a dark seam between them, laced on the right
  const band = ['#f6dda2', '#dcae62', '#dcae62', '#8a5a28', '#f0cd88', '#c8954c', '#a8743a'];
  for (let x = 1; x < 23; x++) band.forEach((c, k) => px(g, x, lip(x) + k, sh(c, x < 4 ? .12 : x > 18 ? -.18 : 0)));
  for (const k of [1, 2, 4, 5]) px(g, 16, lip(16) + k, '#7a4a1e');
}
/** A brown paper sleeve at the lower left, for food held in the hand; the food runs out of it to the
 *  upper right, so it is all front. */
export function sleeveFront(g: Grid): void {
  stamp(g, 0, 10, [
    '.......kk....', '......kKKk...', '.....kKKKKk..', '....kKKKKKkk.', '...kKKKKKfKkk', '..kKKKKKfKKKk', '.kKKKKKfKKKKd',
    '.dKKKKfKKKKdd', '.ddKKfKKKKdd.', '..ddfKKKKdd..', '...ddKKKdd...', '....ddddd....',
  ], { k: '#e2c296', K: '#c49a6c', f: '#8a6238', d: '#a87e52' });
}
/** The part of a serving piece that stands in front of the food. */
export const FRONT = { basket: basketFront, steamer: steamerFront, sleeve: sleeveFront };

/** A one-pixel outline in OUT around every filled shape. */
export function outline(g: Grid): Grid {
  const o = g.slice();
  for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
    if (g[y * SZ + x]) continue;
    if (at(g, x - 1, y) || at(g, x + 1, y) || at(g, x, y - 1) || at(g, x, y + 1)) o[y * SZ + x] = OUT;
  }
  return o;
}
