// The recap of a month and of a year: how it opens, every picture, changing photos and sharing, against the pretend
// backend (see shots_cook.ts for the dev server line and mock_recap.ts for using your own photos).
//   npx --prefix web vite-node tools/shots_recap.ts [desktop|phone] [busy plain few year]
// Writes build/recap_*.png, checks what the presses do and reports page errors.
import { writeFileSync } from 'node:fs';
import { chromium, errs, page } from './mock_game';
import { PERIOD, recapData, type RecapKind } from './mock_recap';

const bad: string[] = [];
const check = (what: string, ok: boolean) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
const args = process.argv.slice(2), kinds = (['busy', 'plain', 'few', 'year'] as const).filter(k => !args.some(a => a in PERIOD) || args.includes(k));
const sizes = ([['', 1280, 800], ['phone_', 390, 844]] as const).filter(([t]) => !(args.includes('desktop') && t) && !(args.includes('phone') && !t));
(async () => {
  const b = await chromium.launch();
  await Promise.all(sizes.flatMap(([tag, w, h]) => kinds.map(async (kind: RecapKind) => {
    const n = `${tag}${kind}`, shot = async (p: any, s: string, ms = 350) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/recap_${n}_${s}.png` }); };
    const p = await page(b, w, h, { social: 'full', stars: { korean: 4, japanese: 3, thai: 2, vietnamese: 1 }, ...(kind === 'year' ? { day: '2027-12-28' } : {}) });
    if (kind === 'busy') { await p.waitForSelector('.dk[data-key="6"] .bdg:not([hidden])'); check(`${n}: the new recap is on the badge`, (await p.textContent('.dk[data-key="6"] .bdg')) === '7'); }
    await p.keyboard.press('6'); await p.click('[data-tab="yours"]'); await p.waitForSelector('[data-recap]');
    if (kind !== 'year') check(`${n}: only months that are over`, (await p.locator('[data-recap]').count()) === 3);
    await shot(p, 'leaves', 900);
    await p.click(`[data-recap="${PERIOD[kind]}"]`);
    await p.waitForSelector('#recap .rcp>canvas');
    const count = await p.locator('#recap [data-n]').count();
    check(`${n}: ${count} pictures`, count === (kind === 'year' ? 7 : 5));
    for (let i = 0; i < count; i++) {
      if (i) await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(320);
      const name = await p.locator(`#recap [data-n="${i}"]`).getAttribute('aria-label');
      if (!tag) writeFileSync(`build/recap_${n}_${i + 1}_${name}.jpg`, Buffer.from(await p.evaluate(() => (document.querySelector('#recap canvas') as HTMLCanvasElement).toDataURL('image/jpeg', 0.92).split(',')[1]), 'base64'));
      if (!i || i === count - 1) await shot(p, `view${i + 1}`, 0);
    }
    if (kind === 'busy') {
      const pic = () => p.evaluate(() => (document.querySelector('#recap canvas') as HTMLCanvasElement).toDataURL('image/jpeg', 0.5).length) as Promise<number>, was = await pic();
      await p.click('#recap [data-a="edit"]'); await shot(p, 'edit');
      await p.locator('#recap .rce').last().click(); await p.waitForSelector('#recap [data-cook]'); await shot(p, 'choose');
      check(`${n}: private cooks are not offered`, (await p.locator('#recap [data-cook]').count()) === recapData(kind).cooks.filter(c => !c.private).length);
      await p.locator('#recap [data-cook][aria-pressed="false"]').nth(3).click();
      check(`${n}: another photo changes the picture`, (await pic()) !== was);
      await p.click('#recap [data-a="done"]');
      await p.click('#recap [data-a="private"]'); await p.waitForTimeout(200);
      check(`${n}: private cooks can be let in`, (await p.getAttribute('#recap [data-a="private"]', 'aria-checked')) === 'true');
      await p.click('#recap [data-a="share"]'); await p.waitForSelector('#share canvas'); await shot(p, 'share', 900);
      check(`${n}: the picture that was looked at is shared`, (await p.textContent('#share [aria-pressed="true"]')) === 'Table');
      const [file] = await Promise.all([p.waitForEvent('download'), p.click('#share [data-a="save"]')]);
      check(`${n}: saved as ${file.suggestedFilename()}`, /november/i.test(file.suggestedFilename()));
      await p.keyboard.press('Escape'); await p.waitForTimeout(350);
      check(`${n}: Escape closes the sheet, not the recap`, (await p.isVisible('#recap')) && !(await p.isVisible('#share')));
      if (tag) { await p.mouse.move(100, 400); await p.mouse.down(); await p.mouse.move(300, 400, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300); check(`${n}: a swipe goes back one`, (await p.getAttribute('#recap [data-n="3"]', 'aria-selected')) === 'true'); }
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      check(`${n}: Escape closes the recap`, !(await p.isVisible('#recap')) && await p.isVisible('#post'));
      await shot(p, 'after');
      check(`${n}: it is not new any more`, (await p.locator('[data-recap] .bdg').count()) === 0);
    }
    await p.close();
  })));
  await b.close();
  console.log('page errors:', errs.length ? errs : 'none');
  if (bad.length || errs.length) process.exitCode = 1;
})();
