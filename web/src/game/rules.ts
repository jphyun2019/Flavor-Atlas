// The rules module: derives every score from the cook log. Pure: no DOM, no clock, no UI imports,
// so the same code can run on a server later. Spec: docs/superpowers/specs/2026-12-15-rules-module-design.md
import {
  BACKDATE_DAYS, COOK_XP, DAILY_CAP, ingredientLevel, ingredientLevelXp, NEW_CUISINE_XP, REGION_POINTS, REGION_STAR_XP,
  REPEAT_XP, STAPLE_BONUS_XP, STAPLE_COOKS, STAR_POINTS, STAR_STAPLES,
  LEVEL_COST, levelFor, type Level, ingredientLevelCoin, NEW_DISH_COIN, QUEST_PAY, REGION_STAR_COIN, TASK_COIN, WEEK_BONUS_COIN,
  BOUNTY_COIN, LIKE_COIN, LIKES_PAID, COURSE_COOKS, COURSE_DONE_XP, COURSE_XP,
} from './tables.js';
import { courseRun, type Course } from './course.js';
import { questRun, type QuestSet } from './quests.js';
import type { Cook, Dish, RulesData, Size } from './types.js';

export interface DishState {
  /** Every cook logged, rewarded or not. */
  cooks: number;
  /** Cooks that passed the guards; only these count toward anything. */
  rewarded: number;
  staple: boolean;
  /** Time of the first rewarded cook (null if none, or if it was imported). */
  first: string | null;
}

export interface CuisineState {
  points: number;
  staples: number;
  /** Distinct dishes with at least one rewarded cook. */
  dishes: number;
  stars: number;
}

export interface IngredientState {
  score: number;
  /** Open-ended level, the same scale for every ingredient. */
  level: number;
  /** Score into the current level, and the score the next level costs. */
  into: number;
  next: number;
}

export type GameEvent =
  | { kind: 'new_dish' | 'staple'; dishId: string; cook: number }
  | { kind: 'new_cuisine'; cuisine: string; cook: number }
  | { kind: 'region_star'; cuisine: string; stars: number; cook: number }
  | { kind: 'ingredient_level'; ingredient: string; level: number; cook: number }
  | { kind: 'level_up'; level: number; rank: string; cook: number };

export interface GameState {
  xp: number;
  level: Level;
  dishes: Record<string, DishState>;
  cuisines: Record<string, CuisineState>;
  ingredients: Record<string, IngredientState>;
  /** In replay order; `cook` is the index into the replay order of the log. */
  events: GameEvent[];
  /**
   * Keys of every award this log earns, each paid once per player ever: `cook:<dish>:<n>`,
   * `staple:<dish>`, `cuisine:<cuisine>`, `star:<cuisine>:<k>`, `inglevel:<ingredient>:<k>`,
   * `quest:<month>:<size>`, `task:<week>:<n>`, `week:<week>` (all three tasks),
   * `course:<cuisine>:<n>`, `coursedone:<cuisine>`, `bounty:<month>`.
   * The server keeps keys already paid when a later log no longer earns them (see keptXp).
   */
  awards: string[];
  /** The quests passed in, with their progress. */
  quests: QuestSet[];
  /** The courses passed in, with their progress. */
  courses: Course[];
}

/** XP an award key is worth at today's table values; 0 for an unknown key. */
export function awardXp(key: string): number {
  const [kind, a, b] = key.split(':');
  const n = Number(b);
  switch (kind) {
    case 'cook': return Number.isInteger(n) && n >= 1 ? (n <= STAPLE_COOKS ? COOK_XP[n - 1] : REPEAT_XP) : 0;
    case 'staple': return a ? STAPLE_BONUS_XP : 0;
    case 'cuisine': return a ? NEW_CUISINE_XP : 0;
    case 'star': return Number.isInteger(n) && n >= 1 && n <= 5 ? REGION_STAR_XP * n : 0;
    case 'inglevel': return Number.isInteger(n) && n >= 1 ? ingredientLevelXp(n) : 0;
    case 'quest': return QUEST_PAY[b as keyof typeof QUEST_PAY]?.xp ?? 0;
    case 'course': return Number.isInteger(n) && n >= 1 && n <= COURSE_COOKS ? COURSE_XP : 0;
    case 'coursedone': return a ? COURSE_DONE_XP : 0;
    default: return 0;
  }
}

