// What the endpoints need from the database. supabaseStore.ts implements it against Supabase;
// memStore.ts implements it in memory for tests.
import type { CuisineState, DishState, IngredientState } from '../../src/game/rules.js';
import type { QuestSet } from '../../src/game/quests.js';
import type { Course } from '../../src/game/course.js';
import type { Owned } from '../../src/game/shop.js';
import type { Plate } from '../../src/game/recap.js';
import type { Size } from '../../src/game/types.js';
import type { SpriteData, Step } from '../../src/sprite/types.js';

export type DishStatus = 'live' | 'hidden' | 'pending' | 'rejected';

export interface CatalogDish {
  id: string;
  name: string;
  cuisines: string[];
  ingredients: string[];
  status: DishStatus;
  source: 'research' | 'player';
  addedBy: string | null;
  /** Drawing steps, a hand sprite marker, or null until a first cook picks one. */
  sprite: SpriteData | null;
  /** Other names players search by (lower case). */
  aliases: string[];
  category: string | null;
  rarity: string | null;
  native: string | null;
  roman: string | null;
  english: string | null;
}

/** What a player proposed and the check that let it through. */
export interface Proposal {
  input: { name: string; description?: string };
  check: string;
  /** The AI's one-line reason and the related dishes it named, for Jonny's queue. */
  reason?: string;
  close?: string[];
  createdAt: string;
}

export interface PendingDish extends CatalogDish {
  proposal: Proposal;
  createdAt: string;
}

/** Fields an admin may change on approve (and the server on merge or reject). */
export type DishPatch = Partial<Pick<CatalogDish, 'name' | 'native' | 'roman' | 'english' | 'cuisines' | 'ingredients' | 'category' | 'status' | 'aliases'>> & { proposal?: null };

/** One AI check of a proposed dish; valid for an hour, then the player starts over. */
export interface DishCheck {
  id: string;
  player: string;
  input: { name: string; description?: string };
  verdict: unknown;
  createdAt: string;
}

/** Sprite options drawn for one player and one dish (or proposal), held 24 hours. */
export interface SpriteDraft {
  id: string;
  player: string;
  /** A dish id, or `proposal:<normalized name>`. */
  key: string;
  options: Step[][];
  status: 'held' | 'picked' | 'expired';
  createdAt: string;
  expiresAt: string;
}

/** fix: the follow-up calls of a sprite set (fix pass, retry); they count toward the $ caps only. */
export type AiKind = 'check' | 'sprite' | 'fix' | 'alias' | 'redraw' | 'photo';

export interface AiCallStart {
  player: string | null;
  kind: AiKind;
  dish: string | null;
  model: string;
  startedAt: string;
  /** Worst-case cost held against the caps until the call finishes (or forever, if it never does). */
  reserveMicros?: number;
}

export interface AiCallEnd {
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
  ok: boolean;
  finishedAt: string;
}

export type NoticeKind = 'approved' | 'merged' | 'rejected';
export interface Notice {
  id: string;
  kind: NoticeKind;
  dish: string;
  into: string | null;
  createdAt: string;
}

export interface NewDish {
  name: string;
  native?: string;
  roman?: string;
  english?: string;
  cuisines: string[];
  ingredients: string[];
  category: string;
  also?: string[];
  lineage?: string[];
  lineageType?: string | null;
  lineageNote?: string | null;
}

export interface NewIngredient {
  name: string;
  native?: string;
  type: string;
  cuisines: string[];
}

export interface CookRow {
  id: string;
  player: string;
  dish: string;
  /** ISO instant (UTC) or null for imported cooks. */
  cookedAt: string | null;
  /** Minutes east of UTC where the cook happened, e.g. -300 for New York in winter. */
  utcOffset: number | null;
  loggedAt: string | null;
  imported: boolean;
  note: string | null;
  /** Id the client made for this cook, so a retried request cannot log it twice. */
  clientId: string | null;
  /** Path of its photo in the private cook-photos bucket. */
  photo: string | null;
  /** Counts on the map like any other cook, but never makes a postcard. */
  private: boolean;
}

