// Jonny's queue of player-proposed dishes: list, approve (with edits), merge, reject, redraw sprites.
// Admin only. Every action recomputes the players whose cooks it touches and leaves them a notice.
import { norm } from '../../src/game/search.js';
import { runAi, type Model } from './ai.js';
import { CATEGORIES, type Result } from './handlers.js';
import { releasePosts } from './posts.js';
import { recompute } from './progress.js';
import { reportsOf } from './reports.js';
import { SPRITE_MODEL, spriteDraft } from './spriteGen.js';
import type { CatalogDish, DishPatch, NoticeKind, PendingDish, Store } from './store.js';

const ALIAS_MODEL = 'claude-sonnet-5-5';
const ALIAS_MAX = 10, ALIAS_LEN = 60, NAME_MAX = 80;
const BAD_NAME = /[\u0000-\u001f<>*%"\\]/;
const ID = /^[a-z0-9_]{1,60}$/;

const err = (status: number, error: string): Result => ({ status, body: { error } });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** GET /api/admin/pending: pending dishes, likely copies grouped together. */
export async function getPending(s: Store, admin: boolean): Promise<Result> {
  if (!admin) return err(403, 'admin only');
  const pending = await s.pendingDishes();
  const rows = await Promise.all(pending.map(async d => ({ ...d, players: (await s.playersWithCooksOf(d.id)).length })));
  // union-find over "same normalized name in the same cuisine" and "the check named the other as close"
  const parent = new Map(rows.map(d => [d.id, d.id]));
  const find = (x: string): string => { const p = parent.get(x)!; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
  const join = (a: string, b: string) => { if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b)); };
  const byName = new Map<string, string>();
  for (const d of rows) {
    const k = `${d.cuisines[0]}|${norm(d.name)}`;
    const other = byName.get(k);
    if (other) join(d.id, other); else byName.set(k, d.id);
    for (const c of d.proposal.close ?? []) join(d.id, c);
  }
  const groups = new Map<string, (PendingDish & { players: number })[]>();
  for (const d of rows) {
    const g = find(d.id);
    groups.set(g, [...(groups.get(g) ?? []), d]);
  }
  const list = [...groups.values()]
    .map(ds => ({ dishes: ds.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }))
    .sort((a, b) => a.dishes[0].createdAt.localeCompare(b.dishes[0].createdAt));
  return { status: 200, body: { groups: list, reports: await reportsOf(s) } };
}

/** Recomputes and notifies each player; one player's failure does not stop the others (their
 *  snapshot is then rebuilt on their next save or by POST /api/admin/recompute). */
async function settle(s: Store, players: string[], kind: NoticeKind, dish: string, into: string | null, now: string): Promise<void> {
  for (const p of players) {
    try {
      const before = await s.progress(p), after = await recompute(s, p, now);
      await releasePosts(s, p, into ?? dish, before, after, now);
      await s.addNotice(p, kind, dish, into, now);
    } catch (e) {
      console.warn('queue: could not settle player', p, e instanceof Error ? e.message : e);
    }
  }
}

/** Checks Jonny's edits on approve; returns the patch or an error message. */
async function checkEdits(s: Store, d: CatalogDish, edits: unknown): Promise<DishPatch | string> {
  if (edits === undefined) return {};
  if (!isObj(edits)) return 'edits must be an object';
  const patch: DishPatch = {};
  for (const k of ['name', 'native', 'roman', 'english'] as const) {
    const v = edits[k];
    if (v === undefined) continue;
    if (k !== 'name' && v === null) { patch[k] = null; continue; }
    if (typeof v !== 'string' || v.trim().length < 2 || v.length > NAME_MAX || BAD_NAME.test(v)) return `${k} must be 2 to ${NAME_MAX} characters, without < > * % " or \\`;
    patch[k] = v.trim();
  }
  if (edits.cuisines !== undefined) {
    const sizes = await s.cuisineSizes();
    if (!Array.isArray(edits.cuisines) || edits.cuisines.length < 1 || edits.cuisines.length > 3 || !edits.cuisines.every(c => typeof c === 'string' && c in sizes)) return 'unknown cuisine';
    patch.cuisines = [...new Set(edits.cuisines as string[])];
  }
  if (edits.ingredients !== undefined) {
    if (!Array.isArray(edits.ingredients) || edits.ingredients.length > 12 || !edits.ingredients.every(i => typeof i === 'string')) return 'unknown ingredient';
    const known = await s.ingredientIds(edits.ingredients as string[]);
    if (known.length !== new Set(edits.ingredients).size) return 'unknown ingredient';
    patch.ingredients = [...new Set(edits.ingredients as string[])];
  }
  if (edits.category !== undefined) {
    if (typeof edits.category !== 'string' || !CATEGORIES.includes(edits.category)) return 'unknown category';
    patch.category = edits.category;
  }
  const name = patch.name ?? d.name, cuisine = (patch.cuisines ?? d.cuisines)[0];
  const twin = await s.findDishByName(name, cuisine);
  if (twin && twin.id !== d.id) return `${twin.name} already exists in that cuisine; merge into it instead`;
  return patch;
}

const ALIAS_SYSTEM = `You list the other names people type when they mean a dish, for a cooking game's search box.
Give up to ${ALIAS_MAX} aliases: common English descriptions, other spellings and romanizations, shortened names people actually use, and names from neighbouring regions for the same dish. Lower case. No translations of single ingredients, no names that mean a different, distinct dish, no marketing words. If unsure of an alias, leave it out.`;
const ALIAS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['aliases'],
  properties: { aliases: { type: 'array', items: { type: 'string' } } },
};

