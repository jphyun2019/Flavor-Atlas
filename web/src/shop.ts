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
import { SHOP, countOf, kindOf, placesFor, type ItemId, type ItemKind } from './game/shop';
import { SHOP_MAX, SHOP_PRICE } from './game/tables';
import { BOATS } from './shopart';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const room = () => $('#shop');
const nameOf = (id: string) => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
let act: { spent: (coins: number) => void; see: (at: { x: number; y: number }) => void };
/** The item asked to confirm, and the owned thing being given a place. */
let sure: ItemId | null = null, placing: number | null = null, busy = false, timer = 0, beat = 0;

/** A live picture; `tick` keeps it moving. */
const pic = (item: ItemId, place: string | null) => `<span class="sp" data-pic="${item}" data-place="${place ?? ''}"></span>`;
function tick(): void {
  for (const s of room().querySelectorAll<HTMLElement>('.sp')) {
    const item = s.dataset.pic as ItemId, still = Boolean(s.closest('.away')), cv = itemPic(item, s.dataset.place || null, RM || still ? 2 : beat);
    // boats without a flag do not need the space above for one
    const src = item in BOATS && !s.dataset.place ? gridPic(BOATS[item].frames[RM || still ? 0 : (beat >> (BOATS[item].frames.length === 2 ? 1 : 0)) % BOATS[item].frames.length]) : cv;
    let to = s.firstElementChild as HTMLCanvasElement | null;
    if (!to) { to = document.createElement('canvas'); to.className = 'px'; s.append(to); }
    if (to.width !== src.width || to.height !== src.height) { to.width = src.width; to.height = src.height; const k = item === 'cat' || item === 'dog' ? 3 : 2; to.style.width = `${src.width * k}px`; to.style.height = `${src.height * k}px`; }
    const c = to.getContext('2d')!;
    c.clearRect(0, 0, to.width, to.height);
    c.drawImage(src, 0, 0);
  }
}
function itemHtml(id: ItemId, name: string): string {
  const n = countOf(player().shop, id), price = SHOP_PRICE[id], short = price - player().gold, full = n >= SHOP_MAX;
  const foot = full ? '<span class="qk">All yours</span>' : sure === id ? `<span class="mb sm main">Buy ${coinHtml(price)}</span>` : short > 0 ? `<small>${short} more to go</small>` : '';
  return `<button class="tc sc ${kindOf(id)}${full ? ' took' : sure === id ? ' sure' : short > 0 ? ' short' : ''}" data-item="${id}"${full || short > 0 ? ' disabled' : ''}>`
    + `${pic(id, null)}<span class="td">${esc(name)}</span><span class="sf">${sure === id ? foot : `${full ? '' : coinHtml(price)}${foot}`}</span>${n ? `<b class="sn" aria-label="You own ${n}">${n}/${SHOP_MAX}</b>` : ''}</button>`;
}
const shelf = (kind: ItemKind, title: string) => `<section class="qset"><div class="th"><b>${title}</b></div><div class="tcs">${SHOP.filter(i => i.kind === kind).map(i => itemHtml(i.id, i.name)).join('')}</div></section>`;
function ownedHtml(): string {
  const all = player().shop;
  if (!all.length) return '';
  return `<section class="qset"><div class="th"><b>Yours</b></div><div class="tcs">${all.map((o, n) => {
    const flag = o.place ? imgHtml(flagShort(o.place), 'px qf') : '', word = o.place ? nameOf(o.place) : kindOf(o.item) === 'boat' ? 'No flag' : 'Anywhere';
    return `<div class="tc sc own ${kindOf(o.item)}${o.out ? '' : ' away'}" data-n="${n}"><button class="see" data-a="see" aria-label="Show it on the map"${o.out ? '' : ' disabled'}>${pic(o.item, kindOf(o.item) === 'boat' ? o.place : null)}</button>`
      + `<button class="pl" data-a="place" aria-label="${kindOf(o.item) === 'boat' ? 'Flag' : 'Lives in'}: ${esc(word)}">${flag}<span>${esc(word)}</span></button><button class="mb sm" data-a="out">${o.out ? 'Put away' : 'Bring out'}</button></div>`;
  }).join('')}</div></section>`;
}
function placeHtml(n: number): string {
  const o = player().shop[n], boat = kindOf(o.item) === 'boat';
  const one = (id: string | null) => `<button class="tc pc${o.place === id ? ' now' : ''}" data-place="${id ?? ''}">${id ? imgHtml(flagShort(id), 'px qf') : ''}<span class="td">${id ? esc(nameOf(id)) : boat ? 'No flag' : 'Anywhere'}</span></button>`;
  return `<section class="qset"><div class="th"><b>${boat ? 'Which flag?' : 'Which land?'}</b><span class="soft">${boat ? 'Lands with a star' : ''}</span><button class="mb sm" data-a="back">Back</button></div>`
    + `<div class="tcs pcs">${one(null)}${placesFor(o.item, currentState().cuisines).map(one).join('')}</div></section>`;
}
function draw(): void {
  const old = room().querySelector('.spage'), at = old?.classList.contains('where') === (placing !== null) ? old!.scrollTop : 0;
  const body = !player().signedIn ? '<p class="qn">Sign in to shop.</p>' : placing !== null ? placeHtml(placing) : ownedHtml() + shelf('boat', 'Boats') + shelf('animal', 'Animals');
  room().innerHTML = `<div class="bh"><h2>Shop</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div><div class="cb qpage spage${placing !== null ? ' where' : ''}">${body}</div>`;
  room().querySelector('.spage')!.scrollTop = at;
  tick();
}
export async function openShop(): Promise<void> {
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
  return true;
}
async function onBuy(card: HTMLElement): Promise<void> {
  const item = card.dataset.item as ItemId, had = player().gold, from = mid(card.querySelector('.sp')!);
  if (!await change(() => buyItem(item), card)) return;
  sure = null;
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
