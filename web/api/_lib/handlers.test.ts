import { describe, expect, it } from 'vitest';
import { RULES_VERSION } from '../../src/game/tables.js';
import { memStore } from './memStore.js';
import { COOKS_PER_DAY, IMPORTS_PER_DAY, deleteCook, getMe, patchProfile, postCook as postCookRaw, postDish, postIngredient, postRecompute } from './handlers.js';
import type { Store } from './store.js';

/** postCook with a fresh client id unless the body names one. */
const postCook = (s: Store, uid: string, body: unknown, now: string) =>
  postCookRaw(s, uid, typeof body === 'object' && body !== null && !('clientId' in body) ? { clientId: crypto.randomUUID(), ...body } : body, now);

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const NOW = '2026-12-16T20:00:00.000Z';
const AT = '2026-12-16T14:00:00-05:00';

describe('me', () => {
  it('tells a player their AI uses left today, and an admin none are counted', async () => {
    const s = memStore();
    expect((await getMe(s, A, NOW)).body).toMatchObject({ ai: { checks: 3, sprites: 5 } });
    await s.aiStart({ player: A, kind: 'sprite', dish: null, model: 'm', startedAt: NOW, reserveMicros: 0 });
    expect((await getMe(s, A, NOW)).body).toMatchObject({ ai: { checks: 3, sprites: 4 } });
    expect((await getMe(s, B, NOW, undefined, true)).body).toMatchObject({ ai: { checks: null, sprites: null } });
  });
});

