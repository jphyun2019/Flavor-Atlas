// Draws three sprite options for a dish (or a checked proposal) with the AI: one call plans three
// designs on the shared serving pieces, three calls draw them pixel by pixel. Keeps the usable ones
// and holds them for the player for 24 hours. Spec: "Sprites" in
// docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md.
import { G, outline, rng, seedOf, type Grid } from '../../src/sprite/engine.js';
import { DA } from '../../src/sprite/hand.js';
import { MAX_STEPS, VESSELS, drawSteps, similarity, validSteps } from '../../src/sprite/steps.js';
import type { Step } from '../../src/sprite/types.js';
import { aiLeft, finishUnit, reserveUnit, runAi, type AiContent, type AiKind, type AiRequest, type Model } from './ai.js';
import { draftOf, type DishDraft } from './dishDraft.js';
import type { Result } from './handlers.js';
import { encodePng } from './png.js';
import { PIECES, PLAN_ASK, SPRITE_EXAMPLE, SPRITE_SYSTEM, drawAsk } from './spritePrompt.js';
import type { CatalogDish, DishCheck, Store } from './store.js';
import { normName } from './validate.js';

export const SPRITE_MODEL = 'claude-opus-5-5';
/** Options at least this alike (share of equal cells) to a stored sprite are dropped as copies. */
export const NEAR_COPY = 0.9;
const HOLD_MS = 24 * 3600_000;
const NEIGHBOURS = 6;
/** Most sprites shown as the house style sheet. */
const STYLE_MAX = 60;
/** Longest a drawing may get, thinking included. Good ones used 1.6k to 6.5k tokens (2026-12-22);
 *  this cuts off the rare one that runs on for minutes. */
const DRAW_TOKENS = 8000;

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

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Turns the model's drawing (palette, named stamps, placements) into checked steps. Null when it is
 *  not one serving piece with food on it, or any part of it is broken: a missing piece spoils a sprite. */
export function drawing(j: unknown): Step[] | null {
  if (!isObj(j) || !isObj(j.palette) || !Array.isArray(j.draw) || j.draw.length < 2 || j.draw.length > MAX_STEPS) return null;
  const { palette } = j, stamps = isObj(j.stamps) ? j.stamps : {};
  const steps = validSteps(j.draw.map(o => {
    if (!isObj(o) || o.op !== 'stamp') return o;
    const rows = Object.hasOwn(stamps, String(o.name)) ? stamps[String(o.name)] : null;
    if (!Array.isArray(rows) || !rows.every(r => typeof r === 'string')) return null;
    // each step carries only the colours it uses
    const colors = Object.fromEntries([...new Set(rows.join(''))].filter(k => k !== '.' && Object.hasOwn(palette, k)).map(k => [k, palette[k]]));
    return { op: 'stamp', rows, colors, x: o.x, y: o.y, ...(o.flip === undefined ? {} : { flip: o.flip }) };
  }));
  if (!steps || steps.length !== j.draw.length) return null;
  return VESSELS.has(steps[0].op) && !steps.slice(1).some(x => VESSELS.has(x.op)) ? steps : null;
}

/** The three designs of a plan. */
function designs(j: unknown): string[] | null {
  const d = isObj(j) ? j.designs : null;
  return Array.isArray(d) && d.length >= 3 && d.every(x => typeof x === 'string' && x.length > 0) ? (d as string[]).slice(0, 3).map(x => x.slice(0, 900)) : null;
}

/** The empty serving pieces, as the model sees them. */
const pieceSteps = (op: typeof PIECES[number]): Step => (op === 'bowl' || op === 'pot' || op === 'tray' || op === 'glass' ? { op, fill: '#d9b48a' } : { op });

