// Screenshots of what levels open: locks on every page for a new chef, the level-up scene and the profile,
// against the pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_levels.ts [url]
// Writes build/levels_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const DAY = '2027-01-05';
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/levels_${n}.png` }); console.log(n, 'ok'); };
  const cookIt = async (p: any) => { await p.click('.dk.main'); await p.waitForTimeout(700); await p.fill('#cq', 'doenjang jjigae'); await p.click('.hit[data-id="doenjang_jjigae"]'); };
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).flatMap(([tag, w, h]) => [
    (async () => {
      // a new chef: level 1
      const p = await page(b, w, h, { day: DAY, below: [2, 60] });
      await p.click('#questChip'); await shot(p, `${tag}list`); await p.click('#questChip');
      for (const [key, name] of [['1', 'quests'], ['3', 'pantry'], ['5', 'shop']]) { await p.click(`.dk[data-key="${key}"]`); await shot(p, `${tag}${name}`); }
      await p.click('.dk[data-key="4"]'); await p.waitForTimeout(900); await p.click('.tc[data-go]'); await shot(p, `${tag}travel`);
      await cookIt(p); await shot(p, `${tag}cook`);
      await p.close();
    })(),
    (async () => {
      const p = await page(b, w, h, { day: DAY });
      await p.click('#avatar'); await shot(p, `${tag}profile`);
      await p.close();
    })(),
    (async () => {
      // the five things a land's stars unlock
      const p = await page(b, w, h, { day: DAY, course: 'korean' });
      await p.click('.dk[data-key="4"]'); await p.waitForSelector('[data-sail]'); await p.click('[data-sail]'); await shot(p, `${tag}land`, 2500);
      await p.close();
    })(),
    (async () => {
      // a cook that crosses into the next levels
      const p = await page(b, w, h, { day: DAY, below: [4, 5] });
      await cookIt(p); await p.click('[data-a="save"]');
      await p.waitForSelector('#party .luo.in', { timeout: 60000 }); await shot(p, `${tag}up`, 900);
      await p.waitForSelector('#party .pops:not(.wait)'); await shot(p, `${tag}after`, 900);
      await p.close();
    })(),
  ]));
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
