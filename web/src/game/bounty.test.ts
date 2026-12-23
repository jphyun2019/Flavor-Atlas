import { describe, expect, it } from 'vitest';
import CD from '../../../data/cuisine_data.json';
import { boardOf, needsBoard as needsBoardAt, openBounty, paidForBounties, takeBounty as takeBountyAt, withBoard as withBoardAt } from './bounty.js';
import { inputsFromData } from './fromData.js';
import { claim, keepDone, questText, withPicks as withPicksAt, type Goal, type QuestSet } from './quests.js';
import { coinsOf, derive } from './rules.js';
import type { Cook, Dish } from './types.js';

// everything open; levels.test.ts covers what a level holds back
const TOP = 40;
type P = Parameters<typeof withBoardAt>[1];
const needsBoard = (s: QuestSet[], day: string) => needsBoardAt(s, day, TOP);
const takeBounty = (s: QuestSet[], slot: string, coins: number, now: string, day: string) => takeBountyAt(s, slot, coins, now, day, TOP);
const withBoard = (s: QuestSet[], p: P, who: string, day: string) => withBoardAt(s, p, who, day, TOP);
const withPicks = (s: QuestSet[], p: P, who: string, day: string) => withPicksAt(s, p, who, day, TOP);

const DAY = '2027-01-05', AT = '2027-01-05T17:00:00.000Z';
const { dishes, cooks, data } = inputsFromData(CD);
const me = { dishes, state: derive(dishes, cooks, data), size: data.size };
const board = (who = 'a', day = DAY, sets: QuestSet[] = []) => withBoard(sets, me, who, day);

describe('the board', () => {
  it('has three different kinds that stay the same all month, and new ones the next', () => {
    const jan = board(), of = (s: QuestSet[], d: string) => boardOf(s, d)!.quests.map(q => questText(q.goal, String));
    expect(board()).toEqual(jan);
    expect(needsBoard(jan, '2027-01-31')).toBe(false);
    const feb = board('a', '2027-02-01', jan);
    expect(feb.filter(s => s.kind === 'bounty')).toHaveLength(1);
    expect(of(feb, '2027-02-01').some(t => of(jan, DAY).includes(t))).toBe(false);
    for (let i = 0; i < 200; i++) expect(new Set(of(board(`p${i}`), DAY)).size).toBe(3);
  });
  it('suits a player with nothing cooked', () => {
    const none = { dishes: [], state: derive([], [], data), size: data.size };
    let sets: QuestSet[] = [];
    for (let m = 1; m <= 9; m++) {
      sets = withBoard(sets, none, 'new', `2027-0${m}-01`);
      expect(new Set(boardOf(sets, `2027-0${m}-01`)!.quests.map(q => questText(q.goal, String))).size).toBe(3);
    }
  });
});

describe('taking one', () => {
  const taken = () => (takeBounty(board(), 'b', 150, AT, DAY) as { sets: QuestSet[] }).sets;
  it('drops the other two and costs the price for good', () => {
    const sets = taken();
    expect(boardOf(sets, DAY)).toMatchObject({ taken: { at: AT, day: DAY }, quests: [{ slot: 'b' }] });
    const later = withBoard(withPicks(sets, me, 'a', '2028-06-01'), me, 'a', '2028-06-01');
    expect(paidForBounties(later)).toBe(150);
  });
  it('allows one a month, one at a time, and only with enough coins', () => {
    const sets = taken();
    expect(takeBounty(board(), 'b', 149, AT, DAY)).toEqual({ no: 'coins' });
    expect(takeBounty(board(), 'z', 999, AT, DAY)).toEqual({ no: 'none' });
    expect(takeBounty(sets, 'b', 999, AT, DAY)).toEqual({ no: 'taken' });
    const feb = board('a', '2027-02-01', sets);
    expect(openBounty(feb, '2027-02-03')?.period).toBe('2027-01');
    expect(takeBounty(feb, 'a', 999, AT, '2027-02-03')).toEqual({ no: 'open' });
    // the 30 days are over
    expect(openBounty(feb, '2027-02-04')).toBeUndefined();
    expect(takeBounty(feb, 'a', 999, AT, '2027-02-04')).toHaveProperty('sets');
  });
});

describe('working on one', () => {
  const D: Dish[] = ['k1', 'k2', 'k3'].map(id => ({ id, cuisines: ['korean'], flavors: [], category: 'soup', rarity: 'rare' }));
  const on = (dishId: string, day: string, logged = `${day}T23:30:00.000Z`): Cook => ({ dishId, at: `${day}T18:00:00-05:00`, loggedAt: logged, imported: false });
  const set = (goal: Goal, claimed?: true): QuestSet => ({ kind: 'bounty', period: '2027-01', taken: { at: AT, day: DAY }, quests: [{ slot: 'a', goal, n: 0, done: false, ...(claimed ? { claimed } : {}) }] });
  const run = (log: Cook[], s: QuestSet) => derive(D, log, { size: { korean: 3 } }, [s]);
  const n = (log: Cook[], goal: Goal) => run(log, set(goal)).quests[0].quests[0].n;
  const fresh: Goal = { t: 'dish', of: 4, cuisine: 'korean', fresh: true };
  it('counts only cooks made and logged after taking it, for 30 days', () => {
    expect(n([on('k1', '2027-01-04'), on('k2', DAY, '2027-01-05T16:00:00.000Z')], fresh)).toBe(0);
    expect(n([on('k1', DAY), on('k2', '2027-02-03'), on('k3', '2027-02-04')], fresh)).toBe(2);
  });
  it('counts nothing on a board nobody paid for', () => {
    const { taken: _, ...untaken } = set(fresh);
    expect(run([on('k1', DAY)], untaken).quests[0].quests[0].n).toBe(0);
  });
  it('knows new dishes from repeats', () => {
    expect(n([on('k1', '2027-01-04'), on('k1', '2027-01-06')], fresh)).toBe(0);
    expect(n([on('k1', '2027-01-04'), on('k1', '2027-01-06')], { t: 'dish', of: 4, rare: true })).toBe(1);
  });
  it('follows the two new dishes furthest along to a staple', () => {
    const goal: Goal = { t: 'master', of: 6 };
    const log = [on('k1', '2027-01-04'), on('k1', '2027-01-06'), on('k2', '2027-01-06'), on('k2', '2027-01-07'), on('k3', '2027-01-08')];
    expect(n(log, goal)).toBe(3);
    expect(n([...log, on('k2', '2027-01-09'), on('k2', '2027-01-10'), on('k3', '2027-01-11')], goal)).toBe(5);
  });
  it('pays 300 coins and no XP once claimed, and stays done if a cook is deleted', () => {
    const goal: Goal = { t: 'dish', of: 2, rare: true }, log = [on('k1', DAY), on('k2', '2027-01-06')];
    const open = run(log, set(goal));
    expect(open.awards).not.toContain('bounty:2027-01');
    const took = run(log, claim(open.quests, { kind: 'bounty', period: '2027-01', slot: 'a' })![0]);
    expect(took.xp).toBe(open.xp);
    expect(coinsOf(took.awards) - coinsOf(open.awards)).toBe(300);
    expect(keepDone(run([log[0]], set(goal, true)).quests, took.awards)[0].quests[0]).toMatchObject({ done: true, claimed: true });
  });
});
