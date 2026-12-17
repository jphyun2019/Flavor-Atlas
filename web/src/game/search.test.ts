import { describe, expect, it } from 'vitest';
import DEX from '../generated/dex.json';
import { buildIndex, norm, search, type Dex } from './search.js';

const dex = structuredClone(DEX) as unknown as Dex;
const sundubu = dex.cuisines.korean.dishes.find(d => d[0] === 'sundubu_jjigae')!;
sundubu[6] = ['soft tofu stew', 'spicy tofu stew'];
const idx = buildIndex(dex, [{ id: 'my_pancake', name: 'Grandma pancake', native: null, roman: null, aliases: [] }]);
const ids = (q: string) => search(idx, q).map(h => h.id);

describe('norm', () => {
  it('folds case, marks, spaces, "the" and plurals', () => {
    expect(norm('  The Crêpes ')).toBe(norm('crepe'));
    expect(norm('Pad-Thai')).toBe('padthai');
  });
});

describe('search', () => {
  it('forgives a typo in a long name', () => {
    expect(ids('kimchi jigae')[0]).toBe('kimchi_jjigae');
  });
  it('puts the shortest prefix match first', () => {
    expect(ids('kimc')[0]).toBe('kimchi');
  });
  it('finds a dish by alias words', () => {
    expect(ids('spicy tofu stew')).toContain('sundubu_jjigae');
  });
  it('finds a dish by its native name', () => {
    expect(search(idx, '김치찌개')[0]).toMatchObject({ id: 'kimchi_jjigae', via: 'native' });
  });
  it('allows no typos in short queries', () => {
    const hits = search(idx, 'pho');
    expect(hits[0].id).toBe('pho');
    expect(hits.every(h => h.via !== 'typo')).toBe(true);
  });
  it('finds player dishes and nothing for junk', () => {
    expect(ids('grandma pancake')).toEqual(['my_pancake']);
    expect(search(idx, 'zzzzzz')).toEqual([]);
    expect(search(idx, '   ')).toEqual([]);
  });
  it('never returns more than the limit or the same dish twice', () => {
    const hits = search(idx, 'chicken', 6);
    expect(hits.length).toBeLessThanOrEqual(6);
    expect(new Set(hits.map(h => h.id)).size).toBe(hits.length);
  });
});