/** A postcard of one cook, as followers see it. */
export interface PostRow {
  id: string;
  cook: string;
  player: string;
  dish: string;
  createdAt: string;
  /** When followers see it; null while its dish waits for approval. */
  postedAt: string | null;
  /** Award keys this cook earned, and rank:<name>. */
  earned: string[];
  nth: number;
  /** The postcard this dish was saved from. */
  after: string | null;
  /** The photo path the check passed, and the one it refused; any other photo is waiting. */
  photoOk: string | null;
  photoNo: string | null;
  photoTries: number;
  /** Where the plate is in the photo that passed (cx, cy, rx, ry as parts of it), or null. */
  plate: Plate | null;
  hiddenAt: string | null;
}
export interface Dated { player: string; at: string }
export interface SavedDish { dish: string; post: string | null; at: string }
export interface ReportRow { id: string; reporter: string; post: string | null; chef: string | null; reason: string; createdAt: string }
/** Things a player does to other chefs' pages, each with a limit a day. */
export type SocialAct = 'follows' | 'likes' | 'saves' | 'reports';
/** The ones that can be taken back without a trace, so each is noted apart. */
export type LoggedAct = 'follows' | 'saves';

export interface ProgressRow {
  player: string;
  xp: number;
  level: number;
  /** Coins to spend: every coin the awards ever paid, less what the shop and courses took. */
  gold: number;
  cuisines: Record<string, CuisineState>;
  ingredients: Record<string, IngredientState>;
  dishes: Record<string, DishState>;
  /** This player's picked weeks and months, with their progress. */
  quests: QuestSet[];
  /** What the player bought. */
  shop: Owned[];
  /** Courses the player paid for, with their progress. */
  courses: Course[];
  /** Award keys already paid (cook:<dish>:<n>, star:<cuisine>:<k>, ...); never shrinks. */
  awards: string[];
  rulesVersion: number;
  updatedAt: string;
}

export interface Profile {
  id: string;
  /** Display name; may repeat between players. */
  chefName: string | null;
  /** Unique handle: 3 to 20 of a-z, 0-9 and _. */
  username: string | null;
  avatarDish: string | null;
  /** Home spot in map units (0 to 10200 across, 0 to 4541 down), or null. */
  homeX: number | null;
  homeY: number | null;
  favoriteCuisine: string | null;
  /** Who may open their map; null: not asked yet, which counts as private. */
  /** private: only followers they accepted see their map and postcards. null: not asked yet, open to nobody. */
  visibility: 'public' | 'private' | null;
  /** Visitors see the home, in the middle of its land. */
  showHome: boolean;
  /** Set by an admin: their map and posts are closed to everyone else. */
  hiddenAt: string | null;
  /** When the player finished sign-up; null until then. */
  onboardedAt: string | null;
  createdAt: string;
}

export interface Store {
  cuisineSizes(): Promise<Record<string, Size>>;
  /** Catalog rows for these ids, whatever their status. */
  dishes(ids: string[]): Promise<CatalogDish[]>;
  findDishByName(name: string, cuisine: string): Promise<CatalogDish | null>;
  dishIdTaken(id: string): Promise<boolean>;
  insertDish(id: string, d: NewDish, addedBy: string): Promise<CatalogDish>;
  findIngredientByName(name: string): Promise<{ id: string } | null>;
  ingredientIdTaken(id: string): Promise<boolean>;
  /** The subset of these ids that exist and are live. */
  ingredientIds(ids: string[]): Promise<string[]>;
  insertIngredient(id: string, i: NewIngredient, addedBy: string): Promise<{ id: string }>;
  /** Live (not deleted) cooks of this player. */
  cooks(player: string): Promise<CookRow[]>;
  /** This player's deleted, non-imported cooks (they keep their daily slots in the rules). */
  deletedCooks(player: string): Promise<CookRow[]>;
  /** Cooks this player logged at or after `since`, deleted ones included (for rate limits). */
  /** Cooks logged since then, counting imports or dated cooks (each has its own daily write limit). */
  cooksLoggedSince(player: string, since: string, imported?: boolean): Promise<number>;
  insertCook(c: Omit<CookRow, 'id' | 'photo' | 'private'> & { private?: boolean }): Promise<CookRow>;
  /** This player's cook with this client id, deleted or not. */
  cookByClientId(player: string, clientId: string): Promise<CookRow | null>;
  /** Soft delete (kept for rate limits). False when the cook does not exist, is gone or belongs to someone else. */
  deleteCook(player: string, id: string): Promise<boolean>;
  putPhoto(path: string, jpeg: Uint8Array): Promise<void>;
  removePhoto(path: string): Promise<void>;
  /** Points an undeleted cook at another photo, only if it still has the photo `was`. False when nothing changed. */
  setCookPhoto(player: string, id: string, was: string | null, path: string | null): Promise<boolean>;
  progress(player: string): Promise<ProgressRow | null>;
  /** Saves only over the save last written at `was` (null: no save yet; left out: over anything). False when another request saved in between. */
  saveProgress(p: ProgressRow, was?: string | null): Promise<boolean>;
  players(): Promise<string[]>;
  profile(player: string): Promise<Profile | null>;
  profileByUsername(username: string): Promise<Profile | null>;
  /** Throws TakenError when the username belongs to another player. */
  upsertProfile(p: Partial<Profile> & { id: string }): Promise<Profile>;

