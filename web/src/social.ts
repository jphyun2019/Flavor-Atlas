// Other chefs, as this page knows them: the calls behind the Post page and what is new there. The server decides
// who may see what (api/_lib/feed.ts); nothing here counts points.
import type { MailBoat, Person, PostView } from './game/publicPost';
import type { RecapData } from './game/recap';
import { api, currentState, player, post, type Counts, type SavedProgress } from './player';

export type { Person, PostView };
/** A dish saved from a postcard, and whose it was while their map is open. */
export interface SavedDish { id: string; name: string; native: string | null; land: string; from: string | null }
export interface Mail { /** New postcards and followers since the page was last opened. */ posts: number; followers: number; /** Chefs who ask to follow a private profile. */ requests: number; saved: SavedDish[]; counts: Counts | null; /** Chefs who bring a postcard by boat. */ boats: MailBoat[]; /** Months and years with enough dated cooks, over or not. */ recaps?: { period: string; cooks: number }[] }
export interface Standing { follows: boolean; /** They asked a private chef, who has not answered. */ asked: boolean }
export type Follow = Person & Standing;

let M: Mail = { posts: 0, followers: 0, requests: 0, saved: [], counts: null, boats: [] };
let tell: (m: Mail) => void = () => {}, arrived: () => void = () => {};
/** Settles once the mail was asked for, whether or not it came; at once for someone signed out. */
export const mailed: Promise<void> = new Promise(r => { arrived = r; });
export const mail = (): Mail => M;
export const saved = (): SavedDish[] => M.saved;
export function onMail(f: typeof tell): void { tell = f; if (!player().signedIn) arrived(); }
const set = (m: Partial<Mail>) => { M = { ...M, ...m }; tell(M); };

const get = <T>(path: string) => api(`/api/social/${path}`) as Promise<T>;
const send = <T>(path: string, body: unknown) => post(`/api/social/${path}`, body) as Promise<T>;
const from = (before: string | null) => (before ? `?before=${encodeURIComponent(before)}` : '');

/** Tells the badges again after something was looked at. */
export const retell = (): void => tell(M);

export async function loadMail(): Promise<void> {
  try { set(await get<Mail>('mail')); } catch (e) { console.warn('no mail', e); } finally { arrived(); }
}
export function markSeen(): void {
  set({ posts: 0, followers: 0, requests: 0, boats: [] });
  void send('seen', {}).catch(() => {});
}
export interface Feed { posts: PostView[]; next: string | null; following: number }
export interface Mine { posts: PostView[]; next: string | null; after?: PostView[]; open?: boolean }
export const feed = (before: string | null) => get<Feed>(`feed${from(before)}`);
export const mine = (before: string | null) => get<Mine>(`mine${from(before)}`);
/** One postcard; signed out, only those of public chefs. */
export const onePost = async (id: string): Promise<PostView> => (await get<{ post: PostView }>(`${player().signedIn || player().visiting?.viewer ? 'view' : 'open'}/${id}`)).post;
export const recap = async (period: string): Promise<RecapData> => (await get<{ recap: RecapData }>(`recap/${period}`)).recap;
export const people = () => get<{ following: Follow[]; followers: Follow[]; requests: Follow[]; /** Your own profile is private. */ closed: boolean; blocked: { name: string; username: string }[] }>('people');
export const findChefs = async (q: string) => (await get<{ chefs: Follow[] }>(`chefs?q=${encodeURIComponent(q)}`)).chefs;
export const postedCooks = async (dish: string) => (await get<{ cooks: string[] }>(`posted/${encodeURIComponent(dish)}`)).cooks;
export const makePrivate = (cook: string) => api(`/api/cooks/${encodeURIComponent(cook)}`, { method: 'PATCH', body: JSON.stringify({ private: true }) });

export async function follow(name: string, on: boolean, was: boolean): Promise<Standing> {
  const r = await send<Standing>('follow', { name, on }), { follows } = r;
  if (M.counts && follows !== was) set({ counts: { ...M.counts, following: Math.max(0, M.counts.following + (follows ? 1 : -1)) } });
  return r;
}
/** Accepts a chef's request, turns it down, or takes away a follower. */
export const answer = (name: string, accept: boolean) => send('answer', { name, accept });
/** Resolves to the coins it paid. The save changes in place: modules hold on to the state object. */
export async function like(id: string, on: boolean): Promise<number> {
  const r = await send<{ coins: number; progress?: SavedProgress }>('like', { post: id, on });
  // on another chef's map the page's save is theirs
  if (r.progress && !player().visiting) { player().gold = r.progress.gold ?? 0; currentState().awards = r.progress.awards ?? []; }
  return r.coins;
}
export const save = async (id: string): Promise<void> => set(await send<{ saved: SavedDish[] }>('save', { post: id }));
export const unsave = async (dish: string): Promise<void> => set(await send<{ saved: SavedDish[] }>('save', { dish, on: false }));
export const setBlock = (name: string, on: boolean) => send('block', { name, on });
export const report = (what: { post: string } | { name: string }, reason: string) => send('report', { ...what, reason });
