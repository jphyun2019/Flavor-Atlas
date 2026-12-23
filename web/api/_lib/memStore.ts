// In-memory Store for tests.
import type { Size } from '../../src/game/types.js';
import type { AiCallEnd, AiCallStart, CatalogDish, CookRow, DishCheck, Notice, PendingDish, Profile, ProgressRow, SpriteDraft, Store } from './store.js';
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
  photos: Map<string, Uint8Array>;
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
  const clone = <T>(x: T): T => structuredClone(x);
  return {
    cookRows, catalog, aiRows: ai, photos,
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
      const row = { ...c, id: crypto.randomUUID(), photo: null };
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
    async saveProgress(p) { progress.set(p.player, clone(p)); },
    async players() { return [...new Set([...cookRows.map(c => c.player), ...profiles.keys()])]; },
    async profile(player) { return clone(profiles.get(player) ?? null); },
    async profileByUsername(name) {
      return clone([...profiles.values()].find(p => p.username === name) ?? null);
    },
    async upsertProfile(p) {
      const old = profiles.get(p.id) ?? { id: p.id, chefName: null, username: null, avatarDish: null, homeX: null, homeY: null, favoriteCuisine: null, visibility: null, showHome: false, onboardedAt: null, createdAt: '2026-12-16T00:00:00.000Z' };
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
  };
}
