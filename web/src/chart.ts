// The sea chart on the travel page: the world on old paper, charted lands in their colours, the
// places suggested marked with a cross, and a dashed course with a small boat to the chosen one.
// Drawn at one art pixel per canvas pixel and shown at 2x.
import { ownerAtW } from './land';
import { MAP_H, MAP_W, mapReady } from './minimap';
import { hubs as hubs_ } from './world';
import { canvas, put, sprite } from './pix';
import { RM } from './rm';

interface Hub { c: { id: string; name: string }; h: number; disc: boolean; ax: number; ay: number }
const hubs = hubs_ as unknown as Hub[];
const owner = ownerAtW as (x: number, y: number) => number;

const SEA = '#e4d0a2', SEA2 = '#d9c391', RHUMB = '#d6bf8c', COAST = '#6b4526', LAND = '#c3a673', LANDL = '#d0b581', SEAM = '#a98a58', INK = '#5a3418', RED = '#b8322a';
const ROSE = ['.......k.......', '......krk......', '......krk......', '......krk......', '...k.krrdk.k...', '....kkrrdkk....', '.kkkkkrrdkkkkk.', 'krrrrrrkddddddk',
  '.kkkkkdrrkkkkk.', '....kkdrrkk....', '...k.kdrrk.k...', '......kdk......', '......kdk......', '......kdk......', '.......k.......'];
const BOAT = ['.....k.....', '....kwk....', '...kwwkk...', '..kwwwkwk..', '.kwwwwkwwk.', '.kkkkkkkkk.', 'kbbbbbbbbbk', '.kbdddddbk.', '..kkkkkkk..'];
const BOATP = { k: '#2a160c', w: '#fff8e4', b: '#a8602c', d: '#6e3a18' };

const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;
const hubOf = (id: string) => hubs.find(h => h.c.id === id);

export class Chart {
  readonly el: HTMLCanvasElement;
  private base: HTMLCanvasElement | null = null;
  private own: Int16Array;
  private hover = -1;
  private marks: string[] = [];
  private to: string | null = null;
  /** How far a course already set has come (0 to 1); null sails all the way out. */
  private sailed: number | null = null;
  private from: { x: number; y: number } | null = null;
  private t0 = 0;
  private raf = 0;

  constructor(private w: number, onPick: (cuisine: string) => void, onHover: (h: { name: string; x: number; y: number } | null) => void) {
    const h = Math.round((w * MAP_H) / MAP_W);
    this.el = canvas(w, h).cv;
    this.el.className = 'chart';
    this.own = new Int16Array(w * h).fill(-1);
    this.el.addEventListener('click', e => { const i = this.at(e); if (i >= 0) onPick(hubs[i].c.id); });
    this.el.addEventListener('pointermove', e => {
      const i = this.at(e);
      if (i === this.hover) return;
      this.hover = i;
      this.el.style.cursor = i >= 0 ? 'pointer' : '';
      this.draw();
      const s = this.el.getBoundingClientRect().width / this.w;
      onHover(i >= 0 ? { name: hubs[i].c.name, x: this.px(hubs[i].ax) * s, y: this.py(hubs[i].ay) * s } : null);
    });
    this.el.addEventListener('pointerleave', () => { this.hover = -1; this.draw(); onHover(null); });
  }

  private px = (x: number) => Math.round((x / MAP_W) * this.w);
  private py = (y: number) => Math.round((y / MAP_H) * this.el.height);

