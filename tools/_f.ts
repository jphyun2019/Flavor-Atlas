import { chromium, errs, page } from './mock_game';
(async () => { const b = await chromium.launch();
  await Promise.all([['d', 1280, 800], ['p', 390, 844]].map(async ([n, w, h]: any) => { const p = await page(b, w, h);
    await p.screenshot({ path: `build/f_${n}_home.png` });
    await p.evaluate(() => { const f = (window as any).__fa, H = f.HB.korean; f.select(H); f.focusOn(H); }); await p.waitForTimeout(2500); await p.screenshot({ path: `build/f_${n}_korea.png` });
    if (n === 'd') { await p.evaluate(() => { const f = (window as any).__fa; f.select(null); f.fly({ cx: f.HB.italian.x, cy: f.HB.italian.y, S: 0.8 }); }); await p.waitForTimeout(2500); await p.screenshot({ path: 'build/f_eu.png' });
      await p.click('#avatar'); await p.waitForTimeout(1200); await p.screenshot({ path: 'build/f_prof.png' }); } }));
  console.log(errs); await b.close(); })();
