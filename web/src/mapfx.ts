// Effects that belong to the map: ripples and dust where it is tapped, dishes hopping, falling and
// being carried, colour spreading over a newly charted land while its clouds part. They use the
// same drawn frames as fx.ts, at the map's own pixel size, and are drawn from draw.ts.
import { BLADE, DROP, DUST_T, GOLD_T, PUFF, SPARK, STAR, STEAM, STEAM_T, frameCanvas, type FrameSet, type Tone } from './fx';
import { RM } from './rm';

type Ctx = CanvasRenderingContext2D;
export interface MapDishObj { x: number; y: number; w: number; H: Hub; held?: boolean; d: { id: string; name: string }; n: number }
export interface Hub { id: string; x: number; y: number; bx?: number; by?: number; c: { name: string }; cs: { stars: number }; stage?: number }

/* ---------- particles, in map units; sizes in art pixels ---------- */
interface P { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; frames: FrameSet; tone: Tone }
let parts: P[] = [];
interface Ring { x: number; y: number; t: number; life: number; r: number; col: string }
let rings: Ring[] = [];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Spray at a map point. `u` is the size of one art pixel in map units. */
export function mapBurst(x: number, y: number, u: number, o: { n: number; frames: FrameSet; tone: Tone; speed: number; g?: number; life?: number; dir?: number; arc?: number; from?: number }): void {
  if (RM) return;
  for (let i = 0; i < o.n; i++) {
    const a = (o.dir ?? -Math.PI / 2) + ((i + 0.5) / o.n - 0.5) * 2 * (o.arc ?? Math.PI) + rnd(-0.15, 0.15), v = rnd(0.6, 1) * o.speed * u, r = (o.from ?? 0) * u;
    parts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: (o.g ?? 0) * u, t: 0, life: (o.life ?? 0.5) * rnd(0.75, 1.1), frames: o.frames, tone: o.tone });
  }
}
export function mapDust(x: number, y: number, u: number, n = 8, tone: Tone = DUST_T): void {
  mapBurst(x, y, u, { n: n >> 1, frames: PUFF, tone, speed: 34, dir: 0, arc: 0.3, life: 0.5, from: 5 });
  mapBurst(x, y, u, { n: n >> 1, frames: PUFF, tone, speed: 34, dir: Math.PI, arc: 0.3, life: 0.5, from: 5 });
}
export function mapSparks(x: number, y: number, u: number, n = 10, stars = false): void {
  mapBurst(x, y, u, { n, frames: stars ? STAR : SPARK, tone: GOLD_T, speed: 60, life: 0.6, from: 8 });
}