/** Coins an award key is worth at today's table values. */
export function awardCoin(key: string): number {
  const [kind, a, b] = key.split(':');
  const n = Number(b);
  switch (kind) {
    case 'cook': return n === 1 ? NEW_DISH_COIN : 0;
    case 'star': return Number.isInteger(n) && n >= 1 && n <= 5 ? REGION_STAR_COIN * n : 0;
    case 'inglevel': return Number.isInteger(n) && n >= 1 ? ingredientLevelCoin(n) : 0;
    case 'quest': return QUEST_PAY[b as keyof typeof QUEST_PAY]?.coin ?? 0;
    case 'task': return a ? TASK_COIN : 0;
    case 'week': return a ? WEEK_BONUS_COIN : 0;
    case 'bounty': return a ? BOUNTY_COIN : 0;
    case 'like': return Number.isInteger(n) && n >= 1 && n <= LIKES_PAID ? LIKE_COIN : 0;
    default: return 0;
  }
}
/** Every coin ever earned. */
export const coinsOf = (awards: string[]): number => awards.reduce((t, k) => t + awardCoin(k), 0);

/** Earned XP is never taken back: the union of keys already paid and keys the log earns now. */
export function keptXp(stored: string[], derived: string[]): { awards: string[]; xp: number } {
  const awards = [...new Set([...stored, ...derived])].sort();
  return { awards, xp: awards.reduce((t, k) => t + awardXp(k), 0) };
}

const HOUR = 3600_000;
/** A cook may be dated at most this far after it was logged (clock skew), never in the future. */
const FUTURE_SLACK_MINUTES = 10;
const DAY = 24 * HOUR;

/** Imported cooks first in input order, then dated cooks by time, ties by input order. */
export function replayOrder(cooks: Cook[]): Cook[] {
  const time = (c: Cook) => {
    if (c.at === null) return -Infinity;
    const t = Date.parse(c.at);
    return Number.isNaN(t) ? Infinity : t;
  };
  const idx = cooks.map((c, i) => ({ c, i, t: time(c) }));
  idx.sort((a, b) => (a.c.imported === b.c.imported ? a.t - b.t || a.i - b.i : a.c.imported ? -1 : 1));
  return idx.map(x => x.c);
}

/** Total XP at which level `l` starts. */
function levelXp(l: number): number {
  return LEVEL_COST.slice(0, l - 1).reduce((a, b) => a + b, 0);
}

function starsFor(size: Size, points: number, staples: number): number {
  let stars = 0;
  while (stars < 5 && points >= STAR_POINTS[size][stars] && staples >= STAR_STAPLES[size][stars]) stars++;
  return stars;
}

