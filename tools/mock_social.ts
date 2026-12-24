// A pretend Post page for mock_game.ts: three chefs with postcards, and answers that change as buttons are pressed.
import CD from '../data/cuisine_data.json';
import { PERIOD, recapData, type RecapKind } from './mock_recap';
import type { PostView } from '../web/src/game/publicPost';
import { levelFor } from '../web/src/game/tables';
import { EXAMPLES } from '../web/src/sprite/examples';

/** full: a busy page; empty: nobody followed; quiet: chefs who have not cooked; closed: the player never chose who sees their map; private: a private profile with two chefs asking to follow; broken: nothing loads. */
export type SocialKind = 'full' | 'empty' | 'quiet' | 'closed' | 'private' | 'broken';
export const PHOTO_URL = 'https://mock.supabase.test/storage/v1/object/sign/cook-photos/x.jpg?token=t';

const person = (name: string, avatarDish: string | null, level: number) => ({ name, username: name.toLowerCase().replace(/[^a-z0-9]/g, ''), avatarDish, level, rank: levelFor(0).rank });
const MINA = { ...person('Mina', 'sundubu_jjigae', 14), rank: 'Line Cook' }, THEO = { ...person('Theo', 'bulgogi', 6), rank: 'Prep Cook' }, ANA = { ...person('Ana Lucía Fernández', 'japchae', 27), username: 'analucia_fernandez20', rank: 'Sous Chef' };
const ME = { ...person('Jonny', null, 21), rank: 'Sous Chef' };
const FANS = ['Ravi', 'Bo', 'Emi', 'Sam', 'Lena', 'Kofi', 'Ines'].map((n, i) => ({ ...person(`${n}`, ['pajeon', 'galbitang', null][i % 3], 3 + i), username: `${n.toLowerCase()}_cooks` }));
const own = (id: string) => { const d = CD.dishes.find(x => x.id === id)!; return { id, name: d.name, native: d.native, land: d.cuisine, flavors: d.flavors, sprite: { v: 0, handmade: true } }; };
const OTHER = {
  carbonara: { id: 'carbonara', name: 'Carbonara', native: 'Spaghetti alla carbonara', land: 'italian', flavors: ['parmesan', 'black_pepper'], sprite: { v: 1, steps: EXAMPLES.carbonara } },
  gaeng_phet: { id: 'gaeng_phet', name: 'Red curry', native: 'แกงเผ็ด', land: 'thai', flavors: ['coconut_milk', 'fish_sauce', 'lemongrass'], sprite: { v: 1, steps: EXAMPLES.gaeng_phet } },
  yakisoba: { id: 'yakisoba', name: 'Yakisoba', native: '焼きそば', land: 'japanese', flavors: ['soy_sauce', 'nori'], sprite: { v: 1, steps: EXAMPLES.yakisoba } },
};
let n = 0;
const card = (chef: PostView['chef'], dish: PostView['dish'], date: string, over: Partial<PostView> = {}): PostView => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, chef, dish, note: null, date, posted: `${date}T20:00:00.000Z`, nth: 1, stars: 1, earned: [`cook:${dish.id}:1`],
  photo: null, likes: 0, liked: false, likers: [], saved: false, after: null, mine: false, ...over,
});
const LONG = 'Swapped half the gochugaru for smoked paprika because we ran out, and it turned out darker and sweeter. Next time add the tofu in the last five minutes so it does not break apart, and make double the rice.';
const feedCards = () => [
  card(MINA, own('sundubu_jjigae'), '2026-12-23', { note: 'Extra clams this time.', photo: PHOTO_URL, nth: 4, stars: 4, earned: ['cook:sundubu_jjigae:4', 'star:korean:4'], likes: 3, likers: ['Theo'] }),
  card(THEO, OTHER.carbonara, '2026-12-23', { earned: ['cook:carbonara:1', 'cuisine:italian', 'star:italian:1'], likes: 1 }),
  card(ANA, OTHER.gaeng_phet, '2026-12-22', { note: LONG, stars: 2, nth: 2, earned: ['cook:gaeng_phet:2'], likes: 12, liked: true, likers: ['Mina', 'Theo'], after: { name: 'Mina', username: 'mina' } }),
  card(ANA, OTHER.yakisoba, '2026-12-22', { stars: 3, earned: ['cook:yakisoba:1', 'rank:Sous Chef'] }),
  card(ANA, own('doenjang_jjigae'), '2026-12-22', { stars: 5, earned: [], nth: 7 }),
  card(MINA, own('pajeon'), '2026-12-21', { note: 'Crispy edges need more oil than you think.', stars: 4, nth: 3, earned: ['cook:pajeon:3', 'staple:pajeon'], saved: false }),
];

/** The card behind the link in shots_visit.ts. */
export const VISIT = card(MINA, own('pajeon'), '2026-12-21', { note: 'Crispy edges need more oil than you think.', stars: 4, nth: 3, earned: ['cook:pajeon:3'], likes: 2 });

