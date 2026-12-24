// Store backed by Supabase with the service role key (bypasses RLS; server only).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Size } from '../../src/game/types.js';
import {
  TakenError, type CatalogDish, type CookRow, type DishCheck, type Notice, type PendingDish, type PostRow, type Profile, type ProgressRow, type ReportRow,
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
  note: (r.note as string) ?? null, clientId: (r.client_id as string) ?? null, photo: (r.photo_path as string) ?? null, private: r.private === true,
});
const profile = (r: Row): Profile => ({
  id: r.id as string, chefName: (r.chef_name as string) ?? null, username: (r.username as string) ?? null, avatarDish: (r.avatar_dish as string) ?? null,
  homeX: (r.home_x as number) ?? null, homeY: (r.home_y as number) ?? null, favoriteCuisine: (r.favorite_cuisine as string) ?? null,
  visibility: (r.visibility as Profile['visibility']) ?? null, showHome: r.show_home === true, hiddenAt: (r.hidden_at as string) ?? null,
  onboardedAt: (r.onboarded_at as string) ?? null, createdAt: r.created_at as string,
});
const progress = (r: Row): ProgressRow => ({
  player: r.player as string, xp: r.xp as number, level: r.level as number, gold: r.gold as number,
  cuisines: r.cuisines as ProgressRow['cuisines'], ingredients: r.ingredients as ProgressRow['ingredients'],
  dishes: r.dishes as ProgressRow['dishes'], quests: (r.quests as ProgressRow['quests']) ?? [], shop: (r.shop as ProgressRow['shop']) ?? [], courses: (r.courses as ProgressRow['courses']) ?? [], awards: (r.awards as string[]) ?? [], rulesVersion: r.rules_version as number,
  updatedAt: r.updated_at as string,
});
/** One way of writing times, so they can be compared as text. */
const iso = (t: unknown): string => new Date(t as string).toISOString();
const postOf = (r: Row): PostRow => ({
  id: r.id as string, cook: r.cook as string, player: r.player as string, dish: r.dish as string, createdAt: iso(r.created_at),
  postedAt: r.posted_at ? iso(r.posted_at) : null, earned: (r.earned as string[]) ?? [], nth: r.nth as number, after: (r.after_post as string) ?? null,
  photoOk: (r.photo_ok as string) ?? null, photoNo: (r.photo_no as string) ?? null, photoTries: r.photo_tries as number, plate: (r.plate as PostRow['plate']) ?? null, hiddenAt: (r.hidden_at as string) ?? null,
});
const reportOf = (r: Row): ReportRow => ({ id: r.id as string, reporter: r.reporter as string, post: (r.post as string) ?? null, chef: (r.chef as string) ?? null, reason: r.reason as string, createdAt: r.created_at as string });
/** Rows of a request that names many ids, in batches that keep its address short. */
async function inBatches<T>(ids: string[], get: (some: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 150) out.push(...check(await get(ids.slice(i, i + 150))));
  return out;
}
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
        client_id: c.clientId, private: c.private ?? false,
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
    async saveProgress(p, was) {
      const row = {
        player: p.player, xp: p.xp, level: p.level, gold: p.gold, cuisines: p.cuisines, ingredients: p.ingredients,
        dishes: p.dishes, quests: p.quests, shop: p.shop, courses: p.courses, awards: p.awards, rules_version: p.rulesVersion, updated_at: p.updatedAt,
      };
      if (was === undefined) { checkWrite(await db.from('progress').upsert(row)); return true; }
      if (was !== null) return check(await db.from('progress').update(row).eq('player', p.player).eq('updated_at', was).select('player')).length > 0;
      const r = await db.from('progress').insert(row);
      if (r.error?.code === UNIQUE) return false;
      checkWrite(r);
      return true;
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
      checkWrite(await db.from('posts').update({ dish: to }).eq('dish', from));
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

    async cooksById(ids) { return (await inBatches(ids, some => db.from('cooks').select('*').in('id', some).is('deleted_at', null))).map(cook); },
    async setCookPrivate(player, id, on) {
      return check(await db.from('cooks').update({ private: on }).eq('id', id).eq('player', player).is('deleted_at', null).select('id')).length > 0;
    },
    async photoBytes(path) { return new Uint8Array(await check(await db.storage.from(PHOTOS).download(path)).arrayBuffer()); },
    async photoLinks(paths) {
      if (!paths.length) return new Map();
      return new Map(check(await db.storage.from(PHOTOS).createSignedUrls(paths, 3600)).flatMap(f => f.path && f.signedUrl ? [[f.path, f.signedUrl] as const] : []));
    },
    async profilesById(ids) { return (await inBatches(ids, some => db.from('profiles').select('*').in('id', some))).map(profile); },
    async chefsStarting(prefix, limit) {
      return check(await db.from('profiles').select('*').not('visibility', 'is', null).is('hidden_at', null).like('username', `${like(prefix)}%`).order('username').limit(limit)).map(profile);
    },
    async standings(ids) {
      return (await inBatches(ids, some => db.from('progress').select('player, xp, cuisines').in('player', some)))
        .map(r => ({ player: r.player as string, xp: r.xp as number, cuisines: r.cuisines as ProgressRow['cuisines'] }));
    },
    async insertPost(p) {
      checkWrite(await db.from('posts').upsert({
        cook: p.cook, player: p.player, dish: p.dish, created_at: p.createdAt, posted_at: p.postedAt, earned: p.earned, nth: p.nth, after_post: p.after,
      }, { onConflict: 'cook', ignoreDuplicates: true }));
    },
    async postsById(ids) { return (await inBatches(ids, some => db.from('posts').select('*').in('id', some))).map(postOf); },
    async postOfCook(id) { return check(await db.from('posts').select('*').eq('cook', id)).map(postOf)[0] ?? null; },
    async postsBy(players, before, limit) {
      const rows = await inBatches(players, some => {
        const q = db.from('posts').select('*').in('player', some).is('hidden_at', null).not('posted_at', 'is', null);
        return (before ? q.lt('posted_at', before) : q).order('posted_at', { ascending: false }).limit(limit);
      });
      return rows.map(postOf).sort((a, b) => b.postedAt!.localeCompare(a.postedAt!)).slice(0, limit);
    },
    async countPosts(players, since) {
      let n = 0;
      for (let i = 0; i < players.length; i += 150) {
        const r = await db.from('posts').select('id', { count: 'exact', head: true }).in('player', players.slice(i, i + 150)).is('hidden_at', null).gt('posted_at', since);
        if (r.error) throw new Error(r.error.message);
        n += r.count ?? 0;
      }
      return n;
    },
    async postsOfDish(player, id) {
      return check(await db.from('posts').select('*').eq('player', player).eq('dish', id).order('created_at')).map(postOf);
    },
    async postsAfter(player, limit) {
      return check(await db.from('posts').select('*, source:after_post!inner(player)').eq('source.player', player).is('hidden_at', null).not('posted_at', 'is', null)
        .order('posted_at', { ascending: false }).limit(limit)).map(r => postOf(r as Row));
    },
    async patchPost(id, p) {
      const row: Row = {};
      if (p.postedAt !== undefined) row.posted_at = p.postedAt;
      if (p.earned !== undefined) row.earned = p.earned;
      if (p.nth !== undefined) row.nth = p.nth;
      if (p.photoOk !== undefined) row.photo_ok = p.photoOk;
      if (p.photoNo !== undefined) row.photo_no = p.photoNo;
      if (p.photoTries !== undefined) row.photo_tries = p.photoTries;
      if (p.plate !== undefined) row.plate = p.plate;
      if (p.hiddenAt !== undefined) row.hidden_at = p.hiddenAt;
      if (Object.keys(row).length) checkWrite(await db.from('posts').update(row).eq('id', id));
    },
    async deletePost(id) { checkWrite(await db.from('posts').delete().eq('cook', id)); },
    async follow(player, chef, now, pending) {
      checkWrite(await db.from('follows').upsert({ follower: player, followed: chef, created_at: now, pending }, { onConflict: 'follower,followed', ignoreDuplicates: true }));
    },
    async acceptFollows(player, now, follower) {
      const q = db.from('follows').update({ pending: false, created_at: now }).eq('followed', player).eq('pending', true);
      checkWrite(await (follower ? q.eq('follower', follower) : q));
    },
    async followRequests(player) {
      const wait = (mine: 'follower' | 'followed') => db.from('follows').select('follower, followed, created_at').eq(mine, player).eq('pending', true).order('created_at', { ascending: false }).limit(1000);
      const [sent, got] = await Promise.all([wait('follower'), wait('followed')]);
      return { sent: check(sent).map(r => ({ player: r.followed as string, at: iso(r.created_at) })), got: check(got).map(r => ({ player: r.follower as string, at: iso(r.created_at) })) };
    },
    async unfollow(player, chef) { checkWrite(await db.from('follows').delete().eq('follower', player).eq('followed', chef)); },
    async following(player) {
      return check(await db.from('follows').select('followed, created_at').eq('follower', player).eq('pending', false).order('created_at', { ascending: false }).limit(1000)).map(r => ({ player: r.followed as string, at: iso(r.created_at) }));
    },
    async followers(player) {
      return check(await db.from('follows').select('follower, created_at').eq('followed', player).eq('pending', false).order('created_at', { ascending: false }).limit(1000)).map(r => ({ player: r.follower as string, at: iso(r.created_at) }));
    },
    async block(player, chef, now) {
      checkWrite(await db.from('blocks').upsert({ player, blocked: chef, created_at: now }, { onConflict: 'player,blocked', ignoreDuplicates: true }));
      checkWrite(await db.from('follows').delete().eq('follower', player).eq('followed', chef));
      checkWrite(await db.from('follows').delete().eq('follower', chef).eq('followed', player));
    },
    async unblock(player, chef) { checkWrite(await db.from('blocks').delete().eq('player', player).eq('blocked', chef)); },
    async blocks(player) {
      const [mine, theirs] = await Promise.all([db.from('blocks').select('blocked').eq('player', player), db.from('blocks').select('player').eq('blocked', player)]);
      return { mine: check(mine).map(r => r.blocked as string), theirs: check(theirs).map(r => r.player as string) };
    },
    async like(player, post, now) {
      const fresh = check(await db.from('likes').upsert({ player, post, created_at: now }, { onConflict: 'post,player', ignoreDuplicates: true }).select('post')).length > 0;
      if (!fresh) checkWrite(await db.from('likes').update({ undone: false }).eq('player', player).eq('post', post));
      return fresh;
    },
    async unlike(player, post) { checkWrite(await db.from('likes').update({ undone: true }).eq('player', player).eq('post', post)); },
    async likesOf(posts) {
      return (await inBatches(posts, some => db.from('likes').select('post, player').in('post', some).eq('undone', false))).map(r => ({ post: r.post as string, player: r.player as string }));
    },
    async saveDish(player, id, post, now) { checkWrite(await db.from('saves').upsert({ player, dish: id, post, created_at: now })); },
    async unsaveDish(player, id) { checkWrite(await db.from('saves').delete().eq('player', player).eq('dish', id)); },
    async saves(player) {
      return check(await db.from('saves').select('dish, post, created_at').eq('player', player).order('created_at', { ascending: false }).limit(500))
        .map(r => ({ dish: r.dish as string, post: (r.post as string) ?? null, at: r.created_at as string }));
    },
    async addAct(player, act, now) {
      checkWrite(await db.from('acts').insert({ player, act, created_at: now }));
      // only the last day counts
      checkWrite(await db.from('acts').delete().eq('player', player).lt('created_at', new Date(Date.parse(now) - 48 * 3600_000).toISOString()));
    },
    async actsSince(player, act, since) {
      if (act === 'follows' || act === 'saves') {
        const r = await db.from('acts').select('id', { count: 'exact', head: true }).eq('player', player).eq('act', act).gte('created_at', since);
        if (r.error) throw new Error(r.error.message);
        return r.count ?? 0;
      }
      const who = { likes: 'player', reports: 'reporter' }[act];
      const r = await db.from(act).select('*', { count: 'exact', head: true }).eq(who, player).gte('created_at', since);
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async report(r) {
      const { error } = await db.from('reports').insert({ reporter: r.reporter, post: r.post, chef: r.chef, reason: r.reason, created_at: r.createdAt });
      if (error && error.code !== UNIQUE) throw new Error(error.message);
    },
    async openReports(of) {
      const q = db.from('reports').select('*').is('resolved_at', null);
      return check(await (!of ? q : 'post' in of ? q.eq('post', of.post) : q.eq('chef', of.chef)).order('created_at').limit(500)).map(reportOf);
    },
    async settledReporters(post) {
      return check(await db.from('reports').select('reporter').eq('post', post).not('resolved_at', 'is', null)).map(r => r.reporter as string);
    },
    async resolveReports(of, now) {
      const q = db.from('reports').update({ resolved_at: now }).is('resolved_at', null);
      checkWrite(await ('post' in of ? q.eq('post', of.post) : q.eq('chef', of.chef)));
    },
    async hideChef(player, at) { checkWrite(await db.from('profiles').update({ hidden_at: at }).eq('id', player)); },
    async seenAt(player) {
      const rows = check(await db.from('post_seen').select('seen_at').eq('player', player));
      return rows.length ? iso(rows[0].seen_at) : null;
    },
    async setSeen(player, now) { checkWrite(await db.from('post_seen').upsert({ player, seen_at: now })); },
  };
}
