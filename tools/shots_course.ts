// Screenshots of setting a course and sailing it, against the pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_course.ts [url]
// Writes build/course_*.png and reports page errors.
import { chromium, errs, page } from './mock_game';

const DAY = '2027-01-05', TACOS = 'tacos_al_pastor';
(async () => {
  const b = await chromium.launch();
  const shot = async (p: any, n: string) => { await p.waitForTimeout(1800); await p.screenshot({ path: `build/course_${n}.png` }); console.log(n, 'ok'); };
  const land = (p: any, id: string) => p.evaluate((x: string) => (window as any).__fa.travel(x), id);
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).map(async ([tag, w, h]) => {
    let p = await page(b, w, h, { day: DAY, home: [2700, 1550] });
    await land(p, 'mexican'); await shot(p, `${tag}offer`);
    await p.click('[data-set]'); await shot(p, `${tag}sure`);
    await p.click('[data-set]'); await shot(p, `${tag}set`);
    await land(p, 'peruvian'); await shot(p, `${tag}other`);
    await p.close();
    // two cooks in, then a third
    p = await page(b, w, h, { day: DAY, course: 'mexican', cooked: [TACOS, TACOS], home: [2700, 1550] });
    await p.click('.dk[data-key="4"]'); await shot(p, `${tag}sailing`);
    await p.click('.dk[data-key="1"]'); await shot(p, `${tag}quests`);
    await p.click('.dk.main'); await p.waitForTimeout(700); await p.fill('#cq', 'tacos al pastor'); await shot(p, `${tag}search`);
    await p.click(`.hit[data-id="${TACOS}"]`); await shot(p, `${tag}details`);
    await p.click('[data-a="save"]');
    await p.waitForSelector('#party:not([hidden])'); await p.waitForTimeout(13000); await shot(p, `${tag}reward`);
    await p.close();
    // the eighth cook finishes it
    p = await page(b, w, h, { day: DAY, course: 'korean', cooked: ['galbitang', 'galbitang', 'pajeon', 'pajeon', 'miyeokguk', 'miyeokguk', 'tteokguk'] });
    await p.click('#questChip'); await shot(p, `${tag}list`);
    await p.evaluate(() => (document.querySelector('.dk.main') as HTMLElement).click());
    await p.waitForTimeout(700); await p.fill('#cq', 'doenjang jjigae'); await p.click('.hit[data-id="doenjang_jjigae"]');
    await p.click('[data-a="save"]');
    await p.waitForSelector('#party:not([hidden])'); await p.waitForTimeout(13000); await shot(p, `${tag}finish`);
    await p.close();
  }));
  await b.close();
  console.log(errs.length ? errs : 'no page errors');
})();
