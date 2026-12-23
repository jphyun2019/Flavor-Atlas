import { describe, expect, it } from 'vitest';
import { needsBoard, takeBounty } from './bounty.js';
import { activeCourses, setCourse, wouldWait, type Course } from './course.js';
import { OPENINGS, coursesAt, isOpen, nextOpenings, openedBetween, swapsAt } from './levels.js';
import { needsPick, swapped, swapsUsed, withPicks, type QuestSet } from './quests.js';
import { derive } from './rules.js';
import { buy } from './shop.js';
import { COURSE_PRICE, MAX_LEVEL, SHOP_LEVEL, SHOP_PRICE } from './tables.js';
import CD from '../../../data/cuisine_data.json';
import { inputsFromData } from './fromData.js';

const { dishes, cooks, data } = inputsFromData(CD);
const me = { dishes, state: derive(dishes, cooks, data), size: data.size };
const DAY = '2027-01-05', AT = '2027-01-05T17:00:00.000Z';

describe('what levels open', () => {
  it('gives every shop item a level that can be reached, homes in order', () => {
    expect(Object.keys(SHOP_LEVEL).sort()).toEqual(Object.keys(SHOP_PRICE).sort());
    expect(Math.max(...OPENINGS.map(o => o.level))).toBeLessThanOrEqual(MAX_LEVEL);
    expect(SHOP_LEVEL.tent < SHOP_LEVEL.cottage && SHOP_LEVEL.cottage < SHOP_LEVEL.farmhouse).toBe(true);
    expect(OPENINGS[0].level).toBe(2);
  });
  it('lists what opened and what is next', () => {
    expect(openedBetween(2, 3)).toEqual([{ level: 3, features: ['photos'], items: [] }]);
    expect(openedBetween(3, 3)).toEqual([]);
    expect(openedBetween(1, 4).map(o => o.level)).toEqual([2, 3, 4]);
    expect(nextOpenings(21, 2).map(o => o.level)).toEqual([23, 25]);
    expect(nextOpenings(36, 3)).toEqual([]);
  });
  it('picks weekly tasks from 2, monthly quests from 6 and bounties from 16', () => {
    const kinds = (level: number) => withPicks([], me, 'a', DAY, level).map(s => s.kind).sort();
    expect(needsPick([], DAY, 1)).toBe(false);
    expect([1, 2, 5, 6].map(kinds)).toEqual([[], ['week'], ['week'], ['month', 'week']]);
    expect([needsBoard([], DAY, 15), needsBoard([], DAY, 16)]).toEqual([false, true]);
    expect(takeBounty([], 'a', 999, AT, DAY, 15)).toEqual({ no: 'level' });
  });
  it('sells an item from its level on', () => {
    expect(buy([], 'whale', 9999, {}, 20)).toEqual({ no: 'level' });
    expect('owned' in buy([], 'whale', 9999, {}, 21)).toBe(true);
  });
  it('sets a new course from 11, but always goes back to a paid one', () => {
    expect(setCourse([], 'thai', COURSE_PRICE, {}, AT, DAY, 10)).toEqual({ no: 'level' });
    const paid: Course[] = [{ land: 'thai', legs: [{ from: '2026-12-20T00:00:00Z', day: '2026-12-20', to: '2026-12-22T00:00:00Z' }], n: 2 }];
    expect('courses' in setCourse(paid, 'thai', 0, {}, AT, DAY, 1)).toBe(true);
  });
  it('sails two courses from 31; a third makes the oldest wait', () => {
    expect([coursesAt(30), coursesAt(31)]).toEqual([1, 2]);
    const set = (all: Course[], land: string, day: string, level: number) => (setCourse(all, land, COURSE_PRICE, {}, `${day}T12:00:00Z`, day, level) as { courses: Course[] }).courses;
    const lands = (all: Course[]) => activeCourses(all).map(c => c.land);
    const two = set(set([], 'thai', '2027-01-01', 31), 'peruvian', '2027-01-02', 31);
    expect(lands(two)).toEqual(['peruvian', 'thai']);
    expect(wouldWait(two, 31).map(c => c.land)).toEqual(['thai']);
    expect(lands(set(two, 'greek', '2027-01-03', 31))).toEqual(['greek', 'peruvian']);
    expect(lands(set(set([], 'thai', '2027-01-01', 30), 'peruvian', '2027-01-02', 30))).toEqual(['peruvian']);
  });
  it('swaps once a month, and twice from 25, also after a swap saved the old way', () => {
    expect([swapsAt(24), swapsAt(25)]).toEqual([1, 2]);
    const swap = (sets: QuestSet[], slot: string, level: number) => swapped(sets, me, 'a', '2027-01', slot, AT, level);
    const one = swap(withPicks([], me, 'a', DAY, 25), 'small', 25)!;
    expect(swap(one, 'big', 24)).toBeNull();
    const two = swap(one, 'big', 25)!;
    expect(swapsUsed(two.find(s => s.kind === 'month')!)).toBe(2);
    expect(swap(two, 'medium', 25)).toBeNull();
    expect(swap(one.map(s => ({ ...s, swapped: true as const })), 'big', 25)).not.toBeNull();
  });
  it('keeps photos and the cuisine pantry for their levels', () => {
    expect([isOpen('photos', 2), isOpen('photos', 3), isOpen('pantry', 7), isOpen('pantry', 8)]).toEqual([false, true, false, true]);
  });
});
