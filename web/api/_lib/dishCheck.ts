// New dishes: the AI check (is it real, is it already listed, which cuisine, a cleaned draft) and the
// submit that creates the pending dish with its sprite and first cook, all or nothing.
// Spec: "New dishes" in docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md.
import { withoutRepeats } from '../../src/game/also.js';
import { buildIndex, norm, search } from '../../src/game/search.js';
import { aiLeft, allowance, runAi, type Model } from './ai.js';
import { CHECK_SYSTEM } from './checkPrompt.js';
import type { DishDraft } from './dishDraft.js';
import { draftOf } from './dishDraft.js';
import { CATEGORIES, COOKS_PER_DAY, IMPORTS_PER_DAY, when, type Result } from './handlers.js';
import { seedOf } from '../../src/sprite/engine.js';
import { postFor } from './posts.js';
import { readyFor, recompute } from './progress.js';
import { SPRITE_MODEL } from './spriteGen.js';
import { TakenError, type CatalogDish, type Store } from './store.js';
import { checkCook, slugId } from './validate.js';

export const CHECK_MODEL = 'claude-sonnet-5-5';
/** Pending dishes one player may have waiting at once. */
export const PENDING_MAX = 5;
const NAME_MAX = 80, DESC_MAX = 200, NOTE_MAX = 500;
const BAD_NAME = /[\u0000-\u001f<>*%"\\]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CANDIDATE_HITS = 40, CANDIDATE_MAX = 300;

const err = (status: number, error: string): Result => ({ status, body: { error } });
const brief = (d: CatalogDish) => ({ id: d.id, name: d.name, native: d.native, cuisines: d.cuisines, sprite: d.sprite });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The draft key that a proposal's held sprite options use (see spriteGen). */
export const proposalKey = (d: Pick<DishDraft, 'cuisine' | 'name'>) => `proposal:${d.cuisine}:${d.name.trim().replace(/\s+/g, ' ').toLowerCase()}`;

const ANSWER_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['same_as', 'close_to', 'accept', 'reason', 'draft'],
  properties: {
    same_as: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    close_to: { type: 'array', items: { type: 'string' } },
    accept: { type: 'boolean' },
    reason: { type: 'string' },
    draft: {
      type: 'object', additionalProperties: false,
      required: ['cuisine', 'name', 'native', 'roman', 'english', 'category', 'ingredients', 'also', 'lineage', 'lineage_type', 'lineage_note'],
      properties: {
        cuisine: { anyOf: [{ type: 'string' }, { type: 'null' }] }, name: { type: 'string' },
        native: { anyOf: [{ type: 'string' }, { type: 'null' }] }, roman: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        english: { anyOf: [{ type: 'string' }, { type: 'null' }] }, category: { type: 'string', enum: CATEGORIES },
        ingredients: { type: 'array', items: { type: 'string' } }, also: { type: 'array', items: { type: 'string' } },
        lineage: { type: 'array', items: { type: 'string' } }, lineage_type: { anyOf: [{ type: 'string', enum: ['descends', 'fusion'] }, { type: 'null' }] },
        lineage_note: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      },
    },
  },
};

interface Answer {
  same_as: string | null; close_to: string[]; accept: boolean; reason: string;
  draft: { cuisine: string | null; name: string; native: string | null; roman: string | null; english: string | null; category: string; ingredients: string[]; also: string[]; lineage: string[]; lineageType: 'descends' | 'fusion'; lineageNote: string | null };
}
function parseAnswer(j: unknown): Answer | null {
  if (!isObj(j) || !isObj(j.draft) || typeof j.accept !== 'boolean' || typeof j.reason !== 'string' || !Array.isArray(j.close_to)) return null;
  const d = j.draft;
  if (typeof d.name !== 'string' || !Array.isArray(d.ingredients)) return null;
  const s = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, NAME_MAX) : null);
  const words = (x: unknown) => (Array.isArray(x) ? x.filter((w): w is string => typeof w === 'string') : []);
  return {
    same_as: typeof j.same_as === 'string' ? j.same_as : null,
    close_to: j.close_to.filter((x): x is string => typeof x === 'string').slice(0, 3),
    accept: j.accept, reason: j.reason.trim().slice(0, 300),
    draft: {
      cuisine: typeof d.cuisine === 'string' ? d.cuisine : null, name: d.name.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX),
      native: s(d.native), roman: s(d.roman), english: s(d.english), category: typeof d.category === 'string' ? d.category : 'other',
      ingredients: d.ingredients.filter((x): x is string => typeof x === 'string'),
      also: words(d.also).map(x => x.trim().slice(0, 40)).filter(Boolean).slice(0, 10),
      lineage: words(d.lineage), lineageType: d.lineage_type === 'fusion' ? 'fusion' : 'descends',
      lineageNote: typeof d.lineage_note === 'string' && d.lineage_note.trim() ? d.lineage_note.trim().slice(0, 200) : null,
    },
  };
}

