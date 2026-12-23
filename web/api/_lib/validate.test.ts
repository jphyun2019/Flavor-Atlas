import { describe, expect, it } from 'vitest';
import { checkCook, normName, slugId } from './validate.js';
import type { CatalogDish } from './store.js';

const NOW = '2026-12-16T20:00:00.000Z';
const dish: CatalogDish = { id: 'bulgogi', name: 'Bulgogi', cuisines: ['korean'], ingredients: [], status: 'live', source: 'research', addedBy: null,
  sprite: null, aliases: [], category: null, rarity: null, native: null, roman: null, english: null };

describe('checkCook', () => {
  it('accepts a cook 6 days back', () => {
    expect(checkCook({ dish: 'bulgogi', at: '2026-12-10T21:00:00-05:00' }, dish, NOW)).toBeNull();
  });
  it('rejects unknown and hidden dishes', () => {
    expect(checkCook({ dish: 'nope', at: '2026-12-16T14:00:00-05:00' }, undefined, NOW)).toMatch(/dish/);
    expect(checkCook({ dish: 'bulgogi', at: '2026-12-16T14:00:00-05:00' }, { ...dish, status: 'hidden' }, NOW)).toMatch(/dish/);
  });
  it('rejects more than 7 days back', () => {
    expect(checkCook({ dish: 'bulgogi', at: '2026-12-08T14:00:00-05:00' }, dish, NOW)).toMatch(/7 days/);
  });
  it('rejects the future past 10 minutes', () => {
    expect(checkCook({ dish: 'bulgogi', at: '2026-12-16T15:11:00-05:00' }, dish, NOW)).toMatch(/future/);
  });
  it('requires an offset', () => {
    expect(checkCook({ dish: 'bulgogi', at: '2026-12-16T14:00:00' }, dish, NOW)).toMatch(/offset/);
    expect(checkCook({ dish: 'bulgogi', at: 'tonight' }, dish, NOW)).toMatch(/offset/);
  });
});

describe('names and ids', () => {
  it('normalizes names', () => {
    expect(normName('  Kimchi   Jjigae ')).toBe('kimchi jjigae');
  });
  it('makes unique slugs', async () => {
    expect(await slugId('Kimchi Jjigae', async () => false)).toBe('kimchi_jjigae');
    expect(await slugId('Kimchi Jjigae', async id => id === 'kimchi_jjigae')).toBe('kimchi_jjigae_2');
    expect(await slugId('Crème brûlée!', async () => false)).toBe('creme_brulee');
    expect(await slugId('김치', async () => false)).toBe('dish');
  });
});
