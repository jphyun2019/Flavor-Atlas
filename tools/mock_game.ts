// A signed-in game with a mocked backend (no Supabase, no AI, no key), for the scripts that take
// screenshots (shots_cook.ts) and film animations (film.ts).
import { createRequire } from 'node:module';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import CD from '../data/cuisine_data.json';
import { dataFileState, inputsFromData } from '../web/src/game/fromData';
import { coinsOf, derive } from '../web/src/game/rules';
import { addDays, claim, swapped, withPicks, type Goal, type QuestSet } from '../web/src/game/quests';
import { paidForBounties, takeBounty, withBoard } from '../web/src/game/bounty';
import { paidForCourses, setCourse, type Course } from '../web/src/game/course';
import { arrange, buy, spentOn, type Owned } from '../web/src/game/shop';
import { LEVEL_COST, levelFor } from '../web/src/game/tables';
import { publicSave } from '../web/src/game/publicSave';
import { recapPhoto } from './mock_recap';
import { audit } from './ui_audit';
import { socialMock, type SocialKind } from './mock_social';
import { PICKED } from '../web/src/sprite/drafts';
import { EXAMPLES } from '../web/src/sprite/examples';

const require = createRequire('/opt/node22/lib/node_modules/');
export const { chromium } = require('playwright');
export const URL0 = process.argv.find(a => a.startsWith('http')) ?? 'http://localhost:5174/?debug';
const UID = '00000000-0000-4000-8000-0000000000ad';
const NOW = new Date().toISOString();
const HAND = new Set(['bulgogi', 'pajeon', 'sundubu_jjigae', 'jjajangmyeon', 'miyeokguk', 'doenjang_jjigae', 'budae_jjigae', 'gyeran_jjim', 'tteokguk', 'galbitang']);
mkdirSync('build', { recursive: true });
/** The picture used for cook photos: put your own at build/photo.jpg, or a plain one is drawn. */
export const PHOTO = 'build/photo.jpg';
async function photoFile(b: any): Promise<Buffer> {
  if (!existsSync(PHOTO)) {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
    await p.setContent('<body style="margin:0;background:radial-gradient(circle at 50% 55%,#c8501e 0 24%,#8e2f12 25% 38%,#f4efe6 39% 47%,#6d4a34 48%)">');
    writeFileSync(PHOTO, await p.screenshot({ type: 'jpeg', quality: 85 }));
    await p.close();
  }
  return readFileSync(PHOTO);
}

