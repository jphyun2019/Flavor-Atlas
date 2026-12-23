// Store backed by Supabase with the service role key (bypasses RLS; server only).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Size } from '../../src/game/types.js';
import {
  TakenError, type CatalogDish, type CookRow, type DishCheck, type Notice, type PendingDish, type Profile, type ProgressRow,
  type SpriteDraft, type Store,
} from './store.js';
import type { SpriteData } from '../../src/sprite/types.js';
import { storedSprite } from '../../src/sprite/stored.js';
import { normName } from './validate.js';

type Row = Record<string, unknown>;

/** A read's rows; throws on an error or missing data. */
export function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? 'no data');
  return r.data;
}

/** A write that returns no rows: throws only on an error. */
export function checkWrite(r: { data?: unknown; error: { message: string } | null }): void {
  if (r.error) throw new Error(r.error.message);
}

export const dish = (r: Row): CatalogDish => ({
  id: r.id as string, name: r.name as string, cuisines: r.cuisines as string[], ingredients: r.ingredients as string[],
  status: r.status as CatalogDish['status'], source: r.source as CatalogDish['source'], addedBy: (r.added_by as string) ?? null,
  sprite: storedSprite(r.id as string, r.sprite), aliases: (r.aliases as string[]) ?? [], category: (r.category as string) ?? null, rarity: (r.rarity as string) ?? null,
  native: (r.native as string) ?? null, roman: (r.roman as string) ?? null, english: (r.english as string) ?? null,
});
const draft = (r: Row): SpriteDraft => ({
  id: r.id as string, player: r.player as string, key: r.key as string, options: r.options as SpriteDraft['options'],
  status: r.status as SpriteDraft['status'], createdAt: r.created_at as string, expiresAt: r.expires_at as string,
});
const cook = (r: Row): CookRow => ({
  id: r.id as string, player: r.player as string, dish: r.dish as string, cookedAt: (r.cooked_at as string) ?? null,
  utcOffset: (r.utc_offset as number) ?? null, loggedAt: (r.logged_at as string) ?? null, imported: r.imported as boolean,
  note: (r.note as string) ?? null, clientId: (r.client_id as string) ?? null, photo: (r.photo_path as string) ?? null,
});
const profile = (r: Row): Profile => ({
  id: r.id as string, chefName: (r.chef_name as string) ?? null, username: (r.username as string) ?? null, avatarDish: (r.avatar_dish as string) ?? null,
  homeX: (r.home_x as number) ?? null, homeY: (r.home_y as number) ?? null, favoriteCuisine: (r.favorite_cuisine as string) ?? null,
  visibility: (r.visibility as Profile['visibility']) ?? null, showHome: r.show_home === true,
  onboardedAt: (r.onboarded_at as string) ?? null, createdAt: r.created_at as string,
});
const progress = (r: Row): ProgressRow => ({
  player: r.player as string, xp: r.xp as number, level: r.level as number, gold: r.gold as number,
  cuisines: r.cuisines as ProgressRow['cuisines'], ingredients: r.ingredients as ProgressRow['ingredients'],
  dishes: r.dishes as ProgressRow['dishes'], quests: (r.quests as ProgressRow['quests']) ?? [], shop: (r.shop as ProgressRow['shop']) ?? [], courses: (r.courses as ProgressRow['courses']) ?? [], awards: (r.awards as string[]) ?? [], rulesVersion: r.rules_version as number,
  updatedAt: r.updated_at as string,
});
const PHOTOS = 'cook-photos';
const DISH_COLS = 'id, name, cuisines, ingredients, status, source, added_by, sprite, aliases, category, rarity, native, roman, english';
/** Postgres unique violation. */
const UNIQUE = '23505';
/** Escape for a PostgREST ilike pattern: names are compared case-insensitively, then normalized here. */
const like = (s: string) => s.replace(/[\\%_*]/g, c => `\\${c}`);

