import { describe, expect, it } from 'vitest';
import { G, outline, plate, rng, seedOf, type Grid } from './engine.js';
import { DA, IA } from './hand.js';
import { drawSteps, similarity, validSteps } from './steps.js';
import type { Step } from './types.js';
import FIX from './__fixtures__/hand-grids.json';

/** 64-bit string fingerprint (cyrb53 style), same as the script that wrote the fixture. */
const fp = (s: string) => {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
};
type Fn = (g: Grid, R: () => number) => void;
const hand = (fn: Fn, id: string) => { const g = G(); fn(g, rng(seedOf(id))); return outline(g); };

describe('engine move', () => {
  it('keeps every hand sprite identical', () => {
    for (const [id, f] of Object.entries(FIX.dishes)) expect(fp(JSON.stringify(hand((DA as Record<string, Fn>)[id], id))), id).toBe(f);
    for (const [id, f] of Object.entries(FIX.ingredients)) expect(fp(JSON.stringify(hand((IA as Record<string, Fn>)[id], id))), id).toBe(f);
    expect(fp(JSON.stringify(hand(g => { plate(g); }, 'x')))).toBe(FIX.plain);
  });
});

const AS_STEPS: Record<string, Step[]> = {
  sundubu_jjigae: [
    { op: 'pot', fill: '#d23f26', specks: true },
    { op: 'scatter', n: 3, motif: 'tofu' },
    { op: 'motif', motif: 'yolk', x: 11, y: 9 },
    { op: 'scatter', n: 4, motif: 'green' },
    { op: 'scatter', n: 5, motif: { dot: '#f37042' } },
  ],
  jjajangmyeon: [
    { op: 'bowl', fill: '#f0d184', band: '#c9302c' },
    { op: 'strands', n: 4, colors: ['#f6e2a6', '#d9b465'], y0: 7, y1: 13 },
    { op: 'ellipse', cx: 12, cy: 9.4, rx: 5.6, ry: 2.4, fill: { kind: 'pattern', a: '#4d3626', b: '#2a1b13', ax: 1, by: 1, mod: 5 } },
    { op: 'motif', motif: 'cuke', x: 10, y: 7 },
    { op: 'motif', motif: 'cuke', x: 13, y: 7 },
    { op: 'pixel', x: 12, y: 6, color: '#c8eca2' },
  ],
  bulgogi: [
    { op: 'plate' },
    { op: 'ellipse', cx: 12, cy: 12.6, rx: 7.6, ry: 3.8, fill: '#5f341c' },
    { op: 'area', cx: 12, cy: 12.6, rx: 7.6, ry: 3.8 },
    { op: 'scatter', n: 9, motif: 'meat' },
    { op: 'scatter', n: 4, motif: { patch: [['#f2e3c0', '#e6d2a2']] } },
    { op: 'scatter', n: 3, motif: 'green' },
    { op: 'scatter', n: 5, motif: { dot: '#fbf3dc' } },
  ],
  miyeokguk: [
    { op: 'bowl', fill: '#a99a6c', band: '#3a68b0' },
    { op: 'strands', n: 5, colors: ['#2c5a2a', '#3d7536'], y0: 7, y1: 13 },
    { op: 'scatter', n: 2, motif: { patch: [['#7a4a30', '#7a4a30']] } },
  ],
  pajeon: [
    { op: 'plate' },
    { op: 'ellipse', cx: 12, cy: 13, rx: 9.5, ry: 5, fill: '#b8772c' },
    { op: 'ellipse', cx: 12, cy: 12.6, rx: 8.8, ry: 4.4, fill: { kind: 'pattern', a: '#d39039', b: '#e6ac52', ax: 2, by: 1, mod: 5 } },
    { op: 'area', cx: 12, cy: 12.6, rx: 8.6, ry: 4.3 },
    { op: 'pixels', clip: true, points: [0, 1, 2, 3].flatMap(k => [0, 1, 2, 3, 4, 5].map(t => [5 + k * 4 + t * .7, 9.5 + t, t % 2 ? '#9ad35c' : '#4f9e35'] as [number, number, string])) },
  ],
};

describe('drawing steps', () => {
  it('five hand sprites as steps draw identically', () => {
    for (const [id, steps] of Object.entries(AS_STEPS)) {
      expect(validSteps(steps), id).toEqual(steps);
      expect(drawSteps(steps, seedOf(id)), id).toEqual(hand((DA as Record<string, Fn>)[id], id));
    }
  });
  it('validSteps drops out-of-bounds steps and unknown motifs', () => {
    const steps = validSteps([
      { op: 'plate' },
      { op: 'ellipse', cx: 40, cy: 12, rx: 3, ry: 3, fill: '#ffffff' },
      { op: 'scatter', n: 3, motif: 'unicorn' },
      { op: 'rect', x: 2, y: 2, w: 3, h: 3, fill: 'red' },
      { op: 'eval', code: 'alert(1)' },
      { op: 'motif', motif: 'tofu', x: 5, y: 5 },
    ]);
    expect(steps).toEqual([{ op: 'plate' }, { op: 'motif', motif: 'tofu', x: 5, y: 5 }]);
    expect(validSteps('nope')).toBeNull();
    expect(validSteps(Array.from({ length: 81 }, () => ({ op: 'plate' })))).toBeNull();
    expect(validSteps([])).toBeNull();
  });
  it('similarity of a sprite with itself is 1', () => {
    const g = drawSteps(AS_STEPS.bulgogi, 1);
    expect(similarity(g, g)).toBe(1);
    expect(similarity(g, drawSteps(AS_STEPS.miyeokguk, 1))).toBeLessThan(0.9);
  });
});
