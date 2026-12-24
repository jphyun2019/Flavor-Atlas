// A month (or a year) of cooks as the recap pictures show it. The server sends the cooks (api/_lib/recap.ts); everything
// here is worked out from them each time and nothing is stored. Points are never counted here: new stars come from the
// rules, by the cook that brought them. Spec: docs/superpowers/specs/2026-12-23-sharing-design.md, section 4.
import type { PostDish } from './publicPost.js';

/** The plate in a photo: centre and half size of an ellipse, as parts of the picture. */
export type Plate = [cx: number, cy: number, rx: number, ry: number];
export interface RecapCook { id: string; dish: string; /** The day it was cooked where they were, YYYY-MM-DD. */ day: string; private: boolean; /** A link that ends within the hour. */ photo: string | null; plate: Plate | null; likes: number }
/** What a cook brought: a land's first dish, or a star. */
export interface Mark { cook: string; land: string; /** Null for the first dish. */ stars: number | null }
/** Another public chef, by likes and dishes cooked after each other. */
export interface Pal { name: string; username: string; avatar: PostDish | null; likes: number; after: number }
export interface RecapData { period: string; /** In the order they were cooked. */ cooks: RecapCook[]; dishes: Record<string, PostDish>; marks: Mark[]; /** Stars of each land when the period ended. */ stars: Record<string, number>; pals: Pal[] }

/** Fewer dated cooks than this make no recap. */
export const RECAP_MIN = 3;
/** The first year that gets a review, which opens on this day of it. */
const FIRST_YEAR = 2027, YEAR_OPENS = '12-27';
export const isYear = (period: string): boolean => period.length === 4;
export const isPeriod = (p: string): boolean => /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(p);
/** Whether a period can be looked at on this day: a month once it is over, a year from December 27. */
export const isOpen = (period: string, today: string): boolean => (isYear(period) ? Number(period) >= FIRST_YEAR && today >= `${period}-${YEAR_OPENS}` : period < today.slice(0, 7));
/** The months and years with enough dated cooks, newest first; a year comes before its months. */
export function periodsOf(days: string[]): { period: string; cooks: number }[] {
  const n = new Map<string, number>();
  for (const d of days) for (const p of [d.slice(0, 7), d.slice(0, 4)]) n.set(p, (n.get(p) ?? 0) + 1);
  return [...n].filter(([, k]) => k >= RECAP_MIN).map(([period, cooks]) => ({ period, cooks }))
    .sort((a, b) => (b.period.slice(0, 4).localeCompare(a.period.slice(0, 4)) || a.period.length - b.period.length || b.period.localeCompare(a.period)));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (n: number): string => MONTHS[n - 1];
/** "December", or "2027". */
export const nameOf = (period: string): string => (isYear(period) ? period : monthName(Number(period.slice(5))));
/** "December 2026", or "2027". */
export const fullNameOf = (period: string): string => (isYear(period) ? period : `${nameOf(period)} ${period.slice(0, 4)}`);
export const shortDate = (day: string): string => `${monthName(Number(day.slice(5, 7))).slice(0, 3)} ${Number(day.slice(8))}`;

export interface MonthGrid { /** Weekday of the 1st, 0 for Sunday. */ first: number; days: number; /** Days of the month before. */ prev: number; weeks: number }
export function gridOf(month: string): MonthGrid {
  const [y, m] = month.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first, days, prev: new Date(Date.UTC(y, m - 1, 0)).getUTCDate(), weeks: Math.ceil((first + days) / 7) };
}

export interface LandCount { id: string; cooks: number; /** Most cooked first. */ dishes: { id: string; cooks: number }[] }
export interface Facts {
  cooks: RecapCook[];
  /** In the order they were first cooked in the period. */
  lands: LandCount[];
  topLand: string; topDish: string;
  /** Ingredients and the number of cooks each was in, most first. */
  pantry: { id: string; cooks: number }[];
  dishes: number; newStars: number;
  /** Photos and dishes to show large, best first; one entry per cook. */
  picks: RecapCook[];
}
const tally = <T>(list: T[]): Map<T, number> => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>());

