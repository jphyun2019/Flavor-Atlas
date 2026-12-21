// Pixel particles. Every effect in the game (sparks, dust, steam, XP orbs, confetti) is a few
// hand-drawn frames played in order: particles shrink through their frames, they never fade, blur
// or rotate, and they sit on the UI's 2 px grid. This module draws them over the whole page;
// mapfx.ts plays the same frames on the map. Nothing here knows about points.
import { UI_SCALE, canvas, put } from './pix';
import { RM } from './rm';

/* ---------- frames: 'a' main tone, 'b' light, 'c' dark ---------- */
export type FrameSet = readonly (readonly string[])[];
export const SPARK: FrameSet = [
  ['...a...', '...a...', '..aba..', 'aabbbaa', '..aba..', '...a...', '...a...'],
  ['..a..', '..b..', 'abbba', '..b..', '..a..'],
  ['.a.', 'aba', '.a.'],
  ['bb', 'bb'],
];
export const PUFF: FrameSet = [
  ['.bbb.', 'bbbba', 'bbbaa', 'bbaaa', '.aaa.'],
  ['..bbb..', '.bbbbb.', 'bbbbbba', 'bbbbbaa', 'bbbbaaa', '.baaaa.', '..aaa..'],
  ['..bbb...', '.b..bbb.', 'bb....ba', 'b......a', 'b......a', 'bb....aa', '.ba..aa.', '...aaa..'],
  ['bb....bb', 'b......b', '........', '........', 'a......a', 'aa....aa'],
];
export const STEAM: FrameSet = [
  ['.bb', 'bb.', '.bb', 'bb.'],
  ['bb.', '.bb', 'bb.', '.bb', 'bb.'],
  ['.bb', 'bb.', '.bb'],
  ['bb', 'bb'],
];
export const STAR: FrameSet = [
  ['....c....', '...cbc...', '...cbc...', 'ccccbbccc', 'cbbbbbbac', '.cbbbbac.', '..cbabc..', '.cbc.cac.', '.cc...cc.'],
  ['...c...', '..cbc..', 'cccbccc', 'cbbbbac', '.cbbac.', 'cbcccac', 'cc...cc'],
  ['..b..', 'bbbba', '.bba.', 'b...a'],
  ['bb', 'bb'],
];
export const DROP: FrameSet = [['.b.', 'bba', 'baa', '.a.'], ['bb', 'ba'], ['bb', 'ba'], ['b']];
export const BLADE: FrameSet = [['b..', 'ba.', '.a.', '.aa'], ['..b', '.ba', '.a.', 'aa.'], ['ba', 'a.'], ['a']];
export const ORB: FrameSet = [['.ccc.', 'cbbac', 'cbaac', 'caaac', '.ccc.']];

export interface Tone { a: string; b: string; c: string }
export const GOLD_T: Tone = { a: '#f2b632', b: '#fff0a8', c: '#7a4a0c' };
export const DUST_T: Tone = { a: '#c9b08a', b: '#f0e2c4', c: '#8a7250' };
export const STEAM_T: Tone = { a: '#e6e0d8', b: '#ffffff', c: '#b8a99a' };
export const RED_T: Tone = { a: '#d9534f', b: '#f6a49a', c: '#7a1822' };

const cache = new Map<string, HTMLCanvasElement>();
/** One frame as a canvas at one art pixel per pixel, cached per colour. */
export function frameCanvas(rows: readonly string[], t: Tone): HTMLCanvasElement {
  const key = rows.join('/') + t.a + t.b + t.c;
  let cv = cache.get(key);
  if (!cv) {
    const made = canvas(Math.max(...rows.map(r => r.length)), rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const k = r[x]; if (k === 'a' || k === 'b' || k === 'c') put(made.c, x, y, t[k]); } });
    cv = made.cv;
    // colours sampled from the map would grow the cache without end
    if (cache.size > 600) cache.clear();
    cache.set(key, cv);
  }
  return cv;
}

/* ---------- the overlay ---------- */
interface P {
  x: number; y: number; vx: number; vy: number; g: number; drag: number;
  t: number; life: number; frames: FrameSet | null; tone: Tone;
  /** Confetti: a chip that turns over as it falls. */
  chip?: string;
  /** A homing orb: a curve from its start through a bend to the target. */
  path?: { x0: number; y0: number; mx: number; my: number; x1: number; y1: number; hit?: () => void };
}
let cv: HTMLCanvasElement | null = null, c: CanvasRenderingContext2D | null = null;
let parts: P[] = [], running = false, last = 0;
const MAX = 420;

function overlay(): CanvasRenderingContext2D {
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'fx';
    cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    c = cv.getContext('2d')!;
  }
  const w = Math.ceil(innerWidth / UI_SCALE), h = Math.ceil(innerHeight / UI_SCALE);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w; cv.height = h;
    cv.style.width = w * UI_SCALE + 'px'; cv.style.height = h * UI_SCALE + 'px';
  }
  return c!;
}

function add(p: P): void {
  if (parts.length < MAX || p.path) parts.push(p);
  if (running) return;
  running = true;
  last = performance.now();
  overlay();
  cv!.hidden = false;
  requestAnimationFrame(tick);
}

