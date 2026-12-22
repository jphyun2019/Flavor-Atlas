import { describe, expect, it } from 'vitest';
import { ideasFor, voyages, type Ideas } from './ideas';

const ALL: Ideas = {
  thai: [['larb', ['fish_sauce', 'lime']], ['pad_thai', ['fish_sauce', 'tamarind', 'palm_sugar']], ['plain_rice', []]],
  lao: [['laap', ['fish_sauce', 'lime']]],
  greek: [['horiatiki', ['oregano', 'feta']]],
  irish: [],
};
const used = new Set(['fish_sauce', 'lime']);

describe('ideas', () => {
  it('puts dishes with the most familiar ingredients first', () => {
    expect(ideasFor(ALL, 'thai', used, new Set()).map(i => i.dish)).toEqual(['larb', 'pad_thai', 'plain_rice']);
    expect(ideasFor(ALL, 'thai', used, new Set())[1]).toMatchObject({ have: ['fish_sauce'], need: ['tamarind', 'palm_sugar'] });
  });
  it('leaves out cooked dishes', () => {
    expect(ideasFor(ALL, 'thai', used, new Set(['larb'])).map(i => i.dish)).not.toContain('larb');
  });
  it('suggests one dish a place and spreads regions, skipping places with none', () => {
    const v = voyages(ALL, [{ id: 'thai', region: 'sea' }, { id: 'lao', region: 'sea' }, { id: 'greek', region: 'med' }, { id: 'irish', region: 'eu' }], used, new Set());
    expect(v.map(i => i.cuisine)).toEqual(['thai', 'greek', 'lao']);
  });
});
