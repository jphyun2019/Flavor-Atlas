// Progress snapshots: the server reruns the rules module over a player's cook log and saves the
// result. Players can read their snapshot but never write it.
import { awardXp, coinsOf, derive, keptXp, replayOrder, type GameState } from '../../src/game/rules.js';
import { addDays, claim, keepDone, needsPick, swapped, withPicks, type QuestRef, type QuestSet, type Standing } from '../../src/game/quests.js';
import { likeKey } from '../../src/game/likes.js';
import { needsBoard, paidForBounties, withBoard } from '../../src/game/bounty.js';
import { keepSailed, paidForCourses, type Course } from '../../src/game/course.js';
import { spentOn, type Owned } from '../../src/game/shop.js';
import { levelFor, RULES_VERSION } from '../../src/game/tables.js';
import type { Mark } from '../../src/game/recap.js';
import type { Snapshot } from '../../src/game/party.js';
import type { Cook, Dish } from '../../src/game/types.js';
import { parseOffset } from './validate.js';
import type { CookRow, ProgressRow, Store } from './store.js';

/** Tries at a save: of several at once one always lands, so this many can overlap. */
const SAVE_TRIES = 8;

const pad = (n: number) => String(n).padStart(2, '0');

/** A saved cook as the rules module reads it: `at` in the cook's own local time with its offset. */
export function toRulesCook(c: CookRow): Cook {
  if (c.imported || c.cookedAt === null || c.utcOffset === null) {
    return { dishId: c.dish, at: null, loggedAt: c.loggedAt, imported: c.imported };
  }
  const local = new Date(Date.parse(c.cookedAt) + c.utcOffset * 60_000);
  const sign = c.utcOffset < 0 ? '-' : '+';
  const off = Math.abs(c.utcOffset);
  const at = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T` +
    `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}${sign}${pad(Math.floor(off / 60))}:${pad(off % 60)}`;
  return { dishId: c.dish, at, loggedAt: c.loggedAt, imported: false };
}

/** Reads the player's whole log; the result scores it, with the cooks of `held` dishes paying nothing. */
async function scorer(store: Store, player: string): Promise<{ score: (quests: QuestSet[], courses: Course[], held?: string[]) => GameState; marks: () => Mark[]; standing: () => Standing }> {
  const [cooks, gone] = await Promise.all([store.cooks(player), store.deletedCooks(player)]);
  const ids = [...new Set(cooks.map(c => c.dish))];
  const [catalog, size] = await Promise.all([store.dishes(ids), store.cuisineSizes()]);
  const dishes: Dish[] = catalog.map(d => ({ id: d.id, cuisines: d.cuisines, flavors: d.ingredients, category: d.category, rarity: d.rarity }));
  // only cooks of live dishes pay; pending, rejected and hidden ones still take a daily slot
  const live = new Set(catalog.filter(d => d.status === 'live').map(d => d.id));
  // deleted cooks first: on a tie in log time they keep their slots
  const log = (held: string[]) => [
    ...gone.filter(c => c.cookedAt !== null).map(c => ({ ...toRulesCook(c), pays: false, deleted: true })),
    ...cooks.map(c => ({ ...toRulesCook(c), pays: live.has(c.dish) && !held.includes(c.dish) })),
  ];
  const score = (quests: QuestSet[], courses: Course[], held: string[] = []) => derive(dishes, log(held), { size }, quests, courses);
  const marks = (): Mark[] => {
    // events name a cook by its place in the replay
    const all = log([]), order = replayOrder(all.filter(c => !('deleted' in c))), ids = new Map<Cook, string>(all.slice(all.length - cooks.length).map((c, i) => [c, cooks[i].id]));
    return derive(dishes, all, { size }).events.flatMap((e): Mark[] => {
      const cook = ids.get(order[e.cook]);
      return cook && e.kind === 'new_cuisine' ? [{ cook, land: e.cuisine, stars: null }] : cook && e.kind === 'region_star' ? [{ cook, land: e.cuisine, stars: e.stars }] : [];
    });
  };
  return { score, marks, standing: () => ({ dishes: dishes.filter(d => live.has(d.id)), state: score([], []), size }) };
}

/** Every new land and star of the player's log, in order, with the cook that brought it. */
export const milestones = async (store: Store, player: string): Promise<Mark[]> => (await scorer(store, player)).marks();

/** The player's calendar day: the one they say it is when it can be right somewhere on Earth, else the UTC one. */
export function dayOf(said: string | null | undefined, now: string): string {
  const utc = now.slice(0, 10);
  return said && [addDays(utc, -1), utc, addDays(utc, 1)].includes(said) ? said : utc;
}

/** A week, a month or its bounty board has begun without its quests. */
const picksDue = (sets: QuestSet[], today: string, level: number): boolean => needsPick(sets, today, level) || needsBoard(sets, today, level);

/** What a request changes in the save besides the score. */
type Change = { swap?: { period: string; slot: string }; take?: QuestRef; shop?: (owned: Owned[], coins: number, lands: GameState['cuisines'], level: number) => Owned[] | null; course?: (courses: Course[], coins: number, lands: GameState['cuisines'], level: number) => Course[] | null; bounty?: (sets: QuestSet[], coins: number, level: number) => QuestSet[] | null; like?: true };
/** When a save is written: always after the one before it, since that time is how `saveProgress` knows them apart. */
const later = (was: string | undefined, now: string): string => (was && Date.parse(was) >= Date.parse(now) ? new Date(Date.parse(was) + 1).toISOString() : now);

/** Rerun the rules over the player's whole log and save the snapshot. With `today`, quests are picked for a
 *  week or month that has none yet; `swap` trades one of a month's quests and `take` claims the reward of a finished one; `shop`
 *  works out what the player owns from what they owned, their coins and their lands (null: nothing changes), and
 *  `course` and `bounty` the same for their courses and bounties. `like` pays for a first like of a postcard.
 *  When another request saved in between, everything is worked out again from that save, so these may run more than once. */
export async function recompute(store: Store, player: string, now: string, today?: string, change: Change = {}): Promise<ProgressRow> {
  for (let n = 0; n < SAVE_TRIES; n++) {
    const row = await rescore(store, player, now, today, change);
    if (row) return row;
  }
  throw new Error(`save of ${player} kept changing`);
}
/** One try of `recompute`; null when another request saved first. */
async function rescore(store: Store, player: string, now: string, today: string | undefined, change: Change): Promise<ProgressRow | null> {
  // the save first: a cook that lands after this read is either in the log below or makes this try start over
  const old = await store.progress(player), { score, standing } = await scorer(store, player);
  // quests are picked and swapped at the level the player had; one gained here counts from the next load
  const was = levelFor(old?.xp ?? 0).level;
  let sets = old?.quests ?? [];
  if (today && picksDue(sets, today, was)) { const p = standing(); sets = withBoard(needsPick(sets, today, was) ? withPicks(sets, p, player, today, was) : sets, p, player, today, was); }
  const { swap, take } = change;
  if (swap) sets = swapped(sets, standing(), player, swap.period, swap.slot, now, was) ?? sets;
  if (take) sets = claim(sets, take) ?? sets;
  const gs = score(sets, old?.courses ?? []);
  // XP is earned once per award key and kept, even if the cook behind it is later deleted
  const paid = old?.awards ?? [], liked = change.like ? likeKey(paid, now) : null;
  const kept = keptXp(liked ? [...paid, liked] : paid, gs.awards);
  const had = old?.shop ?? [], sailed = keepSailed(gs.courses, kept.awards), coins = coinsOf(kept.awards), done = keepDone(gs.quests, kept.awards);
  const level = levelFor(kept.xp).level, left = coins - spentOn(had) - paidForCourses(sailed) - paidForBounties(done);
  const shop = change.shop?.(had, left, gs.cuisines, level) ?? had, courses = change.course?.(sailed, left, gs.cuisines, level) ?? sailed, quests = change.bounty?.(done, left, level) ?? done;
  const row: ProgressRow = {
    player, xp: kept.xp, level, gold: coins - spentOn(shop) - paidForCourses(courses) - paidForBounties(quests),
    cuisines: gs.cuisines, ingredients: gs.ingredients, dishes: gs.dishes,
    quests, shop, courses, awards: kept.awards, rulesVersion: RULES_VERSION, updatedAt: later(old?.updatedAt, now),
  };
  return (await store.saveProgress(row, old?.updatedAt ?? null)) ? row : null;
}

/** The player's save, brought up to date first if the rules changed or a new week or month needs its quests. */
export async function ready(store: Store, player: string, now: string, today: string): Promise<ProgressRow> {
  const p = await store.progress(player);
  return !p || p.rulesVersion < RULES_VERSION || picksDue(p.quests, today, levelFor(p.xp).level) ? recompute(store, player, now, today) : p;
}

/** The save just before a cook at local time `at` (null: undated), with the quests of the day it is logged. */
export async function readyFor(store: Store, player: string, at: string | null, now: string): Promise<ProgressRow | null> {
  const offset = at === null ? null : parseOffset(at);
  return offset === null ? store.progress(player) : ready(store, player, now, new Date(Date.parse(now) + offset * 60_000).toISOString().slice(0, 10));
}

/**
 * What approving each of these dishes changed in the player's save, one after the other, so the last
 * one ends at `saved`; null for a dish that paid nothing. Worked out by rerunning the rules with the
 * dish still waiting, so no points are stored for it.
 */
export async function approvalRewards(store: Store, player: string, dishes: string[], saved: ProgressRow): Promise<({ before: Snapshot; after: Snapshot } | null)[]> {
  if (!dishes.length) return [];
  const { score } = await scorer(store, player);
  const out: ({ before: Snapshot; after: Snapshot } | null)[] = [];
  let gs = score(saved.quests, saved.courses), after: Snapshot = { xp: saved.xp, quests: saved.quests, courses: saved.courses, cuisines: saved.cuisines, ingredients: saved.ingredients, dishes: saved.dishes, awards: saved.awards };
  // backwards from today's save: each step puts one more dish back in the queue
  for (let i = dishes.length - 1; i >= 0; i--) {
    const was = score(saved.quests, saved.courses, dishes.slice(i)), unpaid = new Set(was.awards), paid = new Set(gs.awards.filter(k => !unpaid.has(k)));
    const awards = after.awards!.filter(k => !paid.has(k));
    const before: Snapshot = { xp: awards.reduce((t, k) => t + awardXp(k), 0), quests: keepDone(was.quests, awards), courses: keepSailed(was.courses, awards), cuisines: was.cuisines, ingredients: was.ingredients, dishes: was.dishes, awards };
    out.unshift((gs.dishes[dishes[i]]?.rewarded ?? 0) > (was.dishes[dishes[i]]?.rewarded ?? 0) ? { before, after } : null);
    gs = was; after = before;
  }
  return out;
}

/** The snapshot in the shape the site's modules read. Events are not saved. */
export function toGameState(p: Pick<ProgressRow, 'xp' | 'cuisines' | 'ingredients' | 'dishes'>): GameState {
  return { xp: p.xp, level: levelFor(p.xp), cuisines: p.cuisines, ingredients: p.ingredients, dishes: p.dishes, events: [], awards: [], quests: [], courses: [] };
}