/** Follow-up calls start only this soon after the first began, so all calls end before the 300 s limit. */
const FOLLOW_UP_MS = 90_000;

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
  // a new dish is previewed and saved with the seed of its picker id (see submitDish)
  const seed = seedOf(dishId ?? `new:${subject.name}`);

  const content: AiContent[] = [
    { type: 'text', text: `The serving pieces, empty (left to right): ${PIECES.join(', ')}.` },
    { type: 'image', png: encodePng(PIECES.map(p => drawSteps([pieceSteps(p)], 1)), 4, 8, '#f3ead6') },
    { type: 'text', text: `A finished drawing, gyoza on a plate:\n${JSON.stringify(SPRITE_EXAMPLE)}` },
    { type: 'image', png: encodePng([drawSteps(drawing(SPRITE_EXAMPLE)!, 1)], 8) },
  ];
  // the house style: every drawn sprite, in rows of 10 so the images stay sharp
  const style = drawn.slice(0, STYLE_MAX);
  if (style.length) {
    content.push({ type: 'text', text: `House style: these are the sprites already in the game (rows left to right: ${style.map(x => x.d.name).join(', ')}). Your drawing must look like it belongs in this set: the same palette and saturation, proportions, size on the grid and polish.` });
    for (let i = 0; i < style.length; i += 10) content.push({ type: 'image', png: encodePng(style.slice(i, i + 10).map(x => x.g), 4, 8, '#f3ead6') });
  }
  if (near.length) {
    content.push(
      { type: 'text', text: `Closest dishes already in the game (left to right): ${near.map(x => x.d.name).join(', ')}. Match their style; do not copy their drawings.` },
      { type: 'image', png: encodePng(near.map(x => x.g), 4, 8, '#f3ead6') },
    );
  }
  content.push({ type: 'text', text: describe(subject) });
  const ask = (text: string, maxTokens: number): AiRequest => ({ model: SPRITE_MODEL, system: SPRITE_SYSTEM, content: [...content, { type: 'text', text }], schema: null, maxTokens });

  const fresh = (opts: Step[][]) => opts.filter(o => {
    const g = drawSteps(o, seed);
    return !drawn.some(x => similarity(g, x.g) >= NEAR_COPY);
  });

  // One call plans three different designs, then each is drawn by its own call, in parallel.
  // The set takes one unit of the player's allowance before any call starts; the calls themselves are
  // logged as 'fix' (their cost, no per-player count). If nothing is delivered the unit is refunded.
  const unit = await reserveUnit(s, { player, kind, dish: dishId, model: SPRITE_MODEL, now, admin });
  if (unit.ok === false) return unit.reason === 'player_limit' ? { status: 429, body: { error: 'player_limit' } } : { status: 503, body: { error: 'ai_unavailable', reason: unit.reason } };
  const run = <T>(req: AiRequest, parse: (j: unknown) => T | null) => runAi(s, m, { player, kind: 'fix', dish: dishId, admin, now, req, parse });
  const plan = () => run(ask(PLAN_ASK, 2500), designs);
  const draw = (d: string) => run(ask(drawAsk(d), DRAW_TOKENS), drawing);

  let planned = await plan();
  if (planned.ok === false && planned.reason === 'failed' && inTime()) planned = await plan();
  if (planned.ok === false) {
    await finishUnit(s, unit.id, false);
    return { status: 503, body: { error: 'ai_unavailable', reason: planned.reason } };
  }
  const ideas = planned.value;
  const runs = await Promise.all(ideas.map(draw));
  let picks = fresh(runs.flatMap(r => (r.ok ? [r.value] : [])));
  // a broken or runaway drawing gets one more try, if the player has not waited long already
  const broken = runs.findIndex(r => r.ok === false && r.reason === 'failed');
  if (picks.length < 3 && broken >= 0 && inTime()) {
    const again = await draw(ideas[broken]);
    if (again.ok) picks = [...picks, ...fresh([again.value])];
  }
  await finishUnit(s, unit.id, picks.length > 0);
  if (!picks.length) {
    const r = runs.find(x => x.ok === false);
    return { status: 503, body: { error: 'ai_unavailable', reason: r && r.ok === false ? r.reason : 'failed' } };
  }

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
