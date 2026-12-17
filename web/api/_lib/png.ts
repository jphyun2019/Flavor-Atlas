// Sprite grids to PNG on the server (the site draws them on a canvas instead).
import { deflateSync } from 'node:zlib';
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
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr.set([8, 6, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
