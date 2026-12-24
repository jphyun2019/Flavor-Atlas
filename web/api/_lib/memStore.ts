// In-memory Store for tests.
import type { Size } from '../../src/game/types.js';
import type { AiCallEnd, AiCallStart, CatalogDish, CookRow, Dated, DishCheck, Notice, PendingDish, PostRow, Profile, ProgressRow, ReportRow, SavedDish, SocialAct, SpriteDraft, Store } from './store.js';
import { TakenError } from './store.js';
import { normName } from './validate.js';

type SeedDish = Pick<CatalogDish, 'id' | 'name' | 'cuisines' | 'ingredients' | 'status' | 'source' | 'addedBy'> & Partial<CatalogDish> & { proposal?: PendingDish['proposal'] };

export interface MemSeed {
  sizes: Record<string, Size>;
  dishes: SeedDish[];
  ingredients: { id: string; name: string; status: 'live' | 'hidden' }[];
}

const DEFAULT: MemSeed = {
  sizes: { korean: 3, japanese: 3, peruvian: 2 },
  dishes: [
    { id: 'bulgogi', name: 'Bulgogi', cuisines: ['korean'], ingredients: ['soy_sauce'], status: 'live', source: 'research', addedBy: null, sprite: { v: 0, handmade: true } },
    { id: 'japchae', name: 'Japchae', cuisines: ['korean'], ingredients: ['soy_sauce', 'sesame_oil'], status: 'live', source: 'research', addedBy: null },
    { id: 'old_dish', name: 'Old dish', cuisines: ['korean'], ingredients: [], status: 'hidden', source: 'player', addedBy: null },
  ],
  ingredients: [
    { id: 'soy_sauce', name: 'Soy sauce', status: 'live' },
    { id: 'sesame_oil', name: 'Sesame oil', status: 'live' },
  ],
};

