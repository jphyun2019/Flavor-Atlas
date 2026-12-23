// The shop page: what is for sale, what the player owns, and where each owned thing goes. The server
// checks and saves every purchase (game/shop.ts); the map shows it straight away (fleet.ts).
import { D, esc } from './core';
import { closeX } from './art';
import { gridPic, itemPic, settleShop, whereIs } from './fleet';
import { flagShort } from './flagpole';
import { onFlagLoad } from './flags';
import { STAR, burst, mid } from './fx';
import { imgHtml } from './pix';
import { hop, pop, stagger } from './motion';
import { ApiError, arrangeItem, buyItem, currentState, player } from './player';
import { coinHtml } from './quests';
import { RM } from './rm';
import { SHOP, countOf, hasFlag, kindOf, maxOf, needs, placesFor, single, itemOf, type ItemId, type ItemKind } from './game/shop';
import { SHOP_PRICE } from './game/tables';
import { BOATS } from './shopart';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const room = () => $('#shop');
const nameOf = (id: string) => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
let act: { spent: (coins: number) => void; see: (at: { x: number; y: number }) => void; /** A frame, hat or apron went on or off. */ worn: () => void };
type Tab = 'yours' | 'boat' | 'animal' | 'travel' | 'home' | 'looks';
const TABS: [Tab, string][] = [['yours', 'Yours'], ['boat', 'Boats'], ['animal', 'Animals'], ['travel', 'Travel'], ['home', 'Home'], ['looks', 'Looks']];
/** The item asked to confirm, and the owned thing being given a place. */
let sure: ItemId | null = null, tab: Tab = 'boat', placing: number | null = null, busy = false, timer = 0, beat = 0;