describe('cooks', () => {
  it('rejects hidden and unknown dishes', async () => {
    const s = memStore();
    expect((await postCook(s, A, { dish: 'old_dish', at: AT }, NOW)).status).toBe(400);
    expect((await postCook(s, A, { dish: 'nope', at: AT }, NOW)).status).toBe(400);
    expect((await postCook(s, A, 'junk', NOW)).status).toBe(400);
  });
  it('saves a cook and returns the new progress', async () => {
    const s = memStore();
    const r = await postCook(s, A, { dish: 'bulgogi', at: AT, note: 'good' }, NOW);
    expect(r.status).toBe(201);
    const body = r.body as { cook: { utcOffset: number; cookedAt: string }; progress: { dishes: Record<string, { cooks: number }> } };
    expect(body.progress.dishes.bulgogi.cooks).toBe(1);
    expect(body.cook.utcOffset).toBe(-300);
    expect(body.cook.cookedAt).toBe('2026-12-16T19:00:00.000Z');
  });
  it('rate limits cooks per day', async () => {
    const s = memStore();
    for (let i = 0; i < COOKS_PER_DAY; i++) expect((await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(201);
    expect((await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(429);
    expect((await postCook(s, B, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(201);
  });
  it('counts deleted cooks toward the daily limit', async () => {
    const s = memStore();
    for (let i = 0; i < COOKS_PER_DAY; i++) {
      const r = await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
      expect(r.status).toBe(201);
      expect((await deleteCook(s, A, (r.body as { cook: { id: string } }).cook.id, NOW)).status).toBe(200);
    }
    expect((await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(429);
  });
  it('imports a cook: no date, outside the daily cook limit', async () => {
    const s = memStore();
    for (let i = 0; i < COOKS_PER_DAY; i++) await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    const r = await postCookRaw(s, A, { dish: 'bulgogi', imported: true, clientId: crypto.randomUUID() }, NOW);
    expect(r.status).toBe(201);
    expect((r.body as { cook: Record<string, unknown> }).cook).toMatchObject({ imported: true, cookedAt: null, utcOffset: null, loggedAt: NOW });
    expect((r.body as { progress: { dishes: Record<string, { cooks: number }> } }).progress.dishes.bulgogi.cooks).toBe(COOKS_PER_DAY + 1);
  });
  it('pays an imported cook even when the day is full', async () => {
    const s = memStore({ dishes: Array.from({ length: 6 }, (_, i) => ({
      id: `dish_${i}`, name: `Dish ${i}`, cuisines: ['korean'], ingredients: [], status: 'live' as const, source: 'research' as const,
      addedBy: null, sprite: { v: 0 as const, handmade: true as const },
    })) });
    for (let i = 0; i < 5; i++) await postCook(s, A, { dish: `dish_${i}`, at: AT }, NOW);
    const r = await postCookRaw(s, A, { dish: 'dish_5', imported: true, clientId: crypto.randomUUID() }, NOW);
    expect((r.body as { progress: { dishes: Record<string, { rewarded: number }> } }).progress.dishes.dish_5.rewarded).toBe(1);
  });
  it('limits imports a day, apart from dated cooks', async () => {
    const s = memStore();
    for (let i = 0; i < IMPORTS_PER_DAY; i++) await postCook(s, A, { dish: 'bulgogi', imported: true }, NOW);
    expect((await postCook(s, A, { dish: 'bulgogi', imported: true }, NOW)).status).toBe(429);
    expect((await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(201);
  });
  it('rejects malformed dish and cook ids', async () => {
    expect((await postCook(memStore(), A, { dish: 'bulgogi","japchae', at: AT }, NOW)).status).toBe(400);
    expect((await deleteCook(memStore(), A, 'not-a-uuid', NOW)).status).toBe(404);
  });
  it('rejects long notes', async () => {
    expect((await postCook(memStore(), A, { dish: 'bulgogi', at: AT, note: 'x'.repeat(501) }, NOW)).status).toBe(400);
  });
  it('only deletes your own cooks', async () => {
    const s = memStore();
    const r = await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    const id = (r.body as { cook: { id: string } }).cook.id;
    expect((await deleteCook(s, B, id, NOW)).status).toBe(404);
    const d = await deleteCook(s, A, id, NOW);
    expect(d.status).toBe(200);
    expect((d.body as { progress: { dishes: Record<string, unknown> } }).progress.dishes.bulgogi).toBeUndefined();
  });
});

describe('catalog', () => {
  const dish = { name: 'Dakgalbi', cuisines: ['korean'], ingredients: ['soy_sauce'], category: 'grill' };
  it('is admin only for now', async () => {
    expect((await postDish(memStore(), A, dish, false)).status).toBe(403);
    expect((await postIngredient(memStore(), A, { name: 'Perilla oil', type: 'fat', cuisines: ['korean'] }, false)).status).toBe(403);
  });
  it('rejects duplicates by normalized name', async () => {
    expect((await postDish(memStore(), A, { ...dish, name: '  bulgogi ' }, true)).status).toBe(409);
    expect((await postIngredient(memStore(), A, { name: 'SOY  sauce', type: 'sauce', cuisines: [] }, true)).status).toBe(409);
  });
  it('rejects unknown cuisines and ingredients', async () => {
    expect((await postDish(memStore(), A, { ...dish, cuisines: ['atlantis'] }, true)).status).toBe(400);
    expect((await postDish(memStore(), A, { ...dish, ingredients: ['unobtainium'] }, true)).status).toBe(400);
  });
  it('adds a player dish for everyone', async () => {
    const s = memStore();
    const r = await postDish(s, A, dish, true);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ dish: { id: 'dakgalbi', source: 'player', addedBy: A } });
    // a new dish has no sprite: the first cook must pick one
    expect((await postCook(s, B, { dish: 'dakgalbi', at: AT }, NOW)).body).toEqual({ error: 'needs_sprite' });
  });
  it('adds an ingredient', async () => {
    const r = await postIngredient(memStore(), A, { name: 'Perilla oil', type: 'fat', cuisines: ['korean'] }, true);
    expect(r).toEqual({ status: 201, body: { ingredient: { id: 'perilla_oil' } } });
  });
});

describe('me and profile', () => {
  it('creates a profile and empty progress for a new player', async () => {
    const r = await getMe(memStore(), A, NOW);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ profile: { id: A, chefName: null }, progress: { xp: 0, level: 1, rulesVersion: RULES_VERSION } });
  });
  it('names a new chef after their Google name when it is free', async () => {
    const s = memStore();
    expect(await getMe(s, A, NOW, '  Jonny   Hyun ')).toMatchObject({ body: { profile: { chefName: 'Jonny Hyun', username: 'jonnyhyun' } } });
    // names may repeat; usernames may not
    expect(await getMe(s, B, NOW, 'jonny hyun')).toMatchObject({ body: { profile: { chefName: 'jonny hyun', username: null } } });
    expect(await getMe(memStore(), B, NOW, 'Jö')).toMatchObject({ body: { profile: { chefName: 'Jö', username: null } } });
    expect(await getMe(memStore(), B, NOW, 'A name that is far too long for a chef')).toMatchObject({ body: { profile: { chefName: 'A name that is far too' } } });
  });
  it('recomputes an outdated snapshot', async () => {
    const s = memStore();
    await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    const old = (await s.progress(A))!;
    await s.saveProgress({ ...old, xp: 999_999, rulesVersion: 0 });
    const r = await getMe(s, A, NOW);
    expect((r.body as { progress: { xp: number } }).progress.xp).toBe(old.xp);
  });
  it('keeps chef names unique and avatars to cooked dishes', async () => {
    const s = memStore();
    expect((await patchProfile(s, A, { chefName: 'Jonny' }, NOW)).status).toBe(200);
    expect((await patchProfile(s, B, { chefName: ' Jonny ' }, NOW)).status).toBe(200);
    expect((await patchProfile(s, B, { chefName: 'J' }, NOW)).status).toBe(400);
    expect((await patchProfile(s, B, { chefName: 'Jo*' }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { avatarDish: 'bulgogi' }, NOW)).status).toBe(400);
    await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    expect((await patchProfile(s, A, { avatarDish: 'bulgogi' }, NOW)).status).toBe(200);
  });
  it('keeps usernames unique, lower case and plain', async () => {
    const s = memStore();
    expect(await patchProfile(s, A, { username: 'Jonny_1' }, NOW)).toMatchObject({ status: 200, body: { profile: { username: 'jonny_1' } } });
    expect((await patchProfile(s, A, { username: 'jonny_1' }, NOW)).status).toBe(200);
    expect((await patchProfile(s, B, { username: ' JONNY_1 ' }, NOW)).status).toBe(409);
    for (const bad of ['jo', 'jo ny', 'jönny', 'a'.repeat(21), 5]) expect((await patchProfile(s, B, { username: bad }, NOW)).status).toBe(400);
  });
  it('answers 409, not 500, when two players claim a username at once', async () => {
    const s = memStore();
    await patchProfile(s, A, { username: 'jonny' }, NOW);
    const racing = { ...s, profileByUsername: async () => null };
    expect((await patchProfile(racing, B, { username: 'jonny' }, NOW)).status).toBe(409);
  });
  it('saves a home on the map and a known favorite cuisine', async () => {
    const s = memStore();
    const r = await patchProfile(s, A, { home: { x: 8100.5, y: 1500 }, favoriteCuisine: 'korean' }, NOW);
    expect(r).toMatchObject({ status: 200, body: { profile: { homeX: 8100.5, homeY: 1500, favoriteCuisine: 'korean' } } });
    expect((await patchProfile(s, A, { home: { x: -1, y: 10 } }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { home: { x: 10, y: 5000 } }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { home: { x: '10', y: 10 } }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { home: { x: Number.NaN, y: 10 } }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { favoriteCuisine: 'atlantean' }, NOW)).status).toBe(400);
    expect(await patchProfile(s, A, { home: null, favoriteCuisine: null }, NOW))
      .toMatchObject({ body: { profile: { homeX: null, homeY: null, favoriteCuisine: null } } });
  });
  it('finishes sign-up only with a chef name, and keeps the first time', async () => {
    const s = memStore();
    expect((await patchProfile(s, A, { onboarded: true }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { chefName: 'Jonny', onboarded: true }, NOW)).status).toBe(400);
    expect(await patchProfile(s, A, { chefName: 'Jonny', username: 'jonny', onboarded: true }, NOW))
      .toMatchObject({ status: 200, body: { profile: { onboardedAt: NOW } } });
    expect(await patchProfile(s, A, { onboarded: true }, '2026-12-20T00:00:00.000Z'))
      .toMatchObject({ body: { profile: { onboardedAt: NOW } } });
    expect((await patchProfile(s, A, { onboarded: 'yes' }, NOW)).status).toBe(400);
  });
});

describe('recompute all', () => {
  it('is admin only', async () => {
    expect((await postRecompute(memStore(), false, NOW)).status).toBe(403);
    const s = memStore();
    await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    expect(await postRecompute(s, true, NOW)).toEqual({ status: 200, body: { players: 1 } });
  });
});

describe('cook logging with sprites', () => {
  const PENDING = {
    id: 'kimchi_pancake', name: 'Kimchi pancake', cuisines: ['korean'], ingredients: [], status: 'pending' as const, source: 'player' as const,
    addedBy: A, sprite: { v: 0 as const, handmade: true as const },
  };
  const held = async (s: Store, player = A) => {
    const id = crypto.randomUUID();
    await s.putDraft({ id, player, key: 'japchae', options: [[{ op: 'plate' }], [{ op: 'bowl', fill: '#aa2211' }]], status: 'held', createdAt: NOW, expiresAt: '2026-12-17T20:00:00.000Z' });
    return id;
  };
  it('logs one cook for a repeated client id', async () => {
    const s = memStore(), clientId = crypto.randomUUID();
    expect((await postCookRaw(s, A, { dish: 'bulgogi', at: AT, clientId }, NOW)).status).toBe(201);
    const again = await postCookRaw(s, A, { dish: 'bulgogi', at: AT, clientId }, NOW);
    expect(again.status).toBe(200);
    expect((await s.cooks(A))).toHaveLength(1);
    expect((await postCookRaw(s, A, { dish: 'bulgogi', at: AT }, NOW)).status).toBe(400);
  });
  it('needs a sprite pick for a dish with no sprite', async () => {
    const s = memStore();
    expect(await postCook(s, A, { dish: 'japchae', at: AT }, NOW)).toEqual({ status: 409, body: { error: 'needs_sprite' } });
    const draftId = await held(s);
    const r = await postCook(s, A, { dish: 'japchae', at: AT, pick: { draftId, option: 1 } }, NOW);
    expect(r.status).toBe(201);
    const d = (await s.dishes(['japchae']))[0];
    expect(d.sprite).toMatchObject({ v: 1, steps: [{ op: 'bowl', fill: '#aa2211' }], chosenBy: A });
    expect(await s.draftFor(A, 'japchae', NOW)).toBeNull();
    expect((await postCook(s, A, { dish: 'japchae', at: AT }, NOW)).status).toBe(201);
  });
  it('refuses a pick from someone else\'s draft or a bad option', async () => {
    const s = memStore();
    const draftId = await held(s, B);
    expect((await postCook(s, A, { dish: 'japchae', at: AT, pick: { draftId, option: 0 } }, NOW)).status).toBe(400);
    const mine = await held(s);
    expect((await postCook(s, A, { dish: 'japchae', at: AT, pick: { draftId: mine, option: 3 } }, NOW)).status).toBe(400);
  });
  it('first pick wins; the second chef saves nothing and sees the winner', async () => {
    const s = memStore();
    const a = await held(s, A), b = await held(s, B);
    expect((await postCook(s, A, { dish: 'japchae', at: AT, pick: { draftId: a, option: 0 } }, NOW)).status).toBe(201);
    const r = await postCook(s, B, { dish: 'japchae', at: AT, pick: { draftId: b, option: 1 } }, NOW);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ error: 'picked_first', sprite: { v: 1, steps: [{ op: 'plate' }] } });
    expect(await s.cooks(B)).toEqual([]);
  });
  it('allows the plain plate only when no sprite set can be drawn', async () => {
    const s = memStore();
    expect((await postCook(s, A, { dish: 'japchae', at: AT, plate: true }, NOW)).status).toBe(409);
    for (let i = 0; i < 5; i++) await s.aiStart({ player: A, kind: 'sprite', dish: null, model: 'm', startedAt: NOW });
    expect((await postCook(s, A, { dish: 'japchae', at: AT, plate: true }, NOW)).status).toBe(201);
    expect((await s.dishes(['japchae']))[0].sprite).toBeNull();
  });
  it('logs your own pending dish, pays nothing, and fills a daily slot', async () => {
    const s = memStore({ dishes: [PENDING, { id: 'bulgogi', name: 'Bulgogi', cuisines: ['korean'], ingredients: [], status: 'live', source: 'research', addedBy: null, sprite: { v: 0, handmade: true } }] });
    expect((await postCook(s, B, { dish: 'kimchi_pancake', at: AT }, NOW)).status).toBe(400);
    const r = await postCook(s, A, { dish: 'kimchi_pancake', at: AT }, NOW);
    expect(r.status).toBe(201);
    expect((r.body as { progress: { xp: number } }).progress.xp).toBe(0);
  });
  it('keeps earned XP when the only cook is deleted, but drops stars and the avatar', async () => {
    const s = memStore();
    const r = await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    const xp = (r.body as { progress: { xp: number } }).progress.xp;
    expect(xp).toBeGreaterThan(0);
    expect((await patchProfile(s, A, { avatarDish: 'bulgogi' }, NOW)).status).toBe(200);
    const d = await deleteCook(s, A, (r.body as { cook: { id: string } }).cook.id, NOW);
    const p = (d.body as { progress: { xp: number; cuisines: Record<string, { points: number }>; awards: string[] } }).progress;
    expect(p.xp).toBe(xp);
    expect(p.cuisines.korean?.points ?? 0).toBe(0);
    expect(p.awards).toContain('cook:bulgogi:1');
    expect((await s.profile(A))?.avatarDish).toBeNull();
    expect((await patchProfile(s, A, { look: '4-3-0' }, NOW)).body).toMatchObject({ profile: { look: '4-3-0' } });
    for (const look of ['5-0-0', '1-0', 3, null]) expect((await patchProfile(s, A, { look }, NOW)).status).toBe(400);
    // cooking it again earns nothing for the same first-cook award
    const again = await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    expect((again.body as { progress: { xp: number } }).progress.xp).toBe(xp);
  });
  it('does not free a daily slot when a cook is deleted', async () => {
    const extra = Array.from({ length: 6 }, (_, i) => ({
      id: `dish_${i}`, name: `Dish ${i}`, cuisines: ['korean'], ingredients: [], status: 'live' as const, source: 'research' as const,
      addedBy: null, sprite: { v: 0 as const, handmade: true as const },
    }));
    const s = memStore({ dishes: extra });
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push(((await postCook(s, A, { dish: `dish_${i}`, at: AT }, NOW)).body as { cook: { id: string } }).cook.id);
    const before = (await deleteCook(s, A, ids[4], NOW)).body as { progress: { xp: number } };
    const sixth = await postCook(s, A, { dish: 'dish_5', at: '2026-12-16T09:00:00-05:00' }, NOW);
    expect(sixth.status).toBe(201);
    const p = (sixth.body as { progress: { xp: number; dishes: Record<string, { rewarded: number }> } }).progress;
    expect(p.dishes.dish_5.rewarded).toBe(0);
    expect(p.xp).toBe(before.progress.xp);
  });
  it('does not take a pending dish as an avatar', async () => {
    const s = memStore({ dishes: [PENDING] });
    await postCook(s, A, { dish: 'kimchi_pancake', at: AT }, NOW);
    expect((await patchProfile(s, A, { avatarDish: 'kimchi_pancake' }, NOW)).status).toBe(400);
  });
  it('answers with the progress before the cook', async () => {
    const s = memStore();
    await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    const r = await postCook(s, A, { dish: 'japchae', at: AT, plate: true }, NOW);
    expect(r.status).toBe(409);
    const r2 = await postCook(s, A, { dish: 'bulgogi', at: AT }, NOW);
    expect((r2.body as { before: { dishes: Record<string, { cooks: number }> } }).before.dishes.bulgogi.cooks).toBe(1);
  });
});
