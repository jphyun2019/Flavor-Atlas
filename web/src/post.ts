// The Post page: a postcard for each cook of the chefs you follow, newest first, and your own with who liked them.
// Cards are drawn in the browser (postcard.ts) as they come into view. Spec: docs/superpowers/specs/2026-12-23-sharing-design.md
import { closeX } from './art';
import { esc } from './core';
import { ingPic, loadDex } from './dex';
import { dishPicHtml, fillDishPics } from './dishpics';
import { plateCanvas, spriteCanvas } from './spriteCanvas';
import { STAR, burst, mid } from './fx';
import { earnedFrom, earnedLine } from './game/postcard';
import { toast } from './hud';
import { letter, simmer } from './icons';
import { iHeart, inkHeart } from './heart';
import { hop, play, stagger } from './motion';
import { imgHtml, up } from './pix';
import { ApiError, player } from './player';
import { drawPaper, type Photo } from './postcard';
import { newRecap, openRecap, recaps } from './recap';
import { fullNameOf, isYear, nameOf } from './game/recap';
import { askReport } from './report';
import { readMail } from './mailboats';
import { answer, feed, findChefs, follow, like, mail, mailed, markSeen, mine, onePost, people, save, setBlock, unsave, type Follow, type PostView } from './social';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
type Tab = 'following' | 'yours' | 'chefs';
let act: { /** Coins fly from a pressed button to the count. */ paid: (from: { x: number; y: number }, coins: number) => void; edit: () => void };
/** Whether this player can block: their own profile is private. */
const closed = () => player().visiting?.look?.canBlock ?? player().profile?.visibility === 'private';
let tab: Tab = 'following', next: string | null = null, turn = 0, fresh = 0, busy = false;
const posts = new Map<string, PostView>();
let lists: Awaited<ReturnType<typeof people>> | null = null, after: PostView[] = [], found: Follow[] | null = null;

const dayText = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const shortDay = (iso: string) => dayText(iso).toLocaleString('en-US', { month: 'short', day: 'numeric' });
const names = (all: string[], total: number): string => {
  const show = all.slice(0, 2), rest = total - show.length;
  if (!show.length) return '';
  return `Liked by ${rest > 0 ? `${show.join(', ')} and ${rest} ${rest === 1 ? 'other' : 'others'}` : show.join(' and ')}`;
};
const chefLink = (c: { name: string; username: string }) => `<a href="/@${esc(c.username)}">${esc(c.name)}</a>`;

/* ---------- drawing the cards, one after the other ---------- */
let queue: Promise<void> = Promise.resolve();
let watch: IntersectionObserver | null = null;
async function photoOf(url: string): Promise<Photo | null> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  try { await img.decode(); } catch { return null; }
  return { img, w: img.naturalWidth, h: img.naturalHeight };
}
async function paint(box: HTMLElement): Promise<void> {
  const p = posts.get(box.dataset.card!);
  if (!p || !box.isConnected) return;
  await loadDex().catch(() => null);
  const e = earnedFrom(p.earned, p.dish.land, p.nth), photo = p.photo ? await photoOf(p.photo) : null;
  const { cv, cut } = await drawPaper({
    kind: 'cook', land: p.dish.land, name: p.dish.name, native: p.dish.native, note: p.note, date: dayText(p.date), nth: p.nth, stars: p.stars,
    earned: e ? earnedLine(p.dish.land, e) : '', sprite: spriteCanvas(p.dish.id, storedSprite(p.dish.id, p.dish.sprite as SpriteData | null)), inside: p.dish.flavors.map(ingPic),
  }, { name: p.chef.name, username: p.chef.username, level: p.chef.level, rank: p.chef.rank }, photo, Math.min(3, Math.max(2, Math.ceil(devicePixelRatio))));
  if (!box.isConnected) return;
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', `${p.chef.name} cooked ${p.dish.name}, ${shortDay(p.date)}${p.note ? `. ${p.note}` : ''}`);
  box.prepend(cv);
  if (cut) box.closest('.pcd')!.querySelector('.pcn')!.innerHTML = '<button class="lnk" data-a="note">Read the whole note</button>';
  void play(cv, [{ opacity: 0 }, { opacity: 1 }], 160);
}
function look(root: HTMLElement): void {
  watch?.disconnect();
  watch = new IntersectionObserver(es => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const box = e.target as HTMLElement;
      watch!.unobserve(box);
      queue = queue.then(() => paint(box)).catch(x => console.error('card not drawn', x));
    }
  }, { root, rootMargin: '500px 0px' });
}
const lookAt = (box: ParentNode) => box.querySelectorAll('[data-card]:not(:has(canvas))').forEach(b => watch!.observe(b));