function tick(now: number): void {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)), x = overlay();
  last = now;
  x.clearRect(0, 0, cv!.width, cv!.height);
  const keep: P[] = [], hits: (() => void)[] = [];
  for (const p of parts) {
    p.t += dt;
    if (p.t < 0) { keep.push(p); continue; }
    const u = p.t / p.life;
    if (u >= 1) { if (p.path?.hit) hits.push(p.path.hit); continue; }
    if (p.path) {
      // out from the dish first, then faster and faster into the bar
      const k = u * u * (1.6 - 0.6 * u), q = 1 - k, a = p.path;
      const nx = q * q * a.x0 + 2 * q * k * a.mx + k * k * a.x1, ny = q * q * a.y0 + 2 * q * k * a.my + k * k * a.y1;
      if (Math.hypot(nx - p.x, ny - p.y) > 5) {
        keep.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: 0, drag: 1, t: 0, life: 0.22, frames: SPARK.slice(2), tone: p.tone });
        p.vx = nx; p.vy = ny; // where the last trail spark was left
      }
      p.x = nx; p.y = ny;
    } else {
      p.vy += p.g * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    keep.push(p);
    if (p.chip) {
      const turn = Math.floor(p.t * 9 + p.life * 7) % 4;
      x.fillStyle = p.chip;
      x.fillRect(Math.round(p.x), Math.round(p.y), turn === 1 ? 1 : 2, turn === 3 ? 1 : 3);
      continue;
    }
    const f = p.frames![Math.min(p.frames!.length - 1, Math.floor(u * p.frames!.length))], im = frameCanvas(f, p.tone);
    x.drawImage(im, Math.round(p.x - im.width / 2), Math.round(p.y - im.height / 2));
  }
  parts = keep;
  hits.forEach(f => f());
  if (parts.length) requestAnimationFrame(tick);
  else { running = false; cv!.hidden = true; }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export interface Burst {
  n?: number; frames?: FrameSet; tone?: Tone;
  /** Page pixels a second. */
  speed?: number; gravity?: number; drag?: number; life?: number;
  /** Centre and half-width of the spray, in radians (0 points right, -PI/2 up). */
  dir?: number; arc?: number;
  /** Start this far from the middle, in page pixels. */
  from?: number;
}
/** A spray of particles from a point of the page (client pixels). */
export function burst(x: number, y: number, o: Burst = {}): void {
  if (RM) return;
  const n = o.n ?? 8, arc = o.arc ?? Math.PI, sp = o.speed ?? 160;
  for (let i = 0; i < n; i++) {
    // even steps around the arc with a little play, so small bursts still look designed
    const a = (o.dir ?? -Math.PI / 2) + (n === 1 ? 0 : ((i + 0.5) / n - 0.5) * 2 * arc) + rnd(-0.14, 0.14), v = rnd(0.55, 1) * sp / UI_SCALE, r = (o.from ?? 0) / UI_SCALE;
    add({
      x: x / UI_SCALE + Math.cos(a) * r, y: y / UI_SCALE + Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      g: (o.gravity ?? 0) / UI_SCALE, drag: o.drag ?? 0.94, t: 0, life: (o.life ?? 0.5) * rnd(0.7, 1.1), frames: o.frames ?? SPARK, tone: o.tone ?? GOLD_T,
    });
  }
}

const CHIPS = ['#f2b632', '#fff0a8', '#c9563c', '#6fae4a', '#4a7ac8', '#f3e9d8'];
/** Paper chips thrown up and falling, for the big moments. */
export function confetti(x: number, y: number, n = 40, speed = 520): void {
  if (RM) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + rnd(-1, 1), v = rnd(0.35, 1) * speed / UI_SCALE;
    add({ x: x / UI_SCALE, y: y / UI_SCALE, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 330, drag: 0.975, t: 0, life: rnd(1.1, 1.9), frames: null, tone: GOLD_T, chip: CHIPS[i % CHIPS.length] });
  }
}

/** Dust kicked out to both sides along a floor. */
export function dust(x: number, y: number, n = 6, tone: Tone = DUST_T): void {
  burst(x, y, { n: Math.ceil(n / 2), frames: PUFF, tone, dir: 0, arc: 0.35, speed: 150, life: 0.45, drag: 0.9, from: 10 });
  burst(x, y, { n: Math.floor(n / 2), frames: PUFF, tone, dir: Math.PI, arc: 0.35, speed: 150, life: 0.45, drag: 0.9, from: 10 });
}

/** Wisps rising from a spot. */
export function steam(x: number, y: number, width = 30, n = 3): void {
  if (RM) return;
  for (let i = 0; i < n; i++)
    add({ x: (x + rnd(-width / 2, width / 2)) / UI_SCALE, y: y / UI_SCALE, vx: rnd(-3, 3), vy: rnd(-24, -14), g: 0, drag: 0.985, t: -i * 0.09, life: rnd(0.6, 0.9), frames: STEAM, tone: STEAM_T });
}

/** Orbs that spill out of one spot and are drawn into another; `hit` runs as each one arrives. */
export function orbs(from: { x: number; y: number }, to: () => { x: number; y: number }, n: number, hit: (i: number) => void): void {
  if (RM) { for (let i = 0; i < n; i++) hit(i); return; }
  const end = to();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4, r = rnd(110, 190);
    const x0 = from.x / UI_SCALE, y0 = from.y / UI_SCALE;
    add({
      x: x0, y: y0, vx: 0, vy: 0, g: 0, drag: 1, t: -i * 0.035, life: 0.72, frames: ORB, tone: GOLD_T,
      path: { x0, y0, mx: (from.x + Math.cos(a) * r) / UI_SCALE, my: (from.y + Math.sin(a) * r * 0.7) / UI_SCALE, x1: end.x / UI_SCALE, y1: end.y / UI_SCALE, hit: () => hit(i) },
    });
  }
}

export const mid = (el: Element): { x: number; y: number; w: number; h: number } => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};
