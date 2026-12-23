import { describe, expect, it } from 'vitest';
import CD from '../../../data/cuisine_data.json';
import { inputsFromData } from './fromData.js';
import { FIRST_USES, REGION } from './questbook.js';
import { addDays, claim, daysLeft, keepDone, needsPick as needsPickAt, questText, swapped as swappedAt, weekOf, withPicks as withPicksAt, type Goal, type Quest, type QuestSet, type Standing } from './quests.js';
import { awardCoin, awardXp, coinsOf, derive } from './rules.js';
import type { Cook, Dish } from './types.js';

// everything open; levels.test.ts covers what a level holds back
const TOP = 40;
const needsPick = (s: QuestSet[], day: string) => needsPickAt(s, day, TOP);
const withPicks = (s: QuestSet[], p: Standing, who: string, day: string) => withPicksAt(s, p, who, day, TOP);
const swapped = (s: QuestSet[], p: Standing, who: string, period: string, slot: string, now: string, level = 24) => swappedAt(s, p, who, period, slot, now, level);

const size = { korean: 3, thai: 3, mexican: 3, west_african: 2 } as const;
const D: Dish[] = [
  { id: 'soup1', cuisines: ['korean'], flavors: ['soy_sauce'], category: 'soup', rarity: 'rare' },
  { id: 'thai1', cuisines: ['thai'], flavors: ['fish_sauce'], category: 'noodle', rarity: 'common' },
  { id: 'taco', cuisines: ['mexican'], flavors: ['cumin'], category: 'street' },
  { id: 'taco2', cuisines: ['mexican'], flavors: ['cumin'], category: 'street' },
];
const on = (dishId: string, day: string, hour = 19): Cook => ({ dishId, at: `${day}T${hour}:00:00-05:00`, loggedAt: new Date(`${day}T${hour}:05:00-05:00`).toISOString(), imported: false });
const old = (dishId: string): Cook => ({ dishId, at: null, loggedAt: null, imported: true });
const q = (slot: Quest['slot'], goal: Goal, over: Partial<Quest> = {}): Quest => ({ slot, goal, n: 0, done: false, ...over });
const month = (...quests: Quest[]): QuestSet => ({ kind: 'month', period: '2027-01', quests });
const run = (cooks: Cook[], ...sets: QuestSet[]) => derive(D, cooks, { size }, sets);
const first = (cooks: Cook[], goal: Goal, over: Partial<Quest> = {}) => run(cooks, month(q('small', goal, over))).quests[0].quests[0];

describe('days', () => {
  it('starts weeks on Monday', () => {
    expect(weekOf('2026-12-28')).toBe('2026-12-28');
    expect(weekOf('2027-01-03')).toBe('2026-12-28');
    expect(weekOf('2027-01-04')).toBe('2027-01-04');
  });
  it('counts the days left, today included', () => {
    expect(daysLeft({ kind: 'week', period: '2026-12-28' }, '2027-01-03')).toBe(1);
    expect(daysLeft({ kind: 'month', period: '2027-02' }, '2027-02-01')).toBe(28);
    expect(daysLeft({ kind: 'month', period: '2027-01' }, '2027-01-31')).toBe(1);
  });
});