  /** Every catalog dish whatever its status (for AI candidates and near-copy checks). */
  allDishes(): Promise<CatalogDish[]>;
  /** Every live ingredient (for the AI check's ingredient list). */
  allIngredients(): Promise<{ id: string; name: string }[]>;
  /** Removes a dish with no cooks (undoing a half-made proposal). */
  deleteDish(id: string): Promise<void>;
  /** Sets the sprite only if the dish has none. Null when set; otherwise the sprite someone else picked first. */
  setSpriteIfEmpty(dish: string, s: SpriteData): Promise<SpriteData | null>;
  /** Admin redraw: replaces the sprite. */
  setSprite(dish: string, s: SpriteData): Promise<void>;
  /** Throws TakenError when a dish with this name already exists in this cuisine. */
  insertPendingDish(id: string, d: NewDish & { proposal: Proposal; sprite: SpriteData }, addedBy: string): Promise<CatalogDish>;
  pendingDishes(): Promise<PendingDish[]>;
  updateDish(id: string, patch: DishPatch): Promise<void>;
  /** Moves every cook (deleted ones too) of one dish to another; returns the players affected. */
  moveCooks(fromDish: string, toDish: string): Promise<string[]>;
  /** True when a rejected dish with this normalized name exists in this cuisine. */
  rejectedName(normName: string, cuisine: string): Promise<boolean>;
  /** Pending dishes this player proposed. */
  pendingCount(player: string): Promise<number>;
  /** Players with an undeleted cook of this dish. */
  playersWithCooksOf(dish: string): Promise<string[]>;

  putDraft(d: SpriteDraft): Promise<void>;
  /** The player's newest held, unexpired draft for this key. */
  draftFor(player: string, key: string, now: string): Promise<SpriteDraft | null>;
  markDraft(id: string, status: SpriteDraft['status']): Promise<void>;

  /** Micro-dollars spent on AI calls started at or after `since`. */
  aiSpend(since: string): Promise<number>;
  /** This player's calls of this kind since `since` that succeeded or are still running (started at or after
   *  `staleBefore`); failed calls and calls that never finished are refunded. */
  aiCount(player: string, kind: AiKind, since: string, staleBefore: string): Promise<number>;
  aiStart(row: AiCallStart): Promise<string>;
  aiFinish(id: string, end: AiCallEnd): Promise<void>;

  addNotice(player: string, kind: NoticeKind, dish: string, into: string | null, now: string): Promise<void>;
  /** Unseen notices, oldest first; marks them seen. */
  /** This player's notices not yet marked seen, oldest first. */
  notices(player: string): Promise<Notice[]>;
  /** Marks these of the player's notices seen (ids of other players are ignored). */
  markNoticesSeen(player: string, ids: string[], now: string): Promise<void>;

  putCheck(c: Omit<DishCheck, 'id'>): Promise<string>;
  /** This player's check, if it is under an hour old. */
  check(id: string, player: string, now: string): Promise<DishCheck | null>;

  /** Undeleted cooks by id, whoever's. */
  cooksById(ids: string[]): Promise<CookRow[]>;
  /** False when the cook does not exist, is gone or belongs to someone else. */
  setCookPrivate(player: string, id: string, isPrivate: boolean): Promise<boolean>;
  photoBytes(path: string): Promise<Uint8Array>;
  /** Links to photos by path, good for an hour. */
  photoLinks(paths: string[]): Promise<Map<string, string>>;
  profilesById(ids: string[]): Promise<Profile[]>;
  /** Public, not hidden chefs whose username starts with this. */
  chefsStarting(prefix: string, limit: number): Promise<Profile[]>;
  /** What a card says about its chef. */
  standings(ids: string[]): Promise<Pick<ProgressRow, 'player' | 'xp' | 'cuisines'>[]>;

