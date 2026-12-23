// Weekly tasks and monthly quests: the short list that drops down under the player's name, and the
// quests page, where finished ones are claimed. A card that is not finished opens the page that helps
// with it. Which quests, their progress and their pay come from the server's save (game/quests.ts).
import { D, esc } from './core';
import { closeX } from './art';
import { ingName, ingPic, ingShadow, loadDex } from './dex';
import { flagShort } from './flagpole';
import { onFlagLoad } from './flags';
import { iBook, iCoin, iMap, iPot } from './kit';
import { sPoster, sTicket } from './paperart';
import { imgHtml, up } from './pix';
import { STAR, burst, mid } from './fx';
import { fillBar, hop, pop, stagger } from './motion';
import { ApiError, claimQuest, currentState, player, swapQuest, takeBounty, today } from './player';
import { spriteCanvas } from './spriteCanvas';
import { courseCard, courseRow, sailing } from './course';
import { awardCoin, awardXp } from './game/rules';
import { lockOf, myLevel, open } from './opens';
import { swapsAt } from './game/levels';
import { boardOf, openBounty } from './game/bounty';
import { BOUNTY_DAYS, BOUNTY_PRICE, BOUNTY_XP } from './game/tables';
import { FIRST_MONTH, FIRST_WEEK, addDays, canClaim, daysLeft, monthOf, questKey, questText, swapsUsed, weekKey, weekOf, type Goal, type Quest, type QuestSet } from './game/quests';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Named { id: string; name: string }
const nameIn = (list: unknown, id: string) => (list as Named[]).find(x => x.id === id)?.name;
/** Names the list uses for something other than what a cook would call it. */
const CALLED: Record<string, string> = { garam_masala: 'Garam masala' };
export const goalText = (g: Goal): string => questText(g, (id, what) =>
  (what === 'dish' ? player().dishes.find(d => d.id === id)?.name : what === 'cuisine' ? nameIn(D.cuisines, id) : what === 'region' ? nameIn(D.regions, id) : CALLED[id] ?? ingName(id)) ?? id.replace(/_/g, ' '));

/** This week's and this month's sets, and older ones with a reward still waiting. */
function current(): { week?: QuestSet; month?: QuestSet; old: QuestSet[] } {
  const day = today(), all = currentState().quests, of = (kind: QuestSet['kind'], period: string) => all.find(s => s.kind === kind && s.period === period);
  const week = of('week', weekOf(day)), month = of('month', monthOf(day));
  return { week, month, old: all.filter(s => s !== week && s !== month && s.kind !== 'bounty' && s.quests.some(canClaim)) };
}
/** Bounties to show at the top: finished ones to claim, and the one being worked on. */
function bounties(): QuestSet[] {
  const all = currentState().quests, open = openBounty(all, today());
  return all.filter(s => s === open || (s.kind === 'bounty' && s.quests.some(canClaim)));
}
export function questCount(): string {
  const { week, month } = current(), all = [...(week?.quests ?? []), ...(month?.quests ?? [])];
  return all.length ? `${all.filter(q => q.done).length}/${all.length}` : '';
}
/** Rewards waiting to be claimed. */
export const toClaim = (): number => currentState().quests.reduce((n, s) => n + s.quests.filter(canClaim).length, 0);

const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleString('en-US', { month: 'long', day: 'numeric' });
const monthName = (period: string) => new Date(`${period}-15T12:00:00`).toLocaleString('en-US', { month: 'long' });
const left = (s: QuestSet) => { const n = daysLeft(s, today()); return n === 1 ? 'last day' : `${n} days left`; };
const titleOf = (s: QuestSet) => (s.kind === 'week' ? 'This week' : `${monthName(s.period)} ${s.kind === 'bounty' ? 'bounties' : 'quests'}`);
/** The sign of a set: an order ticket, or a poster for a bounty. */
export const signHtml = (kind: QuestSet['kind']): string => imgHtml(kind === 'bounty' ? sPoster() : sTicket(), 'px sg');
export const coinHtml = (n: number): string => `<span class="cn">${n.toLocaleString('en-US')}${imgHtml(iCoin(), 'coin')}</span>`;
/** What a full bar still waits for. */
const waits = (g: Goal) => (g.t === 'star' ? 'needs a staple' : g.t === 'level' ? 'cook with it' : '');
const countOf = (q: Quest) => (!q.done && q.n >= q.goal.of && waits(q.goal) ? waits(q.goal) : `${q.n}/${q.goal.of}`);
const width = (q: Quest) => `style="width:${Math.round((q.n / q.goal.of) * 100)}%"`;

