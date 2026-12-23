// Every page at one size, the levels and stars pages, and dish pictures in the search and on the travel page,
// against the pretend backend (see shots_cook.ts for the dev server line).
//   npx --prefix web vite-node tools/shots_pages.ts [url]
// Writes build/pages_*.png; reports page errors, pages whose size differs, and dishes without their picture.
import { chromium, errs, page } from './mock_game';

const DAY = '2027-01-05';
const PAGES: [id: string, open: string][] = [['cook', '.dk[data-key="E"]'], ['questRoom', '.dk[data-key="1"]'], ['book', '.dk[data-key="2"]'], ['pantry', '.dk[data-key="3"]'], ['travel', '.dk[data-key="4"]'], ['shop', '.dk[data-key="5"]'],
  ['levels', '#nameTag'], ['starRoom', '#stars'], ['profile', '#avatar']];
(async () => {
  const b = await chromium.launch();
  await Promise.all(([['', 1280, 800], ['big_', 1728, 1000], ['phone_', 390, 844]] as const).map(async ([tag, w, h]) => {
    const p = await page(b, w, h, { day: DAY });
    p.setDefaultTimeout(20000);
    const shot = async (n: string, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `build/pages_${tag}${n}.png` }); };
    let size = '';
    for (const [id, open] of PAGES) {
      await p.click(open);
      await shot(id, 1300);
      const now = await p.evaluate((x: string) => { const r = document.getElementById(x)!.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(' '); }, id);
      size ||= now;
      if (now !== size) errs.push(`${tag}${id} is ${now}, not ${size}`);
      const left = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('.pg')].filter(e => !e.hidden).map(e => e.id).join());
      if (left !== id) errs.push(`${tag}open pages: ${left}, not ${id}`);
    }
    // one dish drawn in code and one drawn by another chef, neither cooked here
    await p.click(PAGES[0][1]);
    for (const [q, id] of [['gyoza', 'gyoza'], ['tacos al pastor', 'tacos_al_pastor']]) {
      await p.fill('#cq', q); await shot(`search_${id}`);
      if (await p.$(`.hit[data-id="${id}"] img.dim`)) errs.push(`${tag}${id} has no picture in the search`);
    }
    console.log(tag || 'desktop', size);
    await p.close();
  }));
  await b.close();
  console.log(errs.length ? errs : 'no page errors, all pages the same size');
})();