  /** One postcard for each cook: a second one is ignored. */
  insertPost(p: Pick<PostRow, 'cook' | 'player' | 'dish' | 'createdAt' | 'postedAt' | 'earned' | 'nth' | 'after'>): Promise<void>;
  postsById(ids: string[]): Promise<PostRow[]>;
  postOfCook(cook: string): Promise<PostRow | null>;
  /** Shown postcards of these chefs, newest first, from before a time. */
  postsBy(players: string[], before: string | null, limit: number): Promise<PostRow[]>;
  /** How many shown postcards of these chefs are newer than `since`. */
  countPosts(players: string[], since: string): Promise<number>;
  /** A player's postcards of a dish, waiting ones too, oldest first. */
  postsOfDish(player: string, dish: string): Promise<PostRow[]>;
  /** Shown postcards that came after one of this chef's, newest first. */
  postsAfter(player: string, limit: number): Promise<PostRow[]>;
  patchPost(id: string, patch: Partial<Pick<PostRow, 'postedAt' | 'earned' | 'nth' | 'photoOk' | 'photoNo' | 'photoTries' | 'plate' | 'hiddenAt'>>): Promise<void>;
  deletePost(cook: string): Promise<void>;

  /** `pending`: a request that chef still has to accept. A follow already there stays as it is. */
  follow(player: string, chef: string, now: string, pending: boolean): Promise<void>;
  /** Accepts one chef's request, or all of them; the time becomes `now`. */
  acceptFollows(player: string, now: string, follower?: string): Promise<void>;
  /** Requests that wait: the ones this player sent, and the ones they got. */
  followRequests(player: string): Promise<{ sent: Dated[]; got: Dated[] }>;
  unfollow(player: string, chef: string): Promise<void>;
  /** Newest first. */
  /** Accepted follows only, here and in followers. */
  following(player: string): Promise<Dated[]>;
  followers(player: string): Promise<Dated[]>;
  /** Blocks, and ends the follows both ways. */
  block(player: string, chef: string, now: string): Promise<void>;
  unblock(player: string, chef: string): Promise<void>;
  /** Chefs this player blocked, and chefs who blocked them. */
  blocks(player: string): Promise<{ mine: string[]; theirs: string[] }>;
  /** True only the first time this player ever likes this post. */
  like(player: string, post: string, now: string): Promise<boolean>;
  unlike(player: string, post: string): Promise<void>;
  /** Standing likes of these posts. */
  likesOf(posts: string[]): Promise<{ post: string; player: string }[]>;
  saveDish(player: string, dish: string, post: string | null, now: string): Promise<void>;
  unsaveDish(player: string, dish: string): Promise<void>;
  /** Newest first. */
  saves(player: string): Promise<SavedDish[]>;
  /** Notes a follow or a save for the daily limit: taking it back removes the row itself, never this. */
  addAct(player: string, act: LoggedAct, now: string): Promise<void>;
  /** How often this player did this since then. */
  actsSince(player: string, act: SocialAct, since: string): Promise<number>;
  /** A second report of the same thing by the same player is ignored while the first is open. */
  report(r: Pick<ReportRow, 'reporter' | 'post' | 'chef' | 'reason' | 'createdAt'>): Promise<void>;
  /** Reports nobody has looked at, oldest first; of one post or chef, or all. */
  openReports(of?: { post: string } | { chef: string }): Promise<ReportRow[]>;
  /** Players whose report of this post an admin has already settled. */
  settledReporters(post: string): Promise<string[]>;
  resolveReports(of: { post: string } | { chef: string }, now: string): Promise<void>;
  hideChef(player: string, at: string | null): Promise<void>;
  /** When this player last looked at the Post page. */
  seenAt(player: string): Promise<string | null>;
  setSeen(player: string, now: string): Promise<void>;
}

/** A unique value (such as a username) another player already has. */
export class TakenError extends Error {}
