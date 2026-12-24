// Endpoint logic, independent of HTTP and of Supabase so it can be tested with memStore.
import { aiLeft, allowance } from './ai.js';
import { dropPhoto } from './photo.js';
import { postFor } from './posts.js';
import { approvalRewards, dayOf, ready, readyFor, recompute } from './progress.js';
import { waitingFor } from './reports.js';
import { SPRITE_MODEL } from './spriteGen.js';
import { TakenError, type CookRow, type Profile, type Store } from './store.js';
import { takeBounty } from '../../src/game/bounty.js';
import { setCourse } from '../../src/game/course.js';
import { swapsAt } from '../../src/game/levels.js';
import { swapsUsed } from '../../src/game/quests.js';
import { levelFor } from '../../src/game/tables.js';
import { arrange, buy, itemOf } from '../../src/game/shop.js';
import { checkCook, normName, parseOffset, slugId } from './validate.js';

export interface Result { status: number; body: unknown }

/** Cooks a player may log per rolling 24 hours: far above real use (rewards stop at 5 a day). */
export const COOKS_PER_DAY = 20;
/** Imports a player may log a day: a write limit only, imports pay in full (Jonny, 2026-12-21). */
export const IMPORTS_PER_DAY = 100;
/** Approved dishes that get their own reward scene on one load; more than this are only listed. */
export const APPROVALS_SHOWN = 5;
/** The answer to asking for something the player's level has not opened. */
const LOCKED = 'your level does not open that yet';
const NOTE_MAX = 500;
const BAD_NAME = /[\u0000-\u001f<>*%,()"\\]/;
const ID = /^[a-z0-9_]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME_MAX = 80;
export const CATEGORIES = ['soup', 'stew', 'noodle', 'rice', 'dumpling', 'bread', 'grill', 'fried', 'braise', 'salad',
  'street', 'snack', 'side', 'dessert', 'drink', 'other'];
const ING_TYPES = ['spice', 'sauce', 'paste', 'fat', 'stock', 'herb', 'aromatic', 'citrus', 'pickle', 'sweetener', 'nut',
  'cheese', 'dairy', 'cured_meat', 'garnish', 'other'];

const ok = (body: unknown, status = 200): Result => ({ status, body });
const err = (status: number, error: string): Result => ({ status, body: { error } });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const optStr = (x: unknown, max: number) => x === undefined || x === null || (typeof x === 'string' && x.length <= max);
const strList = (x: unknown, max: number): x is string[] =>
  Array.isArray(x) && x.length <= max && x.every(v => typeof v === 'string' && v.length <= 64);

const USERNAME = /^[a-z0-9_]{3,20}$/;

/** A chef name from the sign-in name, or null when it is unusable. */
function defaultChefName(name: string | undefined): string | null {
  let n = (name ?? '').trim().replace(/\s+/g, ' ');
  // too long: keep whole words up to 24 characters
  while (n.length > 24 && n.includes(' ')) n = n.slice(0, n.lastIndexOf(' '));
  if (n.length < 2 || n.length > 24 || BAD_NAME.test(n)) return null;
  return n;
}
/** A username from the sign-in name (letters and digits run together), or null when unusable or taken. */
async function defaultUsername(s: Store, name: string | undefined): Promise<string | null> {
  const u = (name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
  return USERNAME.test(u) && !(await s.profileByUsername(u)) ? u : null;
}

/** `signInName` is the name from the Google account, used once as the chef name of a new profile. */
export async function getMe(s: Store, uid: string, now: string, signInName?: string, admin = false, today?: string | null): Promise<Result> {
  const profile = (await s.profile(uid)) ?? (await s.upsertProfile({ id: uid, chefName: defaultChefName(signInName), username: await defaultUsername(s, signInName) }).catch(e => {
      if (e instanceof TakenError) return s.upsertProfile({ id: uid, chefName: defaultChefName(signInName) });
      throw e;
    }));
  const progress = await ready(s, uid, now, dayOf(today, now));
  // shown until the site marks them seen (PATCH /api/profile { seenNotices }), so a lost response loses none
  const unseen = await s.notices(uid);
  const approved = [...new Set(unseen.filter(n => n.kind === 'approved').map(n => n.dish))].slice(0, APPROVALS_SHOWN);
  const rewards = await approvalRewards(s, uid, approved, progress);
  const notices = unseen.map(n => {
    const reward = n.kind === 'approved' ? rewards[approved.indexOf(n.dish)] : null;
    return reward ? { ...n, reward } : n;
  });
  // AI uses left today (null: unlimited), for the counters in the cook panel
  const [checks, sprites] = await Promise.all([aiLeft(s, uid, 'check', now, admin), aiLeft(s, uid, 'sprite', now, admin)]);
  const ai = { checks, sprites };
  return ok(admin ? { profile, progress, notices, ai, pendingCount: await waitingFor(s) } : { profile, progress, notices, ai });
}

/** POST /api/me { claim: { kind, period, slot } }: take the reward of a finished quest, also after its week or month. */
async function postClaim(s: Store, uid: string, at: Record<string, unknown>, now: string, day: string): Promise<Result> {
  const { kind, period, slot } = at;
  if ((kind !== 'week' && kind !== 'month' && kind !== 'bounty') || typeof period !== 'string' || typeof slot !== 'string') return err(400, 'expected { claim: { kind, period, slot } }');
  const quest = (await ready(s, uid, now, day)).quests.find(x => x.kind === kind && x.period === period)?.quests.find(q => q.slot === slot);
  if (!quest) return err(404, 'no such quest');
  if (quest.claimed) return err(409, 'that reward is already claimed');
  if (!quest.done) return err(409, 'that quest is not finished');
  await recompute(s, uid, now, day, { take: { kind, period, slot } });
  // a level gained by the claim can open quests, which are picked now
  return ok({ progress: await ready(s, uid, now, day) });
}

/** POST /api/me { buy: item } or { arrange: { n, place?, out? } }: the shop, and what was bought there. */
async function postShop(s: Store, uid: string, body: Record<string, unknown>, now: string, day: string): Promise<Result> {
  let no: string | null = null, shop: NonNullable<Parameters<typeof recompute>[4]>['shop'];
  if (body.buy !== undefined) {
    const item = itemOf(body.buy);
    if (!item) return err(400, 'no such item');
    shop = (owned, coins, lands, level) => {
      no = null;
      const r = buy(owned, item.id, coins, lands, level);
      if ('owned' in r) return r.owned;
      no = r.no === 'full' ? 'you have as many as you can own' : r.no === 'needs' ? 'you need the smaller home first' : r.no === 'level' ? LOCKED : 'not enough coins';
      return null;
    };
  } else {
    const a = body.arrange;
    if (!isObj(a) || !Number.isInteger(a.n) || (a.place !== undefined && a.place !== null && typeof a.place !== 'string') || (a.out !== undefined && typeof a.out !== 'boolean')) return err(400, 'expected { arrange: { n, place, out } }');
    const n = a.n as number, to = { place: a.place as string | null | undefined, out: a.out as boolean | undefined };
    shop = (owned, _coins, lands) => {
      no = null;
      const r = arrange(owned, n, to, lands);
      if (!r) no = 'it cannot go there';
      return r;
    };
  }
  const progress = await recompute(s, uid, now, day, { shop });
  return no ? err(409, no) : ok({ progress });
}

/** POST /api/me { course: cuisine }: pay to set course for a land, or turn back to one already paid for. */
async function postCourse(s: Store, uid: string, land: unknown, now: string, day: string): Promise<Result> {
  if (typeof land !== 'string' || !Object.hasOwn(await s.cuisineSizes(), land)) return err(400, 'no such cuisine');
  let no: string | null = null;
  const progress = await recompute(s, uid, now, day, { course: (courses, coins, lands, level) => {
    no = null;
    const r = setCourse(courses, land, coins, lands, now, day, level);
    if ('courses' in r) return r.courses;
    no = { coins: 'not enough coins', now: 'that is your course already', done: 'that course is finished', stars: 'that land has too many stars', level: LOCKED }[r.no];
    return null;
  } });
  return no ? err(409, no) : ok({ progress });
}

/** POST /api/me { bounty: slot }: pay for one of this month's three bounties. */
async function postBounty(s: Store, uid: string, slot: unknown, now: string, day: string): Promise<Result> {
  if (typeof slot !== 'string') return err(400, 'expected { bounty: slot }');
  let no: string | null = null;
  const progress = await recompute(s, uid, now, day, { bounty: (sets, coins, level) => {
    no = null;
    const r = takeBounty(sets, slot, coins, now, day, level);
    if ('sets' in r) return r.sets;
    no = { none: 'no such bounty this month', taken: 'you have had this month\'s bounty', open: 'finish the bounty you have first', coins: 'not enough coins', level: LOCKED }[r.no];
    return null;
  } });
  return no ? err(409, no) : ok({ progress });
}

/** POST /api/me { claim }, a shop request, a course or a bounty (above) or { swap: { period, slot } }: trade one unfinished quest of this month for another, once a month at first. */
export async function postQuest(s: Store, uid: string, body: unknown, now: string, today?: string | null): Promise<Result> {
  if (isObj(body) && isObj(body.claim)) return postClaim(s, uid, body.claim, now, dayOf(today, now));
  if (isObj(body) && (body.buy !== undefined || body.arrange !== undefined)) return postShop(s, uid, body, now, dayOf(today, now));
  if (isObj(body) && body.course !== undefined) return postCourse(s, uid, body.course, now, dayOf(today, now));
  if (isObj(body) && body.bounty !== undefined) return postBounty(s, uid, body.bounty, now, dayOf(today, now));
  const swap = isObj(body) && isObj(body.swap) ? body.swap : null;
  if (!swap || typeof swap.period !== 'string' || typeof swap.slot !== 'string') return err(400, 'expected a claim or a swap');
  const day = dayOf(today, now), { period, slot } = swap as { period: string; slot: string };
  const save = await ready(s, uid, now, day), set = save.quests.find(x => x.kind === 'month' && x.period === period);
  const quest = set?.quests.find(q => q.slot === slot);
  if (!set || !quest || period !== day.slice(0, 7)) return err(404, 'no such quest this month');
  if (swapsUsed(set) >= swapsAt(levelFor(save.xp).level)) return err(409, 'no swaps left this month');
  if (quest.done) return err(409, 'that quest is already done');
  return ok({ progress: await recompute(s, uid, now, day, { swap: { period, slot } }) });
}

/** The map's size in its own units (the Patterson world in geo.json); a home must lie inside it. */
export const MAP_W = 10200, MAP_H = 4541;
const coord = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

export async function patchProfile(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body)) return err(400, 'expected an object');
  if (body.seenNotices !== undefined) {
    const ids = body.seenNotices;
    if (!Array.isArray(ids) || ids.length > 50 || !ids.every(x => typeof x === 'string' && UUID.test(x))) return err(400, 'seenNotices must be up to 50 notice ids');
    await s.markNoticesSeen(uid, ids as string[], now);
    if (Object.keys(body).length === 1) return ok({ ok: true });
  }
  const patch: Partial<Profile> & { id: string } = { id: uid };
  if (body.chefName !== undefined) {
    if (typeof body.chefName !== 'string') return err(400, 'chefName must be text');
    const name = body.chefName.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 24 || BAD_NAME.test(name)) return err(400, 'chefName must be 2 to 24 characters, without < > * % , ( ) " or \\');
    patch.chefName = name;
  }
  if (body.username !== undefined) {
    const u = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    if (!USERNAME.test(u)) return err(400, 'username must be 3 to 20 of a-z, 0-9 and _');
    const other = await s.profileByUsername(u);
    if (other && other.id !== uid) return err(409, 'that username is taken');
    patch.username = u;
  }
  if (body.avatarDish !== undefined) {
    if (body.avatarDish !== null) {
      if (typeof body.avatarDish !== 'string' || !ID.test(body.avatarDish)) return err(400, 'avatarDish must be a dish id');
      const cooked = (await s.cooks(uid)).some(c => c.dish === body.avatarDish);
      const live = (await s.dishes([body.avatarDish])).some(d => d.status === 'live');
      if (!cooked || !live) return err(400, 'avatar must be a listed dish you have cooked');
    }
    patch.avatarDish = body.avatarDish as string | null;
  }
  if (body.home !== undefined) {
    if (body.home === null) { patch.homeX = null; patch.homeY = null; }
    else if (!isObj(body.home) || !coord(body.home.x, MAP_W) || !coord(body.home.y, MAP_H)) return err(400, `home must be { x, y } inside the ${MAP_W} x ${MAP_H} map`);
    else { patch.homeX = body.home.x; patch.homeY = body.home.y; }
  }
  if (body.favoriteCuisine !== undefined) {
    if (body.favoriteCuisine !== null && (typeof body.favoriteCuisine !== 'string' || !ID.test(body.favoriteCuisine)
      || !(body.favoriteCuisine in (await s.cuisineSizes())))) return err(400, 'favoriteCuisine must be a known cuisine');
    patch.favoriteCuisine = body.favoriteCuisine as string | null;
  }
  if (body.visibility !== undefined) {
    if (body.visibility !== 'public' && body.visibility !== 'private') return err(400, 'visibility must be public or private');
    patch.visibility = body.visibility;
  }
  if (body.showHome !== undefined) {
    if (typeof body.showHome !== 'boolean') return err(400, 'showHome must be true or false');
    patch.showHome = body.showHome;
  }
  const old = (await s.profile(uid)) ?? (await s.upsertProfile({ id: uid }));
  if (patch.visibility && (!(patch.chefName ?? old.chefName) || !(patch.username ?? old.username))) return err(400, 'choose a name and a username first');
  if (body.onboarded !== undefined) {
    if (body.onboarded !== true) return err(400, 'onboarded can only be true');
    if (!(patch.chefName ?? old.chefName) || !(patch.username ?? old.username)) return err(400, 'choose a name and a username first');
    if (!old.onboardedAt) patch.onboardedAt = now;
  }
  try {
    const profile = await s.upsertProfile(patch);
    // anyone may follow a public chef, so nobody is left waiting
    if (patch.visibility === 'public' && old.visibility === 'private') await s.acceptFollows(uid, now);
    return ok({ profile });
  } catch (e) {
    if (e instanceof TakenError) return err(409, 'that username is taken');
    throw e;
  }
}

