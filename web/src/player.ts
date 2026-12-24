// The signed-in player: session, profile and saved progress, loaded once before the map modules
// start (they read their data at import time). Signed out, or if anything fails, the player is a
// fresh chef with an empty map. Spec: docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import CD from '../../data/cuisine_data.json';
import { inputsFromData } from './game/fromData';
import { derive, type GameState } from './game/rules';
import type { Course } from './game/course';
import type { QuestRef, QuestSet } from './game/quests';
import type { ItemId, Owned } from './game/shop';
import { levelFor } from './game/tables';
import { storedSprite } from './sprite/stored';
import type { SpriteData, Step } from './sprite/types';
import { closeCover } from './cover';
import { stateOf, type PublicChef } from './game/publicSave';
import { visitCard, visitName } from './visitname';

/** A cooked dish in the shape the map modules read (that of cuisine_data.json's dishes). */
export interface MapDish {
  id: string; name: string; native: string | null; english: string | null; roman: string | null; cuisine: string;
  count: number; flavors: string[]; lineage: string[]; lineageType: string | null; lineageNote: string | null;
  also: string[]; note: string | null;
  /** AI-drawn steps, a hand-sprite marker, or null (plain plate) until someone picks one. */
  sprite: SpriteData | null;
  status: 'live' | 'hidden' | 'pending' | 'rejected';
}
export interface PlayerProfile {
  id: string; chefName: string | null; username: string | null; avatarDish: string | null;
  /** Home spot in map units, or null. */
  homeX: number | null; homeY: number | null;
  favoriteCuisine: string | null; onboardedAt: string | null; createdAt: string;
  /** Who may open their map at /@username; null until they are asked. */
  visibility?: 'public' | 'private' | null; showHome?: boolean;
}
/** What the profile endpoint accepts; the server checks every field. */
export interface ProfilePatch {
  chefName?: string; username?: string; avatarDish?: string | null; home?: { x: number; y: number } | null;
  favoriteCuisine?: string | null; onboarded?: true; visibility?: 'public' | 'private'; showHome?: boolean;
}
export interface SavedProgress { xp: number; cuisines: GameState['cuisines']; ingredients: GameState['ingredients']; dishes: GameState['dishes']; awards?: string[]; /** Coins to spend. */ gold?: number; quests?: QuestSet[]; /** What they bought. */ shop?: Owned[]; /** Courses they paid for. */ courses?: Course[] }
/** Word from Jonny's queue about a dish this player proposed or cooked. */
export interface Notice { id: string; kind: 'approved' | 'merged' | 'rejected'; dish: string; into: string | null; createdAt: string; /** The save before and after an approval that paid. */ reward?: { before: SavedProgress; after: SavedProgress } }

interface Player {
  signedIn: boolean; profile: PlayerProfile | null; dishes: MapDish[]; state: GameState; /** Coins to spend. */ gold: number; /** What they bought. */ shop: Owned[]; loadFailed: boolean;
  notices: Notice[];
  /** Dishes waiting in the queue; only admins get a number. */
  pendingCount: number | null;
  /** AI uses left today: dish checks and sprite sets (null: unlimited). */
  ai: AiLeft;
  /** Set on another chef's map: the page's player is then that chef, and signedIn is false. */
  visiting: Visit | null;
}
export interface Visit { username: string; /** null: no such chef, or their map is not open to the visitor (`look.closed`). */ chef: PublicChef | null; /** The map could not be fetched. */ failed: boolean; /** The visitor has a map of their own. */ viewer: boolean; /** How the visitor and this chef stand; null when signed out. */ look: Look | null; counts: Counts | null; /** The postcard the link points at. */ card: string | null }
export interface Look { me: boolean; follows: boolean; /** Waits for them to accept. */ asked: boolean; blocked: boolean; /** The visitor's own profile is private. */ canBlock: boolean; /** Theirs is. */ closed: boolean; name: string }
export interface Counts { followers: number; following: number }
export interface AiLeft { checks: number | null; sprites: number | null }

interface Link { type?: string; cuisine?: string; note?: string }
/** A dish's ties to other cuisines. Jonny's first dishes have them written out; the researched ones carry `links`. */
export function lineageOf(r: Record<string, unknown>): Pick<MapDish, 'lineage' | 'lineageType' | 'lineageNote'> {
  const own = (r.lineage as string[] | null) ?? [], links = Array.isArray(r.links) ? (r.links as Link[]).filter(l => l && l.cuisine) : [];
  if (own.length || !links.length) return { lineage: own, lineageType: (r.lineage_type as string) ?? null, lineageNote: (r.lineage_note as string) ?? null };
  return {
    lineage: [...new Set(links.map(l => l.cuisine!))], lineageType: links[0].type ?? null,
    lineageNote: [...new Set(links.map(l => l.note).filter(Boolean))].join(' ') || null,
  };
}