/** Shown when there are no quests to list. */
function noneHtml(): string {
  if (!player().signedIn) return '<p class="qn">Sign in to get quests.</p>';
  const { week, month, old } = current(), day = today(), out: string[] = [];
  if (open('weekly') && !week && weekOf(day) < FIRST_WEEK) out.push(`Weekly tasks start on ${dayName(FIRST_WEEK)}.`);
  if (open('monthly') && !month && monthOf(day) < FIRST_MONTH) out.push(`Monthly quests start on ${dayName(`${FIRST_MONTH}-01`)}.`);
  if (open('weekly') && !week && !month && !old.length && !out.length) out.push('Reload to get your new quests.');
  return out.map(t => `<p class="qn">${t}</p>`).join('');
}

/** Kinds of quests the chef's level has not opened, with the level that does. */
const lockedHtml = (): string => ([['weekly', 'week', 'Weekly tasks'], ['monthly', 'month', 'Monthly quests'], ['bounty', 'bounty', 'Bounties']] as const)
  .filter(([f]) => !open(f)).map(([f, kind, name]) => `<section class="qset shut"><div class="th"><b>${signHtml(kind)}${name}</b>${lockOf(f)}</div></section>`).join('');

/** This month's board still waits for a choice. */
function canTake(): boolean {
  const all = currentState().quests, board = boardOf(all, today());
  return Boolean(open('bounty') && board && !board.taken && !openBounty(all, today()));
}

/* ---------- the drop-down list ---------- */
export function questListHtml(): string {
  const { week, month, old } = current(), before = old.reduce((n, s) => n + s.quests.filter(canClaim).length, 0);
  const row = (q: Quest) => `<div class="q${q.done ? ' done' : ''}"><span class="qt">${esc(goalText(q.goal))}</span><i><b ${width(q)}></b></i><em>${q.claimed ? 'Claimed' : q.done ? 'Claim' : countOf(q)}</em></div>`;
  return sailing().map(courseRow).join('') + bounties().map(s => `<section class="qset"><h3>${signHtml('bounty')}Bounty${s.quests[0].done ? '' : ` <small>${left(s).replace(' left', '')}</small>`}</h3>${s.quests.map(row).join('')}</section>`).join('') + (before ? `<p class="qn done">${before} earlier reward${before === 1 ? '' : 's'} to claim</p>` : '')
    + [week, month].filter((s): s is QuestSet => Boolean(s)).map(s => `<section class="qset"><h3>${signHtml(s.kind)}${esc(titleOf(s))} <small>${left(s).replace(' left', '')}</small></h3>${s.quests.map(row).join('')}</section>`).join('') + noneHtml() + (player().signedIn && !open('weekly') ? `<p class="qn">Weekly tasks ${lockOf('weekly')}</p>` : '') + (canTake() ? `<p class="qn">${monthName(monthOf(today()))} bounties: choose one of three</p>` : '');
}
/** The rows drop in and their bars fill. */
export function questsIn(el: HTMLElement): void {
  stagger(el.querySelectorAll('h3, .q, .qn, .th, .qc'), 35);
  el.querySelectorAll<HTMLElement>('.q i b, .qc .bar i').forEach((b, i) => fillBar(b, 160 + i * 50));
}