/** A live picture; `tick` keeps it moving. */
const pic = (item: ItemId, place: string | null) => `<span class="sp" data-pic="${item}" data-place="${place ?? ''}"></span>`;
function tick(): void {
  for (const s of room().querySelectorAll<HTMLElement>('.sp')) {
    const item = s.dataset.pic as ItemId, still = Boolean(s.closest('.away')), cv = itemPic(item, s.dataset.place || null, RM || still ? 2 : beat);
    // boats without a flag do not need the space above for one
    const src = item in BOATS && !s.dataset.place ? gridPic(BOATS[item].frames[RM || still ? 0 : (beat >> (BOATS[item].frames.length === 2 ? 1 : 0)) % BOATS[item].frames.length]) : cv;
    let to = s.firstElementChild as HTMLCanvasElement | null;
    if (!to) { to = document.createElement('canvas'); to.className = 'px'; s.append(to); }
    if (to.width !== src.width || to.height !== src.height) { to.width = src.width; to.height = src.height; const k = kindOf(item) === 'animal' && src.width < 22 ? 3 : 2; to.style.width = `${src.width * k}px`; to.style.height = `${src.height * k}px`; }
    const c = to.getContext('2d')!;
    c.clearRect(0, 0, to.width, to.height);
    c.drawImage(src, 0, 0);
  }
}
function itemHtml(id: ItemId, name: string): string {
  const n = countOf(player().shop, id), price = SHOP_PRICE[id], short = price - player().gold, full = n >= maxOf(id), first = needs(player().shop, id);
  const foot = full ? `<span class="qk">${maxOf(id) > 1 ? 'All yours' : 'Yours'}</span>` : first ? `<small>${esc(itemOf(first)!.name)} first</small>` : sure === id ? `<span class="mb sm main">Buy ${coinHtml(price)}</span>` : short > 0 ? `<small>${short} more to go</small>` : '';
  return `<button class="tc sc ${kindOf(id)}${full ? ' took' : sure === id ? ' sure' : short > 0 || first ? ' short' : ''}" data-item="${id}"${full || short > 0 || first ? ' disabled' : ''}>`
    + `${pic(id, null)}<span class="td">${esc(name)}</span><span class="sf">${sure === id ? foot : `${full ? '' : coinHtml(price)}${foot}`}</span>${n && maxOf(id) > 1 ? `<b class="sn" aria-label="You own ${n}">${n}/${maxOf(id)}</b>` : ''}</button>`;
}
const shelf = (kind: ItemKind, title = '') => `<section class="qset">${title ? `<div class="th"><b>${title}</b></div>` : ''}<div class="tcs">${SHOP.filter(i => i.kind === kind).map(i => itemHtml(i.id, i.name)).join('')}</div></section>`;
function ownedHtml(): string {
  const all = player().shop;
  return `<section class="qset"><div class="tcs">${all.map((o, n) => {
    const flag = o.place ? imgHtml(flagShort(o.place), 'px qf') : '', word = o.place ? nameOf(o.place) : hasFlag(o.item) ? 'No flag' : 'Anywhere', wear = single(kindOf(o.item)), onMap = !wear || kindOf(o.item) === 'home';
    return `<div class="tc sc own ${kindOf(o.item)}${o.out ? '' : ' away'}" data-n="${n}"><button class="see" data-a="see" aria-label="Show it on the map"${o.out && onMap ? '' : ' disabled'}>${pic(o.item, hasFlag(o.item) ? o.place : null)}</button>`
      + (hasFlag(o.item) || kindOf(o.item) === 'animal' ? `<button class="pl" data-a="place" aria-label="${hasFlag(o.item) ? 'Flag' : 'Lives in'}: ${esc(word)}">${flag}<span>${esc(word)}</span></button>` : `<span class="td">${esc(itemOf(o.item)!.name)}</span>`)
      + `<button class="mb sm" data-a="out">${onMap ? (o.out ? 'Put away' : 'Bring out') : o.out ? 'Take off' : 'Put on'}</button></div>`;
  }).join('')}</div></section>`;
}
function placeHtml(n: number): string {
  const o = player().shop[n], boat = hasFlag(o.item);
  const one = (id: string | null) => `<button class="tc pc${o.place === id ? ' now' : ''}" data-place="${id ?? ''}">${id ? imgHtml(flagShort(id), 'px qf') : ''}<span class="td">${id ? esc(nameOf(id)) : boat ? 'No flag' : 'Anywhere'}</span></button>`;
  return `<section class="qset"><div class="th"><b>${boat ? 'Which flag?' : 'Which land?'}</b><span class="soft">${boat ? 'Lands with a star' : ''}</span><button class="mb sm" data-a="back">Back</button></div>`
    + `<div class="tcs pcs">${one(null)}${placesFor(o.item, currentState().cuisines).map(one).join('')}</div></section>`;
}
function draw(): void {
  const old = room().querySelector('.spage'), at = old?.classList.contains('where') === (placing !== null) ? old!.scrollTop : 0;
  const body = !player().signedIn ? '<p class="qn">Sign in to shop.</p>' : placing !== null ? placeHtml(placing) : tab === 'yours' ? ownedHtml() : tab === 'looks' ? shelf('hat', 'Hats') + shelf('apron', 'Aprons') + shelf('frame', 'Icon frames') : shelf(tab);
  const tabs = player().signedIn && placing === null ? `<div class="seg stabs">${TABS.filter(([k]) => k !== 'yours' || player().shop.length).map(([k, name]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}" aria-pressed="${k === tab}">${name}</button>`).join('')}</div>` : '';
  room().innerHTML = `<div class="bh"><h2>Shop</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>${tabs}<div class="cb qpage spage${placing !== null ? ' where' : ''}">${body}</div>`;
  room().querySelector('.spage')!.scrollTop = at;
  tick();
}
export async function openShop(at?: Tab): Promise<void> {
  if (at) tab = at;
  sure = placing = null;
  room().innerHTML = '';
  draw();
  room().hidden = false;
  if (!room().classList.contains('turning')) stagger(room().querySelectorAll('.th, .tc'), 30);
  clearInterval(timer);
  if (!RM) timer = window.setInterval(() => { if (room().hidden) { clearInterval(timer); return; } beat++; tick(); }, 240);
}

function sorry(e: unknown): void {
  const h = room().querySelector('.th b');
  if (h) h.textContent = e instanceof ApiError && e.status < 500 ? 'Reload to see your shop.' : 'That did not save. Try again.';
}
/** Runs one change on the server, then shows it here and on the map. */
async function change(f: () => Promise<void>, el: HTMLElement): Promise<boolean> {
  busy = true;
  el.classList.add('busy');
  try { await f(); } catch (e) { el.classList.remove('busy'); sorry(e); return false; } finally { busy = false; }
  settleShop();
  act.worn();
  return true;
}
async function onBuy(card: HTMLElement): Promise<void> {
  const item = card.dataset.item as ItemId, had = player().gold, from = mid(card.querySelector('.sp')!);
  if (!await change(() => buyItem(item), card)) return;
  sure = null;
  tab = 'yours';
  act.spent(had - player().gold);
  if (room().hidden) return;
  draw();
  burst(from.x, from.y, { n: 14, speed: 280, life: 0.5, from: 30 });
  burst(from.x, from.y, { n: 6, frames: STAR, speed: 240, life: 0.7, from: 20 });
  const mine = room().querySelector<HTMLElement>('.own:last-child');
  if (!mine) return;
  mine.scrollIntoView({ block: 'center' });
  void pop(mine, 120);
}
async function onArrange(n: number, to: { place?: string | null; out?: boolean }, el: HTMLElement): Promise<void> {
  if (!await change(() => arrangeItem(n, to), el)) return;
  placing = null;
  if (room().hidden) return;
  draw();
  const now = room().querySelector<HTMLElement>(`.own[data-n="${n}"]`);
  now?.scrollIntoView({ block: 'nearest' });
  if (now) void hop(now, 8);
}
export function initShop(a: typeof act): void {
  act = a;
  room().addEventListener('click', e => {
    const t = e.target as HTMLElement, a = t.closest<HTMLElement>('[data-a]')?.dataset.a, own = t.closest<HTMLElement>('.own'), n = Number(own?.dataset.n);
    const card = t.closest<HTMLElement>('.sc[data-item]'), spot = t.closest<HTMLElement>('.pc');
    if (t.closest('.x')) { room().hidden = true; return; }
    if (busy) return;
    const to = t.closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined;
    if (to) { sure = null; tab = to; draw(); room().querySelector('.spage')!.scrollTop = 0; stagger(room().querySelectorAll('.tc'), 20); return; }
    if (spot && placing !== null) { void onArrange(placing, { place: spot.dataset.place || null }, spot); return; }
    if (card && sure === card.dataset.item) { void onBuy(card); return; }
    const asked = sure;
    sure = (card?.dataset.item as ItemId | undefined) ?? null;
    if (a === 'back') placing = null;
    else if (a === 'place') placing = n;
    else if (a === 'out') { void onArrange(n, { out: !player().shop[n].out }, own!); return; }
    else if (a === 'see') { const at = whereIs(n); if (at) { room().hidden = true; act.see(at); } return; }
    else if (sure === asked) return;
    draw();
    if (sure) void hop(room().querySelector(`[data-item="${sure}"] .mb`)!, 6);
  });
  onFlagLoad(() => { if (!room().hidden && !busy) draw(); });
}
