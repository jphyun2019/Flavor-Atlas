import { describe, expect, it } from 'vitest';
import CD from '../../../data/cuisine_data.json';
import { PLACES, cookCaption, earnedFrom, earnedLine, fileName, landCaption, ordinal, placeBig, rankCaption, wrap } from './postcard';

const jjigae = { name: 'Doenjang jjigae', native: '된장찌개', land: 'korean' };
describe('share card words', () => {
  it('says what a cook earned from its award keys, for its own land only', () => {
    const line = (keys: string[], nth = 1) => { const e = earnedFrom(keys, 'korean', nth); return e && earnedLine('korean', e); };
    expect(line([])).toBeNull();
    expect(line(['cook:a:1', 'cuisine:korean', 'star:korean:1'])).toBe('Korea charted');
    expect(line(['cook:a:4', 'star:korean:3', 'star:korean:4', 'star:thai:5'], 4)).toBe('4th star in Korea');
    expect(line(['cook:a:3', 'star:thai:2', 'staple:a'], 3)).toBe('New staple');
    expect(line(['cook:a:1', 'cuisine:thai'])).toBe('New dish');
    expect(line(['cook:a:2'], 2)).toBe('Cooked again');
    expect(line(['cook:a:2', 'star:korean:2', 'rank:Sous Chef'], 2)).toBe('Promoted to Sous Chef');
  });

  it('has a place name for every cuisine and no others', () => {
    expect(Object.keys(PLACES).sort()).toEqual(CD.cuisines.map(c => c.id).sort());
    expect(placeBig('southern_soul')).toBe('AMERICAN SOUTH');
  });
  it('shows the first thing earned', () => {
    expect(earnedLine('korean', { rank: 'Sous Chef', charted: true, star: 1, nth: 1 })).toBe('Promoted to Sous Chef');
    expect(earnedLine('levantine', { charted: true, star: 1, nth: 1 })).toBe('The Levant charted');
    expect(earnedLine('levantine', { star: 3, staple: true, nth: 3 })).toBe('3rd star in the Levant');
    expect(earnedLine('korean', { staple: true, nth: 3 })).toBe('New staple');
    expect(earnedLine('korean', { nth: 1 })).toBe('New dish');
    expect(earnedLine('korean', { nth: 4 })).toBe('Cooked again');
  });
  it('writes captions, with a link only when there is one', () => {
    expect(cookCaption(jjigae, { staple: true, nth: 3 }, 'x.app/@jonny')).toBe('Doenjang jjigae (된장찌개), now a staple. My map: x.app/@jonny');
    expect(cookCaption({ ...jjigae, native: null }, { nth: 5 }, null)).toBe('Doenjang jjigae, cooked 5 times.');
    expect(landCaption('levantine', 1, 1, null)).toBe('The Levant on my map: 1 dish and 1 star.');
    expect(landCaption('korean', 0, 2, null)).toBe('Korea on my map: 2 dishes.');
    expect(rankCaption('Line Cook', 20, null)).toBe('Line Cook, level 20.');
  });
  it('counts and names files', () => {
    expect([1, 2, 3, 4, 11, 12, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '21st']);
    expect(fileName('Phở bò (Hà Nội)')).toBe('flavor-atlas-pho-bo-ha-noi.png');
    expect(fileName('김치')).toBe('flavor-atlas-card.png');
  });
  it('wraps, splits long words and cuts what is left', () => {
    const fits = (s: string) => s.length <= 10;
    expect(wrap('one two three four', 3, fits)).toEqual(['one two', 'three four']);
    expect(wrap('one two three four five', 2, fits)).toEqual(['one two', 'three...']);
    expect(wrap('abcdefghijklmno', 2, fits)).toEqual(['abcdefghij', 'klmno']);
    expect(wrap('  ', 2, fits)).toEqual([]);
  });
});
