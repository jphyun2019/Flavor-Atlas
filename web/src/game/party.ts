// What a cook changed, as a list of things to celebrate. It only compares two saved snapshots the
// server wrote; it never works out points itself. Pure, so the order and the numbers are tested.
import { COURSE_COOKS, INGREDIENT_LEVEL_STEP, STAR_POINTS, levelFor } from './tables.js';
import { awardCoin, awardXp, nextStar, type CuisineState, type GameState, type IngredientState } from './rules.js';
import { questKey, type Goal, type QuestSet } from './quests.js';
import { isDone, type Course } from './course.js';
import { reachedBetween, type MapReward } from './mapstars.js';
import type { Size } from './types.js';

/** A saved progress snapshot, as the server returns it. */
export type Snapshot = Pick<GameState, 'xp' | 'cuisines' | 'ingredients' | 'dishes'> & { awards?: string[]; quests?: QuestSet[]; courses?: Course[] };

/** One reason this cook paid XP or coins, from the award keys the server added to the save. `n` is the cook,
 *  star or level number. `other` stands for the whole amount when the keys do not explain it. */
export interface Award { key: string; kind: 'cook' | 'staple' | 'cuisine' | 'star' | 'inglevel' | 'course' | 'coursedone' | 'other'; id: string; n: number; xp: number; coin: number }

/** One stretch of the XP bar, inside a single level (percent of the bar). */
export interface BarRun { level: number; from: number; to: number; xpFrom: number; xpTo: number; next: number | null }
/** One stretch of a small progress bar, inside a single star or ingredient level. `goal` is null
 *  when there is nothing left to reach. */
export interface MeterRun { from: number; to: number; at: number; goal: number | null }
/** Progress a cook made on a region or an ingredient, whether or not it reached a star or level. */
export type Gain =
  | { kind: 'cuisine'; id: string; stars: number; was: number; fresh: boolean; staplesLeft: number; add: number; runs: MeterRun[] }
  | { kind: 'ingredient'; id: string; level: number; was: number; add: number; runs: MeterRun[] }
  | { kind: 'quest'; id: string; set: QuestSet['kind']; goal: Goal; done: boolean; add: number; runs: MeterRun[] }
  | { kind: 'course'; id: string; done: boolean; add: number; runs: MeterRun[] };
export interface Party {
  xp: number;
  coins: number;
  runs: BarRun[];
  levelUp: { level: number; rank: string; newRank: boolean } | null;
  /** Where the XP came from, in the order to show it; the amounts add up to `xp`. */
  awards: Award[];
  /** Rewarded cooks of this dish after this one, up to 3, and whether this one made it a staple. */
  cooks: number;
  firstCook: boolean;
  staple: boolean;
  /** The first dish from this cuisine: its land gets its colour. */
  newCuisine: string | null;
  /** The dish's region first, then other regions it counts for, then the course, quests and weekly tasks (finished ones first), then ingredients (level-ups first). */
  gains: Gain[];
  /** What the star total just gave the whole map. */
  map: MapReward[];
  /** False when the cook was saved past the daily cap, or waits for approval. */
  paid: boolean;
}

const pct = (n: number, goal: number): number => Math.min(100, (n / goal) * 100);

/** Region points are never reset, so each star's bar runs from 0 to the points that star needs. */
function starRuns(size: Size, was: CuisineState | undefined, now: CuisineState): MeterRun[] {
  const runs: MeterRun[] = [], p0 = was?.points ?? 0;
  for (let k = was?.stars ?? 0; k <= now.stars; k++) {
    const goal = STAR_POINTS[size][k] ?? null;
    runs.push(goal === null ? { from: 100, to: 100, at: now.points, goal } : { from: pct(p0, goal), to: k < now.stars ? 100 : pct(now.points, goal), at: k < now.stars ? goal : now.points, goal });
  }
  return runs;
}
/** An ingredient's bar starts empty at every level. */
function levelRuns(was: IngredientState | undefined, now: IngredientState): MeterRun[] {
  const runs: MeterRun[] = [], l0 = was?.level ?? 0;
  for (let l = l0; l <= now.level; l++) {
    const goal = l === now.level ? now.next : INGREDIENT_LEVEL_STEP * (l + 2), at = l === now.level ? now.into : goal;
    runs.push({ from: l === l0 ? pct(was?.into ?? 0, goal) : 0, to: pct(at, goal), at, goal });
  }
  return runs;
}

const KINDS: Award['kind'][] = ['cook', 'course', 'staple', 'cuisine', 'star', 'coursedone', 'inglevel', 'other'];
/** The award keys the server added, with what each paid; `order` lists ids as the gains show them. */
function awardsOf(before: Snapshot | null, after: Snapshot, xp: number, order: string[]): Award[] {
  const had = new Set(before?.awards ?? []);
  const list = (after.awards ?? []).filter(k => !had.has(k)).map((key): Award => {
    const [kind, id, n] = key.split(':');
    return { key, kind: kind as Award['kind'], id, n: Number(n ?? 1) || 1, xp: awardXp(key), coin: awardCoin(key) };
  }).filter(a => a.xp > 0 || a.coin > 0);
  if (list.reduce((t, a) => t + a.xp, 0) !== xp) return xp > 0 ? [{ key: 'other', kind: 'other', id: '', n: 1, xp, coin: 0 }] : [];
  return list.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || order.indexOf(a.id) - order.indexOf(b.id) || a.n - b.n);
}

