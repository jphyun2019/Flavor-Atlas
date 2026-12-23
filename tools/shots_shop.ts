// Screenshots of the shop and of bought things on the map, against the pretend backend (see
// shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_shop.ts [url]
// Writes build/shop_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const open: typeof page = async (...a) => { const p = await page(...a); p.setDefaultTimeout(15000); return p; };
import type { Owned } from '../web/src/game/shop';

const own = (item: Owned['item'], place: string | null, out = true): Owned => ({ item, place, out });
const SOME = [own('longship', 'japanese'), own('junk', null), own('cat', 'korean'), own('sampan', 'thai', false)];
/** A home pin, in map units. */
const ATLANTA: [number, number] = [2705, 1530];
const stars = { korean: 3, japanese: 2, thai: 1 };
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string, ms = 700) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/shop_${n}.png` }); console.log(n, 'ok'); };
  const flyTo = (p: any, n: number) => p.evaluate(`(async () => { const { whereIs } = await import('/src/fleet.ts'), { V } = await import('/src/view.ts'), a = whereIs(${n}); Object.assign(V, { cx: a.x, cy: a.y, S: 1.6 }); })()`);
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).map(async ([tag, w, h]) => {
    let p = await open(b, w, h, { coins: 700, stars });
    await p.click('.dk[data-key="5"]'); await p.mouse.move(5, 300); await shot(p, `${tag}page`);
    await p.click('[data-tab="animal"]');
    await p.click('[data-item="cat"]'); await shot(p, `${tag}sure`);
    await p.click('[data-item="cat"]'); await shot(p, `${tag}bought`, 1100);
    await p.close();
    p = await open(b, w, h, { coins: 2500, stars, shop: SOME });
    await p.click('.dk[data-key="5"]'); await p.click('[data-tab="yours"]'); await p.mouse.move(5, 300); await shot(p, `${tag}owned`);
    await p.click('.own[data-n="0"] [data-a="place"]'); await shot(p, `${tag}flags`);
    await p.click('.pc[data-place="thai"]'); await shot(p, `${tag}moved`);
    await p.click('.own[data-n="0"] [data-a="see"]'); await shot(p, `${tag}see`, 2500);
    await p.close();
  }));
  const spots = [[0, 'home'], [1, 'train'], [2, 'caravan'], [3, 'balloon'], [4, 'balloon_roams'], [5, 'elephant'], [6, 'penguins'], [7, 'redpanda'], [8, 'capybara'], [9, 'fox'], [10, 'dolphins'], [11, 'turtleship'], [12, 'cat'], [13, 'cranes_roam']] as const;
  const map = [own('farmhouse', null), own('train', null), own('caravan', null), own('balloon', 'korean'), own('balloon', null), own('elephant', 'thai'), own('penguins', 'japanese'), own('redpanda', 'sichuan'), own('capybara', 'american'), own('fox', null), own('dolphins', 'japanese'), own('turtleship', 'korean'), own('cat', 'korean'), own('cranes', null)];
  const worn = [own('strawhat', null, false), own('toque', null), own('checkapron', null), own('denimapron', null, false), own('laurel', null), own('tent', null)];
  await Promise.all([async () => {
    const p = await open(b, 1280, 800, { stars, shop: map, coins: 9900, home: ATLANTA });
    await p.waitForTimeout(2500); // dishes spread out, pets make room
    for (const [i, n] of spots) { await flyTo(p, i); await shot(p, `map_${n}`, 900); }
    await flyTo(p, 1); await shot(p, 'map_train_2', 6000);
    await p.click('.dk[data-key="5"]'); await p.click('[data-tab="yours"]'); await shot(p, 'yours'); await p.click('.own[data-n="5"] [data-a="place"]'); await shot(p, 'lands');
  }, ...([['', 1280, 800], ['phone_', 390, 844]] as const).map(([tag, w, h]) => async () => {
    const p = await open(b, w, h, { stars, shop: worn, coins: 9900, home: ATLANTA });
    await p.click('.dk[data-key="5"]');
    for (const k of ['animal', 'travel', 'home', 'looks']) { await p.click(`[data-tab="${k}"]`); await p.mouse.move(5, 300); await shot(p, `${tag}tab_${k}`); }
    await p.evaluate(`document.querySelector('.spage').scrollTop = 9999`); await shot(p, `${tag}tab_frames`);
    await p.click('#shop .x'); await p.click('#avatar'); await shot(p, `${tag}profile`, 1200);
    await p.evaluate(`document.querySelector('.pchef').scrollIntoView({ block: 'center' })`);
    await p.click('[data-part="1"][data-v="3"]'); await p.waitForTimeout(400); await p.click('.crows [data-n="0"]'); await shot(p, `${tag}chef`, 900);
  })].map(f => f()));
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