export function memStore(seed: Partial<MemSeed> = {}): Store & {
  cookRows: (CookRow & { deleted?: boolean })[]; catalog: CatalogDish[]; aiRows: (AiCallStart & Partial<AiCallEnd> & { id: string })[];
  photos: Map<string, Uint8Array>; postRows: PostRow[]; reportRows: (ReportRow & { resolvedAt: string | null })[];
} {
  const s = { ...DEFAULT, ...seed };
  const catalog: (CatalogDish & Partial<Pick<PendingDish, 'proposal' | 'createdAt'>>)[] = s.dishes.map(d => ({
    sprite: null, aliases: [], category: null, rarity: null, native: null, roman: null, english: null, ...structuredClone(d),
  }));
  const drafts: SpriteDraft[] = [];
  const ai: (AiCallStart & Partial<AiCallEnd> & { id: string })[] = [];
  const notices: (Notice & { player: string; seenAt: string | null })[] = [];
  const checks: DishCheck[] = [];
  const nameKey = (name: string, cuisines: string[]) => `${normName(name)}|${cuisines[0]}`;
  const ings = s.ingredients.map(i => ({ ...i }));
  const cookRows: (CookRow & { deleted?: boolean })[] = [];
  const photos = new Map<string, Uint8Array>();
  const progress = new Map<string, ProgressRow>();
  const profiles = new Map<string, Profile>();
  const postRows: PostRow[] = [];
  const followRows: { follower: string; followed: string; at: string; pending: boolean }[] = [], blockRows: { player: string; blocked: string }[] = [];
  const likeRows: { player: string; post: string; at: string; undone: boolean }[] = [], saveRows: (SavedDish & { player: string })[] = [];
  const reportRows: (ReportRow & { resolvedAt: string | null })[] = [], seen = new Map<string, string>(), actRows: { player: string; act: string; at: string }[] = [];
  const drop = <T>(rows: T[], gone: (r: T) => boolean) => { for (let i = rows.length - 1; i >= 0; i--) if (gone(rows[i])) rows.splice(i, 1); };
  const shown = (p: PostRow) => p.postedAt !== null && p.hiddenAt === null;
  const newest = (a: PostRow, b: PostRow) => b.postedAt!.localeCompare(a.postedAt!);
  const about = (r: ReportRow, of?: { post: string } | { chef: string }) => !of || ('post' in of ? r.post === of.post : r.chef === of.chef);
  const clone = <T>(x: T): T => structuredClone(x);
  return {
    cookRows, catalog, aiRows: ai, photos, postRows, reportRows,
    async cuisineSizes() { return { ...s.sizes }; },
    async dishes(ids) { return catalog.filter(d => ids.includes(d.id)).map(clone); },
    async findDishByName(name, cuisine) {
      return clone(catalog.find(d => normName(d.name) === normName(name) && d.cuisines[0] === cuisine) ?? null);
    },
    async dishIdTaken(id) { return catalog.some(d => d.id === id); },
    async insertDish(id, d, addedBy) {
      const row: CatalogDish = {
        id, name: d.name, cuisines: d.cuisines, ingredients: d.ingredients, status: 'live', source: 'player', addedBy,
        sprite: null, aliases: [], category: d.category, rarity: null, native: d.native ?? null, roman: d.roman ?? null, english: d.english ?? null,
      };
      catalog.push(row);
      return clone(row);
    },
    async findIngredientByName(name) {
      const i = ings.find(x => normName(x.name) === normName(name));
      return i ? { id: i.id } : null;
    },
    async ingredientIdTaken(id) { return ings.some(i => i.id === id); },
    async ingredientIds(ids) { return ings.filter(i => i.status === 'live' && ids.includes(i.id)).map(i => i.id); },
    async insertIngredient(id, i) { ings.push({ id, name: i.name, status: 'live' }); return { id }; },
    async deletedCooks(player) { return cookRows.filter(c => c.player === player && c.deleted && !c.imported).map(({ deleted: _d, ...c }) => clone(c)); },
    async cooks(player) { return cookRows.filter(c => c.player === player && !c.deleted).map(({ deleted: _d, ...c }) => clone(c)); },
    async cooksLoggedSince(player, since, imported = false) {
      return cookRows.filter(c => c.player === player && c.imported === imported && c.loggedAt !== null && c.loggedAt >= since).length;
    },
    async insertCook(c) {
      if (c.clientId && cookRows.some(x => x.player === c.player && x.clientId === c.clientId)) throw new TakenError('client id used');
      const row = { ...c, id: crypto.randomUUID(), photo: null, private: c.private ?? false };
      cookRows.push(row);
      return clone(row);
    },
    async cookByClientId(player, clientId) {
      const c = cookRows.find(x => x.player === player && x.clientId === clientId);
      if (!c) return null;
      const { deleted: _d, ...row } = c;
      return clone(row);
    },
    async deleteCook(player, id) {
      const c = cookRows.find(x => x.id === id && x.player === player && !x.deleted);
      if (!c) return false;
      c.deleted = true;
      return true;
    },
    async putPhoto(path, jpeg) { photos.set(path, jpeg); },
    async removePhoto(path) { photos.delete(path); },
    async setCookPhoto(player, id, was, path) {
      const c = cookRows.find(x => x.id === id && x.player === player && !x.deleted && x.photo === was);
      if (!c) return false;
      c.photo = path;
      return true;
    },
    async progress(player) { return clone(progress.get(player) ?? null); },
    async saveProgress(p, was) {
      if (was !== undefined && (progress.get(p.player)?.updatedAt ?? null) !== was) return false;
      progress.set(p.player, clone(p));
      return true;
    },
    async players() { return [...new Set([...cookRows.map(c => c.player), ...profiles.keys()])]; },
    async profile(player) { return clone(profiles.get(player) ?? null); },
    async profileByUsername(name) {
      return clone([...profiles.values()].find(p => p.username === name) ?? null);
    },
    async upsertProfile(p) {
      const old = profiles.get(p.id) ?? { id: p.id, chefName: null, username: null, avatarDish: null, homeX: null, homeY: null, favoriteCuisine: null, visibility: null, showHome: false, hiddenAt: null, onboardedAt: null, createdAt: '2026-12-16T00:00:00.000Z' };
      const row = { ...old, ...p };
      if (row.username && [...profiles.values()].some(o => o.id !== p.id && o.username === row.username)) throw new TakenError('username taken');
      profiles.set(p.id, row);
      return clone(row);
    },

    async allIngredients() { return ings.filter(i => i.status === 'live').map(i => ({ id: i.id, name: i.name })); },
    async deleteDish(id) {
      const i = catalog.findIndex(d => d.id === id);
      if (i >= 0) catalog.splice(i, 1);
    },
    async allDishes() { return catalog.map(({ proposal: _p, createdAt: _c, ...d }) => clone(d)); },
    async setSpriteIfEmpty(id, sp) {
      const d = catalog.find(x => x.id === id);
      if (!d) throw new Error(`no dish ${id}`);
      if (d.sprite) return clone(d.sprite);
      d.sprite = clone(sp);
      return null;
    },
    async setSprite(id, sp) {
      const d = catalog.find(x => x.id === id);
      if (d) d.sprite = clone(sp);
    },
    async insertPendingDish(id, d, addedBy) {
      if (catalog.some(x => x.id === id || nameKey(x.name, x.cuisines) === nameKey(d.name, d.cuisines))) throw new TakenError('dish exists');
      const row = {
        id, name: d.name, cuisines: d.cuisines, ingredients: d.ingredients, status: 'pending' as const, source: 'player' as const, addedBy,
        sprite: clone(d.sprite), aliases: [], category: d.category, rarity: null, native: d.native ?? null, roman: d.roman ?? null, english: d.english ?? null,
        proposal: clone(d.proposal), createdAt: d.proposal.createdAt,
      };
      catalog.push(row);
      const { proposal: _p, createdAt: _c, ...out } = row;
      return clone(out);
    },
    async pendingDishes() {
      return catalog.filter(d => d.status === 'pending').map(d => clone({ ...d, createdAt: d.createdAt ?? d.proposal?.createdAt } as PendingDish));
    },
    async updateDish(id, patch) {
      const d = catalog.find(x => x.id === id);
      if (d) Object.assign(d, clone(patch));
    },
    async moveCooks(from, to) {
      const players = new Set<string>();
      for (const c of cookRows) if (c.dish === from) { c.dish = to; players.add(c.player); }
      for (const p of postRows) if (p.dish === from) p.dish = to;
      return [...players];
    },
    async rejectedName(n, cuisine) {
      return catalog.some(d => d.status === 'rejected' && normName(d.name) === normName(n) && d.cuisines[0] === cuisine);
    },
    async pendingCount(player) { return catalog.filter(d => d.status === 'pending' && d.addedBy === player).length; },
    async playersWithCooksOf(dish) { return [...new Set(cookRows.filter(c => c.dish === dish && !c.deleted).map(c => c.player))]; },
    async putDraft(d) {
      const i = drafts.findIndex(x => x.id === d.id);
      if (i >= 0) drafts[i] = clone(d); else drafts.push(clone(d));
    },
    async draftFor(player, key, now) {
      const hits = drafts.filter(d => d.player === player && d.key === key && d.status === 'held' && d.expiresAt > now);
      return clone(hits.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null);
    },
    async markDraft(id, status) {
      const d = drafts.find(x => x.id === id);
      if (d) d.status = status;
    },
    async aiSpend(since) { return ai.filter(r => r.startedAt >= since).reduce((n, r) => n + (r.costMicros ?? 0), 0); },
    async aiCount(player, kind, since, staleBefore) {
      return ai.filter(r => r.player === player && r.kind === kind && r.startedAt >= since && (r.ok === true || (r.ok === undefined && r.startedAt >= staleBefore))).length;
    },
    async aiStart({ reserveMicros, ...row }) { const id = crypto.randomUUID(); ai.push({ ...row, id, costMicros: reserveMicros ?? 0 }); return id; },
    async aiFinish(id, end) { const r = ai.find(x => x.id === id); if (r) Object.assign(r, end); },
    async addNotice(player, kind, dish, into, now) {
      notices.push({ id: crypto.randomUUID(), player, kind, dish, into, createdAt: now, seenAt: null });
    },
    async notices(player) {
      return notices.filter(n => n.player === player && !n.seenAt).map(({ player: _p, seenAt: _s, ...n }) => clone(n));
    },
    async markNoticesSeen(player, ids, now) {
      for (const n of notices) if (n.player === player && ids.includes(n.id) && !n.seenAt) n.seenAt = now;
    },
    async putCheck(c) { const id = crypto.randomUUID(); checks.push({ ...clone(c), id }); return id; },
    async check(id, player, now) {
      const c = checks.find(x => x.id === id && x.player === player);
      if (!c || Date.parse(now) - Date.parse(c.createdAt) > 3600_000) return null;
      return clone(c);
    },

    async cooksById(ids) { return cookRows.filter(c => ids.includes(c.id) && !c.deleted).map(({ deleted: _d, ...c }) => clone(c)); },
    async setCookPrivate(player, id, on) {
      const c = cookRows.find(x => x.id === id && x.player === player && !x.deleted);
      if (c) c.private = on;
      return !!c;
    },
    async photoBytes(path) { const b = photos.get(path); if (!b) throw new Error('no photo'); return b; },
    async photoLinks(paths) { return new Map(paths.map(p => [p, `https://photos.test/${p}`])); },
    async profilesById(ids) { return ids.flatMap(id => profiles.get(id) ?? []).map(clone); },
    async chefsStarting(prefix, limit) {
      return [...profiles.values()].filter(p => p.visibility && !p.hiddenAt && p.username?.startsWith(prefix)).sort((a, b) => a.username!.localeCompare(b.username!)).slice(0, limit).map(clone);
    },
    async standings(ids) { return ids.flatMap(id => progress.get(id) ?? []).map(({ player, xp, cuisines }) => clone({ player, xp, cuisines })); },
    async insertPost(p) {
      if (!postRows.some(x => x.cook === p.cook)) postRows.push({ ...clone(p), id: crypto.randomUUID(), photoOk: null, photoNo: null, photoTries: 0, plate: null, hiddenAt: null });
    },
    async postsById(ids) { return postRows.filter(p => ids.includes(p.id)).map(clone); },
    async postOfCook(cook) { const p = postRows.find(x => x.cook === cook); return p ? clone(p) : null; },
    async postsBy(players, before, limit) {
      return postRows.filter(p => players.includes(p.player) && shown(p) && (!before || p.postedAt! < before)).sort(newest).slice(0, limit).map(clone);
    },
    async countPosts(players, since) { return postRows.filter(p => players.includes(p.player) && shown(p) && p.postedAt! > since).length; },
    async postsOfDish(player, dish) { return postRows.filter(p => p.player === player && p.dish === dish).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(clone); },
    async postsAfter(player, limit) {
      const mine = new Set(postRows.filter(p => p.player === player).map(p => p.id));
      return postRows.filter(p => p.after !== null && mine.has(p.after) && shown(p)).sort(newest).slice(0, limit).map(clone);
    },
    async patchPost(id, patch) { const p = postRows.find(x => x.id === id); if (p) Object.assign(p, clone(patch)); },
    async deletePost(cook) {
      const p = postRows.find(x => x.cook === cook);
      if (!p) return;
      drop(postRows, x => x === p); drop(likeRows, x => x.post === p.id); drop(reportRows, x => x.post === p.id);
      for (const x of postRows) if (x.after === p.id) x.after = null;
      for (const x of saveRows) if (x.post === p.id) x.post = null;
    },
    async follow(player, chef, now, pending) { if (!followRows.some(f => f.follower === player && f.followed === chef)) followRows.push({ follower: player, followed: chef, at: now, pending }); },
    async acceptFollows(player, now, follower) { for (const f of followRows) if (f.pending && f.followed === player && (!follower || f.follower === follower)) Object.assign(f, { pending: false, at: now }); },
    async followRequests(player) {
      const wait = followRows.filter(f => f.pending).reverse();
      return { sent: wait.filter(f => f.follower === player).map(f => ({ player: f.followed, at: f.at })), got: wait.filter(f => f.followed === player).map(f => ({ player: f.follower, at: f.at })) };
    },
    async unfollow(player, chef) { drop(followRows, f => f.follower === player && f.followed === chef); },
    async following(player) { return followRows.filter(f => !f.pending && f.follower === player).map((f): Dated => ({ player: f.followed, at: f.at })).sort((a, b) => b.at.localeCompare(a.at)); },
    async followers(player) { return followRows.filter(f => !f.pending && f.followed === player).map((f): Dated => ({ player: f.follower, at: f.at })).sort((a, b) => b.at.localeCompare(a.at)); },
    async block(player, chef) {
      if (!blockRows.some(b => b.player === player && b.blocked === chef)) blockRows.push({ player, blocked: chef });
      drop(followRows, f => (f.follower === player && f.followed === chef) || (f.follower === chef && f.followed === player));
    },
    async unblock(player, chef) { drop(blockRows, b => b.player === player && b.blocked === chef); },
    async blocks(player) { return { mine: blockRows.filter(b => b.player === player).map(b => b.blocked), theirs: blockRows.filter(b => b.blocked === player).map(b => b.player) }; },
    async like(player, post, now) {
      const old = likeRows.find(l => l.player === player && l.post === post);
      if (old) old.undone = false; else likeRows.push({ player, post, at: now, undone: false });
      return !old;
    },
    async unlike(player, post) { const l = likeRows.find(x => x.player === player && x.post === post); if (l) l.undone = true; },
    async likesOf(posts) { return likeRows.filter(l => posts.includes(l.post) && !l.undone).map(({ post, player }) => ({ post, player })); },
    async saveDish(player, dish, post, now) { drop(saveRows, x => x.player === player && x.dish === dish); saveRows.push({ player, dish, post, at: now }); },
    async unsaveDish(player, dish) { drop(saveRows, x => x.player === player && x.dish === dish); },
    async saves(player) { return saveRows.filter(x => x.player === player).map(({ dish, post, at }) => ({ dish, post, at })).reverse(); },
    async addAct(player, act, now) { actRows.push({ player, act, at: now }); },
    async actsSince(player, act: SocialAct, since) {
      const at = { follows: () => actRows.filter(a => a.player === player && a.act === 'follows').map(a => a.at), likes: () => likeRows.filter(l => l.player === player).map(l => l.at),
        saves: () => actRows.filter(a => a.player === player && a.act === 'saves').map(a => a.at), reports: () => reportRows.filter(r => r.reporter === player).map(r => r.createdAt) }[act]();
      return at.filter(t => t >= since).length;
    },
    async report(r) { if (!reportRows.some(x => !x.resolvedAt && x.reporter === r.reporter && x.post === r.post && x.chef === r.chef)) reportRows.push({ ...clone(r), id: crypto.randomUUID(), resolvedAt: null }); },
    async openReports(of) { return reportRows.filter(r => !r.resolvedAt && about(r, of)).map(({ resolvedAt: _r, ...r }) => clone(r)); },
    async settledReporters(post) { return reportRows.filter(r => r.post === post && r.resolvedAt).map(r => r.reporter); },
    async resolveReports(of, now) { for (const r of reportRows) if (!r.resolvedAt && about(r, of)) r.resolvedAt = now; },
    async hideChef(player, at) { const p = profiles.get(player); if (p) p.hiddenAt = at; },
    async seenAt(player) { return seen.get(player) ?? null; },
    async setSeen(player, now) { seen.set(player, now); },
  };
}
