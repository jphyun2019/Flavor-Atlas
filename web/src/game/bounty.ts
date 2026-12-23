// Bounties: a board of three a month. The player pays for one, the other two are gone, and it has to be
// finished within 30 days. Pure, like rules.ts. A bounty is a quest set of its own kind, saved with the
// quests and followed by the same replay (`questRun`), which pays `bounty:<month>` once it is claimed.
// Spec: docs/superpowers/specs/2026-12-22-set-course-and-bounties-design.md
import { isOpen } from './levels.js';
import { LISTED, REGION } from './questbook.js';
import { daysLeft, dice, monthOf, oneOf, quest, same, type Goal, type QuestSet, type Standing } from './quests.js';
import { BOUNTY_PRICE, STAPLE_COOKS } from './tables.js';

/** The first month with a board. */
export const FIRST_BOARD = '2026-12';

export const boardOf = (sets: QuestSet[], today: string): QuestSet | undefined => sets.find(s => s.kind === 'bounty' && s.period === monthOf(today));
/** The bounty being worked on: paid for, not finished, and with time left. */
export const openBounty = (sets: QuestSet[], today: string): QuestSet | undefined =>
  sets.find(s => s.kind === 'bounty' && s.taken && !s.quests[0].done && daysLeft(s, today) > 0);
/** A taken bounty stays in the save for good, so what it cost is never forgotten. */
export const paidForBounties = (sets: QuestSet[]): number => sets.filter(s => s.kind === 'bounty' && s.taken).length * BOUNTY_PRICE;

/** Pay for one of this month's three. */
export function takeBounty(sets: QuestSet[], slot: string, coins: number, now: string, today: string, level: number): { sets: QuestSet[] } | { no: 'none' | 'taken' | 'open' | 'coins' | 'level' } {
  if (!isOpen('bounty', level)) return { no: 'level' };
  const board = boardOf(sets, today), mine = board?.quests.find(q => q.slot === slot);
  if (board?.taken) return { no: 'taken' };
  if (!board || !mine) return { no: 'none' };
  if (openBounty(sets, today)) return { no: 'open' };
  if (coins < BOUNTY_PRICE) return { no: 'coins' };
  return { sets: sets.map(s => (s === board ? { ...s, taken: { at: now, day: today }, quests: [mine] } : s)) };
}

/** Every bounty that suits the player, by kind. Each takes 4 to 6 cooks. */
function options({ state }: Standing): Goal[][] {
  const lands = Object.entries(state.cuisines).filter(([id]) => REGION[id]);
  // enough listed dishes left to choose from, also when some of theirs are not on the list
  const known = lands.filter(([id, c]) => c.dishes > 0 && LISTED[id] >= c.dishes + 8).map(([id]) => id);
  const been = [...new Set(lands.filter(([, c]) => c.dishes > 0).map(([id]) => REGION[id]))];
  const kinds: Goal[][] = [
    known.map(cuisine => ({ t: 'dish', of: 4, cuisine, fresh: true })),
    been.map(region => ({ t: 'dish', of: 5, region, fresh: true })),
    lands.filter(([, c]) => c.dishes === 0).length >= 10 ? [{ t: 'chart', of: 5 }] : [],
    [{ t: 'master', of: 2 * STAPLE_COOKS }],
    [{ t: 'dish', of: 4, rare: true }],
    [{ t: 'regions', of: 6 }],
    [{ t: 'new', of: 6 }],
  ];
  return kinds.filter(k => k.length);
}

export const needsBoard = (sets: QuestSet[], today: string, level: number): boolean => isOpen('bounty', level) && monthOf(today) >= FIRST_BOARD && !boardOf(sets, today);
/** The player's sets with this month's board, and without older boards nobody paid for. */
export function withBoard(sets: QuestSet[], p: Standing, player: string, today: string, level: number): QuestSet[] {
  if (!needsBoard(sets, today, level)) return sets;
  const period = monthOf(today), roll = dice(`${player}|${period}|bounty`);
  const was = sets.filter(s => s.kind === 'bounty').sort((a, b) => b.period.localeCompare(a.period))[0]?.quests.map(q => q.goal) ?? [];
  // three different kinds; last month's come back only when a new player has too few others
  let kinds = options(p);
  const quests = (['a', 'b', 'c'] as const).map(slot => {
    const fresh = kinds.map(k => k.filter(g => !was.some(w => same(w, g)))), able = fresh.some(k => k.length) ? fresh : kinds;
    const at = oneOf(able.flatMap((k, i) => (k.length ? [i] : [])), roll), goal = oneOf(able[at], roll);
    kinds = kinds.filter((_, i) => i !== at);
    return quest(slot, goal);
  });
  return [...sets.filter(s => s.kind !== 'bounty' || s.taken), { kind: 'bounty', period, quests }];
}