const EMPTY = (): GameState => derive([], [], inputsFromData(CD).data);
const NOBODY = { shop: [], notices: [], pendingCount: null, ai: { checks: 0, sprites: 0 }, visiting: null };
let P: Player = { signedIn: false, profile: null, dishes: [], state: EMPTY(), gold: 0, loadFailed: false, ...NOBODY };
let sb: SupabaseClient | null = null;
let session: Session | null = null;

function client(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  sb ??= createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
  return sb;
}

/** The player's own calendar day, which decides their quest week and month. */
export const today = (): string => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const player = (): Player => P;
/** The game state every module draws from. */
export const currentState = (): GameState => P.state;

export async function api(path: string, init: RequestInit = {}): Promise<unknown> {
  // a page can stay open past the hour a sign-in token lasts: the client keeps a fresh one
  if (sb && session) session = (await sb.auth.getSession().catch(() => null))?.data.session ?? session;
  const r = await fetch(path, {
    ...init, headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}), Authorization: `Bearer ${session?.access_token ?? ''}` },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, (body as { error?: string }).error ?? `HTTP ${r.status}`, body);
  return body;
}
export class ApiError extends Error { constructor(readonly status: number, msg: string, readonly body: unknown = {}) { super(msg); } }

/** The catalog rows of these dishes in the shape the map reads, with how often each was cooked. */
async function mapDishes(db: SupabaseClient, count: Map<string, number>): Promise<MapDish[]> {
  const ids = [...count.keys()], found: Record<string, unknown>[] = [];
  // batches keep the request URL short however many dishes the player has cooked
  for (let i = 0; i < ids.length; i += 150) {
    const rows = await db.from('dishes').select('id, name, native, english, roman, cuisines, ingredients, lineage, lineage_type, lineage_note, links, also, note, sprite, status')
      .in('id', ids.slice(i, i + 150));
    if (rows.error) throw rows.error;
    found.push(...(rows.data as Record<string, unknown>[]));
  }
  return found.map((r): MapDish => ({
    id: r.id as string, name: r.name as string, native: (r.native as string) ?? null, english: (r.english as string) ?? null,
    roman: (r.roman as string) ?? null, cuisine: (r.cuisines as string[])[0], count: count.get(r.id as string) ?? 0,
    flavors: r.ingredients as string[], ...lineageOf(r), also: (r.also as string[]) ?? [], note: (r.note as string) ?? null,
    sprite: storedSprite(r.id as string, r.sprite), status: (r.status as MapDish['status']) ?? 'live',
  }));
}

/** Another chef's map: their public save, fetched without the visitor's sign-in. */
async function loadVisit(db: SupabaseClient | null, username: string): Promise<void> {
  const nobody: Player = { signedIn: false, profile: null, dishes: [], state: EMPTY(), gold: 0, loadFailed: false, ...NOBODY };
  // kept only for what a visitor can do here (follow, block, report); signedIn stays false
  session = (await db?.auth.getSession().catch(() => null))?.data.session ?? null;
  const viewer = Boolean(session), none: Visit = { username, chef: null, failed: false, viewer, look: null, counts: null, card: visitCard(location.pathname) };
  P = { ...nobody, visiting: none };
  if (!username) return;
  try {
    const [r, look] = await Promise.all([
      fetch(`/api/social/chef/${username}`),
      viewer ? (api(`/api/social/look/${username}`) as Promise<Look & { page?: { chef: PublicChef } & Counts }>).catch(e => (e instanceof ApiError && e.status === 404 ? 'blocked' as const : null)) : null,
    ]);
    // a chef who blocked the visitor looks the same as one who is not there
    if (look === 'blocked') return;
    // a private map comes with the visitor's own request, once they were accepted
    if (r.status === 404 && !look?.page) { P = { ...nobody, visiting: { ...none, look } }; return; }
    if ((!r.ok && !look?.page) || !db) throw new Error(`HTTP ${r.status}`);
    const { chef, ...counts } = look?.page ?? (await r.json()) as { chef: PublicChef } & Counts;
    const dishes = await mapDishes(db, new Map(Object.entries(chef.dishes).map(([id, d]) => [id, d.cooks])));
    P = {
      ...nobody, dishes, state: stateOf(chef), shop: chef.shop, visiting: { ...none, chef, look, counts },
      profile: { id: '', chefName: chef.chefName, username: chef.username, avatarDish: chef.avatarDish, homeX: null, homeY: null, favoriteCuisine: chef.favoriteCuisine, onboardedAt: null, createdAt: '' },
    };
  } catch (e) {
    console.warn('could not load this map', e);
    P = { ...nobody, visiting: { ...none, failed: true } };
  }
}

