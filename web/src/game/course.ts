// Set course: coins commit the player to a land they have barely cooked from, and their next cooks
// there pay extra. Pure, like rules.ts, which replays the log through `courseRun` and pays the award keys
// `course:<land>:<n>` for each cook and `coursedone:<land>` for the last. A course is saved with the
// player's progress; how far it is, is always worked out again.
// Spec: docs/superpowers/specs/2026-12-22-set-course-and-bounties-design.md
import { coursesAt, isOpen } from './levels.js';
import { COURSE_COOKS, COURSE_MAX_STARS, COURSE_PRICE, STAPLE_COOKS } from './tables.js';
import type { Dish } from './types.js';

/** A stretch of time in which a course was the one being sailed. */
export interface Leg {
  /** When it was set, and the player's own calendar day then: cooks dated before that day do not count. */
  from: string; day: string;
  /** When the player turned to another land; missing while it is the current one. */
  to?: string;
}
export interface Course {
  /** The cuisine. Each land has one course ever. */
  land: string;
  legs: Leg[];
  /** Cooks that counted, up to COURSE_COOKS. */
  n: number;
}
type Lands = Record<string, { stars: number }>;

export const isDone = (c: Course): boolean => c.n >= COURSE_COOKS;
const legNow = (c: Course): Leg | undefined => c.legs.find(l => !l.to);
/** The courses being sailed now, the one set last first. */
export const activeCourses = (all: Course[]): Course[] => all.filter(c => !isDone(c) && legNow(c)).sort((a, b) => Date.parse(legNow(b)!.from) - Date.parse(legNow(a)!.from));
/** The courses that would have to wait if one more were set. */
export const wouldWait = (all: Course[], level: number): Course[] => activeCourses(all).slice(coursesAt(level) - 1);
export const courseOf = (all: Course[], land: string): Course | undefined => all.find(c => c.land === land);
export const paidForCourses = (all: Course[]): number => all.length * COURSE_PRICE;

/** Whether a course can be set for this land: a new one costs the price, going back to an unfinished one is free. */
export function offer(all: Course[], land: string, lands: Lands): 'new' | 'back' | 'now' | 'done' | 'stars' {
  const c = courseOf(all, land);
  if (c) return isDone(c) ? 'done' : activeCourses(all).includes(c) ? 'now' : 'back';
  return (lands[land]?.stars ?? 0) > COURSE_MAX_STARS ? 'stars' : 'new';
}

/** Turn to a land. A course there is no room for any more keeps its progress and waits. Going back to a paid one needs no level. */
export function setCourse(all: Course[], land: string, coins: number, lands: Lands, now: string, day: string, level: number): { courses: Course[] } | { no: 'coins' | 'now' | 'done' | 'stars' | 'level' } {
  const o = offer(all, land, lands);
  if (o !== 'new' && o !== 'back') return { no: o };
  if (o === 'new' && !isOpen('course', level)) return { no: 'level' };
  if (o === 'new' && coins < COURSE_PRICE) return { no: 'coins' };
  const parked = new Set(wouldWait(all, level));
  const rest = all.map(c => (parked.has(c) || isDone(c) ? { ...c, legs: c.legs.map(l => (l.to ? l : { ...l, to: now })) } : c)), leg: Leg = { from: now, day };
  return { courses: o === 'back' ? rest.map(c => (c.land === land ? { ...c, legs: [...c.legs, leg] } : c)) : [...rest, { land, legs: [leg], n: 0 }] };
}

/** Follows every course through the replay. A cook counts when it is one of the first three of a dish of
 *  that land, dated on or after the day the course was set, and logged while it was the current one. */
export function courseRun(all: Course[], earn: (key: string) => void): { cook: (c: { dish: Dish; day: string; loggedAt: string; nth: number }) => void; result: () => Course[] } {
  const runs = all.map(c => ({ c, n: 0 }));
  return {
    cook({ dish, day, loggedAt, nth }) {
      if (nth > STAPLE_COOKS) return;
      const t = Date.parse(loggedAt);
      for (const r of runs) {
        if (r.n >= COURSE_COOKS || !dish.cuisines.includes(r.c.land)) continue;
        if (!r.c.legs.some(l => day >= l.day && t >= Date.parse(l.from) && !(l.to && t >= Date.parse(l.to)))) continue;
        earn(`course:${r.c.land}:${++r.n}`);
        if (r.n === COURSE_COOKS) earn(`coursedone:${r.c.land}`);
      }
    },
    result: () => runs.map(({ c, n }) => ({ ...c, n })),
  };
}

/** Cooks already paid stay counted even if they are deleted, like the XP they gave. */
export function keepSailed(all: Course[], awards: string[]): Course[] {
  const paid = new Map<string, number>();
  for (const k of awards) { const [kind, land, n] = k.split(':'); if (kind === 'course') paid.set(land, Math.max(paid.get(land) ?? 0, Number(n))); }
  return all.map(c => ({ ...c, n: Math.max(c.n, paid.get(c.land) ?? 0) }));
}