/**
 * POST /api/cooks { dish, at, note?, clientId, pick?: { draftId, option }, plate?: true }.
 * A dish with no sprite yet needs one of the player's held options (pick); the plain plate is allowed
 * only when no sprite set can be drawn for them right now. The first pick to land wins.
 */
export async function postCook(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  // imported: an undated cook from before the log, open to every player (Jonny, 2026-12-21): no date,
  // so it takes no daily slot and pays in full, like the first import
  const imported = isObj(body) && body.imported === true;
  if (!isObj(body) || typeof body.dish !== 'string' || !ID.test(body.dish) || (!imported && typeof body.at !== 'string')
    || typeof body.clientId !== 'string' || !UUID.test(body.clientId)) return err(400, 'expected { dish, at, clientId }');
  if (body.private !== undefined && typeof body.private !== 'boolean') return err(400, 'private must be true or false');
  if (!optStr(body.note, NOTE_MAX)) return err(400, `note must be at most ${NOTE_MAX} characters`);
  const clientId = body.clientId.toLowerCase();
  const earlier = await s.cookByClientId(uid, clientId);
  if (earlier) return repeated(s, uid, earlier, now);
  const since = new Date(Date.parse(now) - 24 * 3600_000).toISOString();
  if ((await s.cooksLoggedSince(uid, since, imported)) >= (imported ? IMPORTS_PER_DAY : COOKS_PER_DAY)) return err(429, 'too many cooks logged today');
  let dish = (await s.dishes([body.dish])).find(d => d.id === body.dish);
  // a pending dish is open only to the player who proposed it, players who already joined it, and a
  // player whose dish check (checkId) just matched it
  const joinedBefore = async (id: string) => (await s.cooks(uid)).some(c => c.dish === id) || (await s.deletedCooks(uid)).some(c => c.dish === id);
  if (dish?.status === 'pending' && dish.addedBy !== uid && !(await joinedBefore(dish.id))) {
    const joined = typeof body.checkId === 'string' && UUID.test(body.checkId)
      && ((await s.check(body.checkId, uid, now))?.verdict as { join?: string } | null)?.join === dish.id;
    if (!joined) dish = undefined;
  }
  const problem = checkCook({ dish: body.dish, at: imported ? null : body.at as string }, dish, now);
  if (problem || !dish) return err(400, problem ?? 'unknown dish');

  // a pick for a dish someone else drew first: show them the winner, save nothing
  if (dish.sprite && isObj(body.pick)) return { status: 409, body: { error: 'picked_first', sprite: dish.sprite } };
  if (!dish.sprite) {
    if (isObj(body.pick)) {
      const { draftId, option } = body.pick;
      const draft = await s.draftFor(uid, dish.id, now);
      if (!draft || draft.id !== draftId || !Number.isInteger(option) || (option as number) < 0 || (option as number) >= draft.options.length) {
        return err(400, 'that sprite choice has expired; draw again');
      }
      const winner = await s.setSpriteIfEmpty(dish.id, { v: 1, steps: draft.options[option as number], model: SPRITE_MODEL, chosenBy: uid, createdAt: now });
      if (winner) return { status: 409, body: { error: 'picked_first', sprite: winner } };
      await s.markDraft(draft.id, 'picked');
    } else if (!(body.plate === true && (await allowance(s, uid, 'sprite', now, false)) !== 'ok')) {
      return err(409, 'needs_sprite');
    }
  }

  // the week or month this cook starts gets its quests before the cook counts toward them
  const before = await readyFor(s, uid, imported ? null : body.at as string, now);
  let cook;
  try {
    cook = await s.insertCook({
      player: uid, dish: body.dish, ...when(imported ? null : body.at as string, now), note: typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null, clientId, private: body.private === true,
    });
  } catch (e) {
    // the same request twice at once: answer with the one that landed
    if (!(e instanceof TakenError)) throw e;
    return ok({ cook: await s.cookByClientId(uid, clientId), progress: await s.progress(uid) });
  }
  const progress = await recompute(s, uid, now);
  return ok({ cook, before, progress, posted: await postFor(s, cook, dish.status, before, progress, now) }, 201);
}