/* ---------- html ---------- */
function likeHtml(p: PostView): string {
  const guest = !player().signedIn && !player().visiting?.viewer;
  const heart = `${imgHtml(iHeart(p.liked || (p.mine && p.likes > 0)), 'px')}<span>${p.likes}</span>`;
  return p.mine || guest ? `<span class="pcl" aria-label="${p.likes} ${p.likes === 1 ? 'like' : 'likes'}">${heart}</span>`
    : `<button class="mb sm pcl" data-a="like" aria-pressed="${p.liked}" aria-label="Like, ${p.likes} so far">${heart}</button>`;
}
/** A card with its buttons; `more` are the others of that chef from the same day, stacked under it. */
function cardHtml(p: PostView, more: PostView[] = []): string {
  const who = names(p.likers, p.likes);
  return `<article class="pcd${more.length ? ' pile' : ''}" data-id="${p.id}"><div class="pcv" data-card="${p.id}">${p.liked ? stampHtml() : ''}</div>`
    + `<div class="pca">${likeHtml(p)}${p.mine ? '<button class="mb sm" data-a="share">Share</button>' : !player().signedIn && !player().visiting?.viewer ? '' : `<button class="mb sm" data-a="save" aria-pressed="${p.saved}">${p.saved ? 'Saved' : 'Save dish'}</button>`
      + `${player().visiting ? '' : `<a class="mb sm" href="/@${esc(p.chef.username)}">Visit map</a>`}<button class="mb sm dots" data-a="more" aria-label="${closed() ? 'Report or block' : 'Report'} ${esc(p.chef.name)}"><i></i></button>`}</div>`
    + `<div class="pcn"></div>${p.after ? `<p class="soft">After ${chefLink(p.after)}</p>` : ''}${who ? `<p class="soft pcw">${esc(who)}</p>` : ''}`
    + (more.length ? `<button class="mb sm" data-a="spread">${more.length} more from ${p.mine ? 'you' : esc(p.chef.name)} on ${shortDay(p.date)}</button>` : '') + '</article>';
}
const stampHtml = () => `<span class="pch">${imgHtml(inkHeart(), 'px')}</span>`;
const piles = new Map<string, PostView[]>();
/** Cards in the order they came; neighbours from one chef and one day make a pile. */
function cardsHtml(list: PostView[]): string {
  const out: PostView[][] = [];
  for (const p of list) {
    posts.set(p.id, p);
    const last = out.at(-1)?.[0];
    if (last && last.chef.username === p.chef.username && last.date === p.date) out.at(-1)!.push(p); else out.push([p]);
  }
  return out.map(([p, ...more]) => { if (more.length) piles.set(p.id, more); return cardHtml(p, more); }).join('');
}

