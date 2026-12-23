// Screenshots of quests and coins against the pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_quests.ts [url]
// Writes build/quest_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const DAY = '2027-01-05';
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string) => { await p.waitForTimeout(900); await p.screenshot({ path: `build/quest_${n}.png` }); console.log(n, 'ok'); };
  const sizes = [['', 1280, 800], ['phone_', 390, 844]] as const;
  await Promise.all(sizes.map(async ([tag, w, h]) => {
    let p = await page(b, w, h, { day: DAY, cooked: ['doenjang_jjigae'] });
    await p.click('#questChip'); await shot(p, `${tag}list`);
    await p.click('#questChip'); await p.click('.dk[data-key="1"]'); await p.mouse.move(5, 300); await shot(p, `${tag}page`);
    await p.click('[data-a="swap"]'); await shot(p, `${tag}swap`);
    await p.click('.picking .qc:not(:disabled)'); await shot(p, `${tag}swapped`);
    await p.click('.qc[data-slot="big"]'); await p.waitForTimeout(700); await shot(p, `${tag}goes_to`);
    await p.close();
    p = await page(b, w, h, { day: DAY, cooked: ['doenjang_jjigae', 'ramen', 'bulgogi'] });
    await p.click('.dk[data-key="1"]'); await p.mouse.move(5, 300); await shot(p, `${tag}ready`);
    await p.click('.qc.ready'); await p.waitForTimeout(350); await p.screenshot({ path: `build/quest_${tag}claiming.png` }); await p.waitForTimeout(800); await shot(p, `${tag}claimed`);
    await p.close();
    // the third cook of the week finishes tasks
    p = await page(b, w, h, { day: DAY, cooked: ['doenjang_jjigae', 'ramen'] });
    await p.evaluate(() => (document.querySelector('.dk.main') as HTMLElement).click());
    await p.waitForTimeout(600); await p.fill('#cq', 'tacos al pastor'); await p.click('.hit[data-id="tacos_al_pastor"]');
    await p.click('[data-a="save"]');
    await p.waitForSelector('#party:not([hidden])'); await p.waitForTimeout(13000); await shot(p, `${tag}reward`);
    await p.close();
  }));
  const p = await page(b, 1280, 800, { day: '2026-12-23' });
  await p.click('.dk[data-key="1"]'); await shot(p, 'before_start');
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
