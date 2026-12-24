// The share sheet and its cards against the pretend backend (see shots_cook.ts for the dev server line): from a dish
// card, a land, the levels page and the reward scene, then awkward cards one by one.
//   npx --prefix web vite-node tools/shots_share.ts [url]
// Writes build/share_*.png and reports page errors.
import { writeFileSync } from 'node:fs';
import { chromium, errs, page } from './mock_game';

const bad: string[] = [];
const check = (what: string, ok: boolean) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
const STARS = { korean: 4, japanese: 3, sichuan: 2, thai: 5 };
const drawn = async (p: any) => { await p.waitForSelector('#share .shp[aria-busy="false"] canvas'); await p.waitForFunction(() => !(document.querySelector('#share [data-a="save"]') as HTMLButtonElement).disabled); };
const png = async (p: any, n: string) => { await drawn(p); writeFileSync(`build/share_${n}.png`, Buffer.from(await p.$eval('#share .shp canvas', (c: HTMLCanvasElement) => c.toDataURL().split(',')[1]), 'base64')); };
const pick = async (p: any, sel: string) => { await p.click(`#share ${sel}`); await drawn(p); };
const shot = async (p: any, n: string) => { await p.waitForTimeout(350); await p.screenshot({ path: `build/share_${n}.png` }); };
const open = async (p: any, what: 'DB' | 'HB', id: string) => { await p.evaluate(([k, i]: string[]) => { const f = (window as any).__fa; f.select(f[k][i]); }, [what, id]); };

async function sheet(b: any, tag: string, w: number, h: number): Promise<void> {
  const p = await page(b, w, h, { stars: STARS });
  await open(p, 'DB', 'bulgogi');
  await p.click('[data-share="c3"]'); await drawn(p); await shot(p, `${tag}sheet`);
  if (!tag) {
    await png(p, 'photo');
    check('post is 1080 x 1350', await p.$eval('#share .shp canvas', (c: HTMLCanvasElement) => `${c.width}x${c.height}`) === '1080x1350');
    const box = (await (await p.$('#share .shp canvas'))!.boundingBox())!;
    const look = () => p.$eval('#share .shp canvas', (c: HTMLCanvasElement) => c.toDataURL());
    const was = await look();
    await p.mouse.move(box.x + 100, box.y + 80); await p.mouse.down(); await p.mouse.move(box.x + 100, box.y + 40, { steps: 3 }); await p.mouse.up();
    check('the photo can be moved', (await look()) !== was);
    await drawn(p);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#share [data-a="save"]')]);
    check('saves a named picture', d.suggestedFilename() === 'flavor-atlas-bulgogi.png');
    await p.evaluate(() => { (window as any).copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { (window as any).copied.push(t); return Promise.resolve(); } }, configurable: true }); });
    await p.click('#share [data-a="caption"]'); await p.click('#share [data-a="link"]');
    const copied = await p.evaluate(() => (window as any).copied);
    check(`caption and link: ${JSON.stringify(copied)}`, /My map: .*\/@jonny$/.test(copied[0]) && /^http.*\/@jonny$/.test(copied[1]));
    await pick(p, '[data-s="story"]'); await png(p, 'photo_story');
    await pick(p, '[data-t="photo"]'); await png(p, 'map_story');
    await pick(p, '[data-s="post"]'); await png(p, 'map');
    await pick(p, '[data-t="note"]'); await png(p, 'nonote');
  }
  await p.keyboard.press('Escape');
  check(`${tag}Escape closes only the sheet`, await p.evaluate(() => (document.querySelector('#share') as HTMLElement).hidden && !(document.querySelector('#card') as HTMLElement).hidden));
  await open(p, 'HB', 'korean'); await shot(p, `${tag}landcard`);
  await p.click('#card [data-land]'); await png(p, `${tag}land`);
  if (!tag) { await pick(p, '[data-s="story"]'); await png(p, 'land_story'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); await open(p, 'HB', 'thai'); await p.click('#card [data-land]'); await png(p, 'land_gold'); }
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await p.click('#nameTag'); await p.waitForSelector('#levels:not([hidden])'); await shot(p, `${tag}levels`);
  await p.click('#levels [data-a="share"]'); await drawn(p); await shot(p, `${tag}rank_sheet`); await png(p, `${tag}rank`);
  if (!tag) { await pick(p, '[data-s="story"]'); await png(p, 'rank_story'); }
  await p.close();
}

