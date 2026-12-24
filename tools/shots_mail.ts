// Boats with postcards from followed chefs, a card opened from one, and a card opened by its link, against the
// pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_mail.ts
// Writes build/mail_*.png, checks what the presses do and reports page errors.
import { chromium, errs, page } from './mock_game';
import { VISIT } from './mock_social';

const bad: string[] = [];
const check = (what: string, ok: boolean) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
const STARS = { korean: 4, japanese: 3, sichuan: 2, thai: 2 };
(async () => {
  const b = await chromium.launch();
  await Promise.all(([['', 1280, 800], ['phone_', 390, 844]] as const).flatMap(([tag, w, h]) => {
    const shot = async (p: any, n: string, ms = 500) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/mail_${tag}${n}.png` }); };
    const seen = (p: any, sel: string) => p.locator(sel).first().isVisible() as Promise<boolean>;
    const boats = (p: any) => p.evaluate(() => (window as any).__fa.mail()) as Promise<{ name: string; here: boolean; box: number[] | null }[]>;
    return [
      (async () => {
        const p = await page(b, w, h, { social: 'full', stars: STARS });
        await p.waitForFunction(() => (window as any).__fa.mail().length > 0);
        await p.evaluate(() => { const f = (window as any).__fa; f.fly({ cx: f.HB.korean.x + 60, cy: f.HB.korean.y + 60, S: innerWidth < 700 ? 0.7 : 1.1 }); });
        await shot(p, 'sailing', 2200);
        await p.waitForFunction(() => (window as any).__fa.mail().every((s: any) => s.here), null, { timeout: 60000 });
        await shot(p, 'anchored');
        const all = await boats(p), one = all.find(x => x.box && x.box[0] > 0 && x.box[2] < w && x.box[1] > 120 && x.box[3] < h - 120);
        check(`${tag}three boats`, all.length === 3);
        check(`${tag}a boat near home is in view`, !!one);
        if (one?.box) {
          await p.mouse.click((one.box[0] + one.box[2]) / 2, one.box[1] + 16);
          await p.waitForSelector('#pcard canvas');
          await shot(p, 'card', 700);
          check(`${tag}the card is from that chef`, (await p.textContent('#pcard h2')) === `From ${one.name}`);
          await p.click('#pcard .pcl'); await p.waitForTimeout(300);
          check(`${tag}a like is sent`, p.social.asked.some((q: string) => q.startsWith('POST like')));
          await p.keyboard.press('Escape');
          await p.waitForTimeout(400);
          check(`${tag}Escape closes it`, !(await seen(p, '#pcard')));
          await p.waitForFunction(() => (window as any).__fa.mail().length === 2, null, { timeout: 60000 });
          check(`${tag}its boat has left`, true);
        }
        await p.click('#stars'); await p.locator('[data-sw="mail"]').scrollIntoViewIfNeeded(); await shot(p, 'switch');
        await p.click('[data-sw="mail"]');
        await p.waitForFunction(() => (window as any).__fa.mail().length === 0, null, { timeout: 60000 });
        check(`${tag}the switch sends them off`, true);
        await p.close();
      })(),
      ...([[false, 'link'], [true, 'link_guest']] as const).map(async ([signedOut, n]) => {
        const p = await page(b, w, h, { visit: `mina/${VISIT.id}`, signedOut, stars: STARS });
        await p.waitForSelector('#pcard canvas');
        await shot(p, n, 1500);
        check(`${tag}${n}: only a chef can like`, (await seen(p, '#pcard button.pcl')) === !signedOut);
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { visit: 'mina/00000000-0000-4000-8000-00000000ffff', stars: STARS });
        await p.waitForSelector('#toast:not([hidden])');
        check(`${tag}a card that is gone says so`, /gone/.test(await p.textContent('#toast')));
        await p.close();
      })(),
      (async () => {
        const p = await page(b, w, h, { social: 'full', stars: STARS });
        await p.keyboard.press('6'); await p.click('[data-tab="yours"]'); await p.waitForSelector('#post .pcv canvas');
        await p.click('#post [data-a="share"]'); await p.waitForSelector('#share canvas'); await shot(p, 'share', 900);
        check(`${tag}your card can be shared with its link`, await seen(p, '#share [data-a="link"]'));
        await p.close();
      })(),
    ];
  }));
  await b.close();
  console.log('page errors:', errs.length ? errs : 'none');
  if (bad.length || errs.length) process.exitCode = 1;
})();
