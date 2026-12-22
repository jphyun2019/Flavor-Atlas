// Checks and draws sprite steps (see types.ts). validSteps is the only gate between model output
// and the engine: anything it does not recognise is dropped.
import {
  FRONT, G, K, K_SIZE, SZ, basket, board, bowl, cf, curryPlate, el, flatbread, fold, glassBowl, hash, inE, line, mound, noodles, outline, plate, pot, px, rc, rng, scat,
  skillet, stamp, steamer, strands, swirl, tray,
  type Col, type Cond, type Grid, type Motif, type MotifName,
} from './engine.js';
import type { Bounds, Fill, MotifRef, Step } from './types.js';

export const MAX_STEPS = 80;
/** Steps that draw a serving piece; a dish has one, and it comes first. */
export const VESSELS: ReadonlySet<string> = new Set(['bowl', 'pot', 'plate', 'curryPlate', 'tray', 'skillet', 'board', 'glass', 'basket', 'steamer', 'sleeve']);
const HEX = /^#[0-9a-f]{6}$/;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const int = (x: unknown, lo: number, hi: number): x is number => num(x, lo, hi) && Number.isInteger(x);
const hex = (x: unknown): x is string => typeof x === 'string' && HEX.test(x);
const optHex = (x: unknown) => x === undefined || hex(x);
const coord = (x: unknown): x is number => num(x, -2, 26);
const radius = (x: unknown): x is number => num(x, 0.5, 14);

function fill(x: unknown): Fill | null {
  if (hex(x)) return x;
  if (!isObj(x)) return null;
  switch (x.kind) {
    case 'lr': return hex(x.left) && hex(x.mid) && hex(x.right) && coord(x.x0) && coord(x.x1)
      ? { kind: 'lr', left: x.left, mid: x.mid, right: x.right, x0: x.x0, x1: x.x1 } : null;
    case 'tb': return hex(x.top) && hex(x.bottom) && coord(x.y) ? { kind: 'tb', top: x.top, bottom: x.bottom, y: x.y } : null;
    case 'pattern': return hex(x.a) && hex(x.b) && int(x.ax, -6, 6) && int(x.by, -6, 6) && int(x.mod, 2, 12)
      ? { kind: 'pattern', a: x.a, b: x.b, ax: x.ax, by: x.by, mod: x.mod } : null;
    case 'swirl': return hex(x.a) && hex(x.b) && num(x.t, -3, 3) ? { kind: 'swirl', a: x.a, b: x.b, t: x.t } : null;
    default: return null;
  }
}

function bounds(x: unknown): Bounds | null | undefined {
  if (x === undefined) return undefined;
  if (!isObj(x)) return null;
  const out: Bounds = {};
  for (const k of ['x0', 'x1', 'y0', 'y1'] as const) {
    if (x[k] === undefined) continue;
    if (!coord(x[k])) return null;
    out[k] = x[k] as number;
  }
  return out;
}

function motif(x: unknown): MotifRef | null {
  if (typeof x === 'string') return Object.hasOwn(K, x) ? x as MotifName : null;
  if (!isObj(x)) return null;
  if (hex(x.dot)) return { dot: x.dot };
  const p = x.patch;
  if (Array.isArray(p) && p.length >= 1 && p.length <= 4 && p.every(r => Array.isArray(r) && r.length >= 1 && r.length <= 4 && r.every(c => c === null || hex(c)))) {
    return { patch: (p as (string | null)[][]).map(r => [...r]) };
  }
  return null;
}

/** The main colour of a fill (models often give a pot or a taco a pattern fill where the shape
 *  takes one colour). */
function mainHex(x: unknown): string | null {
  const f = fill(x);
  if (!f) return null;
  if (typeof f === 'string') return f;
  return f.kind === 'lr' ? f.mid : f.kind === 'tb' ? f.top : f.b;
}

