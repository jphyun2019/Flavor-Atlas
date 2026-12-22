import { describe, expect, it } from 'vitest';
import { G, outline, plate, rng, seedOf, type Grid } from './engine.js';
import { DA, IA } from './hand.js';
import { drawSteps, similarity, validSteps } from './steps.js';
import { EXAMPLES as AS_STEPS } from './examples.js';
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

describe('drawing steps', () => {
  it('eight hand sprites as steps draw identically', () => {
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
  it('draws every serving piece inside the grid, with its front wall over the food', () => {
    for (const op of ['skillet', 'board', 'basket', 'steamer', 'sleeve'] as const) {
      const plain = drawSteps([{ op }], 1), fed = drawSteps([{ op }, { op: 'rect', x: 2, y: 2, w: 20, h: 20, fill: '#ff00ff' }], 1);
      expect(plain.filter(Boolean).length, op).toBeGreaterThan(90);
      const kept = plain.filter((c, i) => c && c !== '#2a1a10' && fed[i] === c).length;
      if (op === 'skillet' || op === 'board') expect(kept, op).toBeLessThan(60); else expect(kept, op).toBeGreaterThan(80);
    }
  });
  it('takes hand-placed pieces and refuses broken ones', () => {
    const st = { op: 'stamp', rows: ['ab.', '.ab'], colors: { a: '#112233', b: '#445566' }, x: 4, y: 4 };
    expect(validSteps([st])).toEqual([st]);
    const g = drawSteps(validSteps([{ ...st, flip: true }])!, 1);
    expect([g[4 * 24 + 4], g[4 * 24 + 5], g[4 * 24 + 6]]).toEqual(['#2a1a10', '#445566', '#112233']);
    for (const bad of [{ rows: ['x'] }, { rows: Array(25).fill('a') }, { rows: ['a'.repeat(25)] }, { colors: { a: 'red', b: '#445566' } }, { x: 'left' }]) expect(validSteps([{ ...st, ...bad }])).toBeNull();
  });
  it('similarity of a sprite with itself is 1', () => {
    const g = drawSteps(AS_STEPS.bulgogi, 1);
    expect(similarity(g, g)).toBe(1);
    expect(similarity(g, drawSteps(AS_STEPS.miyeokguk, 1))).toBeLessThan(0.9);
  });
  it('takes the main colour when a one-colour field gets a fill object', () => {
    const st = validSteps([{ op: 'pot', fill: { kind: 'swirl', a: '#e2552e', b: '#c4361f', t: .8 } }, { op: 'fold', cx: 9, cy: 12, rx: 5, ry: 4, shell: '#e8c97a', fill: { kind: 'pattern', a: '#d9632a', b: '#b8441c', ax: 1, by: 2, mod: 4 } }]);
    expect(st).toEqual([{ op: 'pot', fill: '#c4361f' }, { op: 'fold', cx: 9, cy: 12, rx: 5, ry: 4, shell: '#e8c97a', fill: '#b8441c' }]);
  });
});
