import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { G } from '../../src/sprite/engine.js';
import { encodePng } from './png.js';

describe('encodePng', () => {
  it('writes a valid PNG of the right size with the cell colours', () => {
    const g = G(); g[0] = '#ff0000';
    const png = Buffer.from(encodePng([g, G()], 2, 4));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(2 * 24 * 2 + 4);
    expect(png.readUInt32BE(20)).toBe(48);
    const idat = png.indexOf('IDAT');
    const raw = inflateSync(png.subarray(idat + 4, idat + 4 + png.readUInt32BE(idat - 4)));
    expect([...raw.subarray(1, 5)]).toEqual([255, 0, 0, 255]);
    expect([...raw.subarray(5, 9)]).toEqual([255, 0, 0, 255]);
    expect([...raw.subarray(9, 13)]).toEqual([0, 0, 0, 0]);
  });
});
