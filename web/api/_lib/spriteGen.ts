// Draws three sprite options for a dish (or a checked proposal) with the AI, keeps the usable ones
// and holds them for the player for 24 hours. Spec: "Sprites" in
// docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md.
import { G, outline, rng, seedOf, type Grid } from '../../src/sprite/engine.js';
import { EXAMPLES } from '../../src/sprite/examples.js';
import { DA } from '../../src/sprite/hand.js';
import { drawSteps, similarity, validSteps } from '../../src/sprite/steps.js';
import type { Step } from '../../src/sprite/types.js';
import { aiLeft, finishUnit, reserveUnit, runAi, type AiContent, type AiKind, type AiRequest, type Model } from './ai.js';
import { draftOf, type DishDraft } from './dishDraft.js';
import type { Result } from './handlers.js';
import { encodePng } from './png.js';
import { SPRITE_SYSTEM } from './spritePrompt.js';
import type { CatalogDish, DishCheck, Store } from './store.js';
import { normName } from './validate.js';

export const SPRITE_MODEL = 'claude-opus-5-5';
/** Options at least this alike (share of equal cells) to a stored sprite are dropped as copies. */
export const NEAR_COPY = 0.9;
const HOLD_MS = 24 * 3600_000;
const NEIGHBOURS = 6;
/** Most sprites shown as the house style sheet. */
const STYLE_MAX = 40;
const VESSELS = new Set(['bowl', 'pot', 'plate', 'curryPlate', 'tray']);

export type SpriteTarget = { dish: string } | { proposal: DishCheck };

const words = (id: string) => id.replace(/_/g, ' ');
type Fn = (g: Grid, R: () => number) => void;

/** The grid a stored sprite draws, or null when the dish has none. */
export function gridOf(d: Pick<CatalogDish, 'id' | 'sprite'>): Grid | null {
  if (!d.sprite) return null;
  if (d.sprite.v === 1) return drawSteps(d.sprite.steps, d.sprite.seed ?? seedOf(d.id));
  const f = (DA as Record<string, Fn>)[d.id];
  if (!f) return null;
  const g = G();
  f(g, rng(seedOf(d.id)));
  return outline(g);
}

function describe(d: DishDraft): string {
  const names = [d.native && `native name ${d.native}`, d.roman && `romanized ${d.roman}`, d.english && `in English ${d.english}`].filter(Boolean).join(', ');
  return `Dish: ${d.name}${names ? ` (${names})` : ''}\nCuisine: ${words(d.cuisine)}\nKind of dish: ${d.category}\nKey ingredients: ${d.ingredients.map(words).join(', ') || 'not listed'}`;
}

/** Parses an answer into usable step lists (invalid options dropped). */
function options(j: unknown): Step[][] | null {
  const list = (j as { options?: unknown } | null)?.options;
  if (!Array.isArray(list)) return null;
  // an option must open with a vessel: without one the food floats on nothing
  const out = list.slice(0, 3).map(o => validSteps((o as { steps?: unknown } | null)?.steps)).filter((x): x is Step[] => x !== null && VESSELS.has(x[0].op));
  return out.length ? out : null;
}

/** Follow-up calls start only this soon after the first began, so all calls end before the 300 s limit. */
const FOLLOW_UP_MS = 150_000;

