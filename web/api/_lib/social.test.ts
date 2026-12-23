import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CARD_H, CARD_W, canWrite, landAt } from './card.js';
import { patchProfile, postCook } from './handlers.js';
import { memStore } from './memStore.js';
import { decodePng, encodeRgba } from './png.js';
import { cardOf, findChef, linkPage } from './social.js';

const A = '00000000-0000-0000-0000-00000000000a', NOW = '2026-12-23T20:00:00.000Z';
async function chef(patch: Record<string, unknown> = { visibility: 'public' }) {
  const s = memStore();
  await s.upsertProfile({ id: A, chefName: 'Mina', username: 'mina', homeX: 8358, homeY: 1608 });
  await postCook(s, A, { dish: 'bulgogi', at: '2026-12-23T14:00:00-05:00', note: 'secret note', clientId: crypto.randomUUID() }, NOW);
  expect((await patchProfile(s, A, patch, NOW)).status).toBe(200);
  return s;
}

describe('findChef', () => {
  it('finds a public chef whatever the capitals', async () => {
    const s = await chef();
    expect((await findChef(s, 'Mina'))?.chef).toMatchObject({ chefName: 'Mina', username: 'mina', homeLand: null, dishes: { bulgogi: { cooks: 1 } } });
    expect(JSON.stringify((await findChef(s, 'mina'))!.chef)).not.toMatch(/secret|8358|00000000/);
  });
  it('gives the same nothing for private, not asked, unknown and malformed names', async () => {
    expect(await findChef(await chef({ visibility: 'private' }), 'mina')).toBeNull();
    expect(await findChef(await chef({ showHome: true }), 'mina')).toBeNull();
    const s = await chef();
    for (const n of ['nobody', '', '../x', '%E0%A4%A', 'mina ', 'a'.repeat(400)]) expect(await findChef(s, n)).toBeNull();
  });
  it('names the land of the home only when the chef shows it', async () => {
    expect((await findChef(await chef({ visibility: 'public', showHome: true }), 'mina'))?.chef.homeLand).toBe('korean');
  });
});

describe('patchProfile, who may visit', () => {
  it('checks both settings', async () => {
    const s = await chef();
    expect((await patchProfile(s, A, { visibility: 'friends' }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { visibility: null }, NOW)).status).toBe(400);
    expect((await patchProfile(s, A, { showHome: 'yes' }, NOW)).status).toBe(400);
  });
  it('needs a name and a username before a map can be public', async () => {
    const s = memStore();
    expect((await patchProfile(s, A, { visibility: 'public' }, NOW)).status).toBe(400);
    expect(await patchProfile(s, A, { visibility: 'public', chefName: 'Mina', username: 'mina' }, NOW)).toMatchObject({ status: 200, body: { profile: { visibility: 'public', showHome: false } } });
  });
});

describe('link previews', () => {
  it('writes the name as text', async () => {
    const s = await chef({ visibility: 'public', chefName: "O'Neil & Co" }), page = linkPage((await findChef(s, 'mina'))!.chef, 'https://x.test');
    expect(page).toContain('<title>O&#39;Neil &#38; Co&#39;s map</title>');
    expect(page).toContain('content="https://x.test/api/social/card/mina.png"');
    expect(page).toContain('noindex');
  });
  it('draws a 1200 x 630 picture, also for a chef who has not cooked and a name the font lacks', async () => {
    const size = (b: Uint8Array) => [decodePng(b).w, decodePng(b).h];
    expect(size(cardOf((await findChef(await chef(), 'mina'))!))).toEqual([CARD_W * 3, CARD_H * 3]);
    const s = memStore();
    await s.upsertProfile({ id: A, chefName: 'มีนา', username: 'mina', visibility: 'public' });
    expect(canWrite('มีนา')).toBe(false);
    expect(size(cardOf((await findChef(s, 'mina'))!))).toEqual([1200, 630]);
  });
});

describe('PNG files', () => {
  it('reads back what it wrote', () => {
    const px = Uint8Array.from({ length: 5 * 3 * 4 }, (_, i) => (i * 37) & 255), back = decodePng(encodeRgba(px, 5, 3));
    expect([back.w, back.h]).toEqual([5, 3]);
    expect([...back.px]).toEqual([...px]);
  });
  it('has a readable picture for every cuisine', async () => {
    const { default: cat } = await import('../../../data/cuisine_data.json'), { readFileSync } = await import('node:fs');
    for (const c of cat.cuisines) {
      expect(existsSync(`public/share/${c.id}.png`)).toBe(true);
      expect(decodePng(readFileSync(`public/share/${c.id}.png`)).w).toBe(CARD_W);
    }
  });
});

describe('landAt', () => {
  it('finds the land under a point, and the nearest one at sea', () => {
    expect(landAt(8358, 1608)).toBe('korean');
    expect(landAt(0, 2200)).not.toBeNull();
  });
});