/** The answer to a cook sent again. If the first request saved it but broke off before scoring it, that is done now. */
export async function repeated(s: Store, uid: string, cook: CookRow, now: string): Promise<Result> {
  const [before, mine] = await Promise.all([s.progress(uid), s.cooks(uid)]), same = mine.filter(c => c.dish === cook.dish);
  if (!same.some(c => c.id === cook.id) || (before?.dishes[cook.dish]?.cooks ?? 0) >= same.length) return ok({ cook, progress: before });
  const progress = await recompute(s, uid, now), status = (await s.dishes([cook.dish]))[0]?.status ?? 'hidden';
  return ok({ cook, before, progress, posted: await postFor(s, cook, status, before, progress, now) });
}

/** The time fields of a new cook, logged now: dated, or undated for an import (at null). */
export function when(at: string | null, now: string): { cookedAt: string | null; utcOffset: number | null; loggedAt: string | null; imported: boolean } {
  if (at === null) return { cookedAt: null, utcOffset: null, loggedAt: now, imported: true };
  return { cookedAt: new Date(Date.parse(at)).toISOString(), utcOffset: parseOffset(at), loggedAt: now, imported: false };
}

/** PATCH /api/cooks/:id { private }: a private cook leaves the feed; opened again it does not come back there. */
export async function setPrivate(s: Store, uid: string, id: string, isPrivate: unknown): Promise<Result> {
  if (typeof isPrivate !== 'boolean') return err(400, 'private must be true or false');
  if (!UUID.test(id) || !(await s.setCookPrivate(uid, id, isPrivate))) return err(404, 'no such cook');
  if (isPrivate) await s.deletePost(id);
  return ok({ private: isPrivate });
}

