import { describe, expect, it } from 'vitest';
import { activeCourses, isDone, keepSailed, offer, setCourse, type Course } from './course.js';
import { awardCoin, awardXp, derive } from './rules.js';
import { COURSE_PRICE } from './tables.js';
import type { Cook, Dish } from './types.js';

const dishes: Dish[] = [...Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, cuisines: ['peruvian'], flavors: [] })),
  { id: 'both', cuisines: ['thai', 'peruvian'], flavors: [] }, { id: 't', cuisines: ['thai'], flavors: [] }];
const size = { peruvian: 2, thai: 3 } as const;
const cook = (dishId: string, day = '2027-01-10', logged = `${day}T23:00:00Z`, more: Partial<Cook> = {}): Cook => ({ dishId, at: `${day}T12:00:00-05:00`, loggedAt: logged, imported: false, ...more });
const day = (i: number) => `2027-01-${10 + i}`;
const SET = '2027-01-10T18:00:00.000Z';
const course = (more: Partial<Course> = {}): Course[] => [{ land: 'peruvian', legs: [{ from: SET, day: '2027-01-10' }], n: 0, ...more }];
const run = (cooks: Cook[], c = course()) => derive(dishes, cooks, { size }, [], c);
const keys = (cooks: Cook[], c = course()) => run(cooks, c).awards.filter(k => k.startsWith('course'));

describe('sailing a course', () => {
  it('pays XP and no coins for 8 cooks and the end, then stops', () => {
    const s = run(Array.from({ length: 9 }, (_, i) => cook(`p${i}`, day(i))));
    const got = s.awards.filter(k => k.startsWith('course'));
    expect(got).toEqual([...Array.from({ length: 8 }, (_, i) => `course:peruvian:${i + 1}`), 'coursedone:peruvian'].sort((a, b) => got.indexOf(a) - got.indexOf(b)));
    expect(got).toHaveLength(9);
    expect(got.reduce((t, k) => t + awardXp(k), 0)).toBe(390);
    expect(got.reduce((t, k) => t + awardCoin(k), 0)).toBe(0);
    expect(isDone(s.courses[0])).toBe(true);
  });
  it('counts the first three cooks of a dish, and dishes shared with another land', () => {
    expect(keys([0, 1, 2, 3, 4].map(i => cook('p0', day(i))))).toHaveLength(3);
    expect(keys([cook('both')])).toEqual(['course:peruvian:1']);
    expect(keys([cook('t')])).toEqual([]);
  });
  it('leaves out imports, earlier days, earlier logs, a sixth cook in a day and dishes that wait', () => {
    expect(keys([{ dishId: 'p0', at: null, loggedAt: '2027-01-11T00:00:00Z', imported: true }])).toEqual([]);
    expect(keys([cook('p0', '2027-01-09', '2027-01-11T00:00:00Z')])).toEqual([]);
    expect(keys([cook('p0', '2027-01-10', '2027-01-10T17:59:00Z')])).toEqual([]);
    expect(keys(Array.from({ length: 6 }, (_, i) => cook(`p${i}`)))).toHaveLength(5);
    expect(keys([cook('p0', day(0), undefined, { pays: false })])).toEqual([]);
  });
  it('reads database times written with an offset', () => {
    expect(keys([cook('p0', '2027-01-10', '2027-01-10T18:00:00.5+00:00')])).toHaveLength(1);
  });
  it('counts only while it is the current course', () => {
    const c = course({ legs: [{ from: SET, day: '2027-01-10', to: '2027-01-12T00:00:00Z' }, { from: '2027-01-14T00:00:00Z', day: '2027-01-14' }] });
    expect(keys([cook('p0', day(1)), cook('p1', day(3)), cook('p2', day(5))], c)).toEqual(['course:peruvian:1', 'course:peruvian:2']);
  });
  it('keeps cooks already paid', () => {
    expect(keepSailed(course(), ['course:peruvian:3', 'course:peruvian:2', 'cook:p0:1'])[0].n).toBe(3);
  });
});

describe('setting a course', () => {
  const lands = { peruvian: { stars: 0 }, thai: { stars: 1 }, korean: { stars: 2 } };
  const set = (all: Course[], land: string, coins = COURSE_PRICE) => setCourse(all, land, coins, lands, '2027-01-20T00:00:00Z', '2027-01-19', 11);
  it('needs the coins and a land with 0 or 1 star', () => {
    expect(set([], 'thai')).toEqual({ courses: [{ land: 'thai', legs: [{ from: '2027-01-20T00:00:00Z', day: '2027-01-19' }], n: 0 }] });
    expect(set([], 'mexican')).toHaveProperty('courses');
    expect(set([], 'thai', COURSE_PRICE - 1)).toEqual({ no: 'coins' });
    expect(set([], 'korean')).toEqual({ no: 'stars' });
  });
  it('turns away and back, free, whatever its stars are by then', () => {
    const away = set(course({ n: 3 }), 'thai') as { courses: Course[] };
    expect(activeCourses(away.courses)[0].land).toBe('thai');
    expect(offer(away.courses, 'peruvian', { peruvian: { stars: 2 } })).toBe('back');
    const back = set(away.courses, 'peruvian', 0) as { courses: Course[] };
    expect(activeCourses(back.courses)[0]).toMatchObject({ land: 'peruvian', n: 3 });
    expect(back.courses).toHaveLength(2);
  });
  it('is once per land, and not twice at a time', () => {
    expect(set(course(), 'peruvian')).toEqual({ no: 'now' });
    expect(set(course({ n: 8 }), 'peruvian')).toEqual({ no: 'done' });
    expect(set(course({ n: 8 }), 'thai')).toHaveProperty('courses');
  });
});
