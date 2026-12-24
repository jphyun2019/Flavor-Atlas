import { describe, expect, it } from 'vitest';
import type { RecapData } from '../../src/game/recap.js';
import { getMail, postFollow, postLike } from './feed.js';
import { postCook, setPrivate } from './handlers.js';
import { memStore } from './memStore.js';
import { checkPhoto } from './photoCheck.js';
import { getRecap, plateOf } from './recap.js';
import type { CatalogDish } from './store.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const MINA = id(1), THEO = id(2), ANA = id(3);
const LIVE = { status: 'live' as const, source: 'research' as const, addedBy: null, sprite: { v: 0 as const, handmade: true as const }, ingredients: ['soy_sauce'] };
const DISHES: Partial<CatalogDish>[] = [{ id: 'bulgogi', name: 'Bulgogi', cuisines: ['korean'], ...LIVE }, { id: 'pho', name: 'Pho', cuisines: ['vietnamese'], ...LIVE }, { id: 'gone', name: 'Gone', cuisines: ['thai'], ...LIVE, status: 'hidden' }];
async function world() {
  const s = memStore({ dishes: DISHES as never, sizes: { korean: 3, vietnamese: 2, thai: 2 } });
  for (const [uid, name] of [[MINA, 'Mina'], [THEO, 'Theo'], [ANA, 'Ana']] as const) await s.upsertProfile({ id: uid, chefName: name, username: name.toLowerCase(), visibility: 'public', avatarDish: 'pho' });
  return s;
}
const cook = async (s: Awaited<ReturnType<typeof world>>, uid: string, dish: string, at: string, over = {}) => {
  const r = await postCook(s, uid, { dish, at, clientId: crypto.randomUUID(), ...over }, new Date(Date.parse(at) + 60_000).toISOString());
  expect(r.status).toBe(201);
  return (r.body as { cook: { id: string } }).cook.id;
};
const recap = async (s: Awaited<ReturnType<typeof world>>, period = '2027-01', uid = MINA) => ((await getRecap(s, uid, period)).body as { recap: RecapData }).recap;

describe('a recap', () => {
  it('holds the cooks of its month by the day where they were cooked, and what each brought', async () => {
    const s = await world();
    await postCook(s, MINA, { dish: 'bulgogi', imported: true, clientId: crypto.randomUUID() }, '2026-12-20T00:00:00.000Z');
    // January 1 in UTC, still December where it was cooked
    await cook(s, MINA, 'bulgogi', '2026-12-31T22:00:00-05:00');
    const a = await cook(s, MINA, 'pho', '2027-01-01T00:30:00-05:00'), b = await cook(s, MINA, 'bulgogi', '2027-01-31T23:30:00-05:00');
    expect((await getRecap(s, MINA, '2027-01')).status).toBe(404);
    const c = await cook(s, MINA, 'pho', '2027-01-15T18:00:00-05:00');
    const r = await recap(s);
    expect(r.cooks.map(x => [x.id, x.day])).toEqual([[a, '2027-01-01'], [c, '2027-01-15'], [b, '2027-01-31']]);
    expect(r.marks[0]).toEqual({ cook: a, land: 'vietnamese', stars: null });
    expect(r.marks.every(m => [a, b, c].includes(m.cook))).toBe(true);
    expect(r.stars.korean).toBeGreaterThan(0);
    expect(r.pals).toEqual([]);
    expect((await getMail(s, MINA)).body).toMatchObject({ recaps: [{ period: '2027', cooks: 3 }, { period: '2027-01', cooks: 3 }] });
  });
  it('is only of the one who asks, for a real month', async () => {
    const s = await world();
    for (const d of [1, 2, 3]) await cook(s, MINA, 'pho', `2027-01-0${d}T18:00:00-05:00`);
    for (const p of ['2027-13', '2027-1', 'x', '2027-02', '__proto__']) expect((await getRecap(s, MINA, p)).status).toBe(404);
    expect((await getRecap(s, THEO, '2027-01')).status).toBe(404);
  });
  it('counts likes and leaves out private cooks and dishes that are not on the atlas', async () => {
    const s = await world(), ids: string[] = [];
    for (const d of [1, 2, 3, 5]) ids.push(await cook(s, MINA, 'pho', `2027-01-0${d}T18:00:00-05:00`));
    await cook(s, MINA, 'gone', '2027-01-04T18:00:00-05:00').catch(() => null);
    await postLike(s, THEO, { post: s.postRows.find(p => p.cook === ids[1])!.id, on: true }, '2027-01-03T23:30:00.000Z');
    await setPrivate(s, MINA, ids[2], true);
    expect((await recap(s)).cooks.map(c => [c.id, c.likes])).toEqual([[ids[0], 0], [ids[1], 1], [ids[3], 0]]);
    await setPrivate(s, MINA, ids[3], true);
    expect((await getRecap(s, MINA, '2027-01')).status).toBe(404);
    expect((await getMail(s, MINA)).body).toMatchObject({ recaps: [] });
  });
  it('has the plate of a photo that was checked, until the photo changes', async () => {
    const s = await world(), ids: string[] = [];
    for (const d of [1, 2, 3]) ids.push(await cook(s, MINA, 'pho', `2027-01-0${d}T18:00:00-05:00`));
    await s.putPhoto('a', new Uint8Array([1]));
    await s.setCookPhoto(MINA, ids[0], null, 'a');
    await checkPhoto(s, () => ({ async call(req) { return { json: { food: true, safe: true, plate: { left: 10, right: 90, top: 20, bottom: 80 } }, inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, model: req.model }; } }), ids[0], '2027-01-03T23:30:00.000Z');
    expect((await recap(s)).cooks[0]).toMatchObject({ photo: 'https://photos.test/a', plate: [0.5, 0.5, 0.4, 0.3] });
    await s.setCookPhoto(MINA, ids[0], 'a', 'b');
    expect((await recap(s)).cooks[0]).toMatchObject({ photo: 'https://photos.test/b', plate: null });
  });
  it('puts public chefs on the poster of a year, and nobody private', async () => {
    const s = await world();
    for (const d of [1, 2, 3]) await cook(s, MINA, 'pho', `2027-01-0${d}T18:00:00-05:00`);
    for (const uid of [THEO, ANA]) { await postFollow(s, uid, { name: 'mina', on: true }, '2027-01-04T00:00:00.000Z'); await postLike(s, uid, { post: s.postRows[0].id, on: true }, '2027-01-04T00:00:00.000Z'); }
    expect((await recap(s, '2027')).pals.map(p => p.name)).toEqual(['Ana', 'Theo']);
    await s.upsertProfile({ id: ANA, visibility: 'private' });
    expect((await recap(s, '2027')).pals).toEqual([{ name: 'Theo', username: 'theo', avatar: expect.objectContaining({ id: 'pho' }), likes: 1, after: 0 }]);
  });
});

describe('the plate in a photo', () => {
  it('is an ellipse inside the picture, or nothing', () => {
    expect(plateOf({ left: 0, right: 100, top: 25, bottom: 75 })).toEqual([0.5, 0.5, 0.5, 0.25]);
    expect(plateOf({ left: -1, right: 101, top: 0, bottom: 100 })).toEqual([0.5, 0.5, 0.5, 0.5]);
    for (const no of [null, undefined, 'x', {}, { left: 0, right: 100, top: 0 }, { left: 90, right: 10, top: 0, bottom: 100 }, { left: 40, right: 50, top: 40, bottom: 50 }, { left: -20, right: 100, top: 0, bottom: 100 }, { left: 0, right: NaN, top: 0, bottom: 100 }]) expect(plateOf(no)).toBeNull();
  });
});
