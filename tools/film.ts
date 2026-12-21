// Films the game's animations frame by frame: the page's clock is stopped and stepped, so a slow
// machine still gives smooth clips. Uses the mocked backend of mock_game.ts (start the dev server
// the way shots_cook.ts says).
// usage: npx --prefix web vite-node tools/film.ts [scene ...]   (no names: every scene)
// Writes build/film/<scene>.mp4 and the single frames in build/film/<scene>/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium, errs, page } from './mock_game';

const FPS = 30, STEP = 1000 / FPS;
interface Reel { p: any; roll: (ms: number) => Promise<void>; quiet: (ms: number) => Promise<void> }

/** Moves everything on the page one frame on: timers and frames by the clock, CSS animations by hand. */
async function step(p: any): Promise<void> {
  await p.clock.runFor(STEP);
  await p.evaluate((ms: number) => {
    const seen = ((window as any).__film ??= new WeakSet());
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime ??= 0; continue; }
      const t = Number(a.currentTime) + ms, end = Number(a.effect!.getComputedTiming().endTime);
      if (t >= end) a.finish(); else a.currentTime = t;
    }
  }, STEP);
}
async function film(b: any, name: string, opts: any, act: (r: Reel) => Promise<void>, size: [number, number] = [1280, 800]): Promise<void> {
  const dir = `build/film/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const p = await page(b, size[0], size[1], { ...opts, clock: true });
  await p.waitForTimeout(1500);
  await p.clock.pauseAt(Date.now() + 60000);
  let n = 0;
  const quiet = async (ms: number) => { for (let t = 0; t < ms; t += STEP) await step(p); };
  const roll = async (ms: number) => {
    for (let t = 0; t < ms; t += STEP) {
      await step(p);
      writeFileSync(`${dir}/${String(n++).padStart(4, '0')}.jpg`, await p.screenshot({ type: 'jpeg', quality: 88 }));
    }
  };
  await quiet(300);
  await act({ p, roll, quiet });
  await p.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `build/film/${name}.mp4`]);
  console.log(name, n, 'frames');
}
/** Log one dish from the search, up to the click on Save. */
async function log({ p, quiet }: Reel, q: string, id: string): Promise<void> {
  await p.keyboard.press('e'); await quiet(900);
  await p.fill('#cq', q); await quiet(200);
  await p.click(`.hit[data-id="${id}"]`); await quiet(600);
  for (let i = 0; i < 20 && !(await p.$('#cd')); i++) { await new Promise(r => setTimeout(r, 100)); await quiet(100); }
}
const settle = async (r: Reel, ready: () => Promise<boolean>) => { for (let i = 0; i < 200 && !(await ready()); i++) { await new Promise(x => setTimeout(x, 50)); await r.quiet(40); } };

const SCENES: Record<string, (b: any) => Promise<void>> = {
  // a first cook from a new cuisine that also passes a rank, then the landing on the map
  newdish: b => film(b, 'newdish', { below: [21, 45] }, async r => {
    await log(r, 'tacos al pastor', 'tacos_al_pastor');
    await r.roll(300);
    await r.p.click('[data-a="save"]');
    await r.roll(500);
    await settle(r, () => r.p.$eval('#party', (e: any) => !e.hidden));
    await r.roll(9600);
    await r.p.click('#party [data-a="go"]');
    await r.roll(700).catch(() => {}); // the page reloads under the closed iris
    // the reload runs in real time, then the clock stops again as the map appears
    await r.p.clock.resume();
    await r.p.waitForFunction(() => (window as any).__fa?.ready());
    await r.p.clock.pauseAt(await r.p.evaluate(() => Date.now() + 30));
    await r.roll(4200);
  }),
  again: b => film(b, 'again', { below: [22, 160] }, async r => {
    await log(r, 'doenjang', 'doenjang_jjigae');
    await r.p.click('[data-a="save"]');
    await settle(r, () => r.p.$eval('#party', (e: any) => !e.hidden));
    await r.roll(8000);
  }),
  // a third cook that pays everything at once: staple, region star, ingredient level, player level
  feast: b => film(b, 'feast', {}, async r => {
    await log(r, 'wonton noodle', 'wonton_noodle_soup');
    await r.p.click('[data-a="save"]');
    await settle(r, () => r.p.$eval('#party', (e: any) => !e.hidden));
    await r.roll(9500);
  }, [1280, 720]),
  rooms: b => film(b, 'rooms', {}, async r => {
    await r.roll(200);
    await r.p.keyboard.press('2'); await settle(r, () => r.p.$eval('#book', (e: any) => !e.hidden));
    await r.roll(1100);
    await r.p.click('.cu[data-cu="italian"]'); await r.roll(1000);
    await r.p.click('.cu[data-cu="korean"]'); await r.roll(1000);
    await r.p.click('.ent.got[data-no]'); await r.roll(900);
    await r.p.keyboard.press('3'); await r.roll(1300);
    await r.p.click('#pantry .it.got'); await r.roll(900);
    await r.p.click('[data-mode="type"]'); await r.roll(1000);
    await r.p.keyboard.press('2'); await r.roll(900);
    await r.p.keyboard.press('Escape'); await r.roll(400);
  }),
  sprites: b => film(b, 'sprites', {}, async r => {
    await r.p.keyboard.press('e'); await r.quiet(700);
    await r.p.fill('#cq', 'japchae'); await r.quiet(200);
    await r.p.click('.hit[data-id="japchae"]');
    await settle(r, async () => !!(await r.p.$('[data-a="draw"]')));
    await r.p.route('**/api/sprites/draft', async (x: any) => { await new Promise(s => setTimeout(s, 9000)); await x.fallback(); });
    await r.roll(300);
    await r.p.click('[data-a="draw"]'); await r.roll(2000);
    await settle(r, async () => !!(await r.p.$('.opt[data-o]')));
    await r.roll(1500);
    await r.p.click('.opt[data-o="1"]'); await r.roll(1200);
  }),
  map: b => film(b, 'map', {}, async r => {
    const at = (id: string) => r.p.evaluate((i: string) => { const f = (window as any).__fa, o = f.DB[i], v = f.view(); return [(o.x - v.cx) * v.S + innerWidth / 2, (o.y - v.cy) * v.S + innerHeight / 2]; }, id);
    await r.p.evaluate(() => { const f = (window as any).__fa; f.fly({ cx: f.DB.udon.x - 40, cy: f.DB.udon.y + 20, S: 2.2 }); });
    await r.quiet(2200);
    const [x, y] = await at('udon');
    await r.p.mouse.move(x, y); await r.roll(700);
    await r.p.mouse.down(); await r.p.mouse.move(x + 40, y - 30); await r.roll(200); await r.p.mouse.move(x + 60, y - 20); await r.roll(200); await r.p.mouse.up(); await r.roll(700);
    await r.p.mouse.click(1040, 640); await r.roll(700);
    const [u, w] = await at('ramen');
    await r.p.mouse.click(u, w); await r.roll(1600);
  }),
  hud: b => film(b, 'hud', {}, async r => {
    for (const k of [0, 1, 2, 3, 4, 5, 6]) { await r.p.hover(`.dk >> nth=${k}`); await r.roll(560); }
    await r.p.click('#questChip'); await r.roll(900);
    await r.p.click('.dk >> nth=4'); await r.roll(700);
  }),
  title: b => film(b, 'title', { signedOut: true }, async r => { await r.p.evaluate(() => { (document.querySelector('[data-a="go"]') as any).click(); }); await r.quiet(300); await r.p.click('#avatar'); await r.roll(3200); }),
  queue: b => film(b, 'queue', { pending: 3 }, async r => {
    await r.p.click('#queueChip'); await settle(r, async () => !!(await r.p.$('.qd'))); await r.roll(600);
    await r.p.click('.qd [data-a="approve"]'); await r.roll(1500);
  }),
  phone: b => film(b, 'phone', { below: [21, 45] }, async r => {
    await log(r, 'tacos al pastor', 'tacos_al_pastor');
    await r.p.click('[data-a="save"]');
    await settle(r, () => r.p.$eval('#party', (e: any) => !e.hidden));
    await r.roll(9600);
  }, [390, 844]),
};

void (async () => {
  const b = await chromium.launch(), names = process.argv.slice(2).filter(a => !a.startsWith('http'));
  for (const n of names.length ? names : Object.keys(SCENES)) await SCENES[n](b);
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
