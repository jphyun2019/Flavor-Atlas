// Screenshots of the cook-logging screens with a mocked backend (no Supabase, no AI, no key).
// usage: start the dev server with mock Supabase settings, then run this:
//   (cd web && VITE_SUPABASE_URL=https://mock.supabase.test VITE_SUPABASE_ANON_KEY=anon npx vite --port 5174)
//   npx --prefix web vite-node tools/shots_cook.ts [url]
// Writes build/cook_*.png and reports page errors.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import CD from '../data/cuisine_data.json';
import { dataFileState } from '../web/src/game/fromData';
import { EXAMPLES } from '../web/src/sprite/examples';

const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const URL0 = process.argv[2] ?? 'http://localhost:5174/?debug';
const UID = '00000000-0000-4000-8000-0000000000ad';
const NOW = new Date().toISOString();
const HAND = new Set(['bulgogi', 'pajeon', 'sundubu_jjigae', 'jjajangmyeon', 'miyeokguk', 'doenjang_jjigae', 'budae_jjigae', 'gyeran_jjim', 'tteokguk', 'galbitang']);
mkdirSync('build', { recursive: true });

const st = dataFileState();
const progress = { xp: st.xp, cuisines: st.cuisines, ingredients: st.ingredients, dishes: st.dishes };
type Row = Record<string, unknown>;
const rowOf = (d: (typeof CD.dishes)[number]): Row => ({
  id: d.id, name: d.name, native: d.native, english: d.english ?? null, roman: (d as Row).roman ?? null, cuisines: [d.cuisine],
  ingredients: d.flavors, lineage: d.lineage ?? [], lineage_type: (d as Row).lineageType ?? null, lineage_note: (d as Row).lineageNote ?? null,
  also: d.also ?? [], note: null, sprite: HAND.has(d.id) ? { v: 0, handmade: true } : null, status: 'live', category: null, aliases: [], added_by: null, source: 'research',
});
const steps = (k: string) => ({ v: 1, steps: EXAMPLES[k], model: 'claude-opus-5-5', chosenBy: 'x', createdAt: NOW });
const PLAYER_DISHES: Row[] = [
  { id: 'gamja_jorim', name: 'Gamja jorim', native: '감자조림', roman: 'gamja jorim', english: 'Soy-braised potatoes', cuisines: ['korean'], category: 'side', status: 'live', aliases: ['braised potatoes'], sprite: steps('bulgogi'), added_by: 'someone', source: 'player' },
  { id: 'kimchi_jeon', name: 'Kimchi jeon', native: '김치전', roman: 'kimchijeon', english: 'Kimchi pancake', cuisines: ['korean'], category: 'snack', status: 'pending', aliases: [], sprite: steps('pajeon'), added_by: UID, source: 'player' },
];
const cooks = CD.dishes.flatMap(d => Array.from({ length: d.count }, () => ({ dish: d.id })));
const me = (pending: number | null) => ({
  profile: { id: UID, chefName: 'Jonny', username: 'jonny', avatarDish: null, homeX: null, homeY: null, favoriteCuisine: 'korean', onboardedAt: NOW, createdAt: '2026-12-16T00:00:00Z' },
  progress, notices: [], ai: pending === null ? { checks: 2, sprites: 4 } : { checks: null, sprites: null },
  ...(pending === null ? {} : { pendingCount: pending }),
});
const OPTIONS = { draftId: 'd1', options: [EXAMPLES.yakisoba, EXAMPLES.carbonara, EXAMPLES.gaeng_phet], setsLeft: 3 };
const QUEUE = {
  groups: [
    { dishes: [
      { ...PLAYER_DISHES[1], cuisines: ['korean'], ingredients: ['gochugaru', 'sesame_oil'], addedBy: UID, players: 2, createdAt: NOW,
        proposal: { input: { name: 'kimchi jeon', description: 'pancake with kimchi in the batter' }, check: 'c', reason: 'A common Korean pancake made with aged kimchi, distinct from pajeon.', close: ['pajeon', 'bindaetteok'], createdAt: NOW } },
      { ...PLAYER_DISHES[1], id: 'kimchijeon', name: 'Kimchijeon', sprite: steps('miyeokguk'), cuisines: ['korean'], ingredients: [], addedBy: 'other', players: 1, createdAt: NOW,
        proposal: { input: { name: 'kimchijeon' }, check: 'c', reason: 'Korean kimchi pancake.', close: ['pajeon'], createdAt: NOW } },
    ] },
    { dishes: [
      { id: 'chicken_adobo_sa_gata', name: 'Adobo sa gata', native: null, roman: null, english: 'Adobo in coconut milk', cuisines: ['filipino'], category: 'braise', status: 'pending', aliases: [], sprite: steps('gaeng_phet'), ingredients: [], addedBy: 'other', players: 1, createdAt: NOW,
        proposal: { input: { name: 'adobo sa gata' }, check: 'c', reason: 'A Bicolano adobo variant braised in coconut milk.', close: ['adobo'], createdAt: NOW } },
    ] },
  ],
};

