// Screenshots of visiting another chef's map and of the settings that open your own, against the pretend backend
// (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_visit.ts [url]
// Writes build/visit_*.png, checks that nothing private shows and reports page errors.
import { chromium, errs, page } from './mock_game';

const STARS = { korean: 4, japanese: 3, sichuan: 2, thai: 2 }, SHOP = [{ item: 'cat', place: null, out: true }, { item: 'junk', place: null, out: true }, { item: 'cottage', place: null, out: true }] as any;
const bad: string[] = [];
const check = (what: string, ok: boolean) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const [tag, w, h] of [['', 1280, 800], ['phone_', 390, 844]] as const) {
    const shot = async (p: any, n: string, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/visit_${tag}${n}.png` }); };
    const seen = (p: any, sel: string) => p.locator(sel).first().isVisible() as Promise<boolean>;
    await Promise.all([
      (async () => {
        const p = await page(b, w, h, { visit: 'Mina', signedOut: true, stars: STARS, shop: SHOP });
        await shot(p, 'map');
        for (const s of ['#gold', '#quests', '#menu', '.dk.main', '.dk[data-key="5"]']) check(`${tag}visitor does not see ${s}`, !(await seen(p, s)));
        check(`${tag}way out for someone signed out`, (await p.textContent('#visit a')) === 'Start your own');
        for (const k of ['e', '1', '3', '4', '5']) await p.keyboard.press(k);
        check(`${tag}keys open nothing`, !(await seen(p, '.pg')));
        await p.keyboard.press('2'); await shot(p, 'dishes'); await p.keyboard.press('2');
        await p.click('#avatar'); await shot(p, 'profile');
        check(`${tag}no home, edit or sign out on the profile`, !/Home|Edit|Sign out|XP/.test(await p.textContent('#profile')));
        await p.keyboard.press('Escape');
        await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); f.focusOn(f.DB.bulgogi); }); await shot(p, 'dish', 1500);
        check(`${tag}no log on the dish card`, !/Your cooks|Cooked it again/.test(await p.textContent('#card')));
        await p.evaluate(() => { const f = (window as any).__fa; f.select(f.HB.korean); f.focusOn(f.HB.korean); }); await shot(p, 'land', 1500);
        await p.close();
      })(),
      (async () => {
        const p = await page(b, w, h, { visit: 'mina', stars: STARS, shop: SHOP, showHome: true });
        check(`${tag}way out for a chef`, (await p.textContent('#visit a')) === 'Your map');
        await shot(p, 'home');
        await p.close();
      })(),
      ...([['nobody', 'none'], ['broken', 'broken'], ['a', 'badname']] as const).map(async ([visit, n]) => { const p = await page(b, w, h, { visit, signedOut: true }); await shot(p, n); await p.close(); }),
      (async () => {
        const p = await page(b, w, h, { profile: { visibility: null } });
        await p.waitForSelector('#note .ask'); await shot(p, 'ask');
        await p.fill('#note input[name=u]', 'taken'); await p.click('#note .mb.main'); await shot(p, 'ask_taken', 400);
        await p.fill('#note input[name=u]', 'jonny'); await p.click('#note .mb.main'); await shot(p, 'asked', 400);
        check(`${tag}question goes away`, !(await seen(p, '#note')));
        await p.click('#avatar'); await shot(p, 'mine');
        await p.click('#profile .bh [data-a=edit]'); await p.fill('#signup input[name=u]', 'jonny2'); await shot(p, 'form');
        await p.click('#signup [data-who=private]'); await p.click('#signup .mb.main'); await p.waitForTimeout(400);
        await p.click('#avatar'); await shot(p, 'mine_private');
        await p.close();
      })(),
      (async () => { const p = await page(b, w, h, { profile: { onboardedAt: null, visibility: null } }); await shot(p, 'signup'); await p.close(); })(),
    ]);
  }
  await b.close();
  console.log('page errors:', errs.length ? errs : 'none');
  if (bad.length || errs.length) process.exitCode = 1;
})();
