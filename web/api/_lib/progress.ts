// Progress snapshots: the server reruns the rules module over a player's cook log and saves the
// result. Players can read their snapshot but never write it.
import { awardXp, derive, keptXp, type GameState } from '../../src/game/rules.js';
import { levelFor, RULES_VERSION } from '../../src/game/tables.js';
import type { Snapshot } from '../../src/game/party.js';
import type { Cook, Dish } from '../../src/game/types.js';
import type { CookRow, ProgressRow, Store } from './store.js';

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
async function scorer(store: Store, player: string): Promise<(held?: string[]) => GameState> {
  const [cooks, gone] = await Promise.all([store.cooks(player), store.deletedCooks(player)]);
  const ids = [...new Set(cooks.map(c => c.dish))];
  const [catalog, size] = await Promise.all([store.dishes(ids), store.cuisineSizes()]);
  const dishes: Dish[] = catalog.map(d => ({ id: d.id, cuisines: d.cuisines, flavors: d.ingredients }));
  // only cooks of live dishes pay; pending, rejected and hidden ones still take a daily slot
  const live = new Set(catalog.filter(d => d.status === 'live').map(d => d.id));
  // deleted cooks first: on a tie in log time they keep their slots
  const log = (held: string[]) => [
    ...gone.filter(c => c.cookedAt !== null).map(c => ({ ...toRulesCook(c), pays: false, deleted: true })),
    ...cooks.map(c => ({ ...toRulesCook(c), pays: live.has(c.dish) && !held.includes(c.dish) })),
  ];
  return (held = []) => derive(dishes, log(held), { size });
}

/** Rerun the rules over the player's whole log and save the snapshot. */
export async function recompute(store: Store, player: string, now: string): Promise<ProgressRow> {
  const gs = (await scorer(store, player))();
  const old = await store.progress(player);
  // XP is earned once per award key and kept, even if the cook behind it is later deleted
  const kept = keptXp(old?.awards ?? [], gs.awards);
  const row: ProgressRow = {
    player, xp: kept.xp, level: levelFor(kept.xp).level, gold: 0,
    cuisines: gs.cuisines, ingredients: gs.ingredients, dishes: gs.dishes,
    quests: old?.quests ?? [], awards: kept.awards, rulesVersion: RULES_VERSION, updatedAt: now,
  };
  await store.saveProgress(row);
  return row;
}

/**
 * What approving each of these dishes changed in the player's save, one after the other, so the last
 * one ends at `saved`; null for a dish that paid nothing. Worked out by rerunning the rules with the
 * dish still waiting, so no points are stored for it.
 */
export async function approvalRewards(store: Store, player: string, dishes: string[], saved: ProgressRow): Promise<({ before: Snapshot; after: Snapshot } | null)[]> {
  if (!dishes.length) return [];
  const score = await scorer(store, player);
  const out: ({ before: Snapshot; after: Snapshot } | null)[] = [];
  let gs = score(), after: Snapshot = { xp: saved.xp, cuisines: saved.cuisines, ingredients: saved.ingredients, dishes: saved.dishes, awards: saved.awards };
  // backwards from today's save: each step puts one more dish back in the queue
  for (let i = dishes.length - 1; i >= 0; i--) {
    const was = score(dishes.slice(i)), unpaid = new Set(was.awards), paid = new Set(gs.awards.filter(k => !unpaid.has(k)));
    const awards = after.awards!.filter(k => !paid.has(k));
    const before: Snapshot = { xp: awards.reduce((t, k) => t + awardXp(k), 0), cuisines: was.cuisines, ingredients: was.ingredients, dishes: was.dishes, awards };
    out.unshift((gs.dishes[dishes[i]]?.rewarded ?? 0) > (was.dishes[dishes[i]]?.rewarded ?? 0) ? { before, after } : null);
    gs = was; after = before;
  }
  return out;
}

/** The snapshot in the shape the site's modules read. Events are not saved. */
export function toGameState(p: Pick<ProgressRow, 'xp' | 'cuisines' | 'ingredients' | 'dishes'>): GameState {
  return { xp: p.xp, level: levelFor(p.xp), cuisines: p.cuisines, ingredients: p.ingredients, dishes: p.dishes, events: [], awards: [] };
}