/** The facts of a period, with or without private cooks; null when nothing is left to show. */
export function factsOf(d: RecapData, withPrivate: boolean): Facts | null {
  const cooks = d.cooks.filter(c => d.dishes[c.dish] && (withPrivate || !c.private));
  if (!cooks.length) return null;
  const lands = new Map<string, Map<string, number>>();
  for (const c of cooks) {
    const land = d.dishes[c.dish].land, of = lands.get(land) ?? new Map<string, number>();
    lands.set(land, of.set(c.dish, (of.get(c.dish) ?? 0) + 1));
  }
  const list = [...lands].map(([id, of]): LandCount => ({ id, cooks: [...of.values()].reduce((a, b) => a + b, 0), dishes: [...of].map(([x, n]) => ({ id: x, cooks: n })).sort((a, b) => b.cooks - a.cooks) }));
  const most = Math.max(...list.map(l => l.cooks)), used = tally(cooks.flatMap(c => [...new Set(d.dishes[c.dish].flavors)])), mine = new Set(cooks.map(c => c.id));
  return {
    cooks, lands: list, topLand: list.find(l => l.cooks === most)!.id, topDish: topDish(cooks), dishes: new Set(cooks.map(c => c.dish)).size,
    pantry: [...used].map(([id, n]) => ({ id, cooks: n })).sort((a, b) => b.cooks - a.cooks || a.id.localeCompare(b.id)),
    newStars: d.marks.filter(m => m.stars !== null && mine.has(m.cook)).length, picks: picksOf(cooks, id => d.dishes[id].land),
  };
}
/** The most cooked dish; ties go to likes, then to one with a photo, then to the newest. */
function topDish(cooks: RecapCook[]): string {
  const by = new Map<string, { n: number; likes: number; photo: number; day: string }>();
  for (const c of cooks) { const b = by.get(c.dish) ?? { n: 0, likes: 0, photo: 0, day: '' }; by.set(c.dish, { n: b.n + 1, likes: b.likes + c.likes, photo: c.photo ? 1 : b.photo, day: c.day > b.day ? c.day : b.day }); }
  return [...by].sort(([, a], [, b]) => b.n - a.n || b.likes - a.likes || b.photo - a.photo || b.day.localeCompare(a.day))[0][0];
}
/** Cooks in the order they earn a place: photos first, then a dish not shown yet, likes, a land not shown yet, the newest. */
function picksOf(cooks: RecapCook[], land: (dish: string) => string): RecapCook[] {
  const left = [...cooks], out: RecapCook[] = [], dishes = new Set<string>(), lands = new Set<string>();
  const rank = (c: RecapCook) => [c.photo ? 1 : 0, dishes.has(c.dish) ? 0 : 1, c.likes, lands.has(land(c.dish)) ? 0 : 1];
  while (left.length) {
    let at = 0;
    for (let i = 1; i < left.length; i++) {
      const a = rank(left[i]), b = rank(left[at]), k = a.findIndex((v, j) => v !== b[j]);
      if (k < 0 ? left[i].day >= left[at].day : a[k] > b[k]) at = i;
    }
    const [c] = left.splice(at, 1);
    out.push(c);
    dishes.add(c.dish);
    lands.add(land(c.dish));
  }
  return out;
}
/** The best cook of these to show: with a photo, most liked, newest. */
export const bestOf = (cooks: RecapCook[]): RecapCook => [...cooks].sort((a, b) => Number(!!b.photo) - Number(!!a.photo) || b.likes - a.likes || b.day.localeCompare(a.day))[0];

export interface Moment { cook: RecapCook; /** What it was, in the words of a caption. */ what: 'first' | 'land' | 'busy' | 'star' | 'liked'; land?: string; stars?: number; count?: number }
/** Five moments of a year, by date: its first cook, the first new land, the busiest day, the highest star and the most liked cook. */
export function momentsOf(d: RecapData, f: Facts): Moment[] {
  const by = new Map(f.cooks.map(c => [c.id, c])), out: Moment[] = [], used = new Set<string>();
  const add = (m: Moment | null) => { if (m && !used.has(m.cook.id)) { used.add(m.cook.id); out.push(m); } };
  const stars = d.marks.filter(m => m.stars !== null && by.has(m.cook)), high = Math.max(0, ...stars.map(m => m.stars!)), star = stars.find(m => m.stars === high), land = d.marks.find(m => m.stars === null && by.has(m.cook));
  const days = tally(f.cooks.map(c => c.day)), most = Math.max(...days.values()), day = [...days].find(([, n]) => n === most)![0], liked = [...f.cooks].sort((a, b) => b.likes - a.likes)[0];
  add({ cook: f.cooks[0], what: 'first' });
  if (star) add({ cook: by.get(star.cook)!, what: 'star', land: star.land, stars: star.stars! });
  if (land) add({ cook: by.get(land.cook)!, what: 'land', land: land.land });
  if (most > 1) add({ cook: bestOf(f.cooks.filter(c => c.day === day && !used.has(c.id)).concat(f.cooks.filter(c => c.day === day)).slice(0, most)), what: 'busy', count: most });
  if (liked.likes) add({ cook: liked, what: 'liked', count: liked.likes });
  return out.sort((a, b) => a.cook.day.localeCompare(b.cook.day));
}