export async function deleteCook(s: Store, uid: string, id: string, now: string): Promise<Result> {
  if (!UUID.test(id)) return err(404, 'no such cook');
  const mine = await s.cooks(uid);
  const gone = mine.find(c => c.id === id);
  if (!gone || !(await s.deleteCook(uid, id))) return err(404, 'no such cook');
  await s.deletePost(id);
  if (gone.photo) await dropPhoto(s, gone.photo);
  // the avatar must stay a dish they have cooked
  if (!mine.some(c => c.id !== id && c.dish === gone.dish) && (await s.profile(uid))?.avatarDish === gone.dish) {
    await s.upsertProfile({ id: uid, avatarDish: null });
  }
  return ok({ progress: await recompute(s, uid, now) });
}

export async function postDish(s: Store, uid: string, body: unknown, isAdmin: boolean): Promise<Result> {
  if (!isAdmin) return err(403, 'adding dishes is not open yet');
  if (!isObj(body) || !str(body.name, NAME_MAX) || !strList(body.cuisines, 3) || body.cuisines.length === 0
    || !strList(body.ingredients, 40) || typeof body.category !== 'string' || !CATEGORIES.includes(body.category)
    || !optStr(body.native, NAME_MAX) || !optStr(body.roman, NAME_MAX) || !optStr(body.english, NAME_MAX)) {
    return err(400, 'expected { name, cuisines, ingredients, category, native?, roman?, english? }');
  }
  const sizes = await s.cuisineSizes();
  const badC = body.cuisines.filter(c => !(c in sizes));
  if (badC.length) return err(400, `unknown cuisines: ${badC.join(', ')}`);
  const known = new Set(await s.ingredientIds(body.ingredients));
  const badI = body.ingredients.filter(i => !known.has(i));
  if (badI.length) return err(400, `unknown ingredients: ${badI.join(', ')}`);
  const name = body.name.trim().replace(/\s+/g, ' ');
  if (await s.findDishByName(name, body.cuisines[0])) return err(409, 'that dish is already on the list');
  const id = await slugId(name, x => s.dishIdTaken(x));
  const dish = await s.insertDish(id, {
    name, cuisines: body.cuisines, ingredients: [...new Set(body.ingredients)], category: body.category,
    native: body.native as string | undefined, roman: body.roman as string | undefined, english: body.english as string | undefined,
  }, uid);
  return ok({ dish }, 201);
}

