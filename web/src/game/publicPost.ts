// What another chef may see of a cook: the one place that decides it. Everything not copied here by name stays on
// the server: the time of day, where they are, coins, XP, when it was logged and the place where the photo is kept.
// Spec: docs/superpowers/specs/2026-12-23-sharing-design.md, section 3.
import type { ItemId } from './shop.js';
import { levelFor } from './tables.js';

export interface Person { name: string; username: string; avatarDish: string | null; level: number; rank: string }
export interface PostDish { id: string; name: string; native: string | null; land: string; flavors: string[]; sprite: unknown }
export interface PostView {
  id: string;
  chef: Person;
  dish: PostDish;
  note: string | null;
  /** The day it was cooked where they were, YYYY-MM-DD. */
  date: string;
  /** Sent back to ask for the page after this one. */
  posted: string;
  /** Which cook of this dish it was. */
  nth: number;
  /** Stars their land has now. */
  stars: number;
  /** Award keys it earned (star:korean:4) and rank:<name>. */
  earned: string[];
  /** A link that ends within the hour. */
  photo: string | null;
  likes: number;
  liked: boolean;
  /** Chefs you follow who liked it; on your own card, everyone who did. */
  likers: string[];
  saved: boolean;
  /** Whose postcard they saved the dish from. */
  after: { name: string; username: string } | null;
  mine: boolean;
}

/** A followed chef's boat with a postcard not seen yet: the best boat they have out, or null for a small sailboat. */
export interface MailBoat { post: string; name: string; land: string; boat: ItemId | null }

export const personOf = (p: { chefName: string | null; username: string | null; avatarDish: string | null }, xp: number): Person => {
  const lv = levelFor(xp);
  return { name: p.chefName ?? '', username: p.username ?? '', avatarDish: p.avatarDish, level: lv.level, rank: lv.rank };
};

interface From {
  post: { id: string; postedAt: string | null; nth: number; earned: string[] };
  cook: { note: string | null; cookedAt: string | null; utcOffset: number | null };
  dish: { id: string; name: string; native: string | null; cuisines: string[]; ingredients: string[]; sprite: unknown };
  chef: Person;
  stars: number;
  photo: string | null;
  likes: number; liked: boolean; likers: string[]; saved: boolean;
  after: { name: string; username: string } | null;
  mine: boolean;
}
/** The calendar day of a time where the cook was. */
export const localDay = (at: string, offset: number): string => new Date(Date.parse(at) + offset * 60_000).toISOString().slice(0, 10);

export function publicPost(f: From): PostView {
  return {
    id: f.post.id, chef: f.chef,
    dish: { id: f.dish.id, name: f.dish.name, native: f.dish.native, land: f.dish.cuisines[0], flavors: f.dish.ingredients, sprite: f.dish.sprite },
    note: f.cook.note, date: localDay(f.cook.cookedAt ?? f.post.postedAt!, f.cook.utcOffset ?? 0), posted: f.post.postedAt!,
    nth: f.post.nth, stars: f.stars, earned: f.post.earned, photo: f.photo,
    likes: f.likes, liked: f.liked, likers: f.likers, saved: f.saved, after: f.after, mine: f.mine,
  };
}