/** A first dish from a new land that also brings a new rank. */
async function reward(b: any, tag: string, w: number, h: number): Promise<void> {
  const p = await page(b, w, h, { below: [21, 5], profile: { visibility: 'private' } });
  await p.keyboard.press('e'); await p.fill('#cq', 'tacos al pastor'); await p.click('.hit[data-id="tacos_al_pastor"]'); await p.waitForSelector('.phf');
  await p.fill('#cn', 'Pineapple on top, charred on one side'); await p.click('[data-a="save"]');
  await p.waitForSelector('#party:not([hidden])'); await p.waitForTimeout(300);
  await p.click('#party', { position: { x: 5, y: 5 } }); await p.waitForSelector('#party .pgo:not(.wait)'); await p.waitForTimeout(500); await shot(p, `${tag}reward`);
  await p.click('#party [data-a="share"]'); await drawn(p); await shot(p, `${tag}reward_sheet`);
  check(`${tag}three cards from one cook`, (await p.$$('#share [data-n]')).length === 3);
  check(`${tag}no link while the map is private`, !(await p.$('#share [data-a="link"]')));
  if (!tag) { await png(p, 'reward_cook'); await pick(p, '[data-n="1"]'); await png(p, 'reward_land'); await pick(p, '[data-n="2"]'); await png(p, 'reward_rank'); }
  await p.keyboard.press('Escape');
  check(`${tag}the scene is still there`, !(await p.$eval('#party', (e: HTMLElement) => e.hidden)));
  await p.close();
}

async function odd(b: any): Promise<void> {
  const p = await page(b, 1280, 800, { stars: STARS });
  await p.evaluate('window.cards = import("/src/postcard.ts")');
  const make = async (n: string, o: object, chef: object = {}, size = 'post') => writeFileSync(`build/share_odd_${n}.png`, Buffer.from(await p.evaluate(async ([o, chef, size]: any) => {
    const m = await (window as any).cards, f = (window as any).__fa;
    const d = await m.drawCard({ kind: 'cook', land: 'thai', name: 'Pad thai', native: 'ผัดไทย', note: null, date: new Date(2026, 11, 3), nth: 2, stars: 0, earned: 'Cooked again', sprite: f.DB.bulgogi.spr, inside: [], ...o }, { name: 'Jonny', username: 'jonny', level: 20, rank: 'Line Cook', ...chef }, size, null);
    return d.cv.toDataURL().split(',')[1];
  }, [o, chef, size]), 'base64'));
  await make('thai', { note: 'อร่อยมาก 🌶️ so spicy' });
  await make('long', { land: 'malaysian_singaporean', name: 'Pasta with berbere tomato sauce (pasta al sugo e berbere)', native: null, note: 'A note that goes on for much longer than three lines can hold, so that the last of it has to be cut off somewhere near the end.', nth: 12, earned: '1st star in Malaysia & Singapore' }, { name: 'Wolfeschlegelsteinhaus', username: 'wolfeschlegelsteinha', rank: 'Executive Chef', level: 40 });
  await make('russia', { land: 'russian', name: 'Borscht', native: 'Борщ', stars: 5, date: null, nth: 1, earned: 'New dish' });
  await make('levant', { land: 'levantine', name: 'Che troi nuoc (glutinous rice balls)', native: 'حمص', earned: 'The Levant charted' });
  await make('pacific', { land: 'hawaiian_polynesian', name: 'Poke', native: null }, {}, 'story');
  await p.close();
}

(async () => {
  const b = await chromium.launch();
  const all = await Promise.allSettled([sheet(b, '', 1280, 800), sheet(b, 'phone_', 390, 844), reward(b, '', 1280, 800), reward(b, 'phone_', 390, 844), odd(b)]);
  for (const r of all) if (r.status === 'rejected') bad.push(String(r.reason));
  await b.close();
  console.log('page errors:', errs.length ? errs : 'none', bad);
  if (bad.length || errs.length) process.exitCode = 1;
})();