/** Up to 10 lower-case aliases for a newly approved dish; none when the AI is off or out of budget. */
async function aliasesFor(s: Store, model: () => Model, admin: string, d: CatalogDish, now: string): Promise<string[]> {
  let m: Model;
  try { m = model(); } catch { return []; }
  const r = await runAi(s, m, {
    player: admin, kind: 'alias', dish: d.id, admin: true, now,
    parse: j => (isObj(j) && Array.isArray(j.aliases) ? j.aliases.filter((a): a is string => typeof a === 'string') : null),
    req: {
      model: ALIAS_MODEL, system: ALIAS_SYSTEM, schema: ALIAS_SCHEMA, maxTokens: 2000, effort: 'low',
      content: [{ type: 'text', text: `${d.name}${d.native ? ` (${d.native}${d.roman ? `, ${d.roman}` : ''})` : ''}, ${d.cuisines[0].replace(/_/g, ' ')} ${d.category ?? 'dish'}` }],
    },
  });
  if (!r.ok) return [];
  const own = new Set([d.name, d.roman ?? ''].map(norm));
  const out = new Set<string>();
  for (const a of r.value) {
    const v = a.trim().toLowerCase().replace(/\s+/g, ' ');
    if (v.length >= 2 && v.length <= ALIAS_LEN && !BAD_NAME.test(v) && !own.has(norm(v))) out.add(v);
  }
  return [...out].slice(0, ALIAS_MAX);
}

/** POST /api/admin/dishes/:id { action: 'approve', edits? } | { action: 'merge', into } | { action: 'reject' } */
export async function adminDish(s: Store, model: () => Model, uid: string, id: string, body: unknown, now: string, admin: boolean): Promise<Result> {
  if (!admin) return err(403, 'admin only');
  if (!isObj(body) || !['approve', 'merge', 'reject'].includes(body.action as string)) return err(400, "expected { action: 'approve' | 'merge' | 'reject' }");
  const [d] = ID.test(id) ? await s.dishes([id]) : [];
  if (!d) return err(404, 'no such dish');
  if (d.status !== 'pending') return err(409, 'dish is not pending');

  if (body.action === 'approve') {
    const patch = await checkEdits(s, d, body.edits);
    if (typeof patch === 'string') return err(400, patch);
    await s.updateDish(id, { ...patch, status: 'live' });
    const aliases = await aliasesFor(s, model, uid, { ...d, ...patch }, now);
    // a live dish is public: the player's typed words and the check's notes do not stay on it
    await s.updateDish(id, { proposal: null, ...(aliases.length ? { aliases } : {}) });
    await settle(s, await s.playersWithCooksOf(id), 'approved', id, null, now);
    return { status: 200, body: { ok: true, aliases } };
  }

  if (body.action === 'merge') {
    const into = body.into;
    if (typeof into !== 'string' || into === id) return err(400, 'expected { into } naming another dish');
    const [target] = ID.test(into) ? await s.dishes([into]) : [];
    if (!target || (target.status !== 'live' && target.status !== 'pending')) return err(400, 'merge target must be a live or pending dish');
    // keep the dropped sprite out of use but on record
    if (d.sprite && d.sprite.v === 1) {
      await s.putDraft({ id: crypto.randomUUID(), player: uid, key: `merged:${id}`, options: [d.sprite.steps], status: 'expired', createdAt: now, expiresAt: now });
    }
    // move, then settle every player while both dishes still exist, then remove the empty dish
    const players = await s.moveCooks(id, into);
    await settle(s, players, 'merged', id, into, now);
    await s.deleteDish(id);
    return { status: 200, body: { ok: true, players: players.length } };
  }

  await s.updateDish(id, { status: 'rejected', proposal: null });
  await settle(s, await s.playersWithCooksOf(id), 'rejected', id, null, now);
  return { status: 200, body: { ok: true } };
}

/** POST /api/admin/sprites/:id {} draws a fresh set (no player allowance, $ caps apply); { draftId, option } sets it. */
export async function adminSprite(s: Store, model: () => Model, uid: string, id: string, body: unknown, now: string, admin: boolean): Promise<Result> {
  if (!admin) return err(403, 'admin only');
  if (!ID.test(id)) return err(404, 'no such dish');
  const held = await s.draftFor(uid, id, now);
  if (isObj(body) && body.draftId !== undefined) {
    if (!held || held.id !== body.draftId) return err(404, 'draft expired, draw again');
    const option = body.option;
    if (typeof option !== 'number' || !Number.isInteger(option) || option < 0 || option >= held.options.length) return err(400, 'no such option');
    await s.setSprite(id, { v: 1, steps: held.options[option], model: SPRITE_MODEL, chosenBy: uid, createdAt: now });
    await s.markDraft(held.id, 'picked');
    return { status: 200, body: { ok: true } };
  }
  // a redraw always means a new set, so an unpicked earlier one is set aside
  if (held) await s.markDraft(held.id, 'expired');
  let m: Model;
  try { m = model(); } catch { return { status: 503, body: { error: 'ai_unavailable', reason: 'off' } }; }
  return spriteDraft(s, m, uid, { dish: id }, now, true);
}
