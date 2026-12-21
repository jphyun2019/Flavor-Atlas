import { describe, expect, it } from 'vitest';
import { check, checkWrite, dish } from './supabaseStore.js';

describe('dish rows', () => {
  it('reads a hand-drawn dish as having its sprite, so a repeat cook never asks for a new one', () => {
    expect(dish({ id: 'budae_jjigae', name: 'Budae jjigae', cuisines: ['korean'], ingredients: [], sprite: null }).sprite).toEqual({ v: 0, handmade: true });
    expect(dish({ id: 'dakgalbi', name: 'Dakgalbi', cuisines: ['korean'], ingredients: [], sprite: null }).sprite).toBeNull();
  });
});
describe('result checks', () => {
  it('lets writes that return no rows through', () => {
    expect(() => checkWrite({ data: null, error: null })).not.toThrow();
    expect(() => checkWrite({ data: null, error: { message: 'boom' } })).toThrow('boom');
  });
  it('requires data for reads', () => {
    expect(check({ data: [1], error: null })).toEqual([1]);
    expect(() => check({ data: null, error: null })).toThrow();
  });
});