export async function loadPlayer(): Promise<void> {
  const db = client(), visit = visitName(location.pathname);
  if (visit !== null) { await loadVisit(db, visit); return; }
  if (!db) return;
  try {
    session = (await db.auth.getSession()).data.session;
    if (!session) return;
    const me = (await api(`/api/me?today=${today()}`)) as { profile: PlayerProfile; progress: SavedProgress; notices?: Notice[]; pendingCount?: number; ai?: AiLeft };
    const cooks = await db.from('cooks').select('dish').eq('player', session.user.id).is('deleted_at', null).limit(10000);
    if (cooks.error) throw cooks.error;
    const count = new Map<string, number>();
    for (const c of cooks.data as { dish: string }[]) {
      count.set(c.dish, (count.get(c.dish) ?? 0) + 1);
    }
    const dishes = await mapDishes(db, count);
    const pr = me.progress;
    P = {
      signedIn: true, profile: me.profile, dishes, loadFailed: false, visiting: null, notices: me.notices ?? [], pendingCount: me.pendingCount ?? null,
      ai: me.ai ?? { checks: null, sprites: null },
      state: { xp: pr.xp, level: levelFor(pr.xp), cuisines: pr.cuisines, ingredients: pr.ingredients, dishes: pr.dishes, events: [], awards: pr.awards ?? [], quests: pr.quests ?? [], courses: pr.courses ?? [] },
      gold: pr.gold ?? 0, shop: pr.shop ?? [],
    };
  } catch (e) {
    console.warn('could not load your save', e);
    if (e instanceof ApiError && e.status === 401) {
      // the session was revoked or expired: forget it here so the Sign in button comes back
      await db.auth.signOut({ scope: 'local' }).catch(() => {});
      session = null;
      P = { signedIn: false, profile: null, dishes: [], state: EMPTY(), gold: 0, loadFailed: false, ...NOBODY };
    } else {
      P = { signedIn: Boolean(session), profile: null, dishes: [], state: EMPTY(), gold: 0, loadFailed: true, ...NOBODY };
    }
  }
}

/** Trade one unfinished quest of a month for another; the server allows it once a month. */
export async function swapQuest(period: string, slot: string): Promise<void> {
  const r = (await api(`/api/me?today=${today()}`, { method: 'POST', body: JSON.stringify({ swap: { period, slot } }) })) as { progress: SavedProgress };
  P.state.quests = r.progress.quests ?? [];
}

/** Claim a finished quest. The save changes in place: modules hold on to the state object. */
export async function claimQuest(at: QuestRef): Promise<void> {
  const r = (await api(`/api/me?today=${today()}`, { method: 'POST', body: JSON.stringify({ claim: at }) })) as { progress: SavedProgress };
  Object.assign(P.state, { xp: r.progress.xp, level: levelFor(r.progress.xp), awards: r.progress.awards ?? [], quests: r.progress.quests ?? [] });
  P.gold = r.progress.gold ?? 0;
}

/** Buy an item, or move one already bought; the server says no when it is not allowed. */
async function shopAt(body: unknown): Promise<void> {
  const r = (await api(`/api/me?today=${today()}`, { method: 'POST', body: JSON.stringify(body) })) as { progress: SavedProgress };
  P.gold = r.progress.gold ?? 0;
  P.shop = r.progress.shop ?? [];
}
export const buyItem = (item: ItemId): Promise<void> => shopAt({ buy: item });
export const arrangeItem = (n: number, to: { place?: string | null; out?: boolean }): Promise<void> => shopAt({ arrange: { n, ...to } });

/** Pay to set course for a land, or turn back to one already paid for. */
export async function setCourse(land: string): Promise<void> {
  const r = (await api(`/api/me?today=${today()}`, { method: 'POST', body: JSON.stringify({ course: land }) })) as { progress: SavedProgress };
  P.state.courses = r.progress.courses ?? [];
  P.gold = r.progress.gold ?? 0;
}