/* ---------- the page ---------- */
/** A drawn dish that stands for each kind. */
const KIND_PIC: Record<string, string> = { soup: 'miso_soup', stew: 'doenjang_jjigae', noodle: 'ramen', rice: 'yangzhou_fried_rice', dumpling: 'gyoza', grill: 'satay', fried: 'fried_chicken', braise: 'tagine' };
function picHtml(g: Goal): string {
  const dish = (id: string) => imgHtml(up(spriteCanvas(id, player().dishes.find(d => d.id === id)?.sprite ?? null)), 'spr');
  switch (g.t) {
    case 'staple': return dish(g.dish);
    case 'use': case 'level': return imgHtml(up(g.t === 'use' && g.first ? ingShadow(g.ingredient) : ingPic(g.ingredient)), 'spr');
    case 'star': return imgHtml(flagShort(g.cuisine), 'px qf');
    case 'dish': return g.cuisine ? imgHtml(flagShort(g.cuisine), 'px qf') : g.category && KIND_PIC[g.category] ? dish(KIND_PIC[g.category]) : imgHtml(g.rare ? iBook() : iMap(), 'px ic');
    case 'cooks': case 'master': return imgHtml(iPot(), 'px ic');
    case 'new': case 'once': return imgHtml(iBook(), 'px ic');
    default: return imgHtml(iMap(), 'px ic');
  }
}
/** Picking the quest to trade: the month's cards take the click. */
let trading = false;
function cardHtml(s: QuestSet, q: Quest): string {
  const key = questKey(s, q.slot), xp = awardXp(key), ready = canClaim(q);
  const off = q.claimed || (trading && (s.kind !== 'month' || q.done));
  return `<button class="tc qc${ready ? ' ready' : ''}${q.claimed ? ' took' : ''}" data-kind="${s.kind}" data-period="${s.period}" data-slot="${q.slot}"${off ? ' disabled' : ''}>`
    + `<span class="qi">${picHtml(q.goal)}</span><span class="td">${esc(goalText(q.goal))}</span>`
    + (ready ? '<span class="mb sm main">Claim</span>' : q.claimed ? '<span class="qk">Claimed</span>' : `<span class="qm"><span class="bar"><i ${width(q)}></i></span><small>${countOf(q)}</small></span>`)
    + `<span class="qp">${coinHtml(awardCoin(key))}${xp ? `<span>${xp} XP</span>` : ''}</span></button>`;
}
function setHtml(s: QuestSet): string {
  const canSwap = s.kind === 'month' && swapsUsed(s) < swapsAt(myLevel()) && s.quests.some(q => !q.done);
  const right = s.kind === 'week' ? `<span class="qall">All three ${coinHtml(awardCoin(weekKey(s)))}</span>`
    : trading ? '<button class="mb sm" data-a="keep">Keep them</button>' : canSwap ? '<button class="mb sm" data-a="swap">Swap one</button>' : '';
  const picking = trading && s.kind === 'month';
  return `<section class="qset${picking ? ' picking' : ''}"><div class="th"><b>${picking ? 'Which one should change?' : signHtml(s.kind) + esc(titleOf(s))}</b><span class="soft">${picking ? (swapsAt(myLevel()) > 1 ? 'Twice a month' : 'Once a month') : left(s).replace(' left', '<i> left</i>')}</span>${right}</div>`
    + `<div class="tcs tix">${s.quests.map(q => cardHtml(s, q)).join('')}</div></section>`;
}
/** A bounty that was paid for, as wide as the course. */
function bountyHtml(s: QuestSet): string {
  const q = s.quests[0], ready = canClaim(q);
  return `<section class="qset board"><button class="tc qc cc wp${ready ? ' ready' : ''}" data-kind="bounty" data-period="${s.period}" data-slot="${q.slot}"><span class="qi">${picHtml(q.goal)}</span>`
    + `<span class="td"><span>${esc(goalText(q.goal))}<small>${ready ? 'Bounty done' : `Bounty, ${left(s)}`}</small></span></span>`
    + (ready ? '<span class="mb sm main">Claim</span>' : `<span class="qm"><span class="bar"><i ${width(q)}></i></span><small>${countOf(q)}</small></span>`)
    + `<span class="qp"><span>${BOUNTY_XP} XP</span></span></button></section>`;
}
/** The bounty whose price was pressed once and asks to be sure. */
let sure = '';
/** This month's three bounties, or why there are none to choose from. */
function boardHtml(): string {
  const day = today(), all = currentState().quests, board = boardOf(all, day);
  if (!board || (!board.taken && !open('bounty'))) return '';
  const head = (soft: string) => `<div class="th"><b>${signHtml('bounty')}${esc(titleOf(board))}</b><span class="soft">${soft}</span></div>`;
  if (board.taken) {
    if (openBounty(all, day) === board || board.quests.some(canClaim)) return '';
    const next = dayName(addDays(`${board.period}-28`, 4).slice(0, 8) + '01');
    return `<section class="qset">${head('')}<p class="qn">${board.quests[0].claimed ? 'You claimed this month\'s bounty.' : 'Time ran out on this month\'s bounty.'} New ones come on ${next}.</p></section>`;
  }
  if (openBounty(all, day)) return `<section class="qset">${head(left(board))}<p class="qn">You can choose one once the bounty you have is finished.</p></section>`;
  const short = BOUNTY_PRICE - player().gold;
  const card = (q: Quest) => `<button class="tc qc by wp" data-kind="bounty" data-period="${board.period}" data-slot="${q.slot}"${short > 0 ? ' disabled' : ' data-take'}><span class="wt">Wanted</span><span class="qi">${picHtml(q.goal)}</span><span class="td">${esc(goalText(q.goal))}</span>`
    + (short > 0 ? `<span class="qk">${short} more to go</span>` : `<span class="mb sm main">${sure === q.slot ? 'Pay ' : ''}${coinHtml(BOUNTY_PRICE)}</span>`) + `<span class="qp"><span><i>Reward </i>${BOUNTY_XP} XP</span></span></button>`;
  return `<section class="qset bys">${head(left(board).replace(' left', '<i> left</i>'))}<p class="qn">Choose one for ${coinHtml(BOUNTY_PRICE)} and the other two are gone. You have ${BOUNTY_DAYS} days to finish it.</p><div class="tcs board">${board.quests.map(card).join('')}</div></section>`;
}
function pageHtml(): string {
  const { week, month, old } = current();
  const late = old.flatMap(s => s.quests.filter(canClaim).map(q => cardHtml(s, q)));
  return sailing().map(c => courseCard(c, imgHtml(flagShort(c.land), 'px qf'))).join('') + bounties().map(bountyHtml).join('') + (late.length ? `<section class="qset"><div class="th"><b>From before</b></div><div class="tcs tix">${late.join('')}</div></section>` : '')
    + (week ? setHtml(week) : '') + (month ? setHtml(month) : '') + noneHtml() + boardHtml() + (player().signedIn ? lockedHtml() : '');
}

