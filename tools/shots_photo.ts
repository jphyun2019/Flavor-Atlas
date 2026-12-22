// Photos on cooks, end to end against the mocked backend: add one while logging, see it on the dish
// card, open, replace and remove it, and a cook whose photo fails. Writes build/photo_*.png.
// usage: the dev server line in shots_cook.ts, then: npx --prefix web vite-node tools/shots_photo.ts [url]
import { writeFileSync } from 'node:fs';
import { PHOTO, chromium, errs, page, uploads } from './mock_game';

const shot = async (p: any, n: string) => { await p.waitForTimeout(500); await p.screenshot({ path: `build/photo_${n}.png` }); console.log(n, 'ok'); };
const must = (ok: unknown, what: string) => { if (!ok) errs.push(what); };
const choose = async (p: any, sel: string, file: string) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.click(sel)]); await c.setFiles(file); };
const openCard = async (p: any) => {
  await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); });
  await p.waitForSelector('.hph.on img');
  await p.evaluate(() => { const c = document.getElementById('card')!; c.scrollTop = c.scrollHeight; });
};
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h] of [['desk', 1280, 800], ['phone', 390, 844]] as const) {
    const p = await page(b, w, h);
    await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); });
    await p.click('[data-again]'); await p.waitForSelector('.phf');
    await p.fill('#cn', 'Seared it harder this time');
    await shot(p, `${name}_empty`);
    writeFileSync('build/not_a_photo.jpg', 'hello');
    await choose(p, '[data-a="photo"]', 'build/not_a_photo.jpg');
    await p.waitForSelector('.phf .ferr'); await shot(p, `${name}_bad`);
    await choose(p, '[data-a="photo"]', PHOTO); await p.waitForSelector('.pht');
    must(await p.inputValue('#cn') === 'Seared it harder this time', 'the note was lost');
    await shot(p, `${name}_picked`);
    await p.click('[data-a="nophoto"]'); must(!(await p.$('.pht')), 'the photo was not removed');
    await choose(p, '[data-a="photo"]', PHOTO); await p.waitForSelector('.pht');
    const n = uploads.length;
    await p.click('[data-a="save"]'); await p.waitForSelector('#party:not([hidden])');
    must(uploads.length === n + 1 && uploads[n].length > 1000, 'the photo was not sent');
    console.log(`sent ${uploads.at(-1)!.length} bytes`);
    writeFileSync('build/photo_sent.jpg', uploads.at(-1)!);
    await p.close();

    const q = await page(b, w, h);
    await openCard(q); await shot(q, `${name}_card`);
    await q.click('.hph.on'); await q.waitForSelector('#photo:not([hidden])'); await shot(q, `${name}_open`);
    await q.keyboard.press('Escape');
    must(await q.evaluate(() => (document.querySelector('#photo') as HTMLElement).hidden && !(document.querySelector('#card') as HTMLElement).hidden), 'Escape closed more than the photo');
    await choose(q, '.hph:not(.on)', PHOTO);
    await q.waitForFunction(() => document.querySelectorAll('.hph.on').length === 2);
    await q.click('.hph.on'); await choose(q, '[data-a="replace"]', PHOTO); await q.waitForSelector('#photo', { state: 'hidden' });
    await q.click('.hph.on'); await q.click('[data-a="remove"]'); await q.click('[data-a="remove"]');
    await q.waitForFunction(() => document.querySelectorAll('.hph.on').length === 1);
    await q.close();
  }
  const p = await page(b, 1280, 800, { noPhotos: true });
  await p.evaluate(() => { const f = (window as any).__fa; f.select(f.DB.bulgogi); });
  await p.click('[data-again]'); await p.waitForSelector('.phf');
  await choose(p, '[data-a="photo"]', PHOTO); await p.waitForSelector('.pht'); await p.click('[data-a="save"]');
  await p.waitForSelector('#party:not([hidden])'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); await p.keyboard.press('Enter');
  await p.waitForSelector('#note:not([hidden])'); await shot(p, 'failed');
  console.log(errs.length ? errs : 'no errors');
  await b.close();
  if (errs.length) process.exit(1);
})();
