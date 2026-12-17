// The signed-in player: session, profile and saved progress, loaded once before the map modules
// start (they read their data at import time). Signed out, or if anything fails, the player is a
// fresh chef with an empty map. Spec: docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import CD from '../../data/cuisine_data.json';
import { inputsFromData } from './game/fromData';
import { derive, type GameState } from './game/rules';
import { levelFor } from './game/tables';

/** A cooked dish in the shape the map modules read (that of cuisine_data.json's dishes). */
export interface MapDish {
  id: string; name: string; native: string | null; english: string | null; roman: string | null; cuisine: string;
  count: number; flavors: string[]; lineage: string[]; lineageType: string | null; lineageNote: string | null;
  also: string[]; note: string | null;
}
export interface PlayerProfile {
  id: string; chefName: string | null; username: string | null; avatarDish: string | null;
  /** Home spot in map units, or null. */
  homeX: number | null; homeY: number | null;
  favoriteCuisine: string | null; onboardedAt: string | null; createdAt: string;
}
/** What the profile endpoint accepts; the server checks every field. */
export interface ProfilePatch {
  chefName?: string; username?: string; avatarDish?: string | null; home?: { x: number; y: number } | null;
  favoriteCuisine?: string | null; onboarded?: true;
}
interface SavedProgress { xp: number; cuisines: GameState['cuisines']; ingredients: GameState['ingredients']; dishes: GameState['dishes'] }

interface Player { signedIn: boolean; profile: PlayerProfile | null; dishes: MapDish[]; state: GameState; loadFailed: boolean }

const EMPTY = (): GameState => derive([], [], inputsFromData(CD).data);
let P: Player = { signedIn: false, profile: null, dishes: [], state: EMPTY(), loadFailed: false };
let sb: SupabaseClient | null = null;
let session: Session | null = null;

function client(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  sb ??= createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
  return sb;
}

export const player = (): Player => P;
/** The game state every module draws from. */
export const currentState = (): GameState => P.state;

async function api(path: string, init: RequestInit = {}): Promise<unknown> {
  const r = await fetch(path, {
    ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, (body as { error?: string }).error ?? `HTTP ${r.status}`);
  return body;
}
export class ApiError extends Error { constructor(readonly status: number, msg: string) { super(msg); } }

export async function loadPlayer(): Promise<void> {
  const db = client();
  if (!db) return;
  try {
    session = (await db.auth.getSession()).data.session;
    if (!session) return;
    const me = (await api('/api/me')) as { profile: PlayerProfile; progress: SavedProgress };
    const cooks = await db.from('cooks').select('dish').eq('player', session.user.id).is('deleted_at', null).limit(10000);
    if (cooks.error) throw cooks.error;
    const count = new Map<string, number>();
    for (const c of cooks.data as { dish: string }[]) count.set(c.dish, (count.get(c.dish) ?? 0) + 1);
    const ids = [...count.keys()], found: Record<string, unknown>[] = [];
    // batches keep the request URL short however many dishes the player has cooked
    for (let i = 0; i < ids.length; i += 150) {
      const rows = await db.from('dishes').select('id, name, native, english, roman, cuisines, ingredients, lineage, lineage_type, lineage_note, also, note')
        .in('id', ids.slice(i, i + 150));
      if (rows.error) throw rows.error;
      found.push(...(rows.data as Record<string, unknown>[]));
    }
    const dishes = found.map((r): MapDish => ({
      id: r.id as string, name: r.name as string, native: (r.native as string) ?? null, english: (r.english as string) ?? null,
      roman: (r.roman as string) ?? null, cuisine: (r.cuisines as string[])[0], count: count.get(r.id as string) ?? 0,
      flavors: r.ingredients as string[], lineage: r.lineage as string[], lineageType: (r.lineage_type as string) ?? null,
      lineageNote: (r.lineage_note as string) ?? null, also: r.also as string[], note: (r.note as string) ?? null,
    }));
    const pr = me.progress;
    P = {
      signedIn: true, profile: me.profile, dishes, loadFailed: false,
      state: { xp: pr.xp, level: levelFor(pr.xp), cuisines: pr.cuisines, ingredients: pr.ingredients, dishes: pr.dishes, events: [], awards: [] },
    };
  } catch (e) {
    console.warn('could not load your save', e);
    if (e instanceof ApiError && e.status === 401) {
      // the session was revoked or expired: forget it here so the Sign in button comes back
      await db.auth.signOut({ scope: 'local' }).catch(() => {});
      session = null;
      P = { signedIn: false, profile: null, dishes: [], state: EMPTY(), loadFailed: false };
    } else {
      P = { signedIn: Boolean(session), profile: null, dishes: [], state: EMPTY(), loadFailed: true };
    }
  }
}

const back = () => location.origin + location.pathname;

export async function signInGoogle(): Promise<void> {
  const db = client();
  if (!db) throw new Error('sign in is not set up here');
  const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  await client()?.auth.signOut();
  location.reload();
}

/** Save profile changes; resolves to the saved profile, or rejects with the server's message. */
export async function saveProfile(patch: ProfilePatch): Promise<PlayerProfile> {
  const r = (await api('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) })) as { profile: PlayerProfile };
  P.profile = r.profile;
  return r.profile;
}

export async function setAvatar(dishId: string): Promise<void> {
  await saveProfile({ avatarDish: dishId });
}

/** True for a signed-in player who has not finished sign-up yet. */
export const needsSignup = (): boolean => P.signedIn && !P.loadFailed && !!P.profile && !P.profile.onboardedAt;