export function socialMock(kind: SocialKind) {
  const full = kind === 'full' || kind === 'private';
  let cards = full ? feedCards() : [], coins = 0;
  const minePosts = full ? [card(ME, own('bulgogi'), '2026-12-23', { mine: true, likes: 5, likers: ['Mina', 'Theo', 'Ravi', 'Bo', 'Emi'], stars: 3, note: 'Less sugar than last time.', nth: 6, earned: ['cook:bulgogi:6'] }), card(ME, own('miyeokguk'), '2026-12-20', { mine: true, stars: 3, nth: 2 })] : [];
  const none = kind === 'empty' || kind === 'closed';
  let following = none ? [] : [MINA, THEO, ANA].map((c, i) => ({ ...c, follows: kind !== 'private' || i < 2, asked: kind === 'private' && i === 2 })), requests = kind === 'private' ? FANS.slice(5) : [], blocked: { name: string; username: string }[] = [], look = { me: false, follows: false, asked: false, blocked: false, canBlock: kind === 'private', closed: false, name: 'Mina' };
  let fans = full ? FANS.slice(0, kind === 'private' ? 5 : 7) : [];
  let saved: { id: string; name: string; native: string | null; land: string; from: string | null }[] = kind === 'full' ? [{ id: 'yakisoba', name: 'Yakisoba', native: '焼きそば', land: 'japanese', from: 'Ana Lucía Fernández' }, { id: 'carbonara', name: 'Carbonara', native: null, land: 'italian', from: null }] : [];
  const all = [...FANS, MINA, THEO, ANA];
  /** Every request, for the script to check. */
  const asked: string[] = [];
  return {
    asked, close() { look = { ...look, closed: true }; }, coins: () => coins,
    answer(path: string, method: string, q: URLSearchParams, body: any): [number, any] {
      const what = path.replace('/api/social/', ''), one = /^(view|open)\/(.*)/.exec(what), follows = (u: string) => following.some(f => f.username === u && f.follows), waiting = (u: string) => following.some(f => f.username === u && f.asked);
      const stand = <T extends { username: string }>(c: T) => ({ ...c, follows: follows(c.username), asked: waiting(c.username) });
      asked.push(`${method} ${what}${body ? ` ${JSON.stringify(body)}` : ''}`);
      if (kind === 'broken' && what !== 'mail') return [500, { error: 'server error' }];
      if (one) { const p = [...cards, ...minePosts, VISIT].find(x => x.id === one[2]); return p ? [200, { post: p }] : [404, { error: 'gone' }]; }
      if (what === 'mail') return [200, { recaps: kind === 'full' ? [{ period: '2027', cooks: 160 }, { period: '2026-12', cooks: 7 }, ...(['busy', 'plain', 'few'] as const).map(k => ({ period: PERIOD[k], cooks: recapData(k).cooks.length }))] : [], boats: full ? [{ post: cards[0].id, name: 'Mina', land: 'korean', boat: 'dhow' }, { post: cards[1].id, name: 'Theo', land: 'italian', boat: null }, { post: cards[2].id, name: 'Ana Lucía Fernández', land: 'thai', boat: 'gondola' }] : [], posts: full ? 4 : 0, followers: full ? 2 : 0, requests: requests.length, saved, counts: { followers: fans.length, following: following.length } }];
      if (what.startsWith('recap/')) { const k = (Object.keys(PERIOD) as RecapKind[]).find(x => PERIOD[x] === what.slice(6)); return k ? [200, { recap: recapData(k) }] : [404, { error: 'no recap for that time' }]; }
      if (what === 'feed') return [200, { posts: q.get('before') ? [] : cards, next: null, following: following.length }];
      if (what === 'mine') return [200, { posts: minePosts, next: null, open: kind !== 'closed', after: kind === 'full' ? [card(THEO, own('bulgogi'), '2026-12-22', { after: { name: 'Jonny', username: 'jonny' } })] : [] }];
      if (what === 'people') return [200, { following, followers: fans.map(stand), requests: requests.map(stand), closed: kind === 'private', blocked }];
      if (what === 'chefs') return [200, { chefs: all.filter(c => c.username.startsWith(q.get('q')!.toLowerCase())).map(stand) }];
      if (what.startsWith('look/')) return [200, look];
      if (what.startsWith('posted/')) return [200, { cooks: kind === 'full' ? ['c3'] : [] }];
      const p = cards.find(x => x.id === body?.post);
      if (what === 'follow') {
        const c = all.find(x => x.username === body.name);
        // Mina's profile is private in the pretend visit that is not let in
        const waits = look.closed || c?.username === 'ravi_cooks' && kind === 'private';
        look = { ...look, follows: body.on && !waits, asked: body.on && waits };
        following = body.on && c ? [{ ...c, follows: !waits, asked: waits }, ...following.filter(f => f.username !== body.name)] : following.filter(f => f.username !== body.name);
        return [200, { follows: body.on && !waits, asked: body.on && waits }];
      }
      if (what === 'answer') {
        const c = FANS.find(x => x.username === body.name)!;
        requests = requests.filter(x => x !== c);
        fans = body.accept ? [c, ...fans] : fans.filter(x => x !== c);
        return [200, { ok: true }];
      }
      if (what === 'like') { if (!p) return [404, { error: 'gone' }]; const pays = body.on && !p.liked; p.liked = body.on; if (pays) coins++; return [200, { liked: body.on, coins: pays ? 1 : 0 }]; }
      if (what === 'save') { if (body.on === false) saved = saved.filter(s => s.id !== body.dish); else saved = [{ id: p!.dish.id, name: p!.dish.name, native: p!.dish.native, land: p!.dish.land, from: p!.chef.name }, ...saved]; return [200, { saved }]; }
      if (what === 'block') {
        const c = all.find(x => x.username === body.name);
        look = { ...look, follows: false, asked: false, blocked: body.on };
        blocked = body.on && c ? [{ name: c.name, username: c.username }] : [];
        if (body.on) { cards = cards.filter(x => x.chef.username !== body.name); following = following.filter(f => f.username !== body.name); }
        return [200, { blocked: body.on }];
      }
      return [200, { ok: true }];
    },
  };
}
