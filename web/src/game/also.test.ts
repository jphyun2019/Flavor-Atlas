import { describe, expect, it } from 'vitest';
import { withoutRepeats } from './also.js';

describe('withoutRepeats', () => {
  it('drops what the pantry ingredients already say', () => {
    expect(withoutRepeats(['white bread', 'American cheese', 'butter'], ['Butter', 'Cheddar'])).toEqual(['white bread', 'American cheese']);
  });
  it('sees through form, plural and other names', () => {
    expect(withoutRepeats(['melted butter', 'lemon juice', 'basil leaves', 'green chilies', 'clarified butter', 'rice'],
      ['Butter', 'Lemon', 'Basil', 'Fresh chili', 'Ghee'])).toEqual(['rice']);
  });
  it('keeps the other half of a choice', () => {
    expect(withoutRepeats(['butter or oil', 'lettuce and mint'], ['Butter', 'Mint'])).toEqual(['oil', 'lettuce']);
  });
  it('keeps different foods that share a word', () => {
    const also = ['shrimp', 'olive oil', 'butter', 'tomato', 'coconut', 'lettuce and herbs'];
    expect(withoutRepeats(also, ['Dried shrimp', 'Olives', 'Peanut butter', 'Tomato paste', 'Coconut milk'])).toEqual(also);
  });
  it('drops an item listed twice', () => {
    expect(withoutRepeats(['egg', 'eggs'], [])).toEqual(['egg']);
  });
});
