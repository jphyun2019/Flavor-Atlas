// Sprite grids to PNG on the server (the site draws them on a canvas instead).
import { deflateSync, inflateSync } from 'node:zlib';
import { SZ, hx, type Grid } from '../../src/sprite/engine.js';

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** RGBA PNG of several grids side by side (gap px between), each cell `scale` pixels square. */
export function encodePng(grids: Grid[], scale: number, gap = 0, background: string | null = null): Uint8Array {
  const n = grids.length, w = n * SZ * scale + (n - 1) * gap, h = SZ * scale;
  const raw = new Uint8Array(h * (w * 4 + 1));
  const bg = background ? [...hx(background), 255] : [0, 0, 0, 0];
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1);
    for (let x = 0; x < w; x++) {
      const slot = Math.floor(x / (SZ * scale + gap)), xin = x - slot * (SZ * scale + gap);
      const c = xin < SZ * scale ? grids[slot][Math.floor(y / scale) * SZ + Math.floor(xin / scale)] : null;
      raw.set(c ? [...hx(c), 255] : bg, row + 1 + x * 4);
    }
  }
  return file(raw, w, h);
}

/** PNG of plain RGBA pixels, each drawn `scale` pixels square. */
export function encodeRgba(px: Uint8Array, w: number, h: number, scale = 1): Uint8Array {
  const W = w * scale, line = W * 4 + 1, raw = new Uint8Array(h * scale * line);
  for (let y = 0; y < h; y++) {
    const at = y * scale * line;
    for (let x = 0; x < W; x++) { const p = (y * w + Math.floor(x / scale)) * 4; raw.set(px.subarray(p, p + 4), at + 1 + x * 4); }
    for (let k = 1; k < scale; k++) raw.copyWithin(at + k * line, at, at + line);
  }
  return file(raw, W, h * scale);
}

/** Rows that already carry their filter byte, as a PNG file. */
function file(raw: Uint8Array, w: number, h: number): Uint8Array {
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr.set([8, 6, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Reads one of our own picture files: 8 bits, grey, colour or palette, not interlaced. Grey keeps its value in red. */
export function decodePng(b: Uint8Array): { px: Uint8Array; w: number; h: number } {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), w = dv.getUint32(16), h = dv.getUint32(20), kind = b[25];
  const size = ({ 0: 1, 2: 3, 3: 1, 6: 4 } as Record<number, number>)[kind];
  if (b[24] !== 8 || !size || b[28] !== 0) throw new Error('unsupported PNG');
  const parts: Uint8Array[] = [];
  let pal: Uint8Array = new Uint8Array();
  for (let o = 8; o < b.length;) {
    const n = dv.getUint32(o), type = String.fromCharCode(...b.subarray(o + 4, o + 8)), data = b.subarray(o + 8, o + 8 + n);
    if (type === 'IDAT') parts.push(data);
    if (type === 'PLTE') pal = data;
    o += 12 + n;
  }
  const raw = new Uint8Array(inflateSync(Buffer.concat(parts))), line = w * size, px = new Uint8Array(w * h * 4);
  let up = new Uint8Array(line);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], row = raw.slice(y * (line + 1) + 1, (y + 1) * (line + 1));
    for (let i = 0; i < line; i++) {
      const a = i >= size ? row[i - size] : 0, u = up[i], c = i >= size ? up[i - size] : 0, q = a + u - c;
      const pa = Math.abs(q - a), pu = Math.abs(q - u), pc = Math.abs(q - c);
      row[i] += f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pu && pa <= pc ? a : pu <= pc ? u : c) : 0;
    }
    for (let x = 0; x < w; x++) {
      const i = x * size, p = (y * w + x) * 4;
      if (kind === 3) px.set(pal.subarray(row[i] * 3, row[i] * 3 + 3), p);
      else px.set(kind === 0 ? [row[i], row[i], row[i]] : row.subarray(i, i + 3), p);
      px[p + 3] = kind === 6 ? row[i + 3] : 255;
    }
    up = row;
  }
  return { px, w, h };
}