/** One step, cleaned (unknown keys dropped), or null when it breaks a rule. */
function step(raw: unknown): Step | null {
  if (!isObj(raw)) return null;
  let x: Obj = raw;
  // single-colour fields given as a fill object take its main colour (ellipse and rect keep fills)
  if (x.op !== 'ellipse' && x.op !== 'rect') {
    for (const k of ['fill', 'shell', 'color', 'hi', 'body', 'rim', 'band']) {
      if (isObj(x[k])) { const m = mainHex(x[k]); if (m) x = { ...x, [k]: m }; }
    }
  }
  const opt = <K extends string>(o: Obj, k: K) => (x[k] === undefined ? o : { ...o, [k]: x[k] });
  switch (x.op) {
    case 'bowl':
      return hex(x.fill) && optHex(x.body) && optHex(x.rim) && optHex(x.band)
        ? opt(opt(opt({ op: 'bowl', fill: x.fill }, 'body'), 'rim'), 'band') as Step : null;
    case 'pot':
      return hex(x.fill) && optHex(x.body) && (x.specks === undefined || typeof x.specks === 'boolean')
        ? opt(opt({ op: 'pot', fill: x.fill }, 'body'), 'specks') as Step : null;
    case 'plate': return optHex(x.body) ? opt({ op: 'plate' }, 'body') as Step : null;
    case 'curryPlate': return hex(x.fill) && hex(x.hi) ? { op: 'curryPlate', fill: x.fill, hi: x.hi } : null;
    case 'tray': return hex(x.fill) ? { op: 'tray', fill: x.fill } : null;
    case 'skillet': return optHex(x.fill) ? opt({ op: 'skillet' }, 'fill') as Step : null;
    case 'glass': return hex(x.fill) ? { op: 'glass', fill: x.fill } : null;
    case 'board': case 'basket': case 'steamer': case 'sleeve': return { op: x.op };
    case 'stamp': {
      const { rows, colors } = x;
      if (!Array.isArray(rows) || rows.length < 1 || rows.length > SZ || !rows.every(r => typeof r === 'string' && r.length >= 1 && r.length <= SZ)) return null;
      if (!isObj(colors) || !Object.entries(colors).every(([k, c]) => [...k].length === 1 && k !== '.' && hex(c))) return null;
      // every letter needs its colour: a piece with holes is a broken drawing
      if (![...new Set((rows as string[]).join(''))].every(k => k === '.' || Object.hasOwn(colors, k))) return null;
      if (!num(x.x, -SZ, SZ) || !num(x.y, -SZ, SZ) || (x.flip !== undefined && typeof x.flip !== 'boolean')) return null;
      return opt({ op: 'stamp', rows: [...rows], colors: { ...colors }, x: x.x, y: x.y }, 'flip') as Step;
    }
    case 'line': {
      const p = x.points;
      if (!Array.isArray(p) || p.length < 2 || p.length > 24 || !p.every(q => Array.isArray(q) && q.length === 2 && coord(q[0]) && coord(q[1])) || !hex(x.color)) return null;
      return { op: 'line', points: (p as [number, number][]).map(q => [q[0], q[1]]), color: x.color };
    }
    case 'area':
      return coord(x.cx) && coord(x.cy) && radius(x.rx) && radius(x.ry) ? { op: 'area', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry } : null;
    case 'ellipse': {
      const f = fill(x.fill), b = bounds(x.bounds);
      if (!(coord(x.cx) && coord(x.cy) && radius(x.rx) && radius(x.ry)) || !f || b === null || !optHex(x.hi) || !optHex(x.lo)) return null;
      return opt(opt({ op: 'ellipse', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry, fill: f, ...(b ? { bounds: b } : {}) }, 'hi'), 'lo') as Step;
    }
    case 'rect': {
      const f = fill(x.fill);
      return coord(x.x) && coord(x.y) && int(x.w, 1, SZ) && int(x.h, 1, SZ) && f ? { op: 'rect', x: x.x, y: x.y, w: x.w, h: x.h, fill: f } : null;
    }
    case 'mound':
      return coord(x.cx) && coord(x.cy) && radius(x.rx) && radius(x.ry) && hex(x.color) && (x.texture === undefined || x.texture === 'swirl' || x.texture === 'grain')
        ? opt({ op: 'mound', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry, color: x.color }, 'texture') as Step : null;
    case 'noodles':
      return coord(x.cx) && coord(x.cy) && radius(x.rx) && radius(x.ry) && hex(x.color) && optHex(x.hi)
        ? opt({ op: 'noodles', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry, color: x.color }, 'hi') as Step : null;
    case 'fold':
      return coord(x.cx) && coord(x.cy) && num(x.rx, 2.5, 11) && num(x.ry, 1.5, 8) && hex(x.shell) && hex(x.fill)
        ? { op: 'fold', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry, shell: x.shell, fill: x.fill } : null;
    case 'flatbread':
      return coord(x.cx) && coord(x.cy) && num(x.rx, 2.5, 11) && num(x.ry, 1.5, 8) && hex(x.color)
        ? { op: 'flatbread', cx: x.cx, cy: x.cy, rx: x.rx, ry: x.ry, color: x.color } : null;
    case 'strands':
      return int(x.n, 1, 8) && Array.isArray(x.colors) && x.colors.length >= 1 && x.colors.length <= 4 && x.colors.every(hex) &&
        coord(x.y0) && coord(x.y1) && (x.thick === undefined || typeof x.thick === 'boolean')
        ? opt({ op: 'strands', n: x.n, colors: [...x.colors], y0: x.y0, y1: x.y1 }, 'thick') as Step : null;
    case 'scatter': {
      const m = motif(x.motif);
      if (!m || !int(x.n, 1, 20) || (x.w !== undefined && !int(x.w, 1, 4)) || (x.h !== undefined && !int(x.h, 1, 4))) return null;
      return opt(opt({ op: 'scatter', n: x.n, motif: m }, 'w'), 'h') as Step;
    }
    case 'motif': {
      const m = motif(x.motif);
      return m && coord(x.x) && coord(x.y) ? { op: 'motif', motif: m, x: x.x, y: x.y } : null;
    }
    case 'pixel': return coord(x.x) && coord(x.y) && hex(x.color) ? { op: 'pixel', x: x.x, y: x.y, color: x.color } : null;
    case 'pixels': {
      const p = x.points;
      if (!Array.isArray(p) || p.length < 1 || p.length > 64) return null;
      if (!p.every(q => Array.isArray(q) && q.length === 3 && coord(q[0]) && coord(q[1]) && hex(q[2]))) return null;
      if (x.clip !== undefined && typeof x.clip !== 'boolean') return null;
      return opt({ op: 'pixels', points: (p as [number, number, string][]).map(q => [q[0], q[1], q[2]]) }, 'clip') as Step;
    }
    default: return null;
  }
}

