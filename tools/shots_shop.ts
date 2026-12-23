// Screenshots of the shop and of bought things on the map, against the pretend backend (see
// shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_shop.ts [url]
// Writes build/shop_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';
import type { Owned } from '../web/src/game/shop';

const own = (item: Owned['item'], place: string | null, out = true): Owned => ({ item, place, out });
const SOME = [own('longship', 'japanese'), own('junk', null), own('cat', 'korean'), own('sampan', 'thai', false)];
const ALL = [own('longship', 'japanese'), own('junk', 'korean'), own('sampan', 'korean'), own('trawler', null), own('cat', 'korean'), own('dog', 'korean'), own('turtles', 'korean'), own('whale', 'japanese'), own('cranes', 'korean'),
  own('longtail', 'thai'), own('outrigger', 'thai'), own('gondola', 'thai'), own('reedboat', 'thai'), own('dhow', 'korean'), own('dragonboat', 'korean'), own('steamer', 'japanese'), own('turtleship', 'korean'),
  own('cat', null), own('dog', null), own('turtles', null), own('whale', null), own('cranes', null)];
const stars = { korean: 3, japanese: 2, thai: 1 };
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string, ms = 700) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/shop_${n}.png` }); console.log(n, 'ok'); };
  const flyTo = (p: any, n: number) => p.evaluate(`(async () => { const { whereIs } = await import('/src/fleet.ts'), { V } = await import('/src/view.ts'), a = whereIs(${n}); Object.assign(V, { cx: a.x, cy: a.y, S: 1.6 }); })()`);
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).map(async ([tag, w, h]) => {
    let p = await page(b, w, h, { coins: 700, stars });
    await p.click('.dk[data-key="5"]'); await p.mouse.move(5, 300); await shot(p, `${tag}page`);
    await p.click('[data-item="cat"]'); await shot(p, `${tag}sure`);
    await p.click('[data-item="cat"]'); await shot(p, `${tag}bought`, 1100);
    await p.close();
    p = await page(b, w, h, { coins: 2500, stars, shop: SOME });
    await p.click('.dk[data-key="5"]'); await p.mouse.move(5, 300); await shot(p, `${tag}owned`);
    await p.click('.own[data-n="0"] [data-a="place"]'); await shot(p, `${tag}flags`);
    await p.click('.pc[data-place="thai"]'); await shot(p, `${tag}moved`);
    await p.click('.own[data-n="0"] [data-a="see"]'); await shot(p, `${tag}see`, 2500);
    await p.close();
  }));
  const spots = [[4, 'cat'], [5, 'dog'], [6, 'turtles'], [3, 'trawler'], [9, 'longtail'], [16, 'turtleship'], [17, 'cat_roams'], [18, 'dog_roams'], [21, 'cranes_roam']] as const;
  await Promise.all([async () => {
    const p = await page(b, 1280, 800, { stars, shop: ALL, coins: 9900 });
    await p.waitForTimeout(2500); // dishes spread out, pets make room
    for (const [i, n] of spots) { await flyTo(p, i); await shot(p, `map_${n}`, 900); }
    await p.click('.dk[data-key="5"]'); await p.click('.own[data-n="4"] [data-a="place"]'); await shot(p, 'lands');
  }, async () => {
    // a whale surfaces every 16 seconds
    const p = await page(b, 1280, 800, { stars, shop: ALL, coins: 9900 });
    await flyTo(p, 7);
    for (let k = 0; k < 4; k++) await shot(p, `whale_${k}`, 3600);
  }].map(f => f()));
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
