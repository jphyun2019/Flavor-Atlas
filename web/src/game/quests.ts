// Monthly quests and weekly tasks: which ones a player gets, what counts toward them, and their wording.
// Pure, like rules.ts, which replays the log through `questRun` and pays the award keys. A pick is saved
// with the player's progress when its week or month starts; its progress is always worked out again.
// Spec: docs/superpowers/specs/2026-12-22-quests-and-coins-design.md
import { isOpen, swapsAt } from './levels.js';
import { FIRST_USES, KINDS, RARE, REGION } from './questbook.js';
import { BOUNTY_DAYS, INGREDIENT_LEVEL_STEP, QUEST_PAY, STAPLE_COOKS, STAR_POINTS, STAR_STAPLES } from './tables.js';
import type { CuisineState, DishState, IngredientState } from './rules.js';
import type { Dish, Size } from './types.js';

/** What a quest asks for. `of` is the number its bar runs to. */
export type Goal =
  | { t: 'cooks' | 'cuisines' | 'regions' | 'new' | 'chart'; of: number }
  /** A dish made exactly once before. */
  | { t: 'once'; of: 1 }
  /** Different dishes that match every field given; `fresh`: never made before. */
  | { t: 'dish'; of: number; cuisine?: string; region?: string; category?: string; rare?: true; first?: true; fresh?: true }
  /** New dishes cooked until they are staples; counts the cooks of the ones furthest along. */
  | { t: 'master'; of: number }
  | { t: 'use'; of: 1; ingredient: string; first?: true }
  /** `had`: its cooks when the quest was picked. */
  | { t: 'staple'; of: number; dish: string; had: number }
  /** `of`: the score that level starts at. */
  | { t: 'level'; of: number; ingredient: string; level: number }
  /** `of`: the region points that star needs. */
  | { t: 'star'; of: number; cuisine: string; star: number };

export type QuestSize = keyof typeof QUEST_PAY;
export interface Quest {
  /** A month's quests are small, medium and big; a week's tasks are '1', '2' and '3'; bounties 'a', 'b' and 'c'. */
  slot: QuestSize | '1' | '2' | '3' | 'a' | 'b' | 'c';
  goal: Goal;
  /** Progress toward goal.of. */
  n: number;
  done: boolean;
  /** The player took its reward; only then is it paid. A finished quest waits for this as long as it takes. */
  claimed?: true;
  /** Set on a swapped quest: only cooks logged from this moment on count. */
  since?: string;
}
export interface QuestSet {
  /** `bounty`: a month's board (bounty.ts), or the one the player took from it. */
  kind: 'week' | 'month' | 'bounty';
  /** The week's Monday (2026-12-28) or the month (2027-01), in the player's own calendar. */
  period: string;
  quests: Quest[];
  /** Free swaps used this month; `true` is one, from before there could be two. */
  swapped?: true | number;
  /** When a bounty was paid for, and the player's calendar day then. Nothing counts toward it before. */
  taken?: { at: string; day: string };
}

/** The first week and month that have quests. */
export const FIRST_WEEK = '2026-12-28', FIRST_MONTH = '2027-01';
/** Sets are kept this long after they start, so a dish approved late still counts. */
const KEEP_DAYS = 92;
/** A quest is only offered when it can be done in this many cooks. */
const REACH = QUEST_PAY.big.cooks;