/** The usable steps of a model's answer, or null when nothing usable is left. */
export function validSteps(x: unknown): Step[] | null {
  if (!Array.isArray(x) || x.length > MAX_STEPS) return null;
  const out = x.map(step).filter((s): s is Step => s !== null);
  return out.length ? out : null;
}

function col(f: Fill): Col {
  if (typeof f === 'string') return f;
  switch (f.kind) {
    case 'lr': return x => x < f.x0 ? f.left : x > f.x1 ? f.right : f.mid;
    case 'tb': return (_x, y) => y < f.y ? f.top : f.bottom;
    case 'pattern': return (x, y) => ((x * f.ax + y * f.by) % f.mod + f.mod) % f.mod === 0 ? f.a : f.b;
    case 'swirl': return (x, y) => swirl(x, y) > f.t ? f.a : f.b;
  }
}
function within(b?: Bounds): Cond | undefined {
  if (!b) return undefined;
  return (x, y) => (b.x0 === undefined || x >= b.x0) && (b.x1 === undefined || x <= b.x1) && (b.y0 === undefined || y >= b.y0) && (b.y1 === undefined || y <= b.y1);
}
function motifFn(m: MotifRef): { f: Motif; w: number; h: number } {
  if (typeof m === 'string') return { f: K[m], w: K_SIZE[m][0], h: K_SIZE[m][1] };
  if ('dot' in m) return { f: (g, x, y) => px(g, x, y, m.dot), w: 1, h: 1 };
  const p = m.patch;
  return { f: (g, x, y) => p.forEach((r, j) => r.forEach((c, i) => px(g, x + i, y + j, c))), w: Math.max(...p.map(r => r.length)), h: p.length };
}