/** A tap on open water: two rings and a few drops. On land: bent grass and a little dust in the ground's colour. */
export function tapWater(x: number, y: number, u: number): void {
  if (RM) return;
  rings.push({ x, y, t: 0, life: 0.7, r: 13, col: '#e8fbff' }, { x, y, t: -0.14, life: 0.7, r: 9, col: '#a9dcf4' });
  mapBurst(x, y, u, { n: 5, frames: DROP, tone: { a: '#79c6ec', b: '#ffffff', c: '#5aa6df' }, speed: 42, g: 130, arc: 0.9, life: 0.55 });
}
export function tapLand(x: number, y: number, u: number, rgb: [number, number, number]): void {
  const at = (k: number) => `rgb(${rgb.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;
  mapBurst(x, y, u, { n: 5, frames: BLADE, tone: { a: at(0.72), b: at(1.18), c: at(0.6) }, speed: 38, g: 120, arc: 0.9, life: 0.5 });
}

/* ---------- how a dish stands right now ---------- */
interface Move { kind: 'hop' | 'fall' | 'land'; t0: number; hit?: () => void }
const moves = new Map<MapDishObj, Move>();
const hidden = new Set<MapDishObj>();
export interface Pose { dy: number; sx: number; sy: number; shadow: number; show: boolean }
const STILL: Pose = { dy: 0, sx: 1, sy: 1, shadow: 1, show: true };

export function hopDish(o: MapDishObj): void { if (!RM && !hidden.has(o)) moves.set(o, { kind: 'hop', t0: performance.now() }); }
export function squashDish(o: MapDishObj): void { if (!RM) moves.set(o, { kind: 'land', t0: performance.now() }); }
/** Keep a dish off the map until it falls in. */
export function holdBack(o: MapDishObj): void { if (!RM) hidden.add(o); }
export function dropIn(o: MapDishObj): Promise<void> {
  hidden.delete(o);
  if (RM) return Promise.resolve();
  return new Promise(res => moves.set(o, { kind: 'fall', t0: performance.now(), hit: res }));
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** Position and squash of a dish; dy is in sprite heights (negative is up). */
export function poseOf(o: MapDishObj): Pose {
  if (hidden.has(o)) return { ...STILL, show: false };
  if (o.held) return { dy: -0.22, sx: 1.06, sy: 1.06, shadow: 0.7, show: true };
  const m = moves.get(o);
  if (!m) return STILL;
  const t = Math.max(0, (performance.now() - m.t0) / 1000);
  if (m.kind === 'fall') {
    const u = t / 0.5;
    if (u >= 1) { moves.set(o, { kind: 'land', t0: performance.now() }); m.hit?.(); return { dy: 0, sx: 1.25, sy: 0.75, shadow: 1, show: true }; }
    return { dy: -7 * (1 - u * u), sx: 0.9, sy: 1.14, shadow: 0.3 + 0.7 * u * u, show: true };
  }
  if (m.kind === 'land') {
    // squash, a small bounce, rest
    if (t < 0.08) return { dy: 0, sx: 1.25, sy: 0.75, shadow: 1.1, show: true };
    if (t < 0.3) { const u = (t - 0.08) / 0.22; return { dy: -0.3 * Math.sin(Math.PI * u), sx: lerp(0.92, 1, u), sy: lerp(1.12, 1, u), shadow: 0.9, show: true }; }
    if (t < 0.38) return { dy: 0, sx: 1.1, sy: 0.92, shadow: 1, show: true };
  } else {
    if (t < 0.07) return { dy: 0, sx: 1.16, sy: 0.84, shadow: 1.05, show: true };
    if (t < 0.33) { const u = (t - 0.07) / 0.26; return { dy: -0.42 * Math.sin(Math.PI * u), sx: lerp(0.9, 1, u), sy: lerp(1.12, 1, u), shadow: 0.8, show: true }; }
    if (t < 0.41) return { dy: 0, sx: 1.12, sy: 0.9, shadow: 1, show: true };
  }
  moves.delete(o);
  return STILL;
}

/* ---------- landmarks bounce when picked or when they gain a star ---------- */
const hubMoves = new Map<Hub, number>();
export function hopHub(H: Hub): void { if (!RM) hubMoves.set(H, performance.now()); }
/** Extra scale for a cuisine flag. */
export function hubScale(H: Hub): number {
  const t0 = hubMoves.get(H);
  if (t0 === undefined) return 1;
  const t = Math.max(0, (performance.now() - t0) / 1000);
  if (t > 0.5) { hubMoves.delete(H); return 1; }
  return 1 + 0.28 * Math.sin(t * 22) * Math.exp(-t * 7);
}

/* ---------- colour spreading over a land charted for the first time ---------- */
interface Spread { cv: HTMLCanvasElement; grey: HTMLCanvasElement; x: number; y: number; w: number; h: number; ox: number; oy: number; far: number; t0: number | null; clouds: { x: number; y: number; s: HTMLCanvasElement & { shadow?: HTMLCanvasElement } }[] }
let spread: Spread | null = null;
/**
 * Cover a land with its uncharted look. `glow` gives the land's box and shape (land.ts regionGlow);
 * `map` is the painted map at one canvas pixel per art pixel; (ox, oy) is where the colour starts.
 */
export function veil(glow: { cv: HTMLCanvasElement; x: number; y: number; w: number; h: number }, map: HTMLCanvasElement, u: number, ox: number, oy: number, clouds: Spread['clouds']): void {
  if (RM) return;
  const w = glow.cv.width, h = glow.cv.height, grey = document.createElement('canvas'), cv = document.createElement('canvas');
  grey.width = cv.width = w; grey.height = cv.height = h;
  const g = grey.getContext('2d')!;
  g.drawImage(map, -Math.round(glow.x / u), -Math.round(glow.y / u));
  const im = g.getImageData(0, 0, w, h), d = im.data, m = glow.cv.getContext('2d')!.getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    // the land itself is the lit fill and rim of the glow (its gold outline sits outside the border)
    if (!m[i + 3] || m[i + 1] < 230) { d[i + 3] = 0; continue; }
    const f = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.5 + 26;
    d[i] = d[i] * 0.1 + f * 0.86; d[i + 1] = d[i + 1] * 0.1 + f * 0.88; d[i + 2] = d[i + 2] * 0.1 + f * 0.96 + 6;
  }
  g.putImageData(im, 0, 0);
  const X = Math.round((ox - glow.x) / u), Y = Math.round((oy - glow.y) / u);
  spread = { cv, grey, x: glow.x, y: glow.y, w: glow.w, h: glow.h, ox: X, oy: Y, far: Math.max(Math.hypot(X, Y), Math.hypot(w - X, Y), Math.hypot(X, h - Y), Math.hypot(w - X, h - Y)), t0: null, clouds };
}
export function lift(): void { if (spread) spread.t0 = performance.now(); }
const SPREAD_S = 1.5;

/** Under the dishes, in map coordinates. */
export function drawGround(c: Ctx): void {
  if (!spread) return;
  const s = spread, u = s.t0 === null ? 0 : (performance.now() - s.t0) / 1000 / SPREAD_S;
  if (u >= 1.2) { spread = null; return; }
  const x = s.cv.getContext('2d')!;
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, s.cv.width, s.cv.height);
  x.drawImage(s.grey, 0, 0);
  if (u > 0) {
    // the wave has a stepped edge: 4 art pixel rows, with a bright rim running ahead of it
    const r = Math.min(1, u) ** 1.4 * (s.far + 12);
    const wave = (rad: number) => { for (let y = -rad; y < rad; y += 4) { const hw = Math.round(Math.sqrt(Math.max(0, rad * rad - (y + 2) ** 2)) / 4) * 4; if (hw) x.fillRect(s.ox - hw, s.oy + y, hw * 2, 4); } };
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = '#fff0b8'; wave(Math.round(r + 6));
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000'; wave(Math.round(r));
  }
  c.drawImage(s.cv, s.x, s.y, s.w, s.h);
}
/** The land's clouds, blown outwards as the colour reaches them. In map coordinates. */
export function drawPartingClouds(c: Ctx, u: number): void {
  if (!spread) return;
  const s = spread, k = s.t0 === null ? 0 : Math.max(0, (performance.now() - s.t0) / 1000);
  const cx = s.x + s.ox * u, cy = s.y + s.oy * u;
  for (const o of s.clouds) {
    const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy) || 1, e = Math.max(0, k - 0.5 * (d / (s.far * u))) / 0.9;
    if (e >= 1) continue;
    const push = e * e * 190 * u, w = o.s.width * u, h = o.s.height * u, x = Math.round((o.x + (dx / d) * push) / u) * u, y = Math.round((o.y + (dy / d) * push * 0.6) / u) * u;
    c.globalAlpha = 0.9 * (e < 0.4 ? 1 : e < 0.6 ? 0.7 : e < 0.8 ? 0.45 : 0.2);
    c.drawImage(o.s, x - w / 2, y - h / 2, w, h);
  }
  c.globalAlpha = 1;
}

/* ---------- drawn last, in screen pixels ---------- */
let last = 0;
/** `P2` maps map units to screen; `px` is the size of one art pixel on screen. */
export function drawOver(c: Ctx, P2: (x: number, y: number) => [number, number], px: number): void {
  const now = performance.now(), dt = Math.max(0, Math.min(0.05, (now - last) / 1000)), z = Math.max(1.5, px);
  last = now;
  if (!parts.length && !rings.length) return;
  rings = rings.filter(r => (r.t += dt) < r.life);
  for (const r of rings) {
    if (r.t < 0) continue;
    const u = r.t / r.life, R = Math.max(2, Math.round(r.r * u)), [x, y] = P2(r.x, r.y);
    // a flat ring as eight short strokes that thin out near the end
    c.fillStyle = r.col;
    const L = u < 0.6 ? 3 : 2;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.39; c.fillRect(Math.round(x + (Math.round(Math.cos(a) * R) - L / 2) * z), Math.round(y + Math.round(Math.sin(a) * R * 0.5) * z), L * z, z); }
  }
  parts = parts.filter(p => (p.t += dt) < p.life);
  for (const p of parts) {
    p.vy += p.g * dt; p.vx *= 0.96; if (!p.g) p.vy *= 0.96;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const im = frameCanvas(p.frames[Math.min(p.frames.length - 1, Math.floor((p.t / p.life) * p.frames.length))], p.tone), [x, y] = P2(p.x, p.y);
    c.drawImage(im, Math.round(x - (im.width / 2) * z), Math.round(y - (im.height / 2) * z), Math.round(im.width * z), Math.round(im.height * z));
  }
}

let nextWisp = 0;
/** A dish under the pointer steams. */
export function wisp(o: MapDishObj, u: number): void {
  const now = performance.now();
  if (RM || now < nextWisp || hidden.has(o)) return;
  nextWisp = now + 260;
  parts.push({ x: o.x + rnd(-6, 6) * u, y: o.y - 9 * u, vx: rnd(-2, 2) * u, vy: -14 * u, g: 0, t: 0, life: 0.8, frames: STEAM, tone: STEAM_T });
}
