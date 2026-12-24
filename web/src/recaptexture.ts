// The surfaces of the recap scenes, one pixel each of the map's size: wood with grain that runs round its knots, tufted
// grass, cobbles, woven cloth, water, evening sky, slate and paper. Every surface has a short ramp of tones that turns
// cooler in the shade, marks that are clusters and never single specks, and busy stretches beside calm ones.
import { canvas, put, sprite, type Ctx, type Pal } from './pix';
import { mix, rnd } from './recappage';

/** Smooth hills between 0 and 1, the same each time. */
export function hills(x: number, y: number, step: number, seed: number): number {
  const i = Math.floor(x / step), j = Math.floor(y / step), u = x / step - i, v = y / step - j, e = (t: number) => t * t * (3 - 2 * t), a = (p: number, q: number) => rnd(p + seed * 17, q + seed * 5);
  const top = a(i, j) + (a(i + 1, j) - a(i, j)) * e(u), low = a(i, j + 1) + (a(i + 1, j + 1) - a(i, j + 1)) * e(u);
  return top + (low - top) * e(v);
}
const rgbs = new Map<string, [number, number, number]>();
const rgbOf = (h: string): [number, number, number] => { let v = rgbs.get(h); if (!v) rgbs.set(h, v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]); return v; };
/** Paints a rectangle pixel by pixel; null leaves what is there. */
export function fill(c: Ctx, x: number, y: number, w: number, h: number, f: (i: number, j: number) => string | null): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 1 || h < 1) return;
  const t = canvas(w, h), im = t.c.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = f(i, j); if (!q) continue; const [r, g, b] = rgbOf(q), p = (j * w + i) * 4; im.data[p] = r; im.data[p + 1] = g; im.data[p + 2] = b; im.data[p + 3] = 255; }
  t.c.putImageData(im, 0, 0);
  c.drawImage(t.cv, x, y);
}
/** The 4 x 4 order in which one tone gives way to the next. */
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const order = (x: number, y: number): number => (ORDER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/* ---------- wood ---------- */
/** Tones from the darkest line to the brightest edge. */
export type Ramp = [k: string, d2: string, d1: string, m: string, l: string, h: string, hh: string];
export const OAK: Ramp = ['#33191a', '#5a2f22', '#7e4a2b', '#9f6438', '#b87c48', '#d39d62', '#efc98e'];
export const TEAK: Ramp = ['#2c1518', '#4c251e', '#6d3a26', '#8b5030', '#a4663c', '#bf8450', '#dcab74'];
export const PINE: Ramp = ['#4a2a22', '#8a5634', '#a97143', '#c58d56', '#d8a56b', '#e8c088', '#f8dcae'];
export const UMBER: Ramp = ['#1c0e12', '#2c1618', '#3b2020', '#4b2b26', '#593629', '#6b4532', '#835940'];
export const DRIFT: Ramp = ['#2c2430', '#544250', '#75605c', '#94796a', '#ab9078', '#c6ae90', '#e2d0b0'];
export interface Cut { ramp?: Ramp; seed?: number; /** Stands upright. */ up?: boolean; /** Quieter grain, for lettering to lie on. */ calm?: boolean; /** Nails at both ends. */ nails?: boolean; /** Its ends are seen, with splits in them. */ ends?: boolean; /** A dark line all round. */ line?: boolean }
/** One board: grain lines that part round the knots, a worn upper edge, a shaded lower one. */
export function plank(c: Ctx, x: number, y: number, w: number, h: number, o: Cut = {}): void {
  const [k, d2, d1, m, l, hi, hh] = o.ramp ?? OAK, s = (o.seed ?? 0) + Math.round(x) * 0.37 + Math.round(y) * 1.3, L = Math.round(o.up ? h : w), T = Math.round(o.up ? w : h), gap = T < 9 ? 3 : 3.6;
  // knots sit where a branch was, seldom two close together
  const knots: { u: number; v: number; r: number }[] = [];
  if (T > 8) for (let u = 14 + rnd(s, 1) * 50; u < L - 12; u += 48 + rnd(u, s) * 80) if (rnd(s, u) < 0.75 && !(o.calm && u > L * 0.1 && u < L * 0.9)) knots.push({ u, v: T * (0.3 + rnd(u, 3) * 0.4), r: Math.min(T * 0.2, 1.7 + rnd(u, 5) * 1.6) });
  const shift = rnd(s, 9), tone = (u: number, v: number): string => {
    const edge = o.line ? 1 : 0;
    if (edge && (!u || !v || u === L - 1 || v === T - 1)) return k;
    // the upper edge is worn bright in stretches, the lower one lies in shade
    const a = v - edge, b = T - 1 - edge - v, rub = hills(u, s, 13, 3);
    if (a === 0) return rub > 0.62 ? hh : rub > 0.24 ? hi : l;
    if (b === 0) return rub > 0.7 ? d1 : d2;
    if (o.ends) { const e = Math.min(u, L - 1 - u) - edge, deep = 2 + hills(v, s, 3, 7) * 7; if (e === 0) return v % 3 ? hi : l; if (e < deep && Math.floor(v * 0.7 + s) % 4 === 0 && T > 7) return d2; }
    let q = v + (hills(u, s, 46, 1) - 0.5) * 5 + (hills(u, s + 3, 17, 2) - 0.5) * 1.6;
    for (const n of knots) {
      const du = (u - n.u) / 1.7, dv = v - n.v, r = Math.hypot(du, dv);
      if (r < n.r + 1.6) return r < n.r * 0.45 ? k : r < n.r ? d2 : r < n.r + 0.8 ? (dv < 0 ? l : d1) : dv < 0 ? d1 : l;
      q += Math.sign(dv || 1) * -(n.r + 1.5) * Math.exp(-((u - n.u) ** 2) / (26 * n.r) - (dv * dv) / (7 * n.r));
    }
    const at = q / gap + shift * 5, line = Math.floor(at), f = at - line, ink = hills(u + line * 31, line * 7 + s, 19, 4), fade = o.calm ? 0.7 : 0.4;
    if (f < 1 / gap) return ink > fade + 0.22 ? (o.calm ? d1 : d2) : ink > fade - 0.05 ? d1 : m;
    if (f < 2 / gap && ink > fade + 0.1) return l;
    // long pale and dark streaks between the lines
    const band = hills(u, line * 5 + s, 34, 6);
    if (b < 2 && rub < 0.6) return d1;
    return band > 0.66 ? l : band < (o.calm ? 0.16 : 0.27) ? d1 : m;
  };
  fill(c, x, y, w, h, (i, j) => (o.up ? tone(j, i) : tone(i, j)));
  if (o.nails && T > 8) for (const u of [4, L - 6]) for (const v of T > 15 ? [Math.round(T * 0.26), Math.round(T * 0.7)] : [Math.round(T / 2) - 1]) { const X = Math.round(x) + (o.up ? v : u), Y = Math.round(y) + (o.up ? u : v); put(c, X, Y + 2, d2, 2, 3); put(c, X, Y, '#2a2a34', 3, 3); put(c, X, Y, '#8c96a4', 2, 2); put(c, X, Y, '#dfe6ec'); }
}
/** Boards laid side by side over a wall or a floor, their joints out of step. */
export function boards(c: Ctx, x: number, y: number, w: number, h: number, step: number, o: Cut = {}): void {
  const t = canvas(w, h), [k, d2] = o.ramp ?? OAK, long = o.up ? h : w, deep = o.up ? w : h;
  for (let r = 0, v = 0; v < deep; r++) {
    const wide = step + Math.round((rnd(r, 21 + (o.seed ?? 0)) - 0.5) * step * 0.25);
    for (let u = -Math.floor(rnd(r, 8) * 70), n = 0; u < long; n++) {
      const len = 78 + Math.floor(rnd(n, r + 3) * 80), cut = { ...o, seed: (o.seed ?? 0) + r * 11 + n * 5 };
      if (o.up) plank(t.c, v, u, wide - 1, len - 1, cut); else plank(t.c, u, v, len - 1, wide - 1, cut);
      if (o.up) { put(t.c, v, u + len - 1, k, wide - 1); put(t.c, v + 2, u + 2, k); put(t.c, v + wide - 4, u + 2, k); } else { put(t.c, u + len - 1, v, k, 1, wide - 1); for (const e of [u + 2, u + len - 5]) { put(t.c, e, v + 3, k, 2, 2); put(t.c, e, v + 3, d2); put(t.c, e, v + wide - 6, k, 2, 2); put(t.c, e, v + wide - 6, d2); } }
      u += len;
    }
    if (o.up) put(t.c, v + wide - 1, 0, k, 1, h); else put(t.c, 0, v + wide - 1, k, w);
    v += wide;
  }
  c.drawImage(t.cv, x, y);
}

/* ---------- grass ---------- */
const G = { k: '#2c6a45', d: '#428a35', b: '#53983a', m: '#6cb243', l: '#8ccb55', h: '#b2df69', hh: '#dcf290' };
/** Clumps of long grass: a few broad blades that bend outwards, tips in the light and roots in the shade. */
const TUFTS = [
  ['....h.....', '.h..l..h..', '.lh.lm.l..', 'h.lmlmlm.h', 'ml.mmdm.ml', '.mlddmdlm.', '..dkddkd..'],
  ['..h....h..', '..l.h..l..', 'h.lml.lm.h', 'lm.mlmlm.l', '.mldmdm.lm', '..dmddldm.', '...kdkkd..'],
  ['.....h....', 'h..h.l....', 'lh.l.lm.h.', '.lmlmmd.l.', '.dmldmdlm.', '..ddmddm..', '...kdkd...'],
];
const SPRIGS = [['l..', '.d.'], ['.l', 'd.'], ['l.l', '.d.'], ['b..b', '.bb.']];
const FLOWERS = [
  ['.ww.ww.', 'wWwyWww', '.wyoyw.', 'wWwyWww', '.ww.ww.', '...g...', '.gGg.g.'], ['.ppp.', 'pPwPp', 'pwywq', 'pPwqq', '.pqq.', '..g..', '.gG..'],
  ['.r.r.', 'rRrRr', 'rRRrq', '.rrq.', '..g..', 'gGg..'], ['..v..', '.vVv.', 'vVwVv', '.vVu.', '..g..', '.gGg.'], ['.yy.', 'yYYy', 'yYoo', '.oo.', '.g..', 'gG..'],
];
const BLOOM: Pal = { w: '#e8e4f4', W: '#ffffff', y: '#ffd24a', o: '#e89a2c', p: '#f08cb0', P: '#ffc0d4', q: '#c85a8c', r: '#e84a4a', R: '#ff8a72', v: '#9a78e0', V: '#c4a8ff', u: '#7454b8', Y: '#fff09a', g: '#428a35', G: '#6cb243' };
const small = new Map<string, HTMLCanvasElement>();
const motif = (rows: string[], pal: Pal, key: string): HTMLCanvasElement => { const id = key + rows.join(); let cv = small.get(id); if (!cv) { const q = canvas(Math.max(...rows.map(r => r.length)), rows.length); sprite(q.c, rows, pal, 0, 0); small.set(id, cv = q.cv); } return cv; };
/** A meadow: calm turf, sprigs, and thick stands of tufts with flowers growing in drifts. `on` says where there is land. */
export function turf(c: Ctx, x: number, y: number, w: number, h: number, seed: number, on: (x: number, y: number) => boolean = () => true, bloom = 0.5): void {
  const thick = (i: number, j: number) => hills(i, j, 44, seed) * 0.72 + hills(i, j, 15, seed + 4) * 0.28, all = (X: number, Y: number, a: number, b: number) => on(X, Y) && on(X + a, Y) && on(X, Y + b) && on(X + a, Y + b);
  fill(c, x, y, w, h, (i, j) => { const X = x + i, Y = y + j; if (!on(X, Y)) return null; const t = thick(X, Y); return t > 0.57 + (hills(X, Y, 4, seed + 2) - 0.5) * 0.1 ? '#5fa53d' : t < 0.33 ? '#64a83f' : G.m; });
  // mown light between the stands
  fill(c, x, y, w, h, (i, j) => { const X = x + i, Y = y + j; if (!on(X, Y)) return null; const t = thick(X, Y); return t > 0.4 && t < 0.52 && hills(X, Y, 9, seed + 9) > 0.62 ? '#78bb49' : null; });
  const lush = { k: '#38804a', d: G.d, m: G.b, l: G.m, h: G.l }, fresh = { k: G.d, d: G.b, m: G.m, l: G.l, h: G.h };
  for (let r = 0, Y = y - 4; Y < y + h; r++, Y += 5) for (let X = x - 9 + (r % 2) * 5; X < x + w; X += 10) {
    const t = thick(X + 5, Y + 4), n = rnd(X + seed, Y), X2 = X + Math.floor(rnd(Y, X) * 4), Y2 = Y + Math.floor(rnd(X, Y + 3) * 3);
    if (!all(X2, Y2, 9, 6)) continue;
    if (t > 0.56 && n < 0.8) c.drawImage(motif(TUFTS[Math.floor(n * 3.7)], t > 0.67 ? fresh : lush, t > 0.67 ? 'f' : 'l'), X2, Y2);
    else if (t <= 0.56 && n < (t < 0.33 ? 0.22 : 0.5)) c.drawImage(motif(SPRIGS[Math.floor(rnd(Y, X) * 4)], { l: G.l, d: G.b, b: G.b }, 's'), X2 + 1, Y2 + 1);
  }
  for (let Y = y + 2; Y < y + h - 8; Y += 9) for (let X = x + 2; X < x + w - 8; X += 10) {
    const drift = hills(X, Y, 37, seed + 7), n = rnd(X, Y + seed), X2 = X + Math.floor(rnd(Y, X) * 5), Y2 = Y + Math.floor(rnd(X, Y + 1) * 4);
    if (!all(X2, Y2, 7, 7)) continue;
    if (drift > 0.6 && n < bloom) { const kind = Math.floor(hills(X, Y, 60, seed + 8) * 5 + n) % 5; put(c, X2 + 1, Y2 + 6, G.d, 5); c.drawImage(motif(FLOWERS[kind], BLOOM, 'b'), X2, Y2); }
    else if (n > 0.985) { put(c, X2, Y2 + 3, G.d, 7); sprite(c, ['.kkkk.', 'krwrrk', 'krrrwk', '.kcck.', '..cc..'], { k: '#6a1c24', r: '#d8433c', w: '#fff0e0', c: '#f0dcc0' }, X2, Y2 - 1); }
    else if (n > 0.955 && thick(X, Y) < 0.5) { put(c, X2 + 1, Y2 + 4, G.d, 6); sprite(c, ['.lll..', 'lmmmd.', 'mmmddd', '.dddd.'], { l: '#d4d4dc', m: '#a4a4b4', d: '#747488' }, X2, Y2); }
  }
}

/* ---------- ground ---------- */
/** Trodden earth: flat clay with clusters of crumbs and pebbles. */
export function earth(c: Ctx, x: number, y: number, w: number, h: number, seed: number, on: (x: number, y: number) => boolean): void {
  fill(c, x, y, w, h, (i, j) => { const X = x + i, Y = y + j; if (!on(X, Y)) return null; if (!on(X, Y - 1)) return '#5a4430'; if (!on(X, Y - 2) || !on(X - 1, Y)) return '#a5804c'; if (!on(X, Y + 1) || !on(X + 1, Y)) return '#ecd3a0'; const t = hills(X, Y, 8, seed) * 0.6 + hills(X, Y, 23, seed + 1) * 0.4; return t > 0.62 ? '#e4c68e' : t < 0.36 ? '#c8a266' : '#d8b67c'; });
  for (let Y = y; Y < y + h; Y += 5) for (let X = x; X < x + w; X += 7) {
    const n = rnd(X, Y + seed), a = X + Math.floor(rnd(Y, X) * 4), b = Y + Math.floor(n * 3);
    if (![[0, 0], [4, 0], [0, 3], [4, 3]].every(([u, v]) => on(a + u, b + v)) || n > 0.6) continue;
    if (n < 0.2) { put(c, a, b, '#b48c54', 3); put(c, a, b + 1, '#f2dcae', 2); } else if (n < 0.42) { put(c, a, b, '#f0d8a8', 2); put(c, a + 1, b + 1, '#a87e4a', 2); } else sprite(c, ['.ll.', 'lmmd', '.dd.'], { l: '#f4ead4', m: '#c8b8a4', d: '#8a7468' }, a, b);
  }
}
const STONE: [string, string, string, string, string][] = [['#6e5a5c', '#9a8478', '#b8a18a', '#d4c0a2', '#f0e2c4'], ['#685660', '#8e7c80', '#ab9a96', '#c8b8ac', '#e8dccc'], ['#74584c', '#a4805f', '#c29c74', '#dcbb8e', '#f4dcb2'], ['#5c5664', '#7f7c88', '#9c9aa2', '#bababc', '#dcdcd8']];
/** Round-shouldered cobbles, each with its own tone, lit from the upper left, with moss in the joints. */
export function cobbles(c: Ctx, x: number, y: number, w: number, h: number, seed: number, on: (x: number, y: number) => boolean = () => true): void {
  const sx = 15, sy = 10, site = (i: number, j: number): [number, number] => [(i + 0.5 + (j & 1 ? 0.5 : 0) + (rnd(i, j + seed) - 0.5) * 0.42) * sx, (j + 0.5 + (rnd(j, i + seed) - 0.5) * 0.36) * sy];
  fill(c, x, y, w, h, (px, py) => {
    if (!on(x + px, y + py)) return null;
    const I = Math.floor(px / sx), J = Math.floor(py / sy);
    let a = 1e9, b = 1e9, at: [number, number, number, number] = [0, 0, 0, 0];
    for (let j = J - 2; j <= J + 2; j++) for (let i = I - 2; i <= I + 2; i++) { const [u, v] = site(i, j), d = Math.hypot((px - u) * 0.72, py - v); if (d < a) { b = a; a = d; at = [i, j, px - u, py - v]; } else if (d < b) b = d; }
    const rim = b - a, [i, j, u, v] = at, n = rnd(i * 3 + 1, j * 5 + seed), [k, d, m, l, hh] = STONE[Math.floor(n * 4)], moss = hills(px, py, 19, seed + 2) > 0.62;
    if (rim < 1.5) return moss ? (rim < 0.8 ? '#3f6a3c' : '#5a8a42') : rim < 0.8 ? '#43343c' : '#56434a';
    const lit = -(u * 0.72 * 0.55 + v * 0.85) / 5, grit = hills(px, py, 3.2, i * 7 + j);
    if (rim < 2.9) return lit > 0.42 ? hh : lit > 0.05 ? l : lit < -0.35 ? k : d;
    if (n > 0.72 && Math.abs(u - v * 0.8 + (hills(py, i, 3, 5) - 0.5) * 3) < 0.6 && v > -2) return d;
    return lit > 0.5 && grit > 0.35 ? l : grit > 0.77 ? l : grit < 0.2 || lit < -0.62 ? d : m;
  });
}

/* ---------- cloth ---------- */
/** A cloth's light: folds pressed in when it lay in the cupboard, and soft creases. -2 deep shade to 2 bright. */
function lay(x: number, y: number, w: number, h: number, seed: number): number {
  let t = 0;
  for (const [p, q] of [[x - w * 0.335 + (hills(y, 1, 40, seed) - 0.5) * 4, 1], [x - w * 0.67 + (hills(y, 2, 40, seed) - 0.5) * 4, -1], [y - h * 0.34 + (hills(x, 3, 40, seed) - 0.5) * 4, 1], [y - h * 0.68 + (hills(x, 4, 40, seed) - 0.5) * 4, -1]]) { const d = p * q; if (d >= -4 && d < 0) t += (4 + d) * 0.42; else if (d >= 0 && d < 7) t -= (7 - d) * 0.24; }
  const f = (a: number, b: number) => hills(a * 0.8 + b * 0.55, b * 0.35 - a * 0.2, 13, seed + 5);
  return t + (f(x + 2, y + 2) - f(x, y)) * 9;
}
export type Checks = [base: string, mid: string, dark: string];
/** A gingham of two colours of thread in a twill, hemmed and fringed. */
export function gingham(c: Ctx, x: number, y: number, w: number, h: number, n: number, [base, , dark]: Checks, seed: number): void {
  const rag = (t: number, k: number) => Math.round((hills(t, k, 23, seed) - 0.5) * 5), M = 7, inside = (i: number, j: number) => i >= rag(j, 1) && i < w + rag(j, 2) && j >= rag(i, 3) && j < h + rag(i, 4);
  // shade on the grass, broken up by its blades
  for (let j = 0; j < h + 9; j++) for (let i = 0; i < w + 7; i++) if (inside(i - 4, j - 6) && !inside(i, j)) put(c, x + i, y + j, order(i, j) < 0.82 || inside(i - 1, j - 3) ? 'rgba(20,48,44,.42)' : 'rgba(20,48,44,.2)');
  const deep = '#3a1838', thread = (q: string, t: number) => (t <= -2 ? mix(q, deep, 0.34) : t <= -1 ? mix(q, deep, 0.2) : t < 0 ? mix(q, deep, 0.09) : t >= 2 ? mix(q, '#fffdf0', 0.5) : t >= 1 ? mix(q, '#fffdf0', 0.26) : q);
  fill(c, x - M, y - M, w + 2 * M, h + 2 * M, (I, J) => {
    const i = I - M, j = J - M;
    if (!inside(i, j)) {
      // the fringe: knotted threads past the hem
      const out = j < 0 || j >= h ? i : j, ok = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => [1, 2, 3, 4].some(k => inside(i + a * k, j + b * k) && k <= 3 + (rnd(Math.floor(out / 3), 5) > 0.5 ? 1 : 0)));
      return ok && out % 3 !== 2 ? (out % 3 ? mix(base, deep, 0.3) : mix(base, deep, 0.08)) : null;
    }
    const edge = Math.min(i - rag(j, 1), w + rag(j, 2) - 1 - i, j - rag(i, 3), h + rag(i, 4) - 1 - j), warp = Math.floor((i + n / 2) / n) & 1, weft = Math.floor((j + n / 2) / n) & 1, over = ((i + j) & 3) < 2, t = lay(i, j, w, h, seed);
    if (!edge) return mix(dark, deep, 0.5);
    if (edge < 5) { const s = (j - rag(i, 3) === edge || h + rag(i, 4) - 1 - j === edge ? i : j) % 5; return thread(edge === 4 ? mix(dark, deep, 0.2) : edge === 2 && s < 3 ? dark : base, t - (edge === 3 ? 1 : 0)); }
    // where the two colours cross the threads show; plain checks keep a faint rib
    const q = over ? (warp ? dark : base) : weft ? dark : base, rib = warp === weft && ((i + j) & 3) === 3 ? mix(q, warp ? '#ffffff' : dark, warp ? 0.13 : 0.1) : q;
    return thread(rib, Math.round(t));
  });
}
/** A striped canvas roof: panels that sag between their seams, a stitched hem and a scalloped edge. */
export function canopy(c: Ctx, x: number, y: number, w: number, h: number, [a, b]: [string, string]): void {
  const n = Math.round(w / 20), lean = 10, deep = '#20123a', ink = mix(a, '#160a1c', 0.72);
  // its shade falls on what hangs under it
  for (let i = 6; i < w - 6; i++) for (let j = 0; j < 9; j++) if (order(i, j) > j / 9) put(c, x + i, y + h + j, 'rgba(18,6,20,.5)');
  fill(c, x, y, w, h + 2, (i, j) => {
    const t = Math.min(1, j / (h - 12)), l = Math.round(lean * (1 - t)), W = w - 2 * l, u = ((i - l) / W) * n, k = Math.floor(u), f = u - k;
    if (i < l || i >= w - l) return null;
    const across = Math.abs(f - 0.5) * 2, end = h - 5 + Math.round(5.4 * Math.sqrt(Math.max(0, 1 - across * across)));
    if (j > end) return null;
    if (j === end || i === l || i === w - l - 1 || !j) return ink;
    const q = k % 2 ? b : a, seam = (f * W) / n < 1, low = j > h - 13;
    // light on the crown of the roof, a belly in each panel, creases running to the hem
    let v = (j < 4 ? 2 : j < 10 ? 1 : 0) + (f > 0.14 && f < 0.42 ? 0.7 : f > 0.78 ? -0.9 : 0) - t * 0.9 + (hills(i + j * 0.24, j * 0.12, 6.5, 12) - 0.5) * 3.1;
    if (low) v = (f < 0.4 ? 0.5 : -0.6) - (end - j < 3 ? 1 : 0) + (hills(i, 2, 4, 3) - 0.5) * 1.6;
    if (j === h - 13) return mix(q, deep, 0.5);
    if (j === h - 12) return mix(q, '#ffffff', 0.4);
    if (seam) return j % 4 < 2 ? mix(q, deep, 0.38) : mix(q, deep, 0.2);
    if (end - j === 2 && i % 4 < 2) return mix(k % 2 ? a : b, deep, 0.1);
    if (((i + j) & 3) === 0) v -= 0.35;
    return v > 1.6 ? mix(q, '#fff8e0', 0.45) : v > 0.75 ? mix(q, '#fff8e0', 0.22) : v < -1.6 ? mix(q, deep, 0.38) : v < -0.7 ? mix(q, deep, 0.2) : q;
  });
}

