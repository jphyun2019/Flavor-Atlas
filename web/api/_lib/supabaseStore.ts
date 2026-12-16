// Store backed by Supabase with the service role key (bypasses RLS; server only).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Size } from '../../src/game/types.js';
import { TakenError, type CatalogDish, type CookRow, type Profile, type ProgressRow, type Store } from './store.js';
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

const dish = (r: Row): CatalogDish => ({
  id: r.id as string, name: r.name as string, cuisines: r.cuisines as string[], ingredients: r.ingredients as string[],
  status: r.status as CatalogDish['status'], source: r.source as CatalogDish['source'], addedBy: (r.added_by as string) ?? null,
});
const cook = (r: Row): CookRow => ({
  id: r.id as string, player: r.player as string, dish: r.dish as string, cookedAt: (r.cooked_at as string) ?? null,
  utcOffset: (r.utc_offset as number) ?? null, loggedAt: (r.logged_at as string) ?? null, imported: r.imported as boolean,
  note: (r.note as string) ?? null,
});
const profile = (r: Row): Profile => ({
  id: r.id as string, chefName: (r.chef_name as string) ?? null, username: (r.username as string) ?? null, avatarDish: (r.avatar_dish as string) ?? null,
  homeX: (r.home_x as number) ?? null, homeY: (r.home_y as number) ?? null, favoriteCuisine: (r.favorite_cuisine as string) ?? null,
  onboardedAt: (r.onboarded_at as string) ?? null, createdAt: r.created_at as string,
});
const progress = (r: Row): ProgressRow => ({
  player: r.player as string, xp: r.xp as number, level: r.level as number, gold: r.gold as number,
  cuisines: r.cuisines as ProgressRow['cuisines'], ingredients: r.ingredients as ProgressRow['ingredients'],
  dishes: r.dishes as ProgressRow['dishes'], quests: r.quests as unknown[], rulesVersion: r.rules_version as number,
  updatedAt: r.updated_at as string,
});
const DISH_COLS = 'id, name, cuisines, ingredients, status, source, added_by';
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
    async cooksLoggedSince(player, since) {
      const r = await db.from('cooks').select('id', { count: 'exact', head: true }).eq('player', player).gte('logged_at', since);
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    },
    async insertCook(c) {
      return cook(check(await db.from('cooks').insert({
        player: c.player, dish: c.dish, cooked_at: c.cookedAt, utc_offset: c.utcOffset, logged_at: c.loggedAt, imported: c.imported, note: c.note,
      }).select('*').single()));
    },
    async deleteCook(player, id) {
      return check(await db.from('cooks').update({ deleted_at: new Date().toISOString() }).eq('id', id).eq('player', player)
        .is('deleted_at', null).select('id')).length > 0;
    },
    async progress(player) {
      const rows = check(await db.from('progress').select('*').eq('player', player));
      return rows.length ? progress(rows[0]) : null;
    },
    async saveProgress(p) {
      checkWrite(await db.from('progress').upsert({
        player: p.player, xp: p.xp, level: p.level, gold: p.gold, cuisines: p.cuisines, ingredients: p.ingredients,
        dishes: p.dishes, quests: p.quests, rules_version: p.rulesVersion, updated_at: p.updatedAt,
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
      if (p.onboardedAt !== undefined) row.onboarded_at = p.onboardedAt;
      const r = await db.from('profiles').upsert(row).select('*').single();
      // 23505: unique violation, when another player took the username a moment ago
      if (r.error?.code === '23505') throw new TakenError('username taken');
      return profile(check(r));
    },
  };
}
