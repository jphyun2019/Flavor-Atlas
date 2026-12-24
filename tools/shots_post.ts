// Screenshots of the Post page, the "keep private" box, following, blocking and reports, against the pretend backend
// (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_post.ts [url] [desktop|phone]
// Writes build/post_*.png, checks what each press sends and reports page errors.
import { chromium, errs, page } from './mock_game';
import { PHOTO_URL } from './mock_social';

const only = process.argv.find(a => a === 'desktop' || a === 'phone');
/** Three maps at a time: each one paints the whole world. */
async function run(jobs: (() => Promise<void>)[]): Promise<void> {
  await Promise.all([0, 1, 2].map(async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
}

const bad: string[] = [];
const check = (what: string, ok: boolean) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const [tag, w, h] of [['', 1280, 800], ['phone_', 390, 844]] as const) {
    if (only && only !== (tag ? 'phone' : 'desktop')) continue;
    const shot = async (p: any, n: string, ms = 500) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/post_${tag}${n}.png` }); };
    const drawn = (p: any, n: number) => p.waitForFunction((k: number) => document.querySelectorAll('#post .pcv canvas').length >= k, n);
    const wide = (p: any) => p.evaluate(() => { const e = document.querySelector('#post .cb')!; return e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= innerWidth; }) as Promise<boolean>;
    await run([
      (async () => {
        const p = await page(b, w, h, { social: 'full', profile: { visibility: 'private' } });
        await p.waitForSelector('.dk[data-key="6"] .bdg:not([hidden])'); await shot(p, 'map');
        check(`${tag}badge counts postcards, followers and a new recap`, (await p.textContent('.dk[data-key="6"] .bdg')) === '7');
        await p.keyboard.press('6'); await drawn(p, 1); await shot(p, 'feed', 1800);
        check(`${tag}nothing is wider than the page`, await wide(p));
        check(`${tag}badge keeps only the recap`, (await p.textContent('.dk[data-key="6"] .bdg')) === '1');
        const gold = Number((await p.textContent('#goldN')).replace(',', ''));
        await p.click('.pcd [data-a="like"]'); await shot(p, 'liked', 700);
        await p.waitForTimeout(1200);
        check(`${tag}a like pays one coin`, Number((await p.textContent('#goldN')).replace(',', '')) === gold + 1);
        await p.click('.pcd [data-a="like"]'); await p.waitForTimeout(300);
        check(`${tag}taking it back lowers the count`, (await p.textContent('.pcd .pcl')).trim() === '3' && !(await p.isVisible('.pcd:first-child .pch')));
        await p.click('.pcd [data-a="save"]'); await shot(p, 'saved', 300);
        await p.locator('.pcd').nth(2).scrollIntoViewIfNeeded(); await drawn(p, 3); await p.click('.pcd [data-a="note"]'); await shot(p, 'pile', 900);
        await p.click('[data-a="spread"]'); await drawn(p, 5); await shot(p, 'spread', 900);
        check(`${tag}a pile spreads into its cards`, (await p.locator('.pcd').count()) === 6);
        await p.locator('.pcd [data-a="more"]').first().click(); await shot(p, 'report');
        await p.click('[data-why="photo"]'); await shot(p, 'reported');
        await p.click('#note .x2');
        await p.locator('.pcd [data-a="more"]').first().click(); await p.click('[data-block]'); await p.waitForTimeout(900);
        check(`${tag}a blocked chef's cards go`, (await p.locator('.pca a[href="/@mina"]').count()) === 0);
        check(`${tag}sent like, save, report, block`, ['like', 'save', 'report', 'block'].every(k => p.social.asked.some((a: string) => a.startsWith(`POST ${k}`))));
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { social: 'full' });
        await p.keyboard.press('6'); await p.click('#post [data-tab="chefs"]'); await p.waitForSelector('.pcr'); await shot(p, 'chefs');
        check(`${tag}chefs fit the page`, await wide(p));
        await p.fill('#pq', '@ra'); await p.waitForSelector('[data-follow="ravi_cooks"]'); await shot(p, 'search');
        await p.click('[data-follow="ravi_cooks"]'); await p.waitForTimeout(300);
        check(`${tag}follow from the search`, (await p.textContent('[data-follow="ravi_cooks"]')) === 'Following');
        await p.fill('#pq', 'zzz'); await shot(p, 'search_none');
        await p.click('[data-tab="yours"]'); await drawn(p, 1); await shot(p, 'yours', 1200);
        check(`${tag}badge keeps only the recap though the page opened at once`, (await p.textContent('.dk[data-key="6"] .bdg')) === '1');
        check(`${tag}nothing is wider than your page`, await wide(p));
        await p.keyboard.press('Escape');
        await p.keyboard.press('4'); await p.click('#travel [data-back]').catch(() => {}); await p.click('#travel [data-kept]'); await shot(p, 'travel');
        await p.keyboard.press('Escape'); await p.keyboard.press('e'); await p.waitForSelector('#cook .hit'); await shot(p, 'cook_search');
        await p.click('#cook .hit[data-id="bulgogi"]'); await p.waitForSelector('#cd'); await shot(p, 'cook_form');
        check(`${tag}says followers see it`, (await p.textContent('[data-who]')).includes('followers see it'));
        await p.selectOption('#cd', '1'); check(`${tag}an earlier day is only yours`, (await p.textContent('[data-who]')).includes('only you'));
        await p.selectOption('#cd', '0'); await p.click('[data-a="hush"]'); await shot(p, 'cook_private');
        check(`${tag}private is only yours`, (await p.textContent('[data-who]')).includes('only you'));
        await p.click('#cook [data-a="save"]'); await p.waitForTimeout(500);
        check(`${tag}private is sent`, p.social.asked.some((a: string) => a.startsWith('cook') && a.includes('"private":true')));
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { social: 'full' });
        await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); f.focusOn(f.DB.bulgogi); });
        await p.waitForSelector('[data-hush]'); await p.locator('[data-hush]').scrollIntoViewIfNeeded(); await shot(p, 'card', 900);
        await p.click('[data-hush]'); await p.waitForTimeout(300);
        check(`${tag}made private from the dish card`, p.social.asked.includes('private c3') && !(await p.isVisible('[data-hush]')));
        await p.keyboard.press('Escape'); await p.click('#avatar'); await shot(p, 'profile');
        await p.close();
      }),
      ...(['empty', 'quiet', 'broken'] as const).map(social => async () => {
        const p = await page(b, w, h, { social });
        await p.keyboard.press('6'); await p.waitForSelector('.pne'); await shot(p, social);
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { social: 'private', profile: { visibility: 'private' } });
        await p.keyboard.press('6'); await p.click('#post [data-tab="chefs"]'); await p.waitForSelector('[data-accept]'); await shot(p, 'requests');
        check(`${tag}requests fit the page`, await wide(p));
        await p.click('[data-accept="kofi_cooks"]'); await p.waitForTimeout(300); await p.click('[data-decline="ines_cooks"]'); await p.waitForTimeout(300);
        check(`${tag}answered requests go`, (await p.locator('[data-accept]').count()) === 0 && (await p.locator('[data-fan="kofi_cooks"]').count()) === 1);
        await p.click('[data-fan="kofi_cooks"]'); await shot(p, 'follower_more'); await p.click('[data-remove]'); await p.waitForTimeout(300);
        check(`${tag}a follower can be taken away`, (await p.locator('[data-fan="kofi_cooks"]').count()) === 0);
        await p.keyboard.press('Escape'); await p.click('#avatar'); await p.click('#profile [data-a="edit"]'); await p.locator('[data-who="private"]').scrollIntoViewIfNeeded(); await shot(p, 'edit_private');
        await p.click('[data-who="public"]'); await shot(p, 'edit_public');
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { visit: 'mina', closed: true, social: 'full' });
        await shot(p, 'closed_map'); await p.click('[data-a="ask"]'); await p.waitForTimeout(300); await shot(p, 'closed_asked');
        check(`${tag}asking says so`, (await p.textContent('#note')).includes('You asked to follow Mina'));
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { visit: 'mina', social: 'private', stars: { korean: 4 } });
        await shot(p, 'visit'); await p.click('#visit [data-a="follow"]'); await shot(p, 'visit_followed');
        await p.click('#visit [data-a="more"]'); await shot(p, 'visit_more'); await p.click('[data-block]'); await shot(p, 'visit_blocked');
        check(`${tag}unblock is offered`, (await p.textContent('#visit [data-a]')) === 'Unblock');
        await p.click('#avatar'); await shot(p, 'visit_profile');
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { visit: 'mina', social: 'full', signedOut: true });
        check(`${tag}no follow for someone signed out`, (await p.locator('#visit [data-a]').count()) === 0);
        await p.close();
      }),
      (async () => {
        const p = await page(b, w, h, { pending: 5, reports: [{ kind: 'post', id: 'r1', chef: 'Theo', username: 'theo', dish: 'Carbonara', note: 'Something rude', photo: PHOTO_URL, hidden: true, reasons: ['photo', 'photo', 'words'] }, { kind: 'chef', id: 'r2', chef: 'Bo', username: 'bo_cooks', dish: null, note: null, photo: null, hidden: false, reasons: ['person'] }] });
        await p.click('#queueChip'); await p.waitForSelector('.qrep'); await shot(p, 'queue');
        await p.click('.qrep [data-r="keep"]'); await p.waitForTimeout(1200);
        check(`${tag}a decided report goes`, (await p.locator('.qrep').count()) === 1);
        await p.close();
      }),
    ]);
  }
  await b.close();
  console.log('page errors:', errs.length ? errs : 'none');
  if (bad.length || errs.length) process.exitCode = 1;
})();
