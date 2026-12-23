import { expect, it } from 'vitest';
import { postCook, postQuest } from './handlers.js';
import { memStore } from './memStore.js';
import { setPhoto } from './photo.js';
import { ready, recompute } from './progress.js';

const A = '00000000-0000-0000-0000-00000000000a', NOW = '2027-01-05T18:00:00.000Z', DAY = '2027-01-05';

it('refuses what the level has not opened, whatever the coins, and changes nothing', async () => {
  const s = memStore();
  await postCook(s, A, { dish: 'bulgogi', at: '2027-01-05T12:00:00-05:00', clientId: crypto.randomUUID() }, NOW);
  // plenty of coins, hardly any XP
  const p = await recompute(s, A, NOW), awards = [...p.awards, ...Array.from({ length: 500 }, (_, i) => `task:20${10 + (i % 90)}-01-0${1 + (i % 7)}:${i}`)];
  await s.saveProgress({ ...p, awards });
  const before = await recompute(s, A, NOW, DAY);
  expect(before.level).toBe(1);
  expect(before.gold).toBeGreaterThan(1000);
  expect(before.quests).toEqual([]);
  for (const body of [{ buy: 'cat' }, { course: 'korean' }, { bounty: 'a' }]) expect(await postQuest(s, A, body, NOW, DAY)).toEqual({ status: 409, body: { error: 'your level does not open that yet' } });
  const id = (await s.cooks(A))[0].id;
  expect((await setPhoto(s, A, id, Uint8Array.from([1]))).status).toBe(409);
  expect((await setPhoto(s, A, id, null)).status).toBe(200);
  expect(await s.progress(A)).toMatchObject({ gold: before.gold, shop: [], courses: [], quests: [] });
});

it('picks quests on the first load after their level', async () => {
  const s = memStore();
  const p = await ready(s, A, NOW, DAY);
  expect(p.quests).toEqual([]);
  await s.saveProgress({ ...p, xp: 300, awards: ['coursedone:old0', 'coursedone:old1'] });
  expect((await ready(s, A, NOW, DAY)).quests.map(q => q.kind)).toEqual(['week']);
});
