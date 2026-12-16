// A small copy of the world map for choosing and showing a player's home. It reuses the map the
// game already painted (land.ts), shrunk smoothly, with territory borders drawn on top; the home is
// a pixel house. Coordinates are map units (geo.json's world, the same the endpoint checks).
import { st } from './state';
import { LF, ownerAtW } from './land';
import { FH, FS, FW, WH, WW, hubs as hubs_ } from './world';
import { canvas, sprite } from './pix';

interface Hub { c: { id: string; name: string } }
const hubs = hubs_ as unknown as Hub[];
const owner = ownerAtW as (x: number, y: number) => number;
const land = LF as { cv: HTMLCanvasElement };
export const MAP_W = WW as number, MAP_H = WH as number;

/** Resolves once the big map's images are in (the mini map is drawn from them). */
export function mapReady(): Promise<void> {
  return new Promise(res => {
    const wait = () => (st.mapLoaded ? res() : requestAnimationFrame(wait));
    wait();
  });
}

/** The cuisine whose territory holds this map point, or null at sea. */
export function cuisineAt(x: number, y: number): { id: string; name: string } | null {
  const i = owner(x, y);
  return i >= 0 ? hubs[i].c : null;
}

/** The home marker: a little house, 11 x 11, lit from the upper left. */
function house(): HTMLCanvasElement {
  const { cv, c } = canvas(11, 11);
  sprite(c, [
    '....kkk....',
    '...krrrk...',
    '..krRrrrk..',
    '.krRrrrrdk.',
    'krrrrrrrddk',
    'kkwwwwwwwkk',
    '.kwWwkkwwk.',
    '.kwWwkbwwk.',
    '.kwwwkbwwk.',
    '.kwwwkbwwk.',
    '.kkkkkkkkk.',
  ], { k: '#2a1a12', r: '#d9534f', R: '#f6a49a', d: '#b8323c', w: '#efe6d4', W: '#ffffff', b: '#7a5a24' }, 0, 0);
  return cv;
}
const HOUSE = house();

/** The whole world, chosen by click. `onPick` gets the map point and the cuisine there. */
export class MiniMap {
  readonly el: HTMLCanvasElement;
  private base: HTMLCanvasElement | null = null;
  private own: Int16Array;
  private pin: { x: number; y: number } | null = null;
  private hover = -1;

  constructor(private w: number, private onPick: (x: number, y: number) => void, private onHover: (name: string | null) => void) {
    const h = Math.round((w * MAP_H) / MAP_W);
    this.el = canvas(w, h).cv;
    this.el.className = 'mini';
    this.own = new Int16Array(w * h);
    this.el.addEventListener('click', e => {
      const p = this.at(e);
      if (!p) return;
      this.setPin(p.x, p.y);
      this.onPick(p.x, p.y);
    });
    this.el.addEventListener('pointermove', e => {
      const p = this.at(e), i = p ? owner(p.x, p.y) : -1;
      if (i !== this.hover) { this.hover = i; this.draw(); }
      this.onHover(i >= 0 ? hubs[i].c.name : null);
    });
    this.el.addEventListener('pointerleave', () => { this.hover = -1; this.draw(); this.onHover(null); });
  }

  private at(e: MouseEvent): { x: number; y: number } | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width) return null;
    const x = ((e.clientX - r.left) / r.width) * MAP_W, y = ((e.clientY - r.top) / r.height) * MAP_H;
    return { x: Math.max(0, Math.min(MAP_W, x)), y: Math.max(0, Math.min(MAP_H, y)) };
  }

  /** Draw once the big map is ready: a smooth shrink of it, plus darker lines between territories. */
  async load(): Promise<void> {
    await mapReady();
    const { width: w, height: h } = this.el;
    const { cv, c } = canvas(w, h);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(land.cv, 0, 0, FW as number, FH as number, 0, 0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.own[j * w + i] = owner(((i + 0.5) / w) * MAP_W, ((j + 0.5) / h) * MAP_H);
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, o = this.own[k];
      if (o < 0) continue;
      const right = i + 1 < w ? this.own[k + 1] : o, down = j + 1 < h ? this.own[k + w] : o;
      if ((right >= 0 && right !== o) || (down >= 0 && down !== o)) for (let q = 0; q < 3; q++) d[k * 4 + q] *= 0.55;
    }
    c.putImageData(img, 0, 0);
    this.base = cv;
    this.draw();
  }

  setPin(x: number, y: number): void {
    this.pin = { x, y };
    this.draw();
  }

  private draw(): void {
    const c = this.el.getContext('2d')!, { width: w, height: h } = this.el;
    if (!this.base) return;
    c.drawImage(this.base, 0, 0);
    // the territory under the pointer and the one holding home are lit
    const pinOwner = this.pin ? owner(this.pin.x, this.pin.y) : -1;
    if (this.hover >= 0 || pinOwner >= 0) {
      const img = c.getImageData(0, 0, w, h), d = img.data;
      for (let k = 0; k < this.own.length; k++) {
        const o = this.own[k];
        if (o < 0 || (o !== this.hover && o !== pinOwner)) continue;
        const a = o === pinOwner ? 0.38 : 0.22;
        d[k * 4] += (255 - d[k * 4]) * a; d[k * 4 + 1] += (236 - d[k * 4 + 1]) * a; d[k * 4 + 2] += (170 - d[k * 4 + 2]) * a;
      }
      c.putImageData(img, 0, 0);
    }
    if (this.pin) {
      c.imageSmoothingEnabled = false;
      const px = Math.round((this.pin.x / MAP_W) * w), py = Math.round((this.pin.y / MAP_H) * h);
      c.drawImage(HOUSE, px - 11, py - 20, 22, 22);
    }
  }
}

/** A close view of the map around a home, `w` x `h` pixels, with the house in the middle. */
export function homeView(x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const { cv, c } = canvas(w, h);
  // about a sixth of the world across, so the home's country and its neighbours show
  const spanW = MAP_W / 6, spanH = (spanW * h) / w;
  const x0 = Math.max(0, Math.min(MAP_W - spanW, x - spanW / 2)), y0 = Math.max(0, Math.min(MAP_H - spanH, y - spanH / 2));
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(land.cv, x0 / FS, y0 / FS, spanW / FS, spanH / FS, 0, 0, w, h);
  c.imageSmoothingEnabled = false;
  const px = Math.round(((x - x0) / spanW) * w), py = Math.round(((y - y0) / spanH) * h);
  c.drawImage(HOUSE, px - 11, py - 20, 22, 22);
  return cv;
}
