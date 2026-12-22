// Screenshots of the cook-logging screens with a mocked backend (no Supabase, no AI, no key).
// usage: start the dev server with mock Supabase settings, then run this:
//   (cd web && VITE_SUPABASE_URL=https://mock.supabase.test VITE_SUPABASE_ANON_KEY=anon npx vite --port 5174)
//   npx --prefix web vite-node tools/shots_cook.ts [url]
// Writes build/cook_*.png and reports page errors.
import { chromium, errs, page, progress } from './mock_game';

const shot = async (p: any, n: string) => { await p.waitForTimeout(400); await p.screenshot({ path: `build/cook_${n}.png` }); console.log(n, 'ok'); };
(async () => {
  const b = await chromium.launch();
  let p = await page(b, 1280, 800);
  await p.keyboard.press('e'); await p.waitForTimeout(800);
  await shot(p, 'search_empty');
  await p.fill('#cq', 'kimchi'); await shot(p, 'search_kimchi');
  await p.fill('#cq', 'japcae'); await shot(p, 'search_typo');
  await p.click('.hit[data-id="japchae"]'); await p.waitForSelector('[data-a="draw"]'); await shot(p, 'draw_confirm');
  await p.click('[data-a="draw"]'); await p.waitForSelector('.opt'); await shot(p, 'picker');
  await p.click('.opt[data-o="1"]'); await shot(p, 'details');
  await p.selectOption('#cd', 'import'); await shot(p, 'details_import');
  await p.click('[data-a="back"]'); await p.fill('#cq', 'gamja bokkeum'); await p.click('[data-a="new"]');
  await shot(p, 'new_dish');
  await p.click('[data-a="check"]'); await p.waitForSelector('[data-a="confirm"]'); await shot(p, 'verdict_new');
  await p.close();

  const before = JSON.parse(JSON.stringify(progress)), after = JSON.parse(JSON.stringify(progress));
  after.xp += 160;
  after.cuisines.korean = { ...after.cuisines.korean, stars: after.cuisines.korean.stars + 1 };
  after.ingredients.sesame_oil = { ...after.ingredients.sesame_oil, level: (after.ingredients.sesame_oil?.level ?? 0) + 1 };
  p = await page(b, 1280, 800, { reward: { id: 'bulgogi', name: 'Bulgogi', pending: false, before, after } });
  await shot(p, 'reward');
  await p.click('#note [data-a="ok"]');
  await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); });
  await p.waitForTimeout(600); await p.evaluate(() => { const c = document.getElementById('card')!; c.scrollTop = c.scrollHeight; });
  await shot(p, 'card_history');
  await p.close();

  for (const [name, w, h] of [['approved', 1280, 800], ['phone_approved', 390, 844]] as const) {
    p = await page(b, w, h, { approved: true });
    await p.waitForSelector('#party:not([hidden])');
    await p.waitForTimeout(12000); await shot(p, name);
    await p.click('#party [data-a="go"]');
    await p.waitForFunction(() => document.getElementById('party')!.hidden && document.getElementById('cover')!.hidden);
    await p.waitForTimeout(1500); await shot(p, `${name}_map`);
    await p.close();
  }

  p = await page(b, 1280, 800, { pending: 3 });
  await shot(p, 'admin_badge');
  await p.click('#queueChip'); await p.waitForSelector('.qd'); await shot(p, 'queue');
  await p.close();

  p = await page(b, 1280, 800, { pending: 0, spike: true });
  await p.waitForSelector('#spike .qd'); await p.click('#spike .qd [data-a="draw"]'); await p.waitForFunction(() => document.querySelectorAll('#spike .qd')[0]?.querySelectorAll('img').length > 1);
  await shot(p, 'spike');
  await p.close();

  p = await page(b, 390, 844);
  await p.click('.dk.main'); await p.waitForTimeout(600); await p.fill('#cq', 'kimchi'); await shot(p, 'phone_search');
  await p.fill('#cq', 'japchae'); await p.click('.hit[data-id="japchae"]'); await p.waitForSelector('[data-a="draw"]'); await shot(p, 'phone_draw');
  await p.click('[data-a="draw"]'); await p.waitForSelector('.opt'); await shot(p, 'phone_picker');
  await p.click('.opt[data-o="0"]'); await shot(p, 'phone_details');
  await p.close();
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