const st = dataFileState();
export const progress = { xp: st.xp, cuisines: st.cuisines, ingredients: st.ingredients, dishes: st.dishes, awards: st.awards };
type Row = Record<string, unknown>;
export const rowOf = (d: (typeof CD.dishes)[number]): Row => ({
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
  profile: { id: UID, chefName: 'Jonny', username: 'jonny', avatarDish: null, homeX: null, homeY: null, favoriteCuisine: 'korean', onboardedAt: NOW, createdAt: '2026-12-16T00:00:00Z', visibility: 'public', showHome: false },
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

/** A dish the player has not cooked, for the "new dish" scenes. */
const NEW_DISH: Row = { id: 'tacos_al_pastor', name: 'Tacos al pastor', native: 'Tacos al pastor', roman: null, english: 'Marinated pork tacos', cuisines: ['mexican'], ingredients: ['cumin', 'guajillo', 'lime'],
  lineage: [], lineage_type: null, lineage_note: null, also: [], note: null, sprite: { v: 1, steps: PICKED.tacos_al_pastor, model: 'hand', chosenBy: 'x', createdAt: NOW }, status: 'live', category: 'street', aliases: [], added_by: null, source: 'research' };
/** Researched dishes already cooked: one with untracked parts and undrawn ingredients, one whose lineage comes from `links`. */
const RESEARCHED: Row[] = [
  { ...NEW_DISH, id: 'hui_guo_rou', name: 'Twice-cooked pork', native: '回锅肉', english: null, cuisines: ['sichuan'], ingredients: ['doubanjiang', 'douchi', 'tianmianjiang', 'soy_sauce', 'shaoxing', 'ginger'], also: ['pork belly', 'garlic sprouts or leek', 'green pepper', 'sugar'], sprite: steps('yakisoba') },
  { ...NEW_DISH, id: 'ramen', name: 'Ramen', native: 'ラーメン', english: null, cuisines: ['japanese'], ingredients: ['soy_sauce', 'chicken_stock', 'nori'], links: [{ type: 'descends', cuisine: 'northern_chinese', note: 'Grew out of Chinese wheat noodle soups sold in Yokohama.' }], sprite: steps('yakisoba') },
];
/** A pretend day with the quests picked for it, one per page. */
interface Day { day: string; sets?: QuestSet[]; courses?: Course[]; bounty?: Goal }
/** The kinds of dishes that quests look at. */
const KIND_OF: Record<string, string> = { sundubu_jjigae: 'stew', doenjang_jjigae: 'stew', miyeokguk: 'soup', bulgogi: 'grill', ramen: 'noodle', gaeng_kari: 'stew' };
/** The save as it stands after `extra` cooks, scored by the real rules; `lift` moves the XP so a level can be crossed. */
function saveWith(extra: string[], lift: number, on?: Day): typeof progress & { gold: number; quests: QuestSet[]; courses: Course[] } {
  const { dishes, cooks: log, data } = inputsFromData(CD);
  dishes.push({ id: NEW_DISH.id as string, cuisines: ['mexican'], flavors: NEW_DISH.ingredients as string[], category: 'street' });
  // on a day with quests they are picked from the save without the new cooks, which are then dated that day
  if (on) {
    for (const d of dishes) d.category ??= KIND_OF[d.id] ?? null;
    const p = { dishes, state: derive(dishes, log, data), size: data.size };
    const level = levelFor(p.state.xp + lift).level;
    on.sets ??= withBoard(withPicks([], p, 'mock3', on.day, level), p, 'mock3', on.day, level);
    // a bounty taken twelve days before, when the page asks for one
    if (on.bounty) on.sets = [...on.sets.filter(s => s.kind !== 'bounty'), { kind: 'bounty', period: on.day.slice(0, 7), taken: { at: `${addDays(on.day, -12)}T00:00:00Z`, day: addDays(on.day, -12) }, quests: [{ slot: 'a', goal: on.bounty, n: 0, done: false }] }];
    on.bounty = undefined;
  }
  // at most four cooks a day, the latest on that day
  const back = (i: number) => addDays(on!.day, -Math.floor((extra.length - 1) / 4) + Math.floor(i / 4));
  const s = derive(dishes, [...log, ...extra.map((dishId, i) => on ? { dishId, at: `${back(i)}T1${i % 4}:00:00-05:00`, loggedAt: `${back(i)}T2${i % 4}:05:00.000Z`, imported: false } : { dishId, at: null, loggedAt: null, imported: true })], data, on?.sets ?? [], on?.courses ?? []);
  return { gold: coinsOf(s.awards), quests: s.quests, courses: s.courses, xp: s.xp + lift, cuisines: s.cuisines, ingredients: s.ingredients, dishes: s.dishes, awards: s.awards };
}
/** The save with some cuisines moved to a star count, to look at what stars unlock. */
const withStars = (s: typeof progress, stars: Record<string, number> = {}): typeof progress => ({ ...s, cuisines: { ...s.cuisines, ...Object.fromEntries(Object.entries(stars).map(([id, n]) => [id, { ...(s.cuisines[id] ?? { points: 0, staples: 0, dishes: 1 }), stars: n }])) } });
/** The save one Korean star earlier. */
const starBack = <T extends typeof progress>(s: T): T => ({ ...s, xp: s.xp - 25, awards: s.awards.filter(k => k !== 'star:korean:3'), cuisines: { ...s.cuisines, korean: { ...s.cuisines.korean, stars: s.cuisines.korean.stars - 1 } } });
/** XP at which a level starts. */
const xpAt = (level: number) => LEVEL_COST.slice(0, level - 1).reduce((a, b) => a + b, 0);

export const errs: string[] = [];
/** Every photo the page sent. */
export const uploads: Buffer[] = [];
export async function page(b: any, w: number, h: number, opts: { pending?: number | null; reward?: unknown; spike?: boolean; clock?: boolean; signedOut?: boolean; /** Star counts to show instead of the scored ones. */ stars?: Record<string, number>; /** Start this far below a level. */ below?: [level: number, xp: number]; /** Photo uploads fail. */ noPhotos?: boolean; /** The new dish, cooked twice, was just approved. */ approved?: boolean; /** Pretend it is this day, with its quests (from 2026-12-28). */ day?: string; /** Cooks already logged that day. */ cooked?: string[]; /** On course to this land since three days before. */ course?: string; /** This bounty was taken twelve days before. */ bounty?: Goal; /** Coins on top of the scored ones. */ coins?: number; /** Already bought. */ shop?: Owned[]; /** Home pin. */ home?: [number, number]; /** The next cook brings the tenth star. */ reach?: boolean; /** Hour of the day on the map, 13 if left out. */ hour?: number; /** Month on the map from 1, now if left out. */ month?: number; /** Open /@<this>: 'mina' has the pretend save, 'broken' fails, the rest do not exist. */ visit?: string; /** Changes to the signed-in chef's profile. */ profile?: Row; /** What the visited chef shows. */ showHome?: boolean; /** The visited chef's profile is private and has not let the visitor in. */ closed?: boolean; /** What is on the Post page. */ social?: SocialKind; /** Postcards or chefs waiting on the admin page. */ reports?: unknown[] } = {}): Promise<any> {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.SCALE ?? 1) });
  p.on('pageerror', (e: Error) => errs.push(e.message));
  if (process.env.AUDIT) {
    const shoot = p.screenshot.bind(p);
    p.screenshot = async (o: { path?: string }) => {
      const found = await p.evaluate(audit) as string[];
      if (found.length) appendFileSync('build/audit.txt', `${o?.path ?? 'picture'} ${w}x${h}\n${found.map(f => `  ${f}`).join('\n')}\n`);
      return shoot(o);
    };
  }
  if (opts.clock) await p.clock.install();
  // the save this page plays with; POST /api/cooks adds to it, and it survives the reload
  const on: Day | undefined = opts.day ? { day: opts.day, bounty: opts.bounty, courses: opts.course ? [{ land: opts.course, legs: [{ from: `${addDays(opts.day, -3)}T00:00:00Z`, day: addDays(opts.day, -3) }], n: 0 }] : [] } : undefined;
  if (opts.day) await p.clock.setFixedTime(new Date(`${opts.day}T19:30:00`));
  const extra: string[] = opts.approved ? [NEW_DISH.id as string, NEW_DISH.id as string] : [...(opts.cooked ?? [])], lift = opts.below ? xpAt(opts.below[0]) - opts.below[1] - progress.xp : 0;
  let shop = opts.shop ?? [];
  const social = socialMock(opts.social ?? 'empty');
  p.social = social;
  if (opts.closed) social.close();
  const level = () => levelFor(saveWith(extra, lift, on).xp).level;
  const wallet = () => { const s = saveWith(extra, lift, on); return coinsOf(s.awards) + social.coins() + (opts.coins ?? 0) - spentOn(shop) - paidForCourses(s.courses) - paidForBounties(s.quests); };
  let notices: unknown[] = [];
  if (opts.approved) {
    const was = saveWith([], lift), waiting = { cooks: 2, rewarded: 0, staple: false, first: null };
    notices = [{ id: UID, kind: 'approved', dish: NEW_DISH.id, into: null, createdAt: NOW, reward: { before: { ...was, dishes: { ...was.dishes, [NEW_DISH.id as string]: waiting } }, after: saveWith(extra, lift) } }];
  }
  p.setDefaultTimeout(90000);
  if (!opts.signedOut) await p.addInitScript(([uid, reward]: [string, unknown]) => {
    const exp = Math.floor(Date.now() / 1000) + 86400;
    localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x', refresh_token: 'y', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: { id: uid, aud: 'authenticated', role: 'authenticated' } }));
    if (reward) sessionStorage.setItem('fa.reward', JSON.stringify(reward));
  }, [UID, opts.reward ?? null]);
  const photo = await photoFile(b);
  let c3Photo: string | null = 'me/c3/a.jpg';
  await p.route('https://mock.supabase.test/**', async (r: any) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/storage/v1/object/sign/cook-photos') {
      const paths = r.request().postDataJSON().paths as string[];
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(paths.map(path => ({ path, error: null, signedURL: `/object/sign/cook-photos/${path}?token=t` }))) });
      return;
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/')) { await r.fulfill({ status: 200, contentType: 'image/jpeg', body: recapPhoto(u.pathname) ?? photo }); return; }
    const sel = u.searchParams.get('select') ?? '';
    const one = (r.request().headers().accept ?? '').includes('vnd.pgrst.object');
    let body: unknown = [];
    if (u.pathname.endsWith('/cooks')) {
      body = sel.startsWith('dish') ? [...cooks, ...RESEARCHED.map(d => ({ dish: d.id })), ...extra.map(dish => ({ dish }))] : [
        { id: 'c3', cooked_at: '2026-12-15T23:10:00Z', note: 'Added extra garlic, less sugar.', imported: false, photo_path: c3Photo },
        { id: 'c2', cooked_at: '2026-12-02T00:30:00Z', note: null, imported: false, private: opts.social === 'full' },
        { id: 'c1', cooked_at: null, note: null, imported: true },
      ];
    } else if (u.pathname.endsWith('/dishes')) {
      const idIn = u.searchParams.get('id') ?? '';
      if (u.searchParams.get('source') === 'eq.player') body = PLAYER_DISHES;
      else if (idIn.startsWith('in.')) { const ids = new Set(idIn.slice(4, -1).split(',')); body = [...CD.dishes.filter(d => ids.has(d.id)).map(rowOf), ...[...PLAYER_DISHES, ...RESEARCHED, NEW_DISH].filter(d => ids.has(d.id as string))]; }
      else if (idIn.startsWith('eq.')) { const id = idIn.slice(3); body = id === NEW_DISH.id ? NEW_DISH : { id, name: id, cuisines: ['korean'], status: 'live', sprite: null, aliases: [] }; }
    }
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one && Array.isArray(body) ? body[0] ?? null : body) });
  });
  await p.route('**/api/**', async (r: any) => {
    const path = new URL(r.request().url()).pathname;
    if (path.startsWith('/api/social/chef/')) {
      const s = { ...withStars(saveWith(extra, lift, on), opts.stars), shop }, show = opts.showHome ?? false, name = opts.closed ? 'nobody' : path.split('/').pop();
      const chef = publicSave({ chefName: 'Mina', username: 'mina', avatarDish: 'sundubu_jjigae', favoriteCuisine: 'korean', showHome: show }, s as any, Object.keys(s.dishes), show ? 'korean' : null);
      await r.fulfill({ status: name === 'mina' ? 200 : name === 'broken' ? 500 : 404, contentType: 'application/json', body: JSON.stringify(name === 'mina' ? { chef, followers: 12, following: 8 } : { error: 'no chef here' }) });
      return;
    }
    if (path.startsWith('/api/social/')) {
      const u = new URL(r.request().url()), body = r.request().method() === 'POST' ? r.request().postDataJSON() : null, [status, out] = social.answer(path, r.request().method(), u.searchParams, body);
      if (out.coins) { const s = saveWith(extra, lift, on); out.progress = { ...s, gold: wallet() }; }
      await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(out) });
      return;
    }
    if (path === '/api/profile' && r.request().method() === 'PATCH' && !r.request().postDataJSON().seenNotices) {
      const { home: _h, onboarded: _o, ...rest } = r.request().postDataJSON();
      if (rest.username === 'taken') { await r.fulfill({ status: 409, contentType: 'application/json', body: '{"error":"that username is taken"}' }); return; }
      opts.profile = { ...opts.profile, ...rest };
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: { ...me(null).profile, ...opts.profile } }) });
      return;
    }
    if (path === '/api/cooks' && r.request().method() === 'POST') {
      social.asked.push(`cook ${JSON.stringify(r.request().postDataJSON())}`);
      const dish = r.request().postDataJSON().dish as string, before = opts.reach ? starBack(saveWith(extra, lift, on)) : saveWith(extra, lift, on);
      extra.push(dish);
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cook: { id: 'n', dish }, before, progress: saveWith(extra, lift, on) }) });
      return;
    }
    if (path.startsWith('/api/cooks/') && r.request().method() === 'PATCH') {
      if ((r.request().headers()['content-type'] ?? '') !== 'image/jpeg' && 'private' in r.request().postDataJSON()) { social.asked.push(`private ${path.split('/').pop()}`); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"private":true}' }); return; }
      const sent = (r.request().headers()['content-type'] ?? '') === 'image/jpeg', buf = r.request().postDataBuffer() as Buffer | null;
      if (sent) uploads.push(buf ?? Buffer.alloc(0));
      const path2 = sent ? `me/${path.split('/').pop()}/${uploads.length}.jpg` : null;
      if (path.endsWith('/c3') && !opts.noPhotos) c3Photo = path2;
      await r.fulfill({ status: opts.noPhotos ? 500 : 200, contentType: 'application/json', body: JSON.stringify(opts.noPhotos ? { error: 'server error' } : { photo: path2 }) });
      return;
    }
    if (path === '/api/profile' && r.request().postDataJSON()?.seenNotices) notices = [];
    if (path === '/api/me' && r.request().method() === 'POST') {
      const body = r.request().postDataJSON(), r0 = (status: number, b: unknown) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
      if (body.buy || body.arrange) {
        const lands = withStars(progress, opts.stars).cuisines, r = body.buy ? buy(shop, body.buy, wallet(), lands, level()) : { owned: arrange(shop, body.arrange.n, body.arrange, lands) };
        if ('no' in r || !r.owned) { await r0(409, { error: 'no' }); return; }
        shop = r.owned;
        await r0(200, { progress: { ...withStars(saveWith(extra, lift, on), opts.stars), gold: wallet(), shop } });
        return;
      }
      if (body.course) {
        const was = saveWith(extra, lift, on), r = setCourse(was.courses, body.course, wallet(), was.cuisines, `${on!.day}T00:30:00Z`, on!.day, level());
        if ('no' in r) { await r0(409, { error: r.no }); return; }
        on!.courses = r.courses;
        await r0(200, { progress: { ...saveWith(extra, lift, on), gold: wallet() } });
        return;
      }
      if (body.bounty) {
        const r = takeBounty(saveWith(extra, lift, on).quests, body.bounty, wallet(), `${on!.day}T00:30:00Z`, on!.day, level());
        if ('no' in r) { await r0(409, { error: r.no }); return; }
        on!.sets = r.sets;
        await r0(200, { progress: { ...saveWith(extra, lift, on), gold: wallet() } });
        return;
      }
      if (body.claim) on!.sets = claim(saveWith(extra, lift, on).quests, body.claim)!;
      const { period, slot } = body.swap ?? {}, { dishes, cooks: log, data } = inputsFromData(CD);
      if (body.swap) on!.sets = swapped(on!.sets!, { dishes, state: derive(dishes, log, data), size: data.size }, 'mock', period, slot, NOW, level())!;
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ progress: { ...saveWith(extra, lift, on), gold: wallet() } }) });
      return;
    }
    const map: Record<string, unknown> = {
      '/api/me': { ...me(opts.pending ?? null), profile: { ...me(null).profile, ...(opts.home ? { homeX: opts.home[0], homeY: opts.home[1] } : {}), ...opts.profile }, notices, progress: { ...withStars(saveWith(extra, lift, on), opts.stars), gold: wallet(), shop } }, '/api/sprites/draft': OPTIONS, '/api/admin/pending': { ...QUEUE, reports: opts.reports ?? [] },
      '/api/dishes/check': { verdict: 'new', checkId: 'k1', reason: 'A Korean home side dish of potatoes braised with soy and garlic; not on the list yet.', close: [{ id: 'gamja_jorim', name: 'Gamja jorim', native: '감자조림', cuisines: ['korean'], sprite: null }],
        draft: { cuisine: 'korean', name: 'Gamja bokkeum', native: '감자볶음', roman: 'gamja bokkeum', english: 'Stir-fried potato strips', category: 'side', ingredients: ['sesame_oil', 'garlic'] } },
    };
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(map[path] ?? (path.startsWith('/api/admin/sprites/') ? OPTIONS : {})) });
  });
  await p.goto(`${opts.visit === undefined ? URL0 : URL0.replace('/?', `/@${opts.visit}?`)}&hour=${opts.hour ?? 13}${opts.month ? `&month=${opts.month}` : ''}${opts.spike ? '&spike' : ''}`);
  await p.waitForFunction(() => (window as any).__fa && (window as any).__fa.ready(), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  return p;
}