/** Draws checked steps on an empty grid with this seed, then outlines the result. */
export function drawSteps(steps: Step[], seed: number): Grid {
  const g = G(), R = rng(seed);
  let area: Cond = () => true, front: ((g: Grid) => void) | null = null;
  for (const s of steps) {
    switch (s.op) {
      case 'bowl': area = bowl(g, s); break;
      case 'pot': area = pot(g, { fill: s.fill, body: s.body }, s.specks ? R : undefined); break;
      case 'plate': area = plate(g, { body: s.body }); break;
      case 'curryPlate': area = curryPlate(g, s.fill, s.hi); break;
      case 'tray': area = tray(g, s.fill); break;
      case 'skillet': area = skillet(g, s.fill); break;
      case 'board': area = board(g); break;
      case 'glass': area = glassBowl(g, s.fill); break;
      case 'basket': area = basket(g); front = FRONT.basket; break;
      case 'steamer': area = steamer(g); front = FRONT.steamer; break;
      case 'sleeve': front = FRONT.sleeve; break;
      case 'stamp': stamp(g, s.x, s.y, s.rows, s.colors, s.flip); break;
      case 'line': s.points.slice(1).forEach(([x, y], k) => line(g, s.points[k][0], s.points[k][1], x, y, s.color)); break;
      case 'area': area = inE(s.cx, s.cy, s.rx, s.ry); break;
      case 'ellipse': {
        const c = col(s.fill);
        el(g, s.cx, s.cy, s.rx, s.ry, (x, y) => {
          const u = (x + .5 - s.cx) / s.rx, v = (y + .5 - s.cy) / s.ry;
          return s.lo && v > .45 ? s.lo : s.hi && u + v < -.55 ? s.hi : cf(c, x, y);
        }, within(s.bounds));
        break;
      }
      case 'rect': rc(g, s.x, s.y, s.w, s.h, col(s.fill)); break;
      case 'mound': mound(g, s.cx, s.cy, s.rx, s.ry, s.color,
        s.texture === 'swirl' ? swirl : s.texture === 'grain' ? (x, y) => hash(x, y) * 3 - 1.5 : undefined); break;
      case 'noodles': area = noodles(g, s.cx, s.cy, s.rx, s.ry, s.color, s.hi); break;
      case 'fold': area = fold(g, s.cx, s.cy, s.rx, s.ry, s.shell, s.fill); break;
      case 'flatbread': area = flatbread(g, s.cx, s.cy, s.rx, s.ry, s.color); break;
      case 'strands': strands(g, R, area, s.n, s.colors, s.y0, s.y1, s.thick); break;
      case 'scatter': { const m = motifFn(s.motif); scat(g, R, area, s.n, m.f, s.w ?? m.w, s.h ?? m.h); break; }
      case 'motif': motifFn(s.motif).f(g, s.x, s.y, R); break;
      case 'pixel': px(g, s.x, s.y, s.color); break;
      case 'pixels': for (const [x, y, c] of s.points) if (!s.clip || area(x | 0, y | 0)) px(g, x, y, c); break;
    }
  }
  front?.(g);
  return outline(g);
}

/** Share of the 576 cells with the same colour (empty cells included). */
export function similarity(a: Grid, b: Grid): number {
  let same = 0;
  for (let i = 0; i < SZ * SZ; i++) if ((a[i] ?? null) === (b[i] ?? null)) same++;
  return same / (SZ * SZ);
}