/** The dishes the AI compares against: best search hits catalog-wide plus their cuisines' dishes. */
function candidates(all: CatalogDish[], name: string, description?: string): CatalogDish[] {
  const idx = buildIndex({ cuisines: {} }, all.map(d => ({ id: d.id, name: d.name, native: d.native, roman: d.roman, aliases: d.aliases })));
  const ids = new Set(search(idx, name, CANDIDATE_HITS).map(h => h.id));
  for (const w of (description ?? '').split(/\s+/).filter(x => x.length > 3).slice(0, 6)) for (const h of search(idx, w, 5)) ids.add(h.id);
  const byId = new Map(all.map(d => [d.id, d]));
  const hits = [...ids].map(i => byId.get(i)!).filter(Boolean);
  const cuisines = new Set(hits.flatMap(d => d.cuisines));
  const out = new Map(hits.map(d => [d.id, d]));
  for (const d of all) {
    if (out.size >= CANDIDATE_MAX) break;
    if (d.cuisines.some(c => cuisines.has(c))) out.set(d.id, d);
  }
  // Few hits (an English or local name the lists lack): fill with the rest of the catalog.
  for (const d of all) {
    if (out.size >= CANDIDATE_MAX) break;
    if (d.status !== 'rejected') out.set(d.id, d);
  }
  return [...out.values()];
}

/** POST /api/dishes/check { name, description? } */
/** Admins skip the per-player limits (pending proposals, checks a day) but never the $ caps. */
export async function checkDish(s: Store, m: Model, uid: string, body: unknown, now: string, admin = false): Promise<Result> {
  const r = await checkOnce(s, m, uid, body, now, admin);
  if (r.status !== 200) return r;
  // what is left after this check, for the counters (null: unlimited)
  const [checksLeft, setsLeft] = await Promise.all([aiLeft(s, uid, 'check', now, admin), aiLeft(s, uid, 'sprite', now, admin)]);
  return { ...r, body: { ...(r.body as object), checksLeft, setsLeft } };
}