export async function postIngredient(s: Store, uid: string, body: unknown, isAdmin: boolean): Promise<Result> {
  if (!isAdmin) return err(403, 'adding ingredients is not open yet');
  if (!isObj(body) || !str(body.name, NAME_MAX) || typeof body.type !== 'string' || !ING_TYPES.includes(body.type)
    || !strList(body.cuisines, 20) || !optStr(body.native, NAME_MAX)) {
    return err(400, 'expected { name, type, cuisines, native? }');
  }
  const sizes = await s.cuisineSizes();
  const badC = body.cuisines.filter(c => !(c in sizes));
  if (badC.length) return err(400, `unknown cuisines: ${badC.join(', ')}`);
  const name = body.name.trim().replace(/\s+/g, ' ');
  if (await s.findIngredientByName(normName(name))) return err(409, 'that ingredient already exists');
  const id = await slugId(name, x => s.ingredientIdTaken(x));
  return ok({ ingredient: await s.insertIngredient(id, { name, type: body.type, cuisines: body.cuisines, native: body.native as string | undefined }, uid) }, 201);
}

export async function postRecompute(s: Store, isAdmin: boolean, now: string): Promise<Result> {
  if (!isAdmin) return err(403, 'admin only');
  const players = await s.players();
  for (const p of players) await recompute(s, p, now);
  return ok({ players: players.length });
}