let client: SupabaseClient | null = null;
export function serviceClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export function supabaseStore(db: SupabaseClient = serviceClient()): Store {
  let sizes: Record<string, Size> | null = null;
  return {
    async cuisineSizes() {
      sizes ??= Object.fromEntries(check(await db.from('cuisines').select('id, size')).map(r => [r.id, r.size as Size])) as Record<string, Size>;
      return sizes;
    },
    async dishes(ids) {
      const out: CatalogDish[] = [];
      // batches keep the request URL short however many dishes a player has cooked
      for (let i = 0; i < ids.length; i += 150) {
        out.push(...check(await db.from('dishes').select(DISH_COLS).in('id', ids.slice(i, i + 150))).map(dish));
      }
      return out;
    },
    async findDishByName(name, cuisine) {
      const n = normName(name);
      const rows = check(await db.from('dishes').select(DISH_COLS).ilike('name', `%${like(n.split(' ')[0])}%`).contains('cuisines', [cuisine]));
      return rows.map(dish).find(d => normName(d.name) === n && d.cuisines[0] === cuisine) ?? null;
    },
    async dishIdTaken(id) { return check(await db.from('dishes').select('id').eq('id', id)).length > 0; },
    async insertDish(id, d, addedBy) {
      return dish(check(await db.from('dishes').insert({
        id, name: d.name, native: d.native ?? null, roman: d.roman ?? null, english: d.english ?? null, cuisines: d.cuisines,
        ingredients: d.ingredients, category: d.category, source: 'player', added_by: addedBy,
      }).select(DISH_COLS).single()));
    },
    async findIngredientByName(name) {
      const n = normName(name);
      const rows = check(await db.from('ingredients').select('id, name').ilike('name', `%${like(n.split(' ')[0])}%`));
      const hit = rows.find(r => normName(r.name as string) === n);
      return hit ? { id: hit.id as string } : null;
    },
    async ingredientIdTaken(id) { return check(await db.from('ingredients').select('id').eq('id', id)).length > 0; },
    async ingredientIds(ids) {
      if (!ids.length) return [];
      return check(await db.from('ingredients').select('id').in('id', ids).eq('status', 'live')).map(r => r.id as string);
    },
    async insertIngredient(id, i, addedBy) {
      checkWrite(await db.from('ingredients').insert({ id, name: i.name, native: i.native ?? null, type: i.type, cuisines: i.cuisines, source: 'player', added_by: addedBy }));
      return { id };
    },
    async cooks(player) {
      const out: CookRow[] = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from('cooks').select('*').eq('player', player).is('deleted_at', null).order('id').range(from, from + 999));
        out.push(...page.map(cook));
        if (page.length < 1000) return out;
      }
    },
    async deletedCooks(player) {
      const out: CookRow[] = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from('cooks').select('*').eq('player', player).not('deleted_at', 'is', null).eq('imported', false).order('id').range(from, from + 999));
        out.push(...page.map(cook));
        if (page.length < 1000) return out;
      }
    },
    async cooksLoggedSince(player, since, imported = false) {
      const r = await db.from('cooks').select('id', { count: 'exact', head: true }).eq('player', player).eq('imported', imported).gte('logged_at', since);
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async insertCook(c) {
      const r = await db.from('cooks').insert({
        player: c.player, dish: c.dish, cooked_at: c.cookedAt, utc_offset: c.utcOffset, logged_at: c.loggedAt, imported: c.imported, note: c.note,
        client_id: c.clientId,
      }).select('*').single();
      if (r.error?.code === UNIQUE) throw new TakenError('client id used');
      return cook(check(r));
    },
    async cookByClientId(player, clientId) {
      const rows = check(await db.from('cooks').select('*').eq('player', player).eq('client_id', clientId));
      return rows.length ? cook(rows[0]) : null;
    },
    async deleteCook(player, id) {
      return check(await db.from('cooks').update({ deleted_at: new Date().toISOString() }).eq('id', id).eq('player', player)
        .is('deleted_at', null).select('id')).length > 0;
    },
    async putPhoto(path, jpeg) {
      // the path is never reused, so browsers may keep the file for a year
      checkWrite(await db.storage.from(PHOTOS).upload(path, jpeg, { contentType: 'image/jpeg', cacheControl: '31536000' }));
    },
    async removePhoto(path) { checkWrite(await db.storage.from(PHOTOS).remove([path])); },
    async setCookPhoto(player, id, was, path) {
      const q = db.from('cooks').update({ photo_path: path }).eq('id', id).eq('player', player).is('deleted_at', null);
      return check(await (was === null ? q.is('photo_path', null) : q.eq('photo_path', was)).select('id')).length > 0;
    },
    async progress(player) {
      const rows = check(await db.from('progress').select('*').eq('player', player));
      return rows.length ? progress(rows[0]) : null;
    },
    async saveProgress(p) {
      checkWrite(await db.from('progress').upsert({
        player: p.player, xp: p.xp, level: p.level, gold: p.gold, cuisines: p.cuisines, ingredients: p.ingredients,
        dishes: p.dishes, quests: p.quests, shop: p.shop, courses: p.courses, awards: p.awards, rules_version: p.rulesVersion, updated_at: p.updatedAt,
      }));
    },
    async players() {
      const out = new Set<string>();
      for (const t of ['profiles', 'progress'] as const) {
        const col = t === 'profiles' ? 'id' : 'player';
        for (let from = 0; ; from += 1000) {
          const page = check(await db.from(t).select(col).order(col).range(from, from + 999)) as Row[];
          page.forEach(r => out.add(r[col] as string));
          if (page.length < 1000) break;
        }
      }
      return [...out];
    },
    async profile(player) {
      const rows = check(await db.from('profiles').select('*').eq('id', player));
      return rows.length ? profile(rows[0]) : null;
    },
    async profileByUsername(name) {
      const rows = check(await db.from('profiles').select('*').eq('username', name));
      return rows.length ? profile(rows[0]) : null;
    },
    async upsertProfile(p) {
      const row: Row = { id: p.id };
      if (p.chefName !== undefined) row.chef_name = p.chefName;
      if (p.username !== undefined) row.username = p.username;
      if (p.avatarDish !== undefined) row.avatar_dish = p.avatarDish;
      if (p.homeX !== undefined) row.home_x = p.homeX;
      if (p.homeY !== undefined) row.home_y = p.homeY;
      if (p.favoriteCuisine !== undefined) row.favorite_cuisine = p.favoriteCuisine;
      if (p.visibility !== undefined) row.visibility = p.visibility;
      if (p.showHome !== undefined) row.show_home = p.showHome;
      if (p.onboardedAt !== undefined) row.onboarded_at = p.onboardedAt;
      const r = await db.from('profiles').upsert(row).select('*').single();
      // 23505: unique violation, when another player took the username a moment ago
      if (r.error?.code === UNIQUE) throw new TakenError('username taken');
      return profile(check(r));
    },

    async allIngredients() {
      return check(await db.from('ingredients').select('id, name').eq('status', 'live').order('id').range(0, 4999))
        .map(r => ({ id: r.id as string, name: r.name as string }));
    },
    async deleteDish(id) { checkWrite(await db.from('dishes').delete().eq('id', id)); },
    async allDishes() {
      const out: CatalogDish[] = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from('dishes').select(DISH_COLS).order('id').range(from, from + 999));
        out.push(...page.map(dish));
        if (page.length < 1000) return out;
      }
    },
    async setSpriteIfEmpty(id, sp) {
      // one conditional update: whoever's request lands first sets it
      const set = check(await db.from('dishes').update({ sprite: sp }).eq('id', id).is('sprite', null).select('id'));
      if (set.length) return null;
      const rows = check(await db.from('dishes').select('sprite').eq('id', id));
      if (!rows.length) throw new Error(`no dish ${id}`);
      return rows[0].sprite as SpriteData;
    },
    async setSprite(id, sp) { checkWrite(await db.from('dishes').update({ sprite: sp }).eq('id', id)); },
    async insertPendingDish(id, d, addedBy) {
      const r = await db.from('dishes').insert({
        id, name: d.name, native: d.native ?? null, roman: d.roman ?? null, english: d.english ?? null, cuisines: d.cuisines,
        ingredients: d.ingredients, category: d.category, source: 'player', added_by: addedBy, status: 'pending',
        also: d.also ?? [], lineage: d.lineage ?? [], lineage_type: d.lineageType ?? null, lineage_note: d.lineageNote ?? null,
        proposal: d.proposal, sprite: d.sprite,
      }).select(DISH_COLS).single();
      if (r.error?.code === UNIQUE) throw new TakenError('dish exists');
      return dish(check(r));
    },
    async pendingDishes() {
      return check(await db.from('dishes').select(`${DISH_COLS}, proposal, created_at`).eq('status', 'pending').order('created_at'))
        .map(r => ({ ...dish(r), proposal: r.proposal as PendingDish['proposal'], createdAt: r.created_at as string }));
    },
    async updateDish(id, patch) {
      const row: Row = {};
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) row[k] = v;
      if (Object.keys(row).length) checkWrite(await db.from('dishes').update(row).eq('id', id));
    },
    async moveCooks(from, to) {
      const rows = check(await db.from('cooks').update({ dish: to }).eq('dish', from).select('player'));
      return [...new Set(rows.map(r => r.player as string))];
    },
    async rejectedName(n, cuisine) {
      const rows = check(await db.from('dishes').select('name, cuisines').eq('status', 'rejected').contains('cuisines', [cuisine]));
      return rows.some(r => normName(r.name as string) === normName(n) && (r.cuisines as string[])[0] === cuisine);
    },
    async pendingCount(player) {
      const r = await db.from('dishes').select('id', { count: 'exact', head: true }).eq('status', 'pending').eq('added_by', player);
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async playersWithCooksOf(id) {
      const out = new Set<string>();
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from('cooks').select('player').eq('dish', id).is('deleted_at', null).order('id').range(from, from + 999));
        page.forEach(r => out.add(r.player as string));
        if (page.length < 1000) return [...out];
      }
    },
    async putDraft(d) {
      checkWrite(await db.from('sprite_drafts').upsert({
        id: d.id, player: d.player, key: d.key, options: d.options, status: d.status, created_at: d.createdAt, expires_at: d.expiresAt,
      }));
    },
    async draftFor(player, key, now) {
      const rows = check(await db.from('sprite_drafts').select('*').eq('player', player).eq('key', key).eq('status', 'held')
        .gt('expires_at', now).order('created_at', { ascending: false }).limit(1));
      return rows.length ? draft(rows[0]) : null;
    },
    async markDraft(id, status) { checkWrite(await db.from('sprite_drafts').update({ status }).eq('id', id)); },
    async aiSpend(since) {
      let total = 0;
      for (let from = 0; ; from += 1000) {
        const page = check(await db.from('ai_calls').select('cost_micros').gte('started_at', since).order('id').range(from, from + 999));
        page.forEach(r => { total += (r.cost_micros as number) ?? 0; });
        if (page.length < 1000) return total;
      }
    },
    async aiCount(player, kind, since, staleBefore) {
      const r = await db.from('ai_calls').select('id', { count: 'exact', head: true }).eq('player', player).eq('kind', kind)
        .gte('started_at', since).or(`ok.eq.true,and(ok.is.null,started_at.gte.${staleBefore})`);
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async aiStart(row) {
      const r = check(await db.from('ai_calls').insert({
        player: row.player, kind: row.kind, dish: row.dish, model: row.model, started_at: row.startedAt, cost_micros: row.reserveMicros ?? 0,
      }).select('id').single());
      return (r as unknown as Row).id as string;
    },
    async aiFinish(id, e) {
      checkWrite(await db.from('ai_calls').update({
        input_tokens: e.inputTokens, output_tokens: e.outputTokens, cost_micros: e.costMicros, ok: e.ok, finished_at: e.finishedAt,
      }).eq('id', id));
    },
    async addNotice(player, kind, id, into, now) {
      checkWrite(await db.from('notices').insert({ player, kind, dish: id, into, created_at: now }));
    },
    async markNoticesSeen(player, ids, now) {
      if (ids.length) checkWrite(await db.from('notices').update({ seen_at: now }).eq('player', player).in('id', ids).is('seen_at', null));
    },
    async notices(player) {
      const rows = check(await db.from('notices').select('*').eq('player', player).is('seen_at', null).order('created_at').limit(50));
      return rows.map((r): Notice => ({
        id: r.id as string, kind: r.kind as Notice['kind'], dish: r.dish as string, into: (r.into as string) ?? null, createdAt: r.created_at as string,
      })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async putCheck(c) {
      const r = check(await db.from('dish_checks').insert({ player: c.player, input: c.input, verdict: c.verdict, created_at: c.createdAt })
        .select('id').single());
      return (r as unknown as Row).id as string;
    },
    async check(id, player, now) {
      const since = new Date(Date.parse(now) - 3600_000).toISOString();
      const rows = check(await db.from('dish_checks').select('*').eq('id', id).eq('player', player).gte('created_at', since));
      if (!rows.length) return null;
      const r = rows[0];
      return { id: r.id as string, player: r.player as string, input: r.input as DishCheck['input'], verdict: r.verdict, createdAt: r.created_at as string };
    },
  };
}