  /** The land under the pointer, or a place close by (small islands are hard to hit). */
  private at(e: MouseEvent): number {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !this.base) return -1;
    const x = Math.floor(((e.clientX - r.left) / r.width) * this.w), y = Math.floor(((e.clientY - r.top) / r.height) * this.el.height);
    const o = this.own[y * this.w + x] ?? -1;
    if (o >= 0) return o;
    let best = -1, d = 9;
    hubs.forEach((H, i) => { const k = Math.hypot(this.px(H.ax) - x, this.py(H.ay) - y); if (k < d) { d = k; best = i; } });
    return best;
  }

  async load(): Promise<void> {
    await mapReady();
    const w = this.w, h = this.el.height, own = this.own;
    // each chart pixel takes the land that covers most of it, so coasts come out clean
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = new Map<number, number>();
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const o = owner(((i + (a + 0.5) / 3) / w) * MAP_W, ((j + (b + 0.5) / 3) / h) * MAP_H); n.set(o, (n.get(o) ?? 0) + 1); }
      let best = -1, most = 0;
      for (const [o, k] of n) if (k > most) { best = o; most = k; }
      own[j * w + i] = (n.get(-1) ?? 0) >= 5 ? -1 : best < 0 ? [...n.keys()].find(o => o >= 0) ?? -1 : best;
    }
    const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : own[y * w + x]);
    // lone pixels go: specks of land that are no place of their own, and holes
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const near = [get(i - 1, j), get(i + 1, j), get(i, j - 1), get(i, j + 1)], land = near.filter(o => o >= 0);
      if (get(i, j) >= 0 && !land.length) own[j * w + i] = -1;
      else if (get(i, j) < 0 && land.length === 4) own[j * w + i] = land[0];
    }
    const { cv, c } = canvas(w, h);
    put(c, 0, 0, SEA, w, h);
    // lines of bearing from the compass rose
    const rx = Math.round(w * 0.07), ry = Math.round(h * 0.72);
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, dx = Math.cos(a), dy = Math.sin(a), m = Math.max(Math.abs(dx), Math.abs(dy));
      for (let s = 12; s < w * 1.2; s++) { const x = Math.round(rx + (dx / m) * s), y = Math.round(ry + (dy / m) * s); if (x < 0 || y < 0 || x >= w || y >= h) break; put(c, x, y, RHUMB); }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = get(i, j);
      if (o < 0) {
        const near = (r: number) => get(i - r, j) >= 0 || get(i + r, j) >= 0 || get(i, j - r) >= 0 || get(i, j + r) >= 0;
        if (near(1)) put(c, i, j, COAST);
        else if (near(2) || (near(4) && (i + j) % 2 === 0 && !near(3))) put(c, i, j, SEA2);
        continue;
      }
      const H = hubs[o], right = get(i + 1, j), down = get(i, j + 1), seam = (right >= 0 && right !== o) || (down >= 0 && down !== o), lit = get(i, j - 1) < 0 || get(i - 1, j) < 0;
      put(c, i, j, H.disc ? (seam ? hsl(H.h, 34, 36) : lit ? hsl(H.h, 52, 68) : hsl(H.h, 44, 57)) : seam ? SEAM : lit ? LANDL : LAND);
    }
    sprite(c, ROSE, { k: INK, r: RED, d: '#f3e6c4' }, rx - 7, ry - 7);
    // a double border, like a printed chart
    for (const [d, t] of [[0, 1], [2, 1]]) { put(c, d, d, INK, w - d * 2, t); put(c, d, h - d - 1, INK, w - d * 2, t); put(c, d, d, INK, t, h - d * 2); put(c, w - d - 1, d, INK, t, h - d * 2); }
    this.base = cv;
    this.draw();
  }

  /** Where courses start: map units. */
  setHome(x: number, y: number): void { this.from = { x, y }; }
  setMarks(cuisines: string[]): void { this.marks = cuisines; this.draw(); }

  /** Plot a course to a cuisine (null clears it): the dashes run out, the boat follows and stays. */
  plot(cuisine: string | null, sailed: number | null = null): void {
    this.to = cuisine;
    this.sailed = sailed;
    cancelAnimationFrame(this.raf);
    this.t0 = performance.now();
    if (RM || !cuisine) { this.t0 = -1e9; this.draw(); return; }
    const go = () => {
      // the page may have closed: stop until the next course
      if (!this.el.isConnected || !this.el.offsetParent) return;
      this.draw();
      this.raf = requestAnimationFrame(go);
    };
    go();
  }

  /** A red cross with a paper edge; the destination's strokes are 2 px wide. */
  private cross(c: CanvasRenderingContext2D, x: number, y: number, r: number, thick = 1): void {
    for (let k = -r; k <= r; k++) for (const s of [1, -1]) put(c, x + k - 1, y + k * s - 1, '#fff3d6', thick + 2, 3);
    for (let k = -r; k <= r; k++) for (const s of [1, -1]) put(c, x + k, y + k * s, RED, thick, 1);
  }

  private draw(): void {
    const c = this.el.getContext('2d')!, w = this.w, h = this.el.height;
    if (!this.base) return;
    c.drawImage(this.base, 0, 0);
    const lit = [this.hover, this.to ? hubs.indexOf(hubOf(this.to)!) : -1];
    if (lit.some(i => i >= 0)) {
      c.fillStyle = 'rgba(255,248,214,.4)';
      for (let k = 0; k < this.own.length; k++) if (this.own[k] >= 0 && lit.includes(this.own[k])) c.fillRect(k % w, Math.floor(k / w), 1, 1);
    }
    for (const id of this.marks) { const H = hubOf(id); if (H && id !== this.to) this.cross(c, this.px(H.ax), this.py(H.ay), 2); }
    const H = this.to ? hubOf(this.to) : null;
    if (this.from) { const x = this.px(this.from.x), y = this.py(this.from.y); put(c, x - 2, y - 2, INK, 5, 5); put(c, x - 1, y - 1, '#ffd23a', 3, 3); }
    if (!H) return;
    const x1 = this.px(H.ax), y1 = this.py(H.ay);
    const mark = () => this.cross(c, x1, y1, 3, 2);
    if (!this.from) { mark(); return; }
    const x0 = this.px(this.from.x), y0 = this.py(this.from.y), d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 6) { mark(); return; }
    // the course bows toward the roomier side of the chart
    const side = (y0 + y1) / 2 > h / 2 ? -1 : 1, bow = Math.min(d * 0.22, 34) * side, mx = (x0 + x1) / 2, my = Math.max(8, Math.min(h - 8, (y0 + y1) / 2 + bow));
    const at = (u: number): [number, number] => [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1];
    const ms = performance.now() - this.t0, run = Math.min(1, ms / (300 + d * 2)), n = Math.ceil(d * 1.2);
    for (let k = 4; k < n * run - 4; k++) if (k % 7 < 4) { const [x, y] = at(k / n); put(c, Math.round(x), Math.round(y), RED, 2, 2); }
    if (run === 1) mark();
    // the boat sails most of the way out, then rides at anchor short of the cross
    // on a course that is set it has come as far as the cooks took it
    const end = Math.max(0.3, 1 - 16 / d), stop = this.sailed === null ? end : Math.max(Math.min(0.12, 10 / d), end * this.sailed), u = Math.min(stop, (ms / (900 + d * 7)) * stop), [bx, by] = at(1 - (1 - u / stop) ** 2 > 0 ? (1 - (1 - u / stop) ** 2) * stop : 0);
    const bob = ms > 1e8 ? 0 : Math.round(Math.sin(ms / 420)), flip = x1 < x0;
    c.save();
    c.translate(Math.round(bx), Math.round(by) - 5 + bob);
    if (flip) c.scale(-1, 1);
    sprite(c, BOAT, BOATP, -5, -4);
    c.restore();
  }
}