/** Pay for one of this month's bounties. */
export async function takeBounty(slot: string): Promise<void> {
  const r = (await api(`/api/me?today=${today()}`, { method: 'POST', body: JSON.stringify({ bounty: slot }) })) as { progress: SavedProgress };
  P.state.quests = r.progress.quests ?? [];
  P.gold = r.progress.gold ?? 0;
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

/** Tell the server the player has seen these queue notices, so they stop coming back. */
export async function markNoticesSeen(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await api('/api/profile', { method: 'PATCH', body: JSON.stringify({ seenNotices: ids.slice(0, 50) }) }).catch(() => {});
}

export async function setAvatar(dishId: string): Promise<void> {
  await saveProfile({ avatarDish: dishId });
}

/** True for a signed-in player who has not finished sign-up yet. */
export const needsSignup = (): boolean => P.signedIn && !P.loadFailed && !!P.profile && !P.profile.onboardedAt;

export const isAdmin = (): boolean => P.pendingCount !== null;
export const post = (path: string, body: unknown) => api(path, { method: 'POST', body: JSON.stringify(body) });

/** A catalog dish as the search and the cook panel see it. */
export interface CatalogRow {
  id: string; name: string; native: string | null; roman: string | null; english: string | null; cuisine: string;
  category: string | null; status: 'live' | 'pending' | 'rejected' | 'hidden'; aliases: string[]; sprite: SpriteData | null; mine: boolean;
}
const rowOf = (r: Record<string, unknown>): CatalogRow => ({
  id: r.id as string, name: r.name as string, native: (r.native as string) ?? null, roman: (r.roman as string) ?? null,
  english: (r.english as string) ?? null, cuisine: (r.cuisines as string[])[0], category: (r.category as string) ?? null,
  status: r.status as CatalogRow['status'], aliases: (r.aliases as string[]) ?? [], sprite: storedSprite(r.id as string, r.sprite),
  mine: r.added_by === session?.user.id,
});
const ROW_COLS = 'id, name, native, roman, english, cuisines, category, status, aliases, sprite, added_by';

/** Dishes players added (live ones, plus this player's own and joined proposals; the database decides). */
export async function playerDishes(): Promise<CatalogRow[]> {
  const db = client();
  if (!db || !session) return [];
  const r = await db.from('dishes').select(ROW_COLS).eq('source', 'player').neq('status', 'hidden').limit(5000);
  if (r.error) throw r.error;
  return (r.data as Record<string, unknown>[]).map(rowOf);
}
/** The sprites that some dishes have, whoever drew them; dishes without one are left out. */
export async function dishSprites(ids: string[]): Promise<Map<string, SpriteData>> {
  const db = client();
  if (!db || !ids.length) return new Map();
  const r = await db.from('dishes').select('id, sprite').in('id', ids);
  if (r.error) throw r.error;
  return new Map((r.data as { id: string; sprite: SpriteData | null }[]).flatMap(d => (d.sprite ? [[d.id, d.sprite] as const] : [])));
}
/** One dish's current row (to know whether it has a sprite yet). */
export async function dishRow(id: string): Promise<CatalogRow | null> {
  const db = client();
  if (!db) return null;
  const r = await db.from('dishes').select(ROW_COLS).eq('id', id).maybeSingle();
  if (r.error) throw r.error;
  return r.data ? rowOf(r.data as Record<string, unknown>) : null;
}
export interface HistoryRow { id: string; cookedAt: string | null; note: string | null; imported: boolean; private: boolean; /** Path of its photo; photoUrls turns it into a link. */ photo: string | null }
/** This player's cooks of one dish, newest first. */
export async function cookHistory(dish: string): Promise<HistoryRow[]> {
  const db = client();
  if (!db || !session) return [];
  const r = await db.from('cooks').select('id, cooked_at, note, imported, photo_path, private').eq('player', session.user.id).eq('dish', dish)
    .is('deleted_at', null).order('cooked_at', { ascending: false, nullsFirst: false }).limit(200);
  if (r.error) throw r.error;
  return (r.data as Record<string, unknown>[]).map(c => ({ id: c.id as string, cookedAt: (c.cooked_at as string) ?? null, note: (c.note as string) ?? null, imported: Boolean(c.imported), private: c.private === true, photo: (c.photo_path as string) ?? null }));
}
/** Links to this player's own photos by path, good for an hour. */
export async function photoUrls(paths: string[]): Promise<Map<string, string>> {
  const db = client();
  if (!db || !paths.length) return new Map();
  const r = await db.storage.from('cook-photos').createSignedUrls(paths, 3600);
  if (r.error) throw r.error;
  return new Map(r.data.flatMap(f => f.path && f.signedUrl ? [[f.path, f.signedUrl] as const] : []));
}

/** `imported`: an undated cook from before the log; it has no `at`. */
export interface CookBody { dish: string; at?: string; imported?: true; note?: string; private?: true; clientId: string; pick?: { draftId: string; option: number }; plate?: true; checkId?: string }
/** `before` is missing when a repeated request found the cook already saved. */
export interface Saved { cook: { id: string; dish: string }; before?: SavedProgress | null; progress: SavedProgress }
export const logCook = (b: CookBody) => post('/api/cooks', b) as Promise<Saved>;
export const removeCook = (id: string) => api(`/api/cooks/${encodeURIComponent(id)}`, { method: 'DELETE' });
/** Sets the photo of a saved cook, or removes it (null). Resolves to its new path. */
export const setCookPhoto = (id: string, jpeg: Blob | null) => api(`/api/cooks/${encodeURIComponent(id)}`, {
  method: 'PATCH', signal: AbortSignal.timeout(45_000),
  ...(jpeg ? { body: jpeg, headers: { 'Content-Type': 'image/jpeg' } } : { body: JSON.stringify({ photo: null }) }),
}) as Promise<{ photo: string | null }>;
export interface SpriteSet { draftId: string; options: Step[][]; setsLeft?: number | null }
export const drawSprites = (b: { dish: string } | { checkId: string }) => post('/api/sprites/draft', b) as Promise<SpriteSet>;
export interface DishDraft { cuisine: string; name: string; native: string | null; roman: string | null; english: string | null; category: string; ingredients: string[]; also?: string[]; lineage?: string[]; lineageNote?: string | null }
export interface BriefDish { id: string; name: string; native: string | null; cuisines: string[]; sprite: SpriteData | null }
export type Verdict =
  | { verdict: 'listed'; dish: BriefDish }
  | { verdict: 'join'; dish: BriefDish; checkId: string }
  | { verdict: 'stop'; reason: string }
  | { verdict: 'new'; checkId: string; draft: DishDraft; reason: string; close: BriefDish[] };
export const checkDish = (name: string, description?: string) =>
  post('/api/dishes/check', { name, description }) as Promise<Verdict & { checksLeft?: number | null; setsLeft?: number | null }>;
export const submitDish = (b: { checkId: string; pick: { draftId: string; option: number }; at?: string; imported?: true; note?: string; private?: true; clientId: string }) =>
  post('/api/dishes/submit', b) as Promise<Saved & { dish: BriefDish }>;

export interface QueueDish extends CatalogRow { players: number; proposal: { input: { name: string; description?: string }; reason?: string; close?: string[]; createdAt: string }; ingredients: string[]; addedBy: string | null }
/** A postcard or a chef that others reported. */
export interface Reported { kind: 'post' | 'chef'; id: string; chef: string; username: string; dish: string | null; note: string | null; photo: string | null; hidden: boolean; reasons: string[] }
export const settleReport = (r: Reported, action: 'hide' | 'keep') => post(`/api/admin/reports/${encodeURIComponent(r.id)}`, { kind: r.kind, action });
export async function pendingQueue(): Promise<{ groups: QueueDish[][]; reports: Reported[] }> {
  const r = (await api('/api/admin/pending')) as { groups: { dishes: (Record<string, unknown> & { players: number; proposal: QueueDish['proposal'] })[] }[]; reports?: Reported[] };
  return { reports: r.reports ?? [], groups: r.groups.map(g => g.dishes.map(d => ({
    ...rowOf({ ...d, cuisines: d.cuisines, added_by: d.addedBy }), players: d.players, proposal: d.proposal,
    ingredients: (d.ingredients as string[]) ?? [], addedBy: (d.addedBy as string) ?? null,
  }))) };
}
export type QueueAction = { action: 'approve'; edits?: Partial<DishDraft> & { cuisines?: string[] } } | { action: 'merge'; into: string } | { action: 'reject' };
export const queueAct = (id: string, a: QueueAction) => post(`/api/admin/dishes/${encodeURIComponent(id)}`, a);
export const queueSprite = (id: string, b: Record<string, never> | { draftId: string; option: number }) =>
  post(`/api/admin/sprites/${encodeURIComponent(id)}`, b) as Promise<SpriteSet & { ok?: true }>;

/** After a change that moves points: keep the camera and load again (the map reads the save at load). */
export function reloadKeepingView(view: { cx: number; cy: number; S: number }): void {
  sessionStorage.setItem('fa.view', JSON.stringify({ cx: view.cx, cy: view.cy, S: view.S }));
  void closeCover().then(() => location.reload());
}
