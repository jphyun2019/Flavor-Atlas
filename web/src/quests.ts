// Weekly tasks and monthly quests: the short list that drops down under the player's name, and the
// quests page. Which quests, their progress and their pay come from the server's save (game/quests.ts).
import { D, esc } from './core';
import { closeX } from './art';
import { ingName, loadDex } from './dex';
import { iCoin } from './kit';
import { imgHtml } from './pix';
import { burst, mid } from './fx';
import { fillBar, hop, stagger } from './motion';
import { ApiError, currentState, player, swapQuest, today } from './player';
import { awardCoin, awardXp } from './game/rules';
import { FIRST_MONTH, FIRST_WEEK, daysLeft, monthOf, questKey, questText, weekKey, weekOf, type Goal, type Quest, type QuestSet } from './game/quests';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Named { id: string; name: string }
const nameIn = (list: unknown, id: string) => (list as Named[]).find(x => x.id === id)?.name;
/** Names the list uses for something other than what a cook would call it. */
const CALLED: Record<string, string> = { garam_masala: 'Garam masala' };
export const goalText = (g: Goal): string => questText(g, (id, what) =>
  (what === 'dish' ? player().dishes.find(d => d.id === id)?.name : what === 'cuisine' ? nameIn(D.cuisines, id) : what === 'region' ? nameIn(D.regions, id) : CALLED[id] ?? ingName(id)) ?? id.replace(/_/g, ' '));

/** This week's and this month's sets. */
function current(): { week?: QuestSet; month?: QuestSet } {
  const day = today(), of = (kind: QuestSet['kind'], period: string) => currentState().quests.find(s => s.kind === kind && s.period === period);
  return { week: of('week', weekOf(day)), month: of('month', monthOf(day)) };
}
export function questCount(): string {
  const { week, month } = current(), all = [...(week?.quests ?? []), ...(month?.quests ?? [])];
  return all.length ? `${all.filter(q => q.done).length}/${all.length}` : '';
}

const monthName = (period: string) => new Date(`${period}-15T12:00:00`).toLocaleString('en-US', { month: 'long' });
const left = (s: QuestSet) => { const n = daysLeft(s, today()); return n === 1 ? 'last day' : `${n} days left`; };
const coin = () => imgHtml(iCoin(), 'coin');
export const coinHtml = (n: number): string => `<span class="cn">${n}${coin()}</span>`;
/** What the number beside a full bar still waits for. */
const waits = (g: Goal) => (g.t === 'star' ? 'needs a staple' : g.t === 'level' ? 'cook with it' : '');
const countOf = (q: Quest) => (q.done ? 'Done' : q.n >= q.goal.of && waits(q.goal) ? waits(q.goal) : `${q.n}/${q.goal.of}`);

function rowHtml(s: QuestSet, q: Quest, page: boolean): string {
  const key = questKey(s, q.slot), xp = awardXp(key);
  return `<div class="q${q.done ? ' done' : ''}" data-slot="${q.slot}">${page ? '<div class="ql">' : ''}<span class="qt">${esc(goalText(q.goal))}</span>`
    + (page ? `<span class="qp">${coinHtml(awardCoin(key))}${xp ? `<span>${xp} XP</span>` : ''}</span></div>` : '')
    + `<i><b style="width:${Math.round((q.n / q.goal.of) * 100)}%"></b></i><em>${countOf(q)}</em>`
    + (page && s.kind === 'month' && !s.swapped && !q.done ? `<button class="qs" data-a="swap">Swap</button>` : '') + '</div>';
}
function setHtml(s: QuestSet, page: boolean): string {
  const bonus = s.kind === 'week' && page ? `<p class="qall">All three ${coinHtml(awardCoin(weekKey(s)))}</p>` : '';
  return `<section class="qset${page && s.kind === 'month' && !s.swapped ? ' sw' : ''}" data-kind="${s.kind}"><h3>${s.kind === 'week' ? 'This week' : `${esc(monthName(s.period))} quests`} <small>${left(s)}</small></h3>${s.quests.map(q => rowHtml(s, q, page)).join('')}${bonus}</section>`;
}
const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleString('en-US', { month: 'long', day: 'numeric' });
function listHtml(page: boolean): string {
  const { week, month } = current(), day = today();
  if (!player().signedIn) return '<p class="qn">Sign in to get quests.</p>';
  const out = [week, month].filter((s): s is QuestSet => Boolean(s)).map(s => setHtml(s, page));
  if (!week && weekOf(day) < FIRST_WEEK) out.push(`<p class="qn">Weekly tasks start on ${dayName(FIRST_WEEK)}.</p>`);
  if (!month && monthOf(day) < FIRST_MONTH) out.push(`<p class="qn">Monthly quests start on ${dayName(`${FIRST_MONTH}-01`)}.</p>`);
  return out.join('') || '<p class="qn">Reload to get your new quests.</p>';
}
export const questListHtml = (): string => listHtml(false);
/** The rows drop in and their bars fill. */
export function questsIn(el: HTMLElement): void {
  stagger(el.querySelectorAll('h3, .q, .qall, .qn'), 35);
  el.querySelectorAll<HTMLElement>('.q i b').forEach((b, i) => fillBar(b, 160 + i * 50));
}

function draw(el: HTMLElement): void {
  el.innerHTML = `<div class="bh"><h2>Quests</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div><div class="cb qpage">${listHtml(true)}</div>`;
}
export async function openQuests(): Promise<void> {
  await loadDex().catch(() => {}); // ingredient names
  const el = $('#questRoom');
  draw(el);
  el.hidden = false;
  questsIn(el);
}

/** Swap asks once, in the row itself, because a month has only one. */
async function onSwap(row: HTMLElement, sure: boolean): Promise<void> {
  const el = $('#questRoom'), month = current().month, slot = row.dataset.slot!;
  if (!month) return;
  if (!sure) {
    el.querySelectorAll('.qask').forEach(x => x.remove());
    row.insertAdjacentHTML('beforeend', '<div class="qask"><span>Get another quest instead? You can do this once a month.</span><button class="mb sm" data-a="keep">Keep it</button><button class="mb sm main" data-a="sure">Swap</button></div>');
    row.querySelector<HTMLElement>('[data-a="sure"]')!.focus();
    return;
  }
  row.querySelectorAll('button').forEach(b => (b.disabled = true));
  try {
    await swapQuest(month.period, slot);
  } catch (e) {
    row.querySelector('.qask span')!.textContent = e instanceof ApiError && e.status < 500 ? 'This quest cannot be swapped. Reload to see your quests.' : 'Could not swap it. Try again.';
    row.querySelectorAll('button').forEach(b => (b.disabled = false));
    return;
  }
  draw(el);
  const now = el.querySelector<HTMLElement>(`[data-kind="month"] .q[data-slot="${slot}"]`);
  if (now) { void hop(now, 8); const p = mid(now); burst(p.x, p.y, { n: 12, speed: 260, life: 0.5, from: 60 }); }
}
export function initQuests(): void {
  $('#questRoom').addEventListener('click', e => {
    const t = e.target as HTMLElement, a = t.closest<HTMLElement>('[data-a]')?.dataset.a, row = t.closest<HTMLElement>('.q');
    if (t.closest('.x')) $('#questRoom').hidden = true;
    else if (row && (a === 'swap' || a === 'sure')) void onSwap(row, a === 'sure');
    else if (a === 'keep') t.closest('.qask')?.remove();
  });
}