export async function spriteDraft(s: Store, m: Model, player: string, target: SpriteTarget, now: string, admin = false, clock: () => number = Date.now): Promise<Result> {
  const t0 = clock();
  const inTime = () => clock() - t0 <= FOLLOW_UP_MS;
  const all = await s.allDishes();
  let subject: DishDraft, key: string, dishId: string | null, kind: AiKind = 'sprite';
  if ('dish' in target) {
    const d = all.find(x => x.id === target.dish && (x.status === 'live' || (admin && x.status === 'pending')));
    if (!d) return { status: 404, body: { error: 'no such dish' } };
    if (d.sprite) {
      if (!admin) return { status: 409, body: { error: 'has_sprite' } };
      kind = 'redraw';
    }
    subject = { cuisine: d.cuisines[0], name: d.name, native: d.native, roman: d.roman, english: d.english, category: d.category ?? 'dish', ingredients: d.ingredients, also: [], lineage: [], lineageType: null, lineageNote: null };
    key = d.id;
    dishId = d.id;
  } else {
    const draft = draftOf(target.proposal.verdict);
    if (!draft) return { status: 400, body: { error: 'check has no dish draft' } };
    subject = draft;
    key = `proposal:${draft.cuisine}:${normName(draft.name)}`;
    dishId = null;
  }

  if (kind !== 'redraw') {
    const held = await s.draftFor(player, key, now);
    if (held) return { status: 200, body: { draftId: held.id, options: held.options } };
  }

  // what is already drawn: the near-copy check and the "don't copy" sheet
  const drawn = all.filter(d => d.sprite && d.id !== dishId).map(d => ({ d, g: gridOf(d) })).filter((x): x is { d: CatalogDish; g: Grid } => x.g !== null);
  const near = [
    ...drawn.filter(x => x.d.cuisines.includes(subject.cuisine)),
    ...drawn.filter(x => !x.d.cuisines.includes(subject.cuisine) && x.d.category === subject.category),
  ].slice(0, NEIGHBOURS);
  const examples = Object.entries(EXAMPLES);
  // a new dish is previewed and saved with the seed of its picker id (see submitDish)
  const seed = seedOf(dishId ?? `new:${subject.name}`);

  const content: AiContent[] = [
    { type: 'text', text: `Worked examples: these step lists draw the sprites in the first image, left to right.\n${examples.map(([id, st]) => `${words(id)}: ${JSON.stringify(st)}`).join('\n')}` },
    { type: 'image', png: encodePng(examples.map(([, st]) => drawSteps(st, 1)), 4, 8, '#f3ead6') },
  ];
  // the house style: every drawn sprite, in rows of 10 so the images stay sharp
  const style = drawn.slice(0, STYLE_MAX);
  if (style.length) {
    content.push({ type: 'text', text: `House style: these are the sprites already in the game (rows left to right: ${style.map(x => x.d.name).join(', ')}). Your options must look exactly like they belong in this set, even for a kind of food the set does not have yet: the same vessels, palette and saturation, outline, proportions, size on the grid and amount of detail.` });
    for (let i = 0; i < style.length; i += 10) content.push({ type: 'image', png: encodePng(style.slice(i, i + 10).map(x => x.g), 4, 8, '#f3ead6') });
  }
  if (near.length) {
    content.push(
      { type: 'text', text: `Closest dishes already in the game (left to right): ${near.map(x => x.d.name).join(', ')}. Match their style; do not copy their drawings.` },
      { type: 'image', png: encodePng(near.map(x => x.g), 4, 8, '#f3ead6') },
    );
  }
  content.push({ type: 'text', text: `${describe(subject)}\n\nDraw the one sprite that shows this dish best. Answer with exactly one option.` });
  // measured answers use at most about 3.2k tokens with thinking (spike, 2026-12-17)
  const req: AiRequest = { model: SPRITE_MODEL, system: SPRITE_SYSTEM, content, schema: null, maxTokens: 5000 };

  const fresh = (opts: Step[][]) => opts.filter(o => {
    const g = drawSteps(o, seed);
    return !drawn.some(x => similarity(g, x.g) >= NEAR_COPY);
  });

  // Three independent calls with the same prompt, in parallel: each aims for the best sprite, and
  // sampling alone makes them differ (asking one call for three different options pushed the
  // second and third toward odd vessels). The first call counts as the player's sprite set; the
  // The set takes one unit of the player's allowance before any call starts; the calls themselves are
  // logged as 'fix' (their cost, no per-player count). If nothing is delivered the unit is refunded.
  const unit = await reserveUnit(s, { player, kind, dish: dishId, model: SPRITE_MODEL, now, admin });
  if (unit.ok === false) return unit.reason === 'player_limit' ? { status: 429, body: { error: 'player_limit' } } : { status: 503, body: { error: 'ai_unavailable', reason: unit.reason } };
  const call = () => runAi(s, m, { player, kind: 'fix', dish: dishId, admin, now, req, parse: options });
  const runs = await Promise.all([call(), call(), call()]);
  let picks = fresh(runs.flatMap(r => (r.ok ? r.value.slice(0, 1) : [])));
  // a malformed answer or a near copy gets one more try
  if (picks.length < 2 && inTime()) {
    const again = await call();
    if (again.ok) picks = [...picks, ...fresh(again.value.slice(0, 1))];
  }
  await finishUnit(s, unit.id, picks.length > 0);
  if (!picks.length) {
    const r = runs.find(x => x.ok === false);
    return { status: 503, body: { error: 'ai_unavailable', reason: r && r.ok === false ? r.reason : 'failed' } };
  }
  picks = picks.slice(0, 3);


  const id = crypto.randomUUID();
  await s.putDraft({ id, player, key, options: picks, status: 'held', createdAt: now, expiresAt: new Date(Date.parse(now) + HOLD_MS).toISOString() });
  return { status: 200, body: { draftId: id, options: picks } };
}

const ID = /^[a-z0-9_]{1,64}$/;

/** POST /api/sprites/draft { dish }: options for a listed dish with no sprite (admins: any dish, a redraw). */
export async function postSpriteDraft(s: Store, model: () => Model, uid: string, body: unknown, now: string, admin: boolean): Promise<Result> {
  const b = body as { dish?: unknown; checkId?: unknown } | null;
  let target: SpriteTarget;
  if (typeof b?.checkId === 'string' && b.checkId.length <= 64) {
    // A new dish: only the player who ran the check, within its hour, and only a "new" verdict.
    const check = await s.check(b.checkId, uid, now);
    if (!check || !draftOf(check.verdict)) return { status: 404, body: { error: 'check expired, check the dish again' } };
    target = { proposal: check };
  } else if (typeof b?.dish === 'string' && ID.test(b.dish)) target = { dish: b.dish };
  else return { status: 400, body: { error: 'expected { dish } or { checkId }' } };
  if (!admin && !(await s.profile(uid))?.onboardedAt) return { status: 403, body: { error: 'finish sign-up first' } };
  let m: Model;
  try { m = model(); } catch { return { status: 503, body: { error: 'ai_unavailable', reason: 'off' } }; }
  const r = await spriteDraft(s, m, uid, target, now, admin);
  // what is left after this set, for the counter (null: unlimited)
  return r.status === 200 ? { ...r, body: { ...(r.body as object), setsLeft: await aiLeft(s, uid, 'sprite', now, admin) } } : r;
}