async function page(b: any, w: number, h: number, opts: { pending?: number | null; reward?: unknown; spike?: boolean } = {}): Promise<any> {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e: Error) => errs.push(e.message));
  await p.addInitScript(([uid, reward]: [string, unknown]) => {
    const exp = Math.floor(Date.now() / 1000) + 86400;
    localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x', refresh_token: 'y', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: { id: uid, aud: 'authenticated', role: 'authenticated' } }));
    if (reward) sessionStorage.setItem('fa.reward', JSON.stringify(reward));
  }, [UID, opts.reward ?? null]);
  await p.route('https://mock.supabase.test/**', async (r: any) => {
    const u = new URL(r.request().url()), sel = u.searchParams.get('select') ?? '';
    const one = (r.request().headers().accept ?? '').includes('vnd.pgrst.object');
    let body: unknown = [];
    if (u.pathname.endsWith('/cooks')) {
      body = sel.startsWith('dish') ? cooks : [
        { id: 'c3', cooked_at: '2026-12-15T23:10:00Z', note: 'Added extra garlic, less sugar.', imported: false },
        { id: 'c2', cooked_at: '2026-12-02T00:30:00Z', note: null, imported: false },
        { id: 'c1', cooked_at: null, note: null, imported: true },
      ];
    } else if (u.pathname.endsWith('/dishes')) {
      const idIn = u.searchParams.get('id') ?? '';
      if (u.searchParams.get('source') === 'eq.player') body = PLAYER_DISHES;
      else if (idIn.startsWith('in.')) { const ids = new Set(idIn.slice(4, -1).split(',')); body = [...CD.dishes.filter(d => ids.has(d.id)).map(rowOf), ...PLAYER_DISHES.filter(d => ids.has(d.id as string))]; }
      else if (idIn.startsWith('eq.')) { const id = idIn.slice(3); body = { id, name: id, cuisines: ['korean'], status: 'live', sprite: null, aliases: [] }; }
    }
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one && Array.isArray(body) ? body[0] ?? null : body) });
  });
  await p.route('**/api/**', async (r: any) => {
    const path = new URL(r.request().url()).pathname;
    const map: Record<string, unknown> = {
      '/api/me': me(opts.pending ?? null), '/api/sprites/draft': OPTIONS, '/api/admin/pending': QUEUE,
      '/api/dishes/check': { verdict: 'new', checkId: 'k1', reason: 'A Korean home side dish of potatoes braised with soy and garlic; not on the list yet.', close: [{ id: 'gamja_jorim', name: 'Gamja jorim', native: '감자조림', cuisines: ['korean'], sprite: null }],
        draft: { cuisine: 'korean', name: 'Gamja bokkeum', native: '감자볶음', roman: 'gamja bokkeum', english: 'Stir-fried potato strips', category: 'side', ingredients: ['sesame_oil', 'garlic'] } },
    };
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(map[path] ?? (path.startsWith('/api/admin/sprites/') ? OPTIONS : {})) });
  });
  await p.goto(URL0 + (opts.spike ? '&spike' : ''));
  await p.waitForFunction(() => (window as any).__fa && (window as any).__fa.ready(), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  return p;
}

const errs: string[] = [];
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