describe('progress', () => {
  it('counts cooks by the day they were cooked, in local time', () => {
    const goal: Goal = { t: 'cooks', of: 3 };
    expect(first([on('soup1', '2026-12-31', 23), on('soup1', '2027-01-01'), on('thai1', '2027-01-31', 23), on('thai1', '2027-02-01')], goal).n).toBe(2);
  });
  it('ignores undated cooks', () => {
    expect(first([old('taco'), old('taco2')], { t: 'dish', of: 2, cuisine: 'mexican' })).toMatchObject({ n: 0, done: false });
  });
  it('counts different dishes, not repeats', () => {
    const goal: Goal = { t: 'dish', of: 2, cuisine: 'mexican' };
    expect(first([on('taco', '2027-01-02'), on('taco', '2027-01-03')], goal)).toMatchObject({ n: 1, done: false });
    expect(first([on('taco', '2027-01-02'), on('taco2', '2027-01-03')], goal)).toMatchObject({ n: 2, done: true });
  });
  it('matches kind, part of the world and rarity', () => {
    expect(first([on('soup1', '2027-01-02')], { t: 'dish', of: 1, region: 'east_asia', category: 'soup' }).done).toBe(true);
    expect(first([on('soup1', '2027-01-02')], { t: 'dish', of: 1, region: 'southeast_asia', category: 'soup' }).done).toBe(false);
    expect(first([on('soup1', '2027-01-02')], { t: 'dish', of: 1, cuisine: 'korean', rare: true }).done).toBe(true);
    expect(first([on('thai1', '2027-01-02')], { t: 'dish', of: 1, cuisine: 'thai', rare: true }).done).toBe(false);
  });
  it('knows new dishes, new cuisines and second cooks', () => {
    const log = [old('soup1'), on('soup1', '2027-01-02'), on('taco', '2027-01-03')];
    expect(first(log, { t: 'new', of: 4 }).n).toBe(1);
    expect(first(log, { t: 'chart', of: 3 }).n).toBe(1);
    expect(first(log, { t: 'once', of: 1 }).done).toBe(true);
  });
  it('makes a dish a staple from where it stood when picked', () => {
    const goal: Goal = { t: 'staple', of: 3, dish: 'taco', had: 2 };
    expect(first([old('taco'), old('taco')], goal)).toMatchObject({ n: 2, done: false });
    expect(first([old('taco'), old('taco'), on('taco', '2027-01-02')], goal)).toMatchObject({ n: 3, done: true });
  });
  it('finishes a star or a level only with a cook of that month', () => {
    const star: Goal = { t: 'star', of: 5, cuisine: 'mexican', star: 1 };
    expect(first([old('taco'), old('taco'), old('taco')], star)).toMatchObject({ n: 5, done: false });
    expect(first([old('taco'), old('taco'), on('taco', '2027-01-02')], star).done).toBe(true);
    const level: Goal = { t: 'level', of: 10, ingredient: 'cumin', level: 1 };
    expect(first([on('taco', '2027-01-02')], level)).toMatchObject({ n: 7, done: false });
    expect(first([on('taco', '2027-01-02'), on('taco2', '2027-01-03')], level).done).toBe(true);
  });
  it('counts only later cooks toward a swapped quest', () => {
    const since = '2027-01-10T00:00:00.000Z';
    expect(first([on('taco', '2027-01-02'), on('taco2', '2027-01-12')], { t: 'new', of: 4 }, { since }).n).toBe(1);
  });
  it('leaves out cooks past the daily five and cooks of waiting dishes', () => {
    const log = [...Array.from({ length: 6 }, (_, i) => on('soup1', '2027-01-02', 10 + i)), { ...on('taco', '2027-01-03'), pays: false }];
    expect(first(log, { t: 'cooks', of: 9 }).n).toBe(5);
  });
});

