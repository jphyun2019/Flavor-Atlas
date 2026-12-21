import { describe, expect, it } from 'vitest';
import { storedSprite } from './stored.js';

describe('storedSprite', () => {
  it('counts a hand-drawn dish as drawn even when its row is empty', () => {
    expect(storedSprite('budae_jjigae', null)).toEqual({ v: 0, handmade: true });
  });
  it('keeps a saved sprite, and leaves other dishes without one', () => {
    const s = { v: 1, steps: [], model: 'm', chosenBy: 'u', createdAt: 'x' };
    expect(storedSprite('budae_jjigae', s)).toBe(s);
    expect(storedSprite('dakgalbi', undefined)).toBeNull();
    expect(storedSprite('constructor', null)).toBeNull();
  });
});
