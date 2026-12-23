// Screenshots of what the star total gives the map: lighthouses, and the map through a day, against the pretend
// backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_sky.ts [url]
// Writes build/sky_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const only = process.env.ONLY?.split(',');
(async () => {
  const b = await chromium.launch();
  const jobs: Promise<void>[] = [];
  const shot = async (p: any, n: string, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/sky_${n}.png` }); console.log(n, 'ok'); };
  /** Fly to a land at a zoom. */
  const go = async (p: any, id: string, S: number) => { await p.evaluate(([i, s]: [string, number]) => { const f = (window as any).__fa, H = f.HB[i]; f.fly({ cx: H.bx ?? H.x, cy: H.by ?? H.y, S: s }); }, [id, S]); await p.waitForTimeout(1900); };
  const run = (name: string, w: number, h: number, opts: Parameters<typeof page>[3], f: (p: any) => Promise<void>) => { if (!only || only.includes(name)) jobs.push((async () => { const p = await page(b, w, h, opts); await f(p); await p.close(); })()); };
  for (const [name, hour] of [['dawn', 6], ['noon', 13], ['dusk', 19], ['night', 23]] as const) run(name, 1280, 800, { hour }, async p => { await shot(p, name); });
  run('close', 1280, 800, { hour: 23, stars: { korean: 5, japanese: 3 } }, async p => { await go(p, 'korean', 1.5); await shot(p, 'close_korean'); await go(p, 'japanese', 1); await shot(p, 'close_japanese'); });
  run('day', 1280, 800, { hour: 13 }, async p => { await go(p, 'korean', 1.5); await shot(p, 'day_korean'); await p.click('#avatar'); await p.locator('[data-a="night"]').scrollIntoViewIfNeeded(); await shot(p, 'profile'); });
  run('phone', 390, 844, { hour: 22 }, async p => { await shot(p, 'phone_night'); await p.click('#avatar'); await p.locator('[data-a="night"]').scrollIntoViewIfNeeded(); await shot(p, 'phone_profile'); await p.click('[data-a="night"]'); await p.click('#profile .x'); await p.waitForTimeout(4200); await shot(p, 'phone_off'); });
  // the cook that brings the tenth star
  for (const [tag, w, h] of [['reach', 1280, 800], ['phone_reach', 390, 844]] as const) run(tag, w, h, { reach: true }, async p => {
    await p.click('.dk.main'); await p.waitForTimeout(700); await p.fill('#cq', 'doenjang jjigae'); await p.click('.hit[data-id="doenjang_jjigae"]'); await p.click('[data-a="save"]');
    await p.waitForSelector('#party .pops:not(.wait)', { timeout: 60000 }); await shot(p, tag);
  });
  await Promise.all(jobs);
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