/** The course this cook moved. */
function courseGains(before: Snapshot | null, after: Snapshot): Gain[] {
  return (after.courses ?? []).flatMap((c): Gain[] => {
    const n0 = before?.courses?.find(x => x.land === c.land)?.n ?? 0;
    return c.n > n0 ? [{ kind: 'course', id: c.land, done: isDone(c), add: c.n - n0, runs: [{ from: pct(n0, COURSE_COOKS), to: pct(c.n, COURSE_COOKS), at: c.n, goal: COURSE_COOKS }] }] : [];
  });
}

/** Quests and tasks this cook moved. */
function questGains(before: Snapshot | null, after: Snapshot): Gain[] {
  const was = new Map((before?.quests ?? []).flatMap(s => s.quests.map(q => [questKey(s, q.slot), q] as const)));
  return (after.quests ?? []).flatMap(s => s.quests.flatMap((q): Gain[] => {
    const id = questKey(s, q.slot), old = was.get(id), n0 = old?.n ?? 0, goal = q.goal.of;
    if (!(q.n > n0 || (q.done && !old?.done))) return [];
    return [{ kind: 'quest', id, set: s.kind, goal: q.goal, done: q.done, add: q.n - n0, runs: [{ from: pct(n0, goal), to: pct(q.n, goal), at: q.n, goal }] }];
  })).sort((a, b) => a.kind === 'quest' && b.kind === 'quest' ? Number(b.done) - Number(a.done) || Number(b.set !== 'week') - Number(a.set !== 'week') : 0);
}

/** `home` is the dish's own cuisine: a rewarded cook always shows it, even when its points stood still. */
export function partyOf(dish: string, before: Snapshot | null, after: Snapshot, sizes: Record<string, Size>, home?: string): Party {
  const x0 = before?.xp ?? 0, xp = Math.max(0, after.xp - x0), a = levelFor(x0), z = levelFor(after.xp);
  const runs: BarRun[] = [];
  if (xp > 0) {
    let at = x0;
    for (let level = a.level; level <= z.level; level++) {
      const l = levelFor(at), end = level === z.level ? after.xp : at + (l.next! - l.into), span = l.next ?? 1;
      const into = l.into + (end - at);
      runs.push({ level, from: l.next === null ? 100 : (l.into / span) * 100, to: l.next === null ? 100 : (into / span) * 100, xpFrom: l.into, xpTo: into, next: l.next });
      at = end;
    }
  }
  const d0 = before?.dishes[dish], d1 = after.dishes[dish];
  const paid = (d1?.rewarded ?? 0) > (d0?.rewarded ?? 0);
  const regions: Gain[] = [], ings: Extract<Gain, { kind: 'ingredient' }>[] = [];
  let newCuisine: string | null = null;
  for (const [id, c] of Object.entries(after.cuisines)) {
    const was = before?.cuisines[id], size = sizes[id], fresh = c.dishes > 0 && !(was && was.dishes > 0);
    if (fresh) newCuisine = id;
    if (!size || !(c.points > (was?.points ?? 0) || c.stars > (was?.stars ?? 0) || (paid && id === home))) continue;
    regions.push({ kind: 'cuisine', id, stars: c.stars, was: was?.stars ?? 0, fresh, staplesLeft: nextStar(size, c)?.staples ?? 0, add: c.points - (was?.points ?? 0), runs: starRuns(size, was, c) });
  }
  regions.sort((p, q) => Number(q.id === home) - Number(p.id === home));
  for (const [id, g] of Object.entries(after.ingredients)) {
    const was = before?.ingredients[id];
    if (g.score > (was?.score ?? 0)) ings.push({ kind: 'ingredient', id, level: g.level, was: was?.level ?? 0, add: g.score - (was?.score ?? 0), runs: levelRuns(was, g) });
  }
  const up = (g: { level: number; was: number }) => Number(g.level > g.was);
  ings.sort((p, q) => up(q) - up(p) || q.level - p.level);
  const gains: Gain[] = [...regions, ...courseGains(before, after), ...questGains(before, after), ...ings], awards = awardsOf(before, after, xp, gains.map(g => g.id));
  return {
    xp, coins: awards.reduce((t, a) => t + a.coin, 0), runs, awards, levelUp: z.level > a.level ? { level: z.level, rank: z.rank, newRank: z.rank !== a.rank } : null,
    cooks: Math.min(3, d1?.rewarded ?? 0), firstCook: (d0?.cooks ?? 0) === 0, staple: Boolean(d1?.staple && !d0?.staple),
    newCuisine, gains, map: reachedBetween(before, after), paid,
  };
}