/** `quests` and `courses`: the player's saved ones, whose progress is worked out along the way. */
export function derive(dishes: Dish[], cooks: Cook[], data: RulesData, quests: QuestSet[] = [], courses: Course[] = []): GameState {
  const dishById = new Map(dishes.map(d => [d.id, d]));
  const state: GameState = { xp: 0, level: levelFor(0), dishes: {}, cuisines: {}, ingredients: {}, events: [], awards: [], quests: [], courses: [] };
  const earn = (key: string) => { state.awards.push(key); state.xp += awardXp(key); };
  for (const d of dishes) state.dishes[d.id] = { cooks: 0, rewarded: 0, staple: false, first: null };
  for (const id of Object.keys(data.size)) state.cuisines[id] = { points: 0, staples: 0, dishes: 0, stars: 0 };

  const run = questRun(quests, earn), sail = courseRun(courses, earn);

  const perDay = new Map<string, number>();
  const use = new Map<string, { cooks: number; dishes: Set<string>; cuisines: Set<string> }>();

  /** Takes a daily slot for a dated cook; false when the cook is invalid or its day is full. */
  const takeSlot = (c: Cook): boolean => {
    if (c.at === null || c.loggedAt === null) return false;
    const t = Date.parse(c.at);
    const logged = Date.parse(c.loggedAt);
    if (Number.isNaN(t) || Number.isNaN(logged)) return false;
    if (t - logged > FUTURE_SLACK_MINUTES * 60_000) return false;
    const day = c.at.slice(0, 10);
    if ((perDay.get(day) ?? 0) >= DAILY_CAP) return false;
    if (logged - t > BACKDATE_DAYS * DAY) return false;
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
    return true;
  };
  // Slots go first logged, first served, deleted cooks included: a slot once taken is never freed or
  // taken over, so deleting and relogging (even dated earlier that day) cannot earn a sixth award.
  const slotted = new Set<Cook>();
  const logTime = (c: Cook) => { const t = c.loggedAt === null ? NaN : Date.parse(c.loggedAt); return Number.isNaN(t) ? Infinity : t; };
  cooks.map((c, i) => ({ c, i, t: logTime(c) }))
    .filter(x => !x.c.imported && dishById.has(x.c.dishId) || x.c.deleted && !x.c.imported)
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .forEach(({ c }) => { if (takeSlot(c)) slotted.add(c); });

  replayOrder(cooks.filter(c => !c.deleted)).forEach((c, n) => {
    const d = dishById.get(c.dishId);
    if (!d) return;
    const ds = state.dishes[d.id];
    ds.cooks++;

    if (!c.imported && !slotted.has(c)) return;
    if (c.pays === false) return;

    ds.rewarded++;
    const nth = ds.rewarded;
    earn(`cook:${d.id}:${nth}`);
    if (nth === STAPLE_COOKS) earn(`staple:${d.id}`);
    if (nth === 1) {
      ds.first = c.at;
      state.events.push({ kind: 'new_dish', dishId: d.id, cook: n });
    }
    if (nth === STAPLE_COOKS) {
      ds.staple = true;
      state.events.push({ kind: 'staple', dishId: d.id, cook: n });
    }

    const charted: string[] = [];
    for (const cid of d.cuisines) {
      const cs = state.cuisines[cid];
      const size = data.size[cid];
      if (!cs || !size) continue;
      if (nth === 1 && cs.dishes++ === 0) {
        earn(`cuisine:${cid}`);
        charted.push(cid);
        state.events.push({ kind: 'new_cuisine', cuisine: cid, cook: n });
      }
      if (nth <= STAPLE_COOKS) cs.points += REGION_POINTS[nth - 1];
      if (nth === STAPLE_COOKS) cs.staples++;
      const stars = starsFor(size, cs.points, cs.staples);
      for (let k = cs.stars + 1; k <= stars; k++) {
        earn(`star:${cid}:${k}`);
        state.events.push({ kind: 'region_star', cuisine: cid, stars: k, cook: n });
      }
      cs.stars = stars;
    }

    for (const ing of new Set(d.flavors)) {
      let u = use.get(ing);
      if (!u) use.set(ing, (u = { cooks: 0, dishes: new Set(), cuisines: new Set() }));
      u.cooks++;
      u.dishes.add(d.id);
      for (const cid of d.cuisines) u.cuisines.add(cid);
      const score = u.cooks + 3 * u.dishes.size + 3 * u.cuisines.size;
      const lv = ingredientLevel(score);
      const before = state.ingredients[ing]?.level ?? 0;
      for (let k = before + 1; k <= lv.level; k++) {
        earn(`inglevel:${ing}:${k}`);
        state.events.push({ kind: 'ingredient_level', ingredient: ing, level: k, cook: n });
      }
      state.ingredients[ing] = { score, ...lv };
    }

    // undated cooks (imports) belong to no week, month or course
    if (c.at !== null && c.loggedAt !== null && !c.imported) {
      const day = c.at.slice(0, 10);
      run.cook({ dish: d, day, loggedAt: c.loggedAt, nth, charted, cuisines: state.cuisines, ingredients: state.ingredients });
      sail.cook({ dish: d, day, loggedAt: c.loggedAt, nth });
    }

    const level = levelFor(state.xp);
    for (let l = state.level.level + 1; l <= level.level; l++) {
      state.events.push({ kind: 'level_up', level: l, rank: levelFor(levelXp(l)).rank, cook: n });
    }
    state.level = level;
  });
  state.quests = run.result(state);
  state.courses = sail.result();

  return state;
}

/** What a cuisine still needs for its next star, or null at 5 stars. */
export function nextStar(size: Size, c: CuisineState): { star: number; points: number; staples: number } | null {
  if (c.stars >= 5) return null;
  return {
    star: c.stars + 1,
    points: Math.max(0, STAR_POINTS[size][c.stars] - c.points),
    staples: Math.max(0, STAR_STAPLES[size][c.stars] - c.staples),
  };
}