/* ---------- water and sky ---------- */
/** The sea towards the horizon: rows of wavelets that grow as they come near, each with a lit crest and a dark trough, and the
 *  sun's road broken up on their backs. */
export function sea(c: Ctx, y: number, w: number, h: number, ramps: [string, string, string, string, string][], sun: number): void {
  const band = (i: number, j: number): number => Math.max(0, Math.min(ramps.length - 1, Math.floor((j / h) * ramps.length + (hills(i, j * 4, 30, 5) - 0.5) * 1.1)));
  fill(c, 0, y, w, h, (i, j) => { const r = ramps[band(i, j)], n = hills(i * 0.5, j * 2.2, 7 + (j / h) * 12, 2); return n > 0.7 ? r[3] : n < 0.27 ? r[1] : r[2]; });
  for (let j = 2, row = 0; j < h; row++, j += 3 + Math.round((j / h) * 5)) {
    const t = j / h, reach = 9 + t * 27, path = 9 + 15 * (1 - t);
    for (let x = -reach + rnd(row, 7) * reach, q = 0; x < w; q++, x += reach * (0.75 + rnd(row, q) * 0.6)) {
      if (rnd(q, row + 40) < 0.18) continue;
      const long = Math.round(reach * (0.45 + rnd(q + 9, row) * 0.4)), high = 0.6 + t * 2.4, lean = 0.32 + rnd(row, q + 5) * 0.3, X = Math.round(x), Y = y + j + Math.round((rnd(q, row) - 0.5) * 3 * t);
      const [dd, dk, , l, hh] = ramps[band(Math.max(0, Math.min(w - 1, X)), j)];
      for (let i = 0; i < long; i++) {
        const u = i / (long - 1 || 1), up = u < lean ? u / lean : (1 - u) / (1 - lean), top = Y - Math.round(up * up * high), mid = Math.abs(u - lean) < 0.3;
        if (X + i < 0 || X + i >= w || top < y || Y + 2 >= y + h) continue;
        put(c, X + i, top, mid && t > 0.12 ? hh : l);
        for (let k = top + 1; k <= Y; k++) put(c, X + i, k, k === top + 1 && up > 0.5 ? l : dk);
        if (up > 0.2) put(c, X + i, Y + 1, dd);
      }
    }
    // glints lie along the rows and thin out towards the pier
    if (t < 0.72) for (let q = 0; q < 5; q++) {
      const n = rnd(row + 60, q), long = Math.round((2 + n * 9) * (0.7 + t)), X = Math.round(sun + (rnd(q, row + 60) - 0.5) * 2 * path - long / 2);
      if (n < 0.12 + t * 0.75) continue;
      put(c, X + 1, y + j - 1, '#ffd890', Math.max(1, long - 3)); put(c, X, y + j, n > 0.5 ? '#fff4c8' : '#ffe2a0', long); if (long > 5) put(c, X + 2, y + j + 1, '#f8b484', long - 3);
    }
  }
}
/** Evening sky: tones that give way to each other in a fine order, streaked with thin cloud. */
export function dusk(c: Ctx, w: number, h: number, cols: string[], sun: [number, number]): void {
  fill(c, 0, 0, w, h, (i, j) => {
    const glow = Math.max(0, 1 - Math.hypot((i - sun[0]) * 0.62, j - sun[1]) / 78), t = (j / h) * (cols.length - 1) + glow * 0.9 + (hills(i, j * 5, 60, 4) - 0.5) * 0.8, k = Math.max(0, Math.min(cols.length - 1, Math.floor(t))), f = t - Math.floor(t);
    return cols[Math.min(cols.length - 1, k + (f > 0.3 + order(i, j) * 0.4 ? 1 : 0))];
  });
}
/** A heap of cloud with its base lit by the low sun. */
export function heap(c: Ctx, x: number, y: number, w: number, seed: number, [d, m, l, h]: [string, string, string, string]): void {
  const puffs = Array.from({ length: Math.round(w / 7) }, (_, i, ) => { const n = Math.round(w / 7), t = (i + 0.5) / n, r = (4 + 9 * Math.sin(t * Math.PI) * (0.6 + rnd(i, seed) * 0.6)) * Math.min(1, w / 60); return { x: t * w + (rnd(seed, i) - 0.5) * 5, y: 22 - r * 0.75, r }; });
  fill(c, x - 8, y, w + 16, 26, (i, j) => {
    const X = i - 8; let top: { x: number; y: number; r: number } | null = null, best = 0;
    for (const p of puffs) { const v = p.r - Math.hypot(X - p.x, (j - p.y) * 1.12); if (v > best) { best = v; top = p; } }
    const base = 22 + Math.round((hills(i, seed, 7, 2) - 0.5) * 3);
    if (!top || j > base) return null;
    const lit = ((j - top.y) * 0.9 - (X - top.x) * 0.25) / top.r + (hills(X, j, 4, seed) - 0.5) * 0.55;
    return j > base - 2 ? h : lit > 0.42 ? h : lit > 0.02 ? l : lit > -0.55 ? m : d;
  });
}

