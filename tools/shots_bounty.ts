// Screenshots of choosing a bounty, working on it and claiming it, against the pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_bounty.ts [url]
// Writes build/bounty_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const DAY = '2027-01-05', GOAL = { t: 'dish', of: 4, cuisine: 'korean' } as const;
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string) => { await p.waitForTimeout(1200); await p.screenshot({ path: `build/bounty_${n}.png` }); console.log(n, 'ok'); };
  const board = async (p: any) => { await p.click('.dk[data-key="1"]'); await p.waitForSelector('.bys'); await p.evaluate(() => document.querySelector('.bys')!.scrollIntoView({ block: 'end' })); };
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).flatMap(([tag, w, h]) => [
    (async () => {
      const p = await page(b, w, h, { day: DAY });
      await board(p); await shot(p, `${tag}board`);
      await p.click('.by[data-slot="b"]'); await shot(p, `${tag}sure`);
      await p.click('.by[data-slot="b"]'); await shot(p, `${tag}taken`);
      await p.close();
    })(),
    (async () => {
      // three of four done beside a course, then the fourth
      const p = await page(b, w, h, { day: DAY, course: 'korean', bounty: GOAL, cooked: ['galbitang', 'pajeon', 'miyeokguk'] });
      await p.click('#questChip'); await shot(p, `${tag}list`); await p.click('#questChip');
      await p.click('.dk[data-key="1"]'); await shot(p, `${tag}open`);
      await p.click('.dk.main'); await p.waitForTimeout(700); await p.fill('#cq', 'doenjang jjigae'); await p.click('.hit[data-id="doenjang_jjigae"]');
      await p.click('[data-a="save"]');
      await p.waitForSelector('#party:not([hidden])'); await p.waitForTimeout(13000); await shot(p, `${tag}reward`);
      await p.close();
    })(),
    (async () => {
      const p = await page(b, w, h, { day: DAY, bounty: GOAL, cooked: ['galbitang', 'pajeon', 'miyeokguk', 'doenjang_jjigae'] });
      await p.click('.dk[data-key="1"]'); await shot(p, `${tag}ready`);
      await p.click('.cc.ready'); await p.waitForTimeout(1500); await shot(p, `${tag}claimed`);
      await p.close();
    })(),
  ]));
  const p = await page(b, 1280, 800, { day: '2026-12-23', coins: -1000 });
  await board(p); await shot(p, 'short');
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
