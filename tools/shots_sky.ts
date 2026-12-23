// Screenshots of what the star total gives the map: lighthouses, and the map through a day, against the pretend
// backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_sky.ts [url]
// Writes build/sky_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';
import { frontsAt } from '../web/src/game/weather';

const only = process.env.ONLY?.split(',');
(async () => {
  const b = await chromium.launch();
  const jobs: Promise<void>[] = [];
  const shot = async (p: any, n: string, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/sky_${n}.png` }); console.log(n, 'ok'); };
  /** Fly to a land at a zoom. */
  const go = async (p: any, id: string, S: number) => { await p.evaluate(([i, s]: [string, number]) => { const f = (window as any).__fa, H = f.HB[i]; f.fly({ cx: H.bx ?? H.x, cy: H.by ?? H.y, S: s }); }, [id, S]); await p.waitForTimeout(1900); };
  const run = (name: string, w: number, h: number, opts: Parameters<typeof page>[3], f: (p: any) => Promise<void>) => { if (!only || only.includes(name)) jobs.push((async () => { const p = await page(b, w, h, opts); await f(p); await p.close(); })()); };
  for (const [name, hour] of [['dawn', 6], ['noon', 13], ['dusk', 21], ['night', 23]] as const) run(name, 1280, 800, { hour }, async p => { await shot(p, name); });
  run('close', 1280, 800, { hour: 23, stars: { korean: 5, japanese: 3 } }, async p => { await go(p, 'korean', 1.5); await shot(p, 'close_korean'); await go(p, 'japanese', 1); await shot(p, 'close_japanese'); });
  run('day', 1280, 800, { hour: 13 }, async p => { await go(p, 'korean', 1.5); await shot(p, 'day_korean'); await p.click('#avatar'); await p.locator('[data-sw="night"]').scrollIntoViewIfNeeded(); await shot(p, 'profile'); });
  run('phone', 390, 844, { hour: 22 }, async p => { await shot(p, 'phone_night'); await p.click('#avatar'); await p.locator('[data-sw="night"]').scrollIntoViewIfNeeded(); await shot(p, 'phone_profile'); await p.click('[data-sw="night"]'); await p.click('#profile .x'); await p.waitForTimeout(4200); await shot(p, 'phone_off'); });
  // the later rewards, with stars in many lands
  const MANY = Object.fromEntries(['korean', 'japanese', 'italian', 'thai', 'sichuan', 'cantonese', 'french', 'mexican', 'greek', 'spanish', 'turkish', 'lebanese', 'persian', 'ethiopian', 'peruvian', 'brazilian', 'filipino', 'indonesian', 'vietnamese', 'american'].map(id => [id, 5]));
  const to = async (p: any, x: number, y: number, S: number) => { await p.evaluate(([cx, cy, s]: number[]) => (window as any).__fa.fly({ cx, cy, S: s }), [x, y, S]); await p.waitForTimeout(1900); };
  run('weather', 1280, 800, { stars: MANY }, async p => {
    await shot(p, 'weather_world');
    const fr = frontsAt(await p.evaluate(() => Date.now() / 1000), new Date().getMonth(), 10200, 4541).filter(f => f.x > 700 && f.x < 9500);
    for (const kind of ['rain', 'snow', 'fog']) { const f = fr.filter(q => q.kind === kind).sort((a, b) => Math.abs(a.x - 6500) - Math.abs(b.x - 6500))[0]; if (f) { await to(p, f.x, f.y - 30, 1.7); await shot(p, `weather_${kind}`, 200); } }
  });
  run('wonders', 1280, 800, { stars: MANY }, async p => { const w = await p.evaluate(() => (window as any).__fa.wonders()); await to(p, w.serpent.x, w.serpent.y, 2.4); await p.waitForFunction(() => { const s = (window as any).__fa.clock() % 26; return s > 9 && s < 15; }); await shot(p, 'serpent', 0); await to(p, w.compass.x, w.compass.y, 2); await shot(p, 'compass'); await p.click('#avatar'); await p.locator('[data-sw="weather"]').scrollIntoViewIfNeeded(); await shot(p, 'profile_all'); });
  run('phone_all', 390, 844, { stars: MANY }, async p => { await p.click('#avatar'); await p.locator('[data-sw="weather"]').scrollIntoViewIfNeeded(); await shot(p, 'phone_all'); });
  run('aurora', 1280, 800, { stars: MANY, hour: 23 }, async p => { await shot(p, 'aurora_world'); await to(p, 5600, 700, 0.8); await shot(p, 'aurora'); });
  // the cook that brings the tenth star
  for (const [tag, w, h] of [['reach', 1280, 800], ['phone_reach', 390, 844]] as const) run(tag, w, h, { reach: true }, async p => {
    await p.click('.dk.main'); await p.waitForTimeout(700); await p.fill('#cq', 'doenjang jjigae'); await p.click('.hit[data-id="doenjang_jjigae"]'); await p.click('[data-a="save"]');
    await p.waitForSelector('#party .pops:not(.wait)', { timeout: 60000 }); await shot(p, tag);
  });
  await Promise.all(jobs);
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