function chefRow(c: Follow, kind: 'chef' | 'asks' | 'follower' = 'chef'): string {
  return `<li class="pcr">${c.avatarDish ? dishPicHtml(c.avatarDish) : imgHtml(up(plateCanvas()), 'spr dim')}<a href="/@${esc(c.username)}"><b>${esc(c.name)}</b><small>@${esc(c.username)}</small></a>`
    + (kind === 'asks' ? `<button class="mb sm main" data-accept="${esc(c.username)}">Accept</button><button class="mb sm" data-decline="${esc(c.username)}">Decline</button>`
      : `<button class="mb sm${c.follows || c.asked ? '' : ' main'}" data-follow="${esc(c.username)}" aria-pressed="${c.follows || c.asked}">${c.follows ? 'Following' : c.asked ? 'Asked' : 'Follow'}</button>`)
    // a private chef chooses their followers; anyone can follow a public one again
    + (kind === 'follower' && lists?.closed ? `<button class="mb sm dots" data-fan="${esc(c.username)}" aria-label="Remove, report or block ${esc(c.name)}"><i></i></button>` : '') + '</li>';
}
const SHORT = 6;
const opened = new Set<string>();
function listHtml(key: string, title: string, rows: string[], none = ''): string {
  if (!rows.length) return none && `<section class="pls"><h4>${title}</h4><p class="soft">${none}</p></section>`;
  const all = opened.has(key) || rows.length <= SHORT + 2;
  return `<section class="pls ${key}"><h4>${title}</h4><ul>${(all ? rows : rows.slice(0, SHORT)).join('')}</ul>${all ? '' : `<button class="lnk" data-open="${key}">Show all ${rows.length}</button>`}</section>`;
}
function chefsHtml(): string {
  if (found) return found.length ? `<section class="pls"><ul>${found.map(c => chefRow(c)).join('')}</ul></section>` : '<p class="soft">No chef with an open map has a username like that.</p>';
  if (!lists) return '';
  const row = (c: Follow, i: number) => (i < fresh ? chefRow(c, 'follower').replace('<small>', '<small class="new">New follower</small><small>') : chefRow(c, 'follower'));
  return listHtml('requests', 'Asking to follow you', lists.requests.map(c => chefRow(c, 'asks')))
    + listHtml('following', 'Following', lists.following.map(c => chefRow(c)), 'Nobody yet.')
    + listHtml('followers', 'Followers', lists.followers.map(row), 'Nobody yet.')
    + listHtml('blocked', 'Blocked', lists.blocked.map(c => `<li class="pcr"><span><b>${esc(c.name)}</b><small>@${esc(c.username)}</small></span><button class="mb sm" data-unblock="${esc(c.username)}">Unblock</button></li>`));
}
const afterHtml = (): string => listHtml('after', 'Cooked from your postcards', after.map(p => `<li class="pcr">${dishPicHtml(p.dish.id, storedSprite(p.dish.id, p.dish.sprite as SpriteData | null))}<span><b>${esc(p.dish.name)}</b><small>${chefLink(p.chef)}, ${shortDay(p.date)}</small></span></li>`));
/** A leaf of a calendar for each month that is over, and each year. */
function recapsHtml(): string {
  const all = recaps(), fresh = newRecap();
  const leaf = (r: { period: string }) => `<li><button class="rcb" data-recap="${r.period}" aria-label="Recap of ${fullNameOf(r.period)}"><i></i><b>${isYear(r.period) ? 'Year' : nameOf(r.period).slice(0, 3)}</b><small>${r.period.slice(0, 4)}</small>${r.period === fresh ? '<b class="bdg" aria-label="new"></b>' : ''}</button></li>`;
  return listHtml('recaps', 'Recaps', all.map(leaf));
}
/** The lists over the cards, or the whole Chefs tab. */
function rail(): void {
  const r = $('#post .prl');
  r.innerHTML = tab === 'chefs' ? chefsHtml() : tab === 'yours' ? recapsHtml() + afterHtml() : '';
  void fillDishPics(r);
}
function drawTabs(): void {
  $('#post').querySelectorAll<HTMLElement>('[data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
const emptyHtml = (following: number, open: boolean): string => tab === 'following'
  ? following ? '<p class="ink">No postcards yet. The next cook of a chef you follow comes here.</p>' : '<p class="ink">Find a chef by their username and follow them. Each dish they cook comes here as a postcard.</p><button class="mb sm main" data-tab="chefs">Find chefs</button>'
  : open ? '<p class="ink">Your next cook makes your first postcard. Older cooks stay on your map.</p>'
    : '<p class="ink">Your map is only open to you, so your cooks do not make postcards.</p><button class="mb sm" data-a="edit">Choose who sees it</button>';

/* ---------- loading ---------- */
async function loadChefs(): Promise<void> {
  const t = ++turn;
  found = null;
  lists = null;
  $('#post .prl').append(simmer());
  const r = await people().catch(e => { console.warn('chefs not loaded', e); return null; });
  if (t !== turn) return;
  lists = r;
  if (r) rail(); else $('#post .prl').innerHTML = `<div class="pne">${letter()}<p class="ink">The chefs did not load.</p><button class="mb sm" data-a="again">Try again</button></div>`;
}
async function load(first: boolean): Promise<void> {
  const t = first ? ++turn : turn, el = $('#post'), box = el.querySelector<HTMLElement>('.pcs')!, older = el.querySelector<HTMLButtonElement>('.pmo')!;
  if (first) {
    posts.clear(); piles.clear(); opened.clear();
    next = null;
    older.hidden = true;
    box.replaceChildren(Object.assign(document.createElement('div'), { className: 'wv' }));
    box.firstElementChild!.append(simmer());
    look(el.querySelector<HTMLElement>('.cb')!);
  }
  older.disabled = true;
  try {
    const r = await (tab === 'following' ? feed(next) : mine(next));
    if (t !== turn) return;
    if ('after' in r && r.after) after = r.after;
    next = r.next;
    if (first) box.replaceChildren();
    const at = box.children.length;
    box.insertAdjacentHTML('beforeend', cardsHtml(r.posts));
    if (first && !r.posts.length) box.innerHTML = `<div class="pne">${letter()}${emptyHtml('following' in r ? r.following : 0, 'open' in r && r.open === true)}</div>`;
    if (first) rail();
    stagger([...box.children].slice(at), 40);
    lookAt(box);
    older.hidden = !next;
  } catch (e) {
    console.warn('postcards not loaded', e);
    if (t !== turn) return;
    if (first) box.innerHTML = `<div class="pne">${letter()}<p class="ink">The postcards did not load.</p><button class="mb sm" data-a="again">Try again</button></div>`;
    else toast('Older postcards did not load. Try again.');
  } finally { older.disabled = false; }
}
function show(t: Tab): void {
  tab = t;
  drawTabs();
  const chefs = t === 'chefs';
  $('#post .pfd').hidden = !chefs;
  $('#post .pmn').hidden = chefs;
  $<HTMLInputElement>('#pq').value = '';
  if (chefs) $('#post [data-tab="chefs"] .bdg')?.remove();
  $('#post .prl').replaceChildren();
  $('#post .cb').scrollTop = 0;
  void (chefs ? loadChefs() : load(true));
}
export async function openPost(): Promise<void> {
  if (!player().signedIn) { toast('Sign in to get postcards.'); return; }
  const el = $('#post');
  el.innerHTML = `<div class="bh"><h2>Post</h2><span class="seg"><button data-tab="following">Following</button><button data-tab="yours">Yours</button><button data-tab="chefs">Chefs</button></span><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + '<div class="cb pob"><div class="prs"><div class="pfd"><input id="pq" class="tx" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="21" placeholder="Find a chef by username" aria-label="Find a chef by username"></div><div class="prl"></div></div>'
    + '<div class="pmn"><div class="pcs"></div><button class="mb sm pmo" hidden>Older postcards</button></div></div>';
  el.hidden = false;
  show('following');
  // the page can open before the mail is in: what is new is read first, then marked as seen
  await mailed;
  fresh = mail().followers;
  const n = fresh + mail().requests;
  if (n && tab !== 'chefs') $('#post [data-tab="chefs"]').insertAdjacentHTML('beforeend', ` <b class="bdg" aria-label="${n} new">${n}</b>`);
  if (newRecap() && tab !== 'yours') $('#post [data-tab="yours"]').insertAdjacentHTML('beforeend', ' <b class="bdg" aria-label="new recap">1</b>');
  if (tab === 'yours') rail();
  markSeen();
}

/* ---------- presses ---------- */
const failed = (e: unknown) => {
  const s = e instanceof ApiError ? e.status : 0;
  toast(s === 404 ? 'That postcard is gone.' : s === 429 ? 'That is enough for today. Try again tomorrow.' : 'That did not save. Try again.');
};
async function press(b: HTMLElement, card: HTMLElement, p: PostView): Promise<void> {
  const a = b.dataset.a, redraw = () => { const l = card.querySelector('.pcl')!; l.outerHTML = likeHtml(p); };
  if (a === 'like') {
    const on = !p.liked, paper = card.querySelector<HTMLElement>('.pcv')!;
    const flip = (to: boolean) => { p.liked = to; p.likes += to ? 1 : -1; redraw(); paper.querySelector('.pch')?.remove(); if (to) paper.insertAdjacentHTML('beforeend', stampHtml()); };
    flip(on);
    card.querySelector<HTMLElement>('.pcl')!.focus();
    if (on) {
      // the stamp comes down, and the card gives under it
      void play(paper.querySelector('.pch')!, [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 140, { easing: 'ease-in' })
        .then(() => play(paper, [{ translate: '0 4px' }, { translate: '0 -2px' }, { translate: '0 0' }], 140, { easing: 'steps(3)' }));
    }
    try { const coins = await like(p.id, on); if (coins && !player().visiting) act.paid(mid(card.querySelector<HTMLElement>('.pcl')!), coins); } catch (e) { flip(!on); failed(e); }
    return;
  }
  if (a === 'save') {
    const on = !p.saved;
    try { await (on ? save(p.id) : unsave(p.dish.id)); } catch (e) { failed(e); return; }
    // the same dish can be on several cards
    for (const q of posts.values()) if (q.dish.id === p.dish.id) {
      q.saved = on;
      for (const s of document.querySelectorAll(`[data-id="${q.id}"] [data-a="save"]`)) { s.textContent = on ? 'Saved' : 'Save dish'; s.setAttribute('aria-pressed', String(on)); }
    }
    if (on) { void hop(b, 6); const m = mid(b); burst(m.x, m.y, { n: 6, frames: STAR, speed: 200, life: 0.5, from: 20 }); toast(`${p.dish.name} is on your saved dishes, in Travel and when you log a cook.`); }
    return;
  }
  if (a === 'note') { card.querySelector('.pcn')!.innerHTML = `<p class="ink">${esc(p.note ?? '')}</p>`; return; }
  if (a === 'spread') {
    const more = piles.get(p.id) ?? [];
    b.remove();
    card.classList.remove('pile');
    card.insertAdjacentHTML('afterend', more.map(q => cardHtml(q)).join(''));
    const added = more.map(q => $('#post').querySelector<HTMLElement>(`[data-id="${q.id}"]`)!);
    stagger(added, 50);
    lookAt($('#post .pcs'));
    added[0]?.querySelector<HTMLElement>('button,a')?.focus({ preventScroll: true });
    return;
  }
  if (a === 'more') askReport({ name: p.chef.name, username: p.chef.username, post: p.id, canBlock: closed(), blocked: () => { toast(`${p.chef.name} is blocked.`); closeCard(); if (!$('#post').hidden) void load(true); } });
  if (a === 'share') void import('./sharesheet').then(m => m.sharePost(p));
}
async function onFollow(b: HTMLButtonElement, name: string): Promise<void> {
  b.disabled = true;
  const c = [...(found ?? []), ...(lists?.following ?? []), ...(lists?.followers ?? []), ...(lists?.requests ?? [])].filter(x => x.username === name), on = !(c[0]?.follows || c[0]?.asked);
  let now;
  try { now = await follow(name, on, Boolean(c[0]?.follows)); } catch (e) { b.disabled = false; toast(e instanceof ApiError && e.status === 404 ? 'That chef is not there any more.' : 'That did not save. Try again.'); return; }
  for (const x of c) Object.assign(x, now);
  if (lists && on && !lists.following.some(x => x.username === name)) lists.following.unshift(c[0]);
  rail();
  $('#post').querySelector<HTMLElement>(`[data-follow="${CSS.escape(name)}"]`)?.focus({ preventScroll: true });
}
async function onAnswer(b: HTMLButtonElement, name: string, accept: boolean): Promise<void> {
  const row = b.closest('li')!;
  row.querySelectorAll('button').forEach(x => { x.disabled = true; });
  try { await answer(name, accept); } catch (e) { row.querySelectorAll('button').forEach(x => { x.disabled = false; }); failed(e); return; }
  if (!lists) return;
  const c = lists.requests.find(x => x.username === name);
  lists.requests = lists.requests.filter(x => x !== c);
  if (accept && c) { lists.followers.unshift(c); fresh++; }
  rail();
}
let typed = 0;
function onSearch(q: string): void {
  clearTimeout(typed);
  const text = q.trim().replace(/^@/, '');
  if (text.length < 2) { found = null; rail(); return; }
  typed = window.setTimeout(async () => {
    const t = turn, r = await findChefs(text).catch(() => null);
    if (t !== turn || $<HTMLInputElement>('#pq').value !== q) return;
    if (!r) { $('#post .prl').innerHTML = '<p class="soft">The search did not work. Try again.</p>'; return; }
    found = r;
    rail();
  }, 220);
}

/* ---------- one card over the map: from a boat or a link ---------- */
let closeCard = (): void => {};
export function openCard(p: PostView): void {
  const el = $('#pcard'), back = document.activeElement as HTMLElement | null;
  posts.set(p.id, p);
  el.innerHTML = `<div class="bh"><h2>${esc(p.mine ? 'Your postcard' : `From ${p.chef.name}`)}</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div><div class="cb pob">${cardHtml(p)}</div>`;
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && $('#note').hidden && $('#share').hidden) { e.stopPropagation(); closeCard(); } };
  closeCard = () => { el.hidden = true; removeEventListener('keydown', key, true); back?.focus(); closeCard = () => {}; };
  addEventListener('keydown', key, true);
  el.hidden = false;
  el.querySelector<HTMLElement>('.x')!.focus();
  void paint(el.querySelector<HTMLElement>('[data-card]')!).catch(x => console.error('card not drawn', x));
}
/** The card a boat brought; the boat leaves with it. */
export async function openMail(id: string): Promise<void> {
  try { openCard(await onePost(id)); } catch (e) { failed(e); if (!(e instanceof ApiError && e.status === 404)) return; }
  readMail(id);
}

export function initPost(a: typeof act): void {
  act = a;
  $('#pcard').addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'), card = b?.closest<HTMLElement>('.pcd'), p = card && posts.get(card.dataset.id!);
    if (b?.classList.contains('x')) { closeCard(); return; }
    if (!b || !card || !p || busy) return;
    busy = true;
    try { await press(b, card, p); } finally { busy = false; }
  });
  const el = $('#post');
  el.addEventListener('input', e => { if ((e.target as HTMLElement).id === 'pq') onSearch((e.target as HTMLInputElement).value); });
  el.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.classList.contains('x')) { el.hidden = true; return; }
    if (b.dataset.tab) { if (b.dataset.tab !== tab) show(b.dataset.tab as Tab); return; }
    if (b.dataset.follow) { void onFollow(b, b.dataset.follow); return; }
    if (b.dataset.accept) { void onAnswer(b, b.dataset.accept, true); return; }
    if (b.dataset.decline) { void onAnswer(b, b.dataset.decline, false); return; }
    if (b.dataset.fan) {
      const c = lists?.followers.find(x => x.username === b.dataset.fan);
      const gone = () => { if (lists) { const i = lists.followers.indexOf(c!); if (i >= 0 && i < fresh) fresh--; lists.followers = lists.followers.filter(x => x !== c); rail(); } };
      if (c) askReport({ name: c.name, username: c.username, canBlock: true, blocked: () => { toast(`${c.name} is blocked.`); void loadChefs(); }, remove: async () => { await answer(c.username, false); gone(); } });
      return;
    }
    if (b.dataset.recap) { await openRecap(b.dataset.recap); if (tab === 'yours') { b.querySelector('.bdg')?.remove(); el.querySelector('[data-tab="yours"] .bdg')?.remove(); } return; }
    if (b.dataset.open) { opened.add(b.dataset.open); rail(); return; }
    if (b.dataset.unblock) {
      b.disabled = true;
      try { await setBlock(b.dataset.unblock, false); if (lists) lists.blocked = lists.blocked.filter(x => x.username !== b.dataset.unblock); rail(); } catch (x) { b.disabled = false; failed(x); }
      return;
    }
    if (b.classList.contains('pmo')) { void load(false); return; }
    if (b.dataset.a === 'again') { show(tab); return; }
    if (b.dataset.a === 'edit') { act.edit(); return; }
    const card = b.closest<HTMLElement>('.pcd'), p = card && posts.get(card.dataset.id!);
    if (!card || !p || busy) return;
    busy = b.dataset.a === 'like' || b.dataset.a === 'save';
    try { await press(b, card, p); } finally { busy = false; }
  });
}