const taken = (s: QuestSet): QuestSet => ({ ...s, quests: s.quests.map(x => ({ ...x, claimed: true as const })) });
describe('pay', () => {
  const week: QuestSet = { kind: 'week', period: '2027-01-04', quests: [q('1', { t: 'cooks', of: 3 }), q('2', { t: 'cuisines', of: 2 }), q('3', { t: 'dish', of: 1, category: 'soup' })] };
  it('pays nothing until a finished quest is claimed', () => {
    const log = [on('soup1', '2027-01-04')], s = run(log, week);
    expect(s.quests[0].quests[2]).toMatchObject({ done: true });
    expect(s.awards.filter(k => k.startsWith('task:'))).toEqual([]);
    const at = { kind: 'week', period: '2027-01-04' } as const;
    expect(run(log, claim(s.quests, { ...at, slot: '3' })![0]).awards).toContain('task:2027-01-04:3');
    expect(claim(s.quests, { ...at, slot: '1' })).toBeNull();
    expect(claim(s.quests, { ...at, slot: '9' })).toBeNull();
    expect(claim(claim(s.quests, { ...at, slot: '3' })!, { ...at, slot: '3' })).toBeNull();
  });
  it('forgets a claim on a quest that is not finished', () => {
    expect(run([], taken(week)).quests[0].quests.some(x => x.claimed)).toBe(false);
  });
  it('pays each task once and the week when all three are claimed', () => {
    const three = [on('soup1', '2027-01-04'), on('thai1', '2027-01-05'), on('taco', '2027-01-06')];
    const keys = (log: Cook[]) => run(log, taken(week)).awards.filter(k => /^(task|week):/.test(k));
    expect(keys(three.slice(0, 2))).toEqual(['task:2027-01-04:3', 'task:2027-01-04:2']);
    expect(keys([...three, on('soup1', '2027-01-07')])).toEqual(['task:2027-01-04:3', 'task:2027-01-04:2', 'task:2027-01-04:1', 'week:2027-01-04']);
    expect(coinsOf(keys(three))).toBe(40);
    expect(keys(three).reduce((t, k) => t + awardXp(k), 0)).toBe(0);
  });
  it('pays quests by size', () => {
    expect(['small', 'medium', 'big'].map(s => [awardCoin(`quest:2027-01:${s}`), awardXp(`quest:2027-01:${s}`)])).toEqual([[30, 60], [60, 100], [100, 150]]);
    expect(awardCoin('quest:2027-01:huge')).toBe(0);
    const s = run([on('soup1', '2027-01-02')], taken(month(q('small', { t: 'cooks', of: 1 }))));
    expect(s.awards).toContain('quest:2027-01:small');
    expect(s.xp).toBe(s.awards.reduce((t, k) => t + awardXp(k), 0));
  });
  it('keeps a paid quest done after its cook is deleted', () => {
    const set = month(q('small', { t: 'cooks', of: 1 }));
    expect(keepDone([set], ['quest:2027-01:small'])[0].quests[0]).toMatchObject({ n: 1, done: true, claimed: true });
    expect(keepDone([set], [])[0].quests[0].done).toBe(false);
  });
  it('pays coins for past cooking', () => {
    const { dishes, cooks, data } = inputsFromData(CD);
    expect(coinsOf(derive(dishes, cooks, data).awards)).toBeGreaterThan(900);
  });
});

/** Jonny's dishes, or a brand new player. */
function standing(fresh = false): Standing {
  const { dishes, cooks, data } = inputsFromData(CD);
  return { dishes: fresh ? [] : dishes, state: derive(dishes, fresh ? [] : cooks, data), size: data.size };
}
const text = (g: Goal) => questText(g, id => id);

describe('picks', () => {
  it('gives nothing before the first week and month', () => {
    expect(needsPick([], '2026-12-27')).toBe(false);
    expect(withPicks([], standing(), 'p', '2026-12-28').map(s => s.period)).toEqual(['2026-12-28']);
    expect(withPicks([], standing(), 'p', '2027-01-01').map(s => s.period)).toEqual(['2027-01', '2026-12-28']);
  });
  it('is the same every time and differs between players', () => {
    const at = (p: string) => JSON.stringify(withPicks([], standing(), p, '2027-01-05'));
    expect(at('a')).toBe(at('a'));
    expect(at('a')).not.toBe(at('b'));
  });
  it('picks good sets for a year, for a cook with a history and for a new one', () => {
    for (const p of [standing(), standing(true)]) for (const who of ['a', 'b', 'c', 'd']) {
      let sets: QuestSet[] = [], day = '2027-01-01', before: Record<string, string[]> = {};
      for (let i = 0; i < 365; i++, day = addDays(day, 1)) {
        if (!needsPick(sets, day)) continue;
        const had = new Set(sets.map(s => s.kind + s.period));
        sets = withPicks(sets, p, who, day);
        for (const s of sets.filter(x => !had.has(x.kind + x.period))) {
          const lines = s.quests.map(x => text(x.goal));
          expect(new Set(lines).size, lines.join('; ')).toBe(3);
          expect(s.quests.every(x => !x.done && x.n < x.goal.of), lines.join('; ')).toBe(true);
          if (s.kind === 'month') {
            expect(s.quests.map(x => x.slot)).toEqual(['small', 'medium', 'big']);
            expect(lines.filter(l => before.month?.includes(l))).toEqual([]);
          } else expect(lines[0]).toBe('Cook 3 times');
          before = { ...before, [s.kind]: lines };
        }
        expect(needsPick(sets, day)).toBe(false);
      }
      expect(sets.length).toBeLessThan(22);
    }
  });
  it('can finish a star quest within five cooks', () => {
    const p = standing(), seen = new Set<string>();
    for (let i = 0; i < 300; i++) for (const x of withPicks([], p, `s${i}`, '2027-01-05').find(s => s.kind === 'month')!.quests) seen.add(text(x.goal));
    expect([...seen].filter(s => s.startsWith('Earn')).length).toBeGreaterThan(2);
    // Korean needs far more than five cooks for its 4th star
    expect(seen).not.toContain('Earn your 4th korean star');
    expect(seen.size).toBeGreaterThan(60);
  });
  it('fills the week a late cook can still belong to, but only for players who already had weeks', () => {
    const had = withPicks([], standing(), 'p', '2027-01-04');
    expect(withPicks(had, standing(), 'p', '2027-01-20').filter(s => s.kind === 'week').map(s => s.period)).toEqual(['2027-01-18', '2027-01-11', '2027-01-04']);
    expect(withPicks([], standing(), 'p', '2027-01-20').filter(s => s.kind === 'week').map(s => s.period)).toEqual(['2027-01-18']);
  });
});