async function checkOnce(s: Store, m: Model, uid: string, body: unknown, now: string, admin: boolean): Promise<Result> {
  if (!isObj(body) || typeof body.name !== 'string') return err(400, 'expected { name, description? }');
  const name = body.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > NAME_MAX || BAD_NAME.test(name)) return err(400, `name must be 2 to ${NAME_MAX} characters, without < > * % " or \\`);
  const description = typeof body.description === 'string' && body.description.trim()
    ? body.description.replace(/<\s*\/?\s*player_text[^>]*>/gi, ' ').trim() || undefined : undefined;
  if (description && (description.length > DESC_MAX || /[\u0000-\u001f]/.test(description))) return err(400, `description must be at most ${DESC_MAX} characters`);
  if (!(await s.profile(uid))?.onboardedAt) return err(403, 'finish sign-up first');

  // free answers first: an exact name or alias needs no AI
  const all = await s.allDishes();
  const n = norm(name);
  const exact = all.filter(d => [d.name, d.roman ?? '', ...d.aliases].some(x => x && norm(x) === n));
  const live = exact.find(d => d.status === 'live');
  if (live) return { status: 200, body: { verdict: 'listed', dish: brief(live) } };
  if (!admin && (await s.pendingCount(uid)) >= PENDING_MAX) return err(429, 'pending_limit');
  // a proposal needs its check and a sprite set, so it closes once either can no longer run
  const [a, b] = await Promise.all([allowance(s, uid, 'check', now, admin), allowance(s, uid, 'sprite', now, admin)]);
  if (a === 'off' || a === 'budget' || b === 'budget' || b === 'off') return err(503, 'proposals_closed');
  if (a === 'player_limit') return err(429, 'player_limit');
  // no point spending a check the player cannot finish today
  if (b === 'player_limit') return err(429, 'sprite_limit');

  const sizes = await s.cuisineSizes();
  const ingredients = await s.allIngredients();
  const known = new Set(ingredients.map(i => i.id));
  const cands = candidates(all, name, description);
  const content = [
    { type: 'text' as const, text: `Cuisine ids: ${Object.keys(sizes).sort().join(', ')}\nCategories: ${CATEGORIES.join(', ')}\nIngredient ids: ${ingredients.map(i => i.id).join(', ')}` },
    { type: 'text' as const, text: `Candidates:\n${cands.map(d => `${d.id} | ${d.name} | ${d.native ?? ''} | ${d.cuisines.join(' ')} | ${d.category ?? ''} | ${d.status}`).join('\n')}` },
    { type: 'text' as const, text: `<player_text>\n${JSON.stringify({ name, description: description ?? null })}\n</player_text>` },
  ];
  const r = await runAi(s, m, {
    player: uid, kind: 'check', admin, now, parse: parseAnswer,
    req: { model: CHECK_MODEL, system: CHECK_SYSTEM, content, schema: ANSWER_SCHEMA, maxTokens: 6000, effort: 'medium' },
  });
  if (r.ok === false) return r.reason === 'player_limit' ? err(429, 'player_limit') : err(503, r.reason === 'failed' ? 'ai_unavailable' : 'proposals_closed');
  const ans = r.value;
  const byId = new Map(all.map(d => [d.id, d]));
  const same = ans.same_as ? byId.get(ans.same_as) : undefined;
  const stop = (reason: string): Result => ({ status: 200, body: { verdict: 'stop', reason } });
  const join = async (d: CatalogDish): Promise<Result> => ({
    status: 200, body: { verdict: 'join', dish: brief(d), checkId: await s.putCheck({ player: uid, input: { name, description }, verdict: { join: d.id }, createdAt: now }) },
  });

  if (same?.status === 'live') return { status: 200, body: { verdict: 'listed', dish: brief(same) } };
  if (same?.status === 'pending') return join(same);
  if (same) return stop('This dish was turned down for the atlas.');
  if (!ans.accept) return stop(ans.reason);
  const cuisine = ans.draft.cuisine && ans.draft.cuisine in sizes ? ans.draft.cuisine : null;
  if (!cuisine) return stop('No cuisine on the map fits this dish yet.');
  const dname = ans.draft.name.length >= 2 && !BAD_NAME.test(ans.draft.name) ? ans.draft.name : name;
  if (await s.rejectedName(dname, cuisine)) return stop('This dish was turned down for the atlas.');
  const twin = await s.findDishByName(dname, cuisine);
  if (twin?.status === 'live') return { status: 200, body: { verdict: 'listed', dish: brief(twin) } };
  if (twin?.status === 'pending') return join(twin);
  if (twin) return stop('This dish was turned down for the atlas.');

  // only cuisines on the map, and never its own
  const lineage = [...new Set(ans.draft.lineage.filter(c => c in sizes && c !== cuisine))].slice(0, 3);
  const used = [...new Set(ans.draft.ingredients.filter(i => known.has(i)))].slice(0, 8);
  const draft = {
    cuisine, name: dname, native: ans.draft.native, roman: ans.draft.roman, english: ans.draft.english,
    category: CATEGORIES.includes(ans.draft.category) ? ans.draft.category : 'other',
    ingredients: used, also: withoutRepeats(ans.draft.also, ingredients.filter(i => used.includes(i.id)).flatMap(i => [i.id, i.name])),
    lineage, lineageType: lineage.length ? ans.draft.lineageType : null, lineageNote: lineage.length ? ans.draft.lineageNote : null,
  };
  const close = ans.close_to.filter(i => byId.get(i)?.status === 'live').map(i => brief(byId.get(i)!));
  const checkId = await s.putCheck({ player: uid, input: { name, description }, verdict: { draft, reason: ans.reason, close: close.map(c => c.id) }, createdAt: now });
  return { status: 200, body: { verdict: 'new', checkId, draft, reason: ans.reason, close } };
}

