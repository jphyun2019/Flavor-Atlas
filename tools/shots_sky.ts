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
    // move the weather's clock to when a front of each kind is over a charted land
    const lands: [number, number][] = await p.evaluate(() => Object.values((window as any).__fa.HB).filter((H: any) => H.disc).map((H: any) => [H.bx ?? H.x, H.by ?? H.y]));
    await p.evaluate(() => { const get = Date.prototype.getTime; Date.prototype.getTime = function () { return get.call(this) + ((window as any).__ahead ?? 0); }; });
    const from = Date.now() / 1000, month = new Date().getMonth();
    for (const kind of ['rain', 'storm', 'snow', 'fog']) {
      let best = { far: 1e9, ahead: 0, x: 0, y: 0, seed: 0 };
      for (let ahead = 0; ahead < 4000; ahead += 10) for (const f of frontsAt(from + ahead, month, 10200, 4541)) {
        if ((f.kind === 'rain' && f.seed % 2 === 0 ? 'storm' : f.kind) !== kind) continue;
        for (const [x, y] of lands) { const far = Math.hypot(f.x - x, f.y - y); if (far < best.far) best = { far, ahead, x: f.x, y: f.y, seed: f.seed }; }
      }
      await p.evaluate((ms: number) => { (window as any).__ahead = ms; }, (best.ahead - (Date.now() / 1000 - from)) * 1000);
      await to(p, best.x, best.y - 40, 1.7);
      if (kind === 'storm') await p.waitForFunction((n: number) => { const u = ((window as any).__fa.clock() + n * 3.7) % (7 + (n % 5)); return u > 0.01 && u < 0.08; }, best.seed, { polling: 'raf' });
      await shot(p, `weather_${kind}`, kind === 'storm' ? 0 : 300);
    }
  });
  for (const month of [1, 4, 7, 10]) run(`season${month}`, 1280, 800, { stars: MANY, month }, async p => { await shot(p, `season${month}_world`); await go(p, 'korean', 1.5); await shot(p, `season${month}_korean`); await go(p, 'italian', 0.9); await shot(p, `season${month}_europe`); await go(p, month === 7 ? 'argentine' : 'nordic', 1.6); await shot(p, `season${month}_far`); });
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