describe('old sets', () => {
  it('stay until their finished quests are claimed', () => {
    const old = month(q('small', { t: 'cooks', of: 1 }, { done: true })), has = (s: QuestSet) => withPicks([s], standing(), 'p', '2027-08-02').some(x => x.period === '2027-01');
    expect(has(old)).toBe(true);
    expect(has(taken(old))).toBe(false);
  });
});

describe('swap', () => {
  it('trades one quest for another of the same size, once', () => {
    for (let i = 0; i < 40; i++) {
      const sets = withPicks([], standing(), `p${i}`, '2027-01-05'), was = sets.find(s => s.kind === 'month')!;
      for (const slot of ['small', 'medium', 'big']) {
        const next = swapped(sets, standing(), `p${i}`, '2027-01', slot, '2027-01-05T12:00:00.000Z')!, now = next.find(s => s.kind === 'month')!;
        const a = was.quests.find(x => x.slot === slot)!, b = now.quests.find(x => x.slot === slot)!;
        expect(text(b.goal)).not.toBe(text(a.goal));
        expect(b.since).toBe('2027-01-05T12:00:00.000Z');
        expect(now.quests.filter(x => x.slot !== slot)).toEqual(was.quests.filter(x => x.slot !== slot));
        expect(swapped(next, standing(), `p${i}`, '2027-01', slot, 'x')).toBeNull();
      }
    }
  });
  it('never trades a finished quest', () => {
    const set = month(q('small', { t: 'cooks', of: 1 }, { done: true }));
    expect(swapped([set], standing(), 'p', '2027-01', 'small', 'x')).toBeNull();
  });
});

describe('questText', () => {
  it('reads like a sentence', () => {
    const name = (id: string) => ({ garam_masala: 'Garam masala', ghee: 'Ghee (samn)', shaoxing: 'Shaoxing rice wine', americas: 'Americas', korean: 'Korean', d: 'Doenjang-jjigae' })[id] ?? id;
    const t = (g: Goal) => questText(g, name);
    expect(t({ t: 'use', of: 1, ingredient: 'garam_masala', first: true })).toBe('Use garam masala for the first time');
    expect(t({ t: 'use', of: 1, ingredient: 'shaoxing' })).toBe('Cook with Shaoxing rice wine');
    expect(t({ t: 'use', of: 1, ingredient: 'ghee' })).toBe('Cook with ghee');
    expect(t({ t: 'dish', of: 1, region: 'americas', first: true })).toBe('Cook your first dish from the Americas');
    expect(t({ t: 'dish', of: 1, cuisine: 'korean', rare: true })).toBe('Cook a rare Korean dish');
    expect(t({ t: 'staple', of: 3, dish: 'd', had: 1 })).toBe('Make Doenjang-jjigae a staple');
    expect(t({ t: 'star', of: 15, cuisine: 'korean', star: 2 })).toBe('Earn your 2nd Korean star');
  });
  it('knows every cuisine\'s part of the world', () => {
    expect(CD.cuisines.filter(c => REGION[c.id] !== c.region)).toEqual([]);
    expect(FIRST_USES.length).toBeGreaterThan(40);
  });
});