/** POST /api/dishes/submit { checkId, pick: { draftId, option }, at, note?, clientId } */
export async function submitDish(s: Store, uid: string, body: unknown, now: string, admin = false): Promise<Result> {
  const imported = isObj(body) && body.imported === true;
  if (!isObj(body) || typeof body.checkId !== 'string' || !UUID.test(body.checkId) || !isObj(body.pick) || (!imported && typeof body.at !== 'string')
    || typeof body.clientId !== 'string' || !UUID.test(body.clientId)) return err(400, 'expected { checkId, pick, at, clientId }');
  if (body.note !== undefined && body.note !== null && (typeof body.note !== 'string' || body.note.length > NOTE_MAX)) return err(400, `note must be at most ${NOTE_MAX} characters`);
  if (body.private !== undefined && typeof body.private !== 'boolean') return err(400, 'private must be true or false');
  const clientId = body.clientId.toLowerCase();
  const earlier = await s.cookByClientId(uid, clientId);
  if (earlier) return { status: 200, body: { cook: earlier, progress: await s.progress(uid) } };
  const since = new Date(Date.parse(now) - 24 * 3600_000).toISOString();
  if ((await s.cooksLoggedSince(uid, since, imported)) >= (imported ? IMPORTS_PER_DAY : COOKS_PER_DAY)) return err(429, 'too many cooks logged today');
  const chk = await s.check(body.checkId, uid, now);
  const draft = chk ? draftOf(chk.verdict) : null;
  if (!chk || !draft) return err(400, 'that check has expired; start again');
  const probe = { id: '', name: '', cuisines: [], ingredients: [], status: 'live', source: 'player', addedBy: null, sprite: null, aliases: [], category: null, rarity: null, native: null, roman: null, english: null } as CatalogDish;
  const at = imported ? null : body.at as string;
  const problem = checkCook({ dish: '', at }, probe, now);
  if (problem) return err(400, problem);

  // someone may have submitted the same dish since this check ran
  const twin = await s.findDishByName(draft.name, draft.cuisine);
  if (twin?.status === 'live') return { status: 409, body: { verdict: 'listed', dish: brief(twin) } };
  if (twin?.status === 'pending') {
    return { status: 409, body: { verdict: 'join', dish: brief(twin), checkId: await s.putCheck({ player: uid, input: chk.input, verdict: { join: twin.id }, createdAt: now }) } };
  }
  if (twin || (await s.rejectedName(draft.name, draft.cuisine))) return { status: 409, body: { verdict: 'stop', reason: 'This dish was turned down for the atlas.' } };
  if (!admin && (await s.pendingCount(uid)) >= PENDING_MAX) return err(429, 'pending_limit');

  const held = await s.draftFor(uid, proposalKey(draft), now);
  const { draftId, option } = body.pick;
  if (!held || held.id !== draftId || !Number.isInteger(option) || (option as number) < 0 || (option as number) >= held.options.length) {
    return err(400, 'that sprite choice has expired; draw again');
  }
  const id = await slugId(draft.name, x => s.dishIdTaken(x));
  const v = chk.verdict as { reason?: string; close?: string[] };
  let dish: CatalogDish;
  try {
    dish = await s.insertPendingDish(id, {
      name: draft.name, native: draft.native ?? undefined, roman: draft.roman ?? undefined, english: draft.english ?? undefined,
      cuisines: [draft.cuisine], ingredients: draft.ingredients, category: draft.category,
      also: draft.also, lineage: draft.lineage, lineageType: draft.lineageType, lineageNote: draft.lineageNote,
      proposal: { input: chk.input, check: chk.id, reason: v.reason, close: v.close, createdAt: now },
      // the seed the picker previewed with, so the saved sprite looks exactly like the chosen option
      sprite: { v: 1, steps: held.options[option as number], model: SPRITE_MODEL, chosenBy: uid, createdAt: now, seed: seedOf(`new:${draft.name}`) },
    }, uid);
  } catch (e) {
    if (!(e instanceof TakenError)) throw e;
    const other = await s.findDishByName(draft.name, draft.cuisine);
    if (other?.status === 'pending') return { status: 409, body: { verdict: 'join', dish: brief(other), checkId: await s.putCheck({ player: uid, input: chk.input, verdict: { join: other.id }, createdAt: now }) } };
    return { status: 409, body: { verdict: 'listed', dish: other && brief(other) } };
  }
  // two submits at once can both pass the count above; the later one is undone
  if (!admin && (await s.pendingCount(uid)) > PENDING_MAX) { await s.deleteDish(id); return err(429, 'pending_limit'); }
  const before = await readyFor(s, uid, at, now);
  let cook;
  try {
    cook = await s.insertCook({
      player: uid, dish: id, ...when(at, now), note: typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null, clientId, private: body.private === true,
    });
  } catch (e) {
    await s.deleteDish(id); // all or nothing
    // the same submit twice at once: answer with the one that landed, like a retry
    if (e instanceof TakenError) return { status: 200, body: { cook: await s.cookByClientId(uid, clientId), progress: await s.progress(uid) } };
    throw e;
  }
  await s.markDraft(held.id, 'picked');
  const progress = await recompute(s, uid, now);
  return { status: 201, body: { dish: brief(dish), cook, before, progress, posted: await postFor(s, cook, dish.status, before, progress, now) } };
}
