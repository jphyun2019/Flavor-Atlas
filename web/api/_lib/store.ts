// What the endpoints need from the database. supabaseStore.ts implements it against Supabase;
// memStore.ts implements it in memory for tests.
import type { CuisineState, DishState, IngredientState } from '../../src/game/rules.js';
import type { QuestSet } from '../../src/game/quests.js';
import type { Course } from '../../src/game/course.js';
import type { Owned } from '../../src/game/shop.js';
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
export type AiKind = 'check' | 'sprite' | 'fix' | 'alias' | 'redraw';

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
}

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
  visibility: 'public' | 'private' | null;
  /** Visitors see the home, in the middle of its land. */
  showHome: boolean;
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
  insertCook(c: Omit<CookRow, 'id' | 'photo'>): Promise<CookRow>;
  /** This player's cook with this client id, deleted or not. */
  cookByClientId(player: string, clientId: string): Promise<CookRow | null>;
  /** Soft delete (kept for rate limits). False when the cook does not exist, is gone or belongs to someone else. */
  deleteCook(player: string, id: string): Promise<boolean>;
  putPhoto(path: string, jpeg: Uint8Array): Promise<void>;
  removePhoto(path: string): Promise<void>;
  /** Points an undeleted cook at another photo, only if it still has the photo `was`. False when nothing changed. */
  setCookPhoto(player: string, id: string, was: string | null, path: string | null): Promise<boolean>;
  progress(player: string): Promise<ProgressRow | null>;
  saveProgress(p: ProgressRow): Promise<void>;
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
}

/** A unique value (such as a username) another player already has. */
export class TakenError extends Error {}