/* ---------- slate and paper ---------- */
/** A slate somebody has wiped with a sleeve: chalk dust in arcs, darker in the corners. */
export function chalkboard(c: Ctx, x: number, y: number, w: number, h: number, seed: number): void {
  fill(c, x, y, w, h, (i, j) => {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j), r = Math.hypot(i + w * 0.3, j - h * 1.25), t = hills(r * 1.5, Math.atan2(j - h * 1.25, i + w * 0.3) * 26, 9, seed) * 0.7 + hills(i, j, 21, seed + 2) * 0.3;
    if (e === 0 || (e === 1 && (i < 2 || j < 2))) return '#141c22';
    return t > 0.68 ? '#40544f' : t > 0.57 ? (order(i, j) > 0.5 ? '#364844' : '#2d3d3b') : t < 0.27 || e < 3 ? '#22302f' : '#2a3938';
  });
}
/** Rough paper, darker towards its edges, with fibres and a nick or two. */
export function parchment(c: Ctx, x: number, y: number, w: number, h: number): void {
  const s = Math.round(x * 1.7 + y), nick = (t: number, k: number) => (rnd(Math.floor(t / 3), k + s) > 0.95 ? 1 : 0);
  fill(c, x + 1, y + 2, w, h, () => '#2a1418');
  fill(c, x, y, w, h, (i, j) => {
    const e = Math.min(i - nick(j, 1), w - 1 - i - nick(j, 2), j - nick(i, 3), h - 1 - j - nick(i, 4));
    if (e < 0 || ((i === 0 || i === w - 1) && (j === 0 || j === h - 1))) return null;
    if (e === 0) return j < h / 2 && i < w * 0.8 ? '#a88452' : '#7e5c3a';
    const t = hills(i + s, j, 9, 4);
    if (e === 1) return j > h / 2 ? '#dcc494' : '#fffaea';
    return hills(i, j + s, 3.4, 8) > 0.86 ? '#ead7ac' : t < 0.24 ? '#f1e2bd' : '#faf0d4';
  });
}
/** Willow woven over and under its stakes. */
export function wicker(c: Ctx, x: number, y: number, w: number, h: number): void {
  const [k, d, m, l, hh] = ['#4a2a1c', '#8a5a30', '#bc8644', '#dcae66', '#f8dc9c'];
  fill(c, x, y, w, h, (i, j) => {
    const r = Math.floor(j / 4), v = j % 4, u = (i + (r & 1) * 5) % 10, side = i < 2 || i > w - 3;
    if (i === 0 || i === w - 1 || j === h - 1) return k;
    if (u < 2) return u ? d : k;
    const mid = Math.abs(u - 5.5);
    return v === 3 ? k : side ? d : v === 0 ? (mid < 2 ? hh : l) : v === 1 ? (mid < 3 ? l : m) : mid < 3 ? m : d;
  });
}