let act: { go: (g: Goal) => void; land: (cuisine: string) => void; paid: (from: { x: number; y: number }, coins: number, xp: number) => void; spent: (coins: number) => void };
const room = () => $('#questRoom');
function draw(): void {
  const box = room().querySelector('.qpage'), at = box?.scrollTop ?? 0;
  room().innerHTML = `<div class="bh"><h2>Quests</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div><div class="cb qpage">${pageHtml()}</div>`;
  room().querySelector('.qpage')!.scrollTop = at;
}
export async function openQuests(): Promise<void> {
  await loadDex().catch(() => {}); // ingredient names
  trading = false;
  sure = '';
  room().innerHTML = '';
  draw();
  room().hidden = false;
  // a page turn shows the page as it is; opened on its own, the cards drop in
  if (!room().classList.contains('turning')) questsIn(room());
}

const cardAt = (c: HTMLElement) => room().querySelector<HTMLElement>(`.qc[data-period="${c.dataset.period}"][data-slot="${c.dataset.slot}"]`);
/** Says what went wrong where the days left are shown. */
function sorry(c: HTMLElement, e: unknown): void {
  const now = cardAt(c), soft = now?.closest('.qset')?.querySelector('.soft, .th b');
  if (soft) soft.textContent = e instanceof ApiError && e.status < 500 ? 'Reload to see your quests.' : 'That did not save. Try again.';
}
let busy = false;
async function onClaim(c: HTMLElement): Promise<void> {
  const { kind, period, slot } = c.dataset as { kind: QuestSet['kind']; period: string; slot: string };
  const had = player().gold, xp = currentState().xp, from = mid(c.querySelector('.mb')!);
  busy = true;
  c.classList.add('busy');
  try {
    await claimQuest({ kind, period, slot });
  } catch (e) {
    c.classList.remove('busy');
    sorry(c, e);
    return;
  } finally { busy = false; }
  if (!room().hidden) {
    draw();
    const now = cardAt(c); // an earlier set leaves the page with its last reward
    if (now) { void hop(now, 8); void pop(now.querySelector('.qk')!, 0); }
    burst(from.x, from.y, { n: 14, speed: 280, life: 0.5, from: 30 });
    burst(from.x, from.y, { n: 6, frames: STAR, speed: 240, life: 0.7, from: 20 });
  }
  act.paid(from, player().gold - had, currentState().xp - xp);
}
async function onSwap(c: HTMLElement): Promise<void> {
  busy = true;
  c.classList.add('busy');
  try {
    await swapQuest(c.dataset.period!, c.dataset.slot!);
  } catch (e) {
    c.classList.remove('busy');
    sorry(c, e);
    return;
  } finally { busy = false; }
  trading = false;
  draw();
  const now = cardAt(c);
  if (now) { void hop(now, 8); const p = mid(now); burst(p.x, p.y, { n: 12, speed: 260, life: 0.5, from: 60 }); }
}
async function onTake(c: HTMLElement): Promise<void> {
  const slot = c.dataset.slot!, had = player().gold;
  if (sure !== slot) { sure = slot; draw(); void hop(cardAt(c)!.querySelector('.mb')!, 6); return; }
  busy = true;
  c.classList.add('busy');
  try {
    await takeBounty(slot);
  } catch (e) {
    c.classList.remove('busy');
    sorry(c, e);
    return;
  } finally { busy = false; sure = ''; }
  act.spent(had - player().gold);
  if (room().hidden) return;
  draw();
  const now = cardAt(c); // it moves to the top of the page
  if (!now) return;
  room().querySelector('.qpage')!.scrollTop = 0;
  void hop(now, 8);
  const p = mid(now);
  burst(p.x, p.y, { n: 14, speed: 280, life: 0.5, from: 60 });
}
export function initQuests(a: typeof act): void {
  act = a;
  room().addEventListener('click', e => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-a]')?.dataset.a, c = t.closest<HTMLElement>('.qc');
    if (t.closest('.x')) room().hidden = true;
    else if (busy) return;
    else if (b === 'swap' || b === 'keep') {
      trading = b === 'swap';
      draw();
      if (trading) stagger(room().querySelectorAll('.picking .qc:not(:disabled)'), 50);
    } else if (!c) return;
    else if (c.dataset.land) { e.stopPropagation(); act.land(c.dataset.land); }
    else if (c.dataset.take !== undefined) void onTake(c);
    else if (trading) void onSwap(c);
    else if (c.classList.contains('ready')) void onClaim(c);
    else {
      const s = currentState().quests.find(x => x.kind === c.dataset.kind && x.period === c.dataset.period), q = s?.quests.find(x => x.slot === c.dataset.slot);
      e.stopPropagation(); // so the page it opens does not take this click as one outside its note
      if (q) act.go(q.goal);
    }
  });
  // flag pictures can arrive after the cards are drawn
  onFlagLoad(() => { if (!room().hidden && !busy) draw(); });
}