/* ---------- days ---------- */
const DAY = 86400_000;
export const addDays = (day: string, n: number): string => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const weekOf = (day: string): string => addDays(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
export const monthOf = (day: string): string => day.slice(0, 7);
const startOf = (s: Pick<QuestSet, 'kind' | 'period'>): string => (s.kind === 'week' ? s.period : `${s.period}-01`);
/** The day a taken bounty's time is over. */
const overOn = (taken: { day: string }): string => addDays(taken.day, BOUNTY_DAYS);
/** Whether a cook of this day, logged at this time, belongs to the set. */
const holds = (s: QuestSet, day: string, loggedAt: string): boolean => s.kind === 'bounty'
  ? Boolean(s.taken && day >= s.taken.day && day < overOn(s.taken) && Date.parse(loggedAt) >= Date.parse(s.taken.at))
  : (s.kind === 'week' ? weekOf(day) : monthOf(day)) === s.period;
/** Whole days left in a set, today included. */
export function daysLeft(s: Pick<QuestSet, 'kind' | 'period' | 'taken'>, today: string): number {
  const end = s.taken ? overOn(s.taken) : s.kind === 'week' ? addDays(s.period, 7) : monthOf(addDays(`${s.period}-28`, 4)) + '-01';
  return Math.round((Date.parse(end) - Date.parse(today)) / DAY);
}

/* ---------- award keys ---------- */
export const questKey = (s: Pick<QuestSet, 'kind' | 'period'>, slot: Quest['slot']): string => s.kind === 'bounty' ? `bounty:${s.period}` : `${s.kind === 'month' ? 'quest' : 'task'}:${s.period}:${slot}`;
export const weekKey = (s: Pick<QuestSet, 'period'>): string => `week:${s.period}`;

/* ---------- progress ---------- */
/** One rewarded, dated cook as the rules replay it, with the state just after it. */
export interface QuestCook {
  dish: Dish; day: string; loggedAt: string;
  /** How many rewarded cooks of this dish, this one included. */
  nth: number;
  /** Cuisines whose first dish this is. */
  charted: string[];
  cuisines: Record<string, CuisineState>;
  ingredients: Record<string, IngredientState>;
}
const RARITIES = ['rare', 'legendary'];
const scoreAt = (level: number): number => { let s = 0; for (let l = 0; l < level; l++) s += INGREDIENT_LEVEL_STEP * (l + 2); return s; };

function matches(g: Extract<Goal, { t: 'dish' }>, d: Dish): boolean {
  return (!g.cuisine || d.cuisines.includes(g.cuisine)) && (!g.region || d.cuisines.some(c => REGION[c] === g.region))
    && (!g.category || d.category === g.category) && (!g.rare || RARITIES.includes(d.rarity ?? ''));
}
/** What this cook adds to a goal that counts different things: the ids of those things. */
function counts(g: Goal, c: QuestCook, i: number, seen: Set<string>): string[] {
  switch (g.t) {
    case 'cooks': return [String(i)];
    case 'cuisines': return [c.dish.cuisines[0]];
    case 'regions': return [REGION[c.dish.cuisines[0]]];
    case 'new': return c.nth === 1 ? [c.dish.id] : [];
    case 'chart': return c.charted;
    case 'once': return c.nth === 2 ? [c.dish.id] : [];
    case 'dish': return matches(g, c.dish) && (!g.fresh || c.nth === 1) ? [c.dish.id] : [];
    case 'use': return c.dish.flavors.includes(g.ingredient) ? [g.ingredient] : [];
    case 'staple': return c.dish.id === g.dish ? [String(i)] : [];
    case 'master': return c.nth === 1 || (c.nth <= STAPLE_COOKS && seen.has(`${c.dish.id}:1`)) ? [`${c.dish.id}:${c.nth}`] : [];
    default: return [];
  }
}

/** The cooks of the dishes furthest along, as many dishes as the goal asks for. */
function mastered(of: number, seen: Set<string>): number {
  const n: Record<string, number> = {};
  for (const k of seen) { const id = k.split(':')[0]; n[id] = (n[id] ?? 0) + 1; }
  return Object.values(n).sort((a, b) => b - a).slice(0, of / STAPLE_COOKS).reduce((a, b) => a + b, 0);
}

/** Follows every quest through the replay. `earn` is called once for a quest that is finished and claimed,
 *  and for a week whose three tasks all are. */
export function questRun(sets: QuestSet[], earn: (key: string) => void): { cook: (c: QuestCook) => void; result: (end: Pick<QuestCook, 'cuisines' | 'ingredients'>) => QuestSet[] } {
  const runs = sets.map(s => ({ s, qs: s.quests.map(q => ({ q, seen: new Set<string>(), done: false })) }));
  let i = 0;
  const count = (q: Quest, seen: Set<string>) => q.goal.t === 'master' ? mastered(q.goal.of, seen) : (q.goal.t === 'staple' ? q.goal.had : 0) + seen.size;
  return {
    cook(c) {
      i++;
      for (const { s, qs } of runs) {
        if (!holds(s, c.day, c.loggedAt)) continue;
        for (const r of qs) {
          const g = r.q.goal;
          if (r.done || (r.q.since && c.loggedAt < r.q.since)) continue;
          for (const id of counts(g, c, i, r.seen)) r.seen.add(id);
          // stars and levels: reached, by a cook of this week or month that belongs to them
          r.done = g.t === 'star' ? c.dish.cuisines.includes(g.cuisine) && c.cuisines[g.cuisine]?.stars >= g.star
            : g.t === 'level' ? c.dish.flavors.includes(g.ingredient) && c.ingredients[g.ingredient]?.level >= g.level
            : count(r.q, r.seen) >= g.of;
          if (!r.done || !r.q.claimed) continue;
          earn(questKey(s, r.q.slot));
          if (s.kind === 'week' && qs.every(x => x.done && x.q.claimed)) earn(weekKey(s));
        }
      }
    },
    result: end => runs.map(({ s, qs }) => ({
      ...s, quests: qs.map(({ q, seen, done }) => {
        const g = q.goal, at = g.t === 'star' ? end.cuisines[g.cuisine]?.points ?? 0 : g.t === 'level' ? end.ingredients[g.ingredient]?.score ?? 0 : count(q, seen);
        const { claimed: took, ...rest } = q;
        return { ...rest, n: done ? g.of : Math.min(g.of, at), done, ...(took && done ? { claimed: took } : {}) };
      }),
    })),
  };
}

/** A paid quest stays done even if its cook is deleted, like the XP it gave. */
export const keepDone = (sets: QuestSet[], awards: string[]): QuestSet[] => {
  const paid = new Set(awards);
  return sets.map(s => ({ ...s, quests: s.quests.map(q => paid.has(questKey(s, q.slot)) ? { ...q, n: q.goal.of, done: true, claimed: true } : q) }));
};

/* ---------- claiming ---------- */
/** One quest, named the way a client asks for it. */
export interface QuestRef { kind: QuestSet['kind']; period: string; slot: string }
export const canClaim = (q: Quest): boolean => q.done && !q.claimed;
/** Marks a finished quest as claimed; null when there is nothing to claim. */
export function claim(sets: QuestSet[], at: QuestRef): QuestSet[] | null {
  const s = sets.find(x => x.kind === at.kind && x.period === at.period), quest = s?.quests.find(q => q.slot === at.slot);
  if (!s || !quest || !canClaim(quest)) return null;
  return sets.map(x => x !== s ? x : { ...s, quests: s.quests.map(q => q === quest ? { ...q, claimed: true } : q) });
}

/* ---------- picking ---------- */
/** What the picker looks at: the player's standing, without quests. `dishes` are the live ones they cooked. */
export interface Standing {
  dishes: Dish[];
  state: { dishes: Record<string, DishState>; cuisines: Record<string, CuisineState>; ingredients: Record<string, IngredientState> };
  size: Record<string, Size>;
}
/** `kind`: quests of one kind never share a month. `about`: nor do two about the same cuisine or thing. */
interface Option { kind: string; about: string; cooks: number; goal: Goal }

/** Same text, same numbers: a pick never depends on when or how often it is worked out. */
export function dice(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const oneOf = <T>(list: T[], roll: () => number): T => list[Math.floor(roll() * list.length)];

/** The fewest cooks that reach the next star, finishing the dishes closest to a staple first. */
function cooksToStar(size: Size, c: CuisineState, started: number[]): number {
  let points = STAR_POINTS[size][c.stars] - c.points, cooks = 0;
  const near = [...started].sort((a, b) => b - a);
  for (let s = STAR_STAPLES[size][c.stars] - c.staples; s > 0; s--) {
    const had = near.shift() ?? 0;
    cooks += STAPLE_COOKS - had;
    points -= [5, 3, 2][had];
  }
  return cooks + Math.max(0, Math.ceil(points / 2));
}

function monthOptions({ dishes, state, size }: Standing): Option[] {
  const out: Option[] = [];
  const add = (kind: string, about: string, cooks: number, goal: Goal) => { if (cooks <= REACH) out.push({ kind, about, cooks, goal }); };
  const cz = Object.entries(state.cuisines).filter(([id]) => size[id] && REGION[id]);
  const charted = cz.filter(([, c]) => c.dishes > 0);
  const been = new Set(charted.map(([id]) => REGION[id]));
  for (const d of dishes) {
    const had = state.dishes[d.id]?.rewarded ?? 0;
    if (had > 0 && had < STAPLE_COOKS) add('staple', d.id, STAPLE_COOKS - had, { t: 'staple', of: STAPLE_COOKS, dish: d.id, had });
  }
  for (const i of FIRST_USES) if (!state.ingredients[i]) add('use', i, 1, { t: 'use', of: 1, ingredient: i, first: true });
  for (const [region, kinds] of Object.entries(KINDS)) {
    if (!been.has(region)) add('region', region, 1, { t: 'dish', of: 1, region, first: true });
    else for (const category of kinds) add('kind', region, 1, { t: 'dish', of: 1, region, category });
  }
  for (const [id, c] of cz) {
    if (c.stars === 0 && size[id] > 1) add('cuisine', id, 2, { t: 'dish', of: 2, cuisine: id });
    // more listed than dishes cooked there, so at least one is still new
    if (c.stars > 0 && RARE[id] > c.dishes) add('rare', id, 1, { t: 'dish', of: 1, cuisine: id, rare: true });
    if (c.dishes > 0 && c.stars < 5) {
      const started = dishes.filter(d => d.cuisines.includes(id)).map(d => state.dishes[d.id]?.rewarded ?? 0).filter(n => n > 0 && n < STAPLE_COOKS);
      add('star', id, cooksToStar(size[id], c, started), { t: 'star', of: STAR_POINTS[size[id]][c.stars], cuisine: id, star: c.stars + 1 });
    }
  }
  // a new dish with an ingredient adds 4 to its score (the cook and the dish)
  for (const [id, g] of Object.entries(state.ingredients)) if (g.level > 0) add('level', id, Math.ceil((g.next - g.into) / 4), { t: 'level', of: scoreAt(g.level + 1), ingredient: id, level: g.level + 1 });
  if (cz.length - charted.length >= 10) add('chart', '', 3, { t: 'chart', of: 3 });
  add('new', '', 4, { t: 'new', of: 4 });
  add('new', '', 2, { t: 'new', of: 2 });
  return out;
}
const sizeOf = (cooks: number): QuestSize => (cooks <= QUEST_PAY.small.cooks ? 'small' : cooks <= QUEST_PAY.medium.cooks ? 'medium' : 'big');
export const same = (a: Goal, b: Goal): boolean => a.t === b.t && questText(a, String) === questText(b, String);

/** One quest of this size that differs from the ones beside it and from `not` (last month's, or the one swapped out). */
function pickQuest(all: Option[], slot: QuestSize, beside: Option[], not: Goal[], roll: () => number): Option {
  const fits = all.filter(o => sizeOf(o.cooks) === slot);
  const fresh = fits.filter(o => !beside.some(b => b.kind === o.kind || (o.about && b.about === o.about)) && !not.some(g => same(g, o.goal)));
  const from = fresh.length ? fresh : fits.length ? fits : all;
  // first the kind, then one of it, so 70 cuisines do not crowd out the single "chart 3 new cuisines"
  const kind = oneOf([...new Set(from.map(o => o.kind))], roll);
  return oneOf(from.filter(o => o.kind === kind), roll);
}
export const quest = (slot: Quest['slot'], goal: Goal): Quest => ({ slot, goal, n: goal.t === 'staple' ? goal.had : 0, done: false });

function pickMonth(p: Standing, player: string, period: string, last: QuestSet | undefined): QuestSet {
  const all = monthOptions(p), roll = dice(`${player}|${period}`), got: Option[] = [];
  const quests = (['big', 'medium', 'small'] as const).map(slot => {
    const o = pickQuest(all, slot, got, (last?.quests ?? []).map(q => q.goal), roll);
    got.push(o);
    return quest(slot, o.goal);
  });
  return { kind: 'month', period, quests: quests.reverse() };
}

const PROMPTS = ['soup', 'stew', 'noodle', 'rice', 'fried', 'grill', 'braise'];
function pickWeek({ dishes, state }: Standing, player: string, period: string, last: QuestSet | undefined): QuestSet {
  const roll = dice(`${player}|${period}`), was = (last?.quests ?? []).map(q => q.goal);
  const pick = (goals: Goal[]) => { const fresh = goals.filter(g => !was.some(w => same(w, g))); return oneOf(fresh.length ? fresh : goals, roll); };
  const variety: Goal[] = [{ t: 'cuisines', of: 2 }, { t: 'new', of: 1 }, { t: 'regions', of: 2 }];
  if (dishes.some(d => state.dishes[d.id]?.rewarded === 1)) variety.push({ t: 'once', of: 1 });
  const uses: Goal[] = Object.entries(state.ingredients).filter(([, g]) => g.level > 0).map(([ingredient]) => ({ t: 'use', of: 1, ingredient }));
  const kinds: Goal[] = PROMPTS.map(category => ({ t: 'dish', of: 1, category }));
  return { kind: 'week', period, quests: [quest('1', { t: 'cooks', of: 3 }), quest('2', pick(variety)), quest('3', pick(uses.length && roll() < 0.4 ? uses : kinds))] };
}

/** The weeks and months this player should have by now and does not. The week and month a cook could still
 *  be backdated into are included once the player has older ones. */
function missing(sets: QuestSet[], today: string, level: number): Pick<QuestSet, 'kind' | 'period'>[] {
  const out: Pick<QuestSet, 'kind' | 'period'>[] = [];
  for (const [kind, of, first] of [['week', weekOf, FIRST_WEEK], ['month', monthOf, FIRST_MONTH]] as const) {
    if (!isOpen(kind === 'week' ? 'weekly' : 'monthly', level)) continue;
    const mine = sets.filter(s => s.kind === kind).map(s => s.period);
    const want = mine.some(p => p < of(today)) ? [of(addDays(today, -7)), of(today)] : [of(today)];
    for (const period of new Set(want)) if (period >= first && !mine.includes(period)) out.push({ kind, period });
  }
  return out;
}
export const needsPick = (sets: QuestSet[], today: string, level: number): boolean => missing(sets, today, level).length > 0;

/** The player's sets with any new week or month picked, newest first, and old ones dropped once nothing in them waits to be claimed. */
export function withPicks(sets: QuestSet[], p: Standing, player: string, today: string, level: number): QuestSet[] {
  const all = sets.filter(s => s.kind === 'bounty' || startOf(s) >= addDays(today, -KEEP_DAYS) || s.quests.some(canClaim));
  for (const m of missing(all, today, level)) {
    const last = all.filter(s => s.kind === m.kind && s.period < m.period).sort((a, b) => b.period.localeCompare(a.period))[0];
    all.push(m.kind === 'week' ? pickWeek(p, player, m.period, last) : pickMonth(p, player, m.period, last));
  }
  return all.sort((a, b) => b.period.localeCompare(a.period) || a.kind.localeCompare(b.kind));
}

export const swapsUsed = (s: QuestSet): number => Number(s.swapped ?? 0);
/** Trades one unfinished quest of a month for another of the same size, once a month (twice from the level that opens it); null when it cannot be. */
export function swapped(sets: QuestSet[], p: Standing, player: string, period: string, slot: string, now: string, level: number): QuestSet[] | null {
  const s = sets.find(x => x.kind === 'month' && x.period === period), old = s?.quests.find(q => q.slot === slot);
  if (!s || !old || swapsUsed(s) >= swapsAt(level) || old.done) return null;
  const all = monthOptions(p), others = s.quests.filter(q => q !== old).map((q): Option => all.find(o => same(o.goal, q.goal)) ?? { kind: kindOf(q.goal), about: aboutOf(q.goal), cooks: 0, goal: q.goal });
  // the same thing at another number is not a swap either
  const o = pickQuest(all.filter(x => !(x.kind === kindOf(old.goal) && x.about === aboutOf(old.goal))), slot as QuestSize, others, [old.goal], dice(`${player}|${period}|swap${swapsUsed(s) || ''}`));
  return sets.map(x => x !== s ? x : { ...s, swapped: swapsUsed(s) + 1, quests: s.quests.map(q => q === old ? { ...quest(old.slot, o.goal), since: now } : q) });
}
const kindOf = (g: Goal): string => g.t !== 'dish' ? g.t : g.first ? 'region' : g.category ? 'kind' : g.rare ? 'rare' : 'cuisine';
const aboutOf = (g: Goal): string => g.t === 'dish' ? g.cuisine ?? g.region ?? '' : g.t === 'staple' ? g.dish : g.t === 'star' ? g.cuisine : g.t === 'use' || g.t === 'level' ? g.ingredient : '';

/* ---------- wording ---------- */
const A_KIND: Record<string, string> = {
  soup: 'a soup', stew: 'a stew', noodle: 'a noodle dish', rice: 'a rice dish', dumpling: 'a dumpling dish', grill: 'a grilled dish', fried: 'a fried dish', braise: 'a braised dish',
};
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th'];
/** Ingredient names that keep their capital inside a sentence. */
const PROPER = /^(Aleppo|Cajun|Chinese|Chinkiang|Dijon|Hawaiian|Indonesian|Japanese|Jinhua|Kalamata|Korean|Longjing|Mexican|Old Bay|Parmigiano|Pecorino|Pixian|Scotch|Shaoxing|Sichuan|Thai|Worcestershire)\b/;
const inText = (name: string): string => { const n = name.replace(/ \(.*\)$/, ''); return PROPER.test(n) ? n : n[0].toLowerCase() + n.slice(1); };
const place = (name: string): string => (name === 'Americas' ? 'the Americas' : name);

/** The quest as a sentence. `name` gives the display name of a dish, cuisine, ingredient or part of the world. */
export function questText(g: Goal, name: (id: string, what: 'dish' | 'cuisine' | 'ingredient' | 'region') => string): string {
  switch (g.t) {
    case 'cooks': return `Cook ${g.of} times`;
    case 'cuisines': return `Cook from ${g.of} different cuisines`;
    case 'regions': return `Cook from ${g.of} parts of the world`;
    case 'new': return g.of === 1 ? 'Cook a dish you have never made' : `Cook ${g.of} dishes you have never made`;
    case 'chart': return `Chart ${g.of} new cuisines`;
    case 'once': return 'Cook a dish you have made only once';
    case 'use': return g.first ? `Use ${inText(name(g.ingredient, 'ingredient'))} for the first time` : `Cook with ${inText(name(g.ingredient, 'ingredient'))}`;
    case 'staple': return `Make ${name(g.dish, 'dish')} a staple`;
    case 'master': return `Make ${g.of / STAPLE_COOKS} new dishes and turn both into staples`;
    case 'level': return `Raise ${inText(name(g.ingredient, 'ingredient'))} to level ${g.level}`;
    case 'star': return `Earn your ${NTH[g.star]} ${name(g.cuisine, 'cuisine')} star`;
    case 'dish':
      if (g.cuisine) return g.rare ? `Cook a rare ${name(g.cuisine, 'cuisine')} dish` : `Cook ${g.of} ${g.fresh ? 'new ' : ''}${name(g.cuisine, 'cuisine')} dishes`;
      if (g.rare) return `Cook ${g.of} rare dishes`;
      if (g.fresh) return `Cook ${g.of} new dishes from ${place(name(g.region!, 'region'))}`;
      if (g.first) return `Cook your first dish from ${place(name(g.region!, 'region'))}`;
      return `Cook ${A_KIND[g.category!] ?? 'a dish'}${g.region ? ` from ${place(name(g.region, 'region'))}` : ''}`;
  }
}
