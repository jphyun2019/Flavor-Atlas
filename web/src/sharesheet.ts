// The share sheet: a card drawn for social media, in two sizes, with the ways to send it. The picture is made here in
// the browser and leaves the device only when the player shares or saves it; nothing is sent to the server.
import { closeX } from './art';
import { D, esc } from './core';
import { ingPic, loadDex } from './dex';
import { cookCaption, earnedFrom, earnedLine, fileName, landCaption, rankCaption, type Earned } from './game/postcard';
import { fullNameOf } from './game/recap';
import type { Party } from './game/party';
import type { PostView } from './game/publicPost';
import { spriteCanvas } from './spriteCanvas';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';
import { hubOf } from './landpic';
import { imgHtml } from './pix';
import { currentState, photoUrls, player, type SavedProgress } from './player';
import { CARD, drawCard, type Card, type CardSize, type Chef, type CookCard, type Drawn, type Photo } from './postcard';
import { levelFor } from './game/tables';

/** One card in the sheet. Several get a tab each. */
interface Item { tab: string; /** Null for a picture that is ready made, story size only. */ card: Card | null; picture?: () => HTMLCanvasElement; chef: Chef; caption: string; file: string; /** Fetches the cook's photo. */ photo?: () => Promise<Blob>; /** The card's own page. */ link?: string }

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const nameOf = (land: string) => (D.cuisines as { id: string; name: string; native: string }[]).find(c => c.id === land);

/** The link to the chef's own map; null unless they opened it to everyone. */
function myLink(): string | null {
  const p = player().profile;
  return p?.visibility === 'public' && p.username ? `${location.origin}/@${p.username}` : null;
}
const shown = (link: string | null) => link?.replace(/^https?:\/\//, '') ?? null;
function chefNow(xp = currentState().xp): Chef {
  const p = player().profile, lv = levelFor(xp);
  return { name: p?.chefName ?? 'Chef', username: myLink() ? p!.username : null, level: lv.level, rank: lv.rank };
}

/* ---------- what can be shared ---------- */
interface Cooked { id: string; name: string; native: string | null; land: string; sprite: HTMLCanvasElement; flavors: string[]; note: string | null; date: Date | null; photo?: () => Promise<Blob> }
async function cookItem(d: Cooked, e: Earned, stars: number, chef: Chef): Promise<Item> {
  await loadDex().catch(() => null);   // kinds of ingredients, for those without a drawing
  const card: CookCard = { kind: 'cook', land: d.land, name: d.name, native: d.native, note: d.note, date: d.date, nth: e.nth, stars, earned: earnedLine(d.land, e), sprite: d.sprite, inside: d.flavors.map(ingPic) };
  return { tab: 'Postcard', card, chef, caption: cookCaption(d, e, shown(myLink())), file: fileName(d.name), photo: d.photo };
}
function rankItem(s: Pick<SavedProgress, 'xp' | 'cuisines' | 'dishes'>, date: Date | null): Item {
  const own = Object.entries(s.cuisines).filter(([, c]) => c.dishes > 0).sort((a, b) => b[1].stars - a[1].stars || b[1].points - a[1].points), chef = chefNow(s.xp);
  const stars = own.reduce((n, [, c]) => n + c.stars, 0), dishes = Object.keys(s.dishes).length, many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
  return {
    tab: 'Rank', chef, caption: rankCaption(chef.rank, chef.level, shown(myLink())), file: fileName(chef.rank),
    card: { kind: 'rank', lands: own.map(([id]) => id), counts: [many(own.length, 'cuisine'), many(dishes, 'dish', 'dishes'), many(stars, 'star')], date },
  };
}
function landItem(land: string, stars: number, first: boolean, earned: string, date: Date | null, chef: Chef, add?: { name: string; sprite: HTMLCanvasElement }): Item {
  const H = hubOf(land), c = nameOf(land), dishes = [...H.dishes.map(o => o.d.name), ...(add ? [add.name] : [])];
  return {
    tab: c?.name ?? land, chef, caption: landCaption(land, stars, dishes.length, shown(myLink())), file: fileName(c?.name ?? land),
    card: { kind: 'land', land, name: c?.name ?? land, native: c?.native || null, stars, first, earned, date, dishes, sprite: H.dishes[0]?.spr ?? add!.sprite, add: add?.sprite },
  };
}

/** From the reward scene: the cook, and a card of its own for a land charted, a star or a rank it brought. */
export async function shareReward(d: Cooked, p: Party, after: SavedProgress): Promise<void> {
  const chef = chefNow(after.xp), stars = after.cuisines[d.land]?.stars ?? 0, home = p.gains.find(g => g.kind === 'cuisine' && g.id === d.land), star = home?.kind === 'cuisine' && home.stars > home.was ? home.stars : 0;
  const e: Earned = { rank: p.levelUp?.newRank ? p.levelUp.rank : null, charted: p.newCuisine === d.land, star, staple: p.staple, nth: after.dishes[d.id]?.cooks ?? 1 };
  const flavors = d.flavors.length ? d.flavors : p.gains.flatMap(g => (g.kind === 'ingredient' ? [g.id] : []));
  const items = [await cookItem({ ...d, flavors }, e, stars, chef)];
  if (e.charted || star) items.push(landItem(d.land, stars, e.charted === true, e.charted ? earnedLine(d.land, { charted: true, nth: 1 }) : earnedLine(d.land, { star, nth: 1 }), d.date, chef, hubOf(d.land).dishes.some(o => o.d.id === d.id) ? undefined : d));
  if (e.rank) items.push(rankItem(after, d.date));
  openSheet(items);
}
/** A cook from the list on a dish card; `nth` is its place among the cooks of that dish. */
export async function shareCook(dish: { id: string; name: string; native: string | null; cuisine: string; flavors: string[] }, sprite: HTMLCanvasElement, row: { cookedAt: string | null; note: string | null; photo: string | null }, nth: number): Promise<void> {
  const path = row.photo, stars = currentState().cuisines[dish.cuisine]?.stars ?? 0;
  const photo = path ? async () => { const url = (await photoUrls([path])).get(path); if (!url) throw new Error('no link'); const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); } : undefined;
  openSheet([await cookItem({ ...dish, land: dish.cuisine, sprite, note: row.note, date: row.cookedAt ? new Date(row.cookedAt) : null, photo }, { nth, staple: nth === 3 && currentState().dishes[dish.id]?.staple === true }, stars, chefNow())]);
}
/** One of your postcards, with the link that opens it on your map. */
export async function sharePost(p: PostView): Promise<void> {
  const [y, m, d] = p.date.split('-').map(Number), url = p.photo, base = myLink();
  const photo = url ? async () => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); } : undefined;
  const item = await cookItem({ ...p.dish, sprite: spriteCanvas(p.dish.id, storedSprite(p.dish.id, p.dish.sprite as SpriteData | null)), note: p.note, date: new Date(y, m - 1, d), photo }, earnedFrom(p.earned, p.dish.land, p.nth) ?? { nth: p.nth }, p.stars, chefNow());
  openSheet([{ ...item, link: base ? `${base}/${p.id}` : undefined }]);
}
export function shareLand(land: string): void {
  const stars = currentState().cuisines[land]?.stars ?? 0, n = hubOf(land).dishes.length;
  openSheet([landItem(land, stars, stars === 0, `${n} ${n === 1 ? 'dish' : 'dishes'}`, null, chefNow())]);
}
export function shareRank(): void { openSheet([rankItem(currentState(), null)]); }

/** The pictures of a recap, opened at the one that was looked at. */
export function shareRecap(period: string, pictures: { tab: string; file: string; draw: () => HTMLCanvasElement }[], at: number): void {
  const link = shown(myLink()), caption = `${fullNameOf(period)} on Flavor Atlas${link ? `\n${link}` : ''}`;
  openSheet(pictures.map(p => ({ tab: p.tab, card: null, picture: p.draw, chef: chefNow(), caption, file: p.file })), at);
}

/* ---------- the sheet ---------- */
const load = async (get: () => Promise<Blob>): Promise<Photo> => {
  const img = new Image();
  img.src = URL.createObjectURL(await get());
  await img.decode();
  return { img, w: img.naturalWidth, h: img.naturalHeight };
};
/** A copy, so that the picture stays where it was taken from. */
function ready(from: HTMLCanvasElement): Drawn {
  const cv = document.createElement('canvas');
  cv.width = from.width;
  cv.height = from.height;
  cv.getContext('2d')!.drawImage(from, 0, 0);
  return { cv, cut: false, slack: null, place: () => {} };
}
const canShare = (): boolean => { try { return navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.png', { type: 'image/png' })] }) ?? false; } catch { return false; } };
const copy = (text: string): Promise<boolean> => navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false);
const check = (k: string, name: string, on: boolean) => `<button class="chk" role="checkbox" data-t="${k}" aria-checked="${on}"><i></i>${name}</button>`;

function openSheet(items: Item[], first = 0): void {
  const el = $('#share'), from = document.activeElement as HTMLElement | null, link = myLink(), files = canShare(), touch = matchMedia('(pointer:coarse)').matches;
  let at = first, size: CardSize = items[first].picture ? 'story' : 'post', photoOn = true, noteOn = true, drawn: Drawn | null = null, blob: Blob | null = null, turn = 0, pan = 0.5;
  const photos = new Map<number, Promise<Photo | null>>();
  const send = files ? `<button class="mb ${touch ? 'main' : 'sm'}" data-a="send">Share</button>` : '';
  const save = `<button class="mb ${files && touch ? 'sm' : 'main'}" data-a="save">Save picture</button>`;
  el.innerHTML = `<div class="bh"><h2>Share</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb shb"><div class="shp${items[first].picture ? ' tall' : ''}" aria-busy="true"></div><div class="shc">`
    + (items.length > 1 ? `<span class="seg tabs">${items.map((i, n) => `<button data-n="${n}">${esc(i.tab)}</button>`).join('')}</span>` : '')
    + (items[first].picture ? '' : '<span class="seg"><button data-s="post">Post</button><button data-s="story">Story</button></span>') + `<div class="sht"></div>`
    + `<div class="shg">${touch ? send + save : save + send}<button class="mb sm" data-a="caption">Copy caption</button>${link ? '<button class="mb sm" data-a="link">Copy link</button>' : ''}</div>`
    + `<p class="shs" role="status"></p></div></div>`;
  const stage = el.querySelector<HTMLElement>('.shp')!, status = el.querySelector<HTMLElement>('.shs')!, act = (a: string) => el.querySelector<HTMLButtonElement>(`[data-a="${a}"]`);
  const say = (t: string) => { status.textContent = t; };
  /** The file is made ahead of the press: phones only open their share sheet straight from a tap. */
  const hold = (on: boolean) => { for (const a of ['send', 'save']) { const q = act(a); if (q) q.disabled = on; } };
  const bake = async () => {
    const mine = turn, cv = drawn!.cv;
    blob = null;
    hold(true);
    const b = await new Promise<Blob | null>(r => cv.toBlob(r, 'image/png'));
    if (mine !== turn) return;
    blob = b;
    hold(!b);
  };
  const draw = async () => {
    const mine = ++turn, it = items[at], card = it.card?.kind === 'cook' && !noteOn ? { ...it.card, note: null } : it.card;
    hold(true);
    stage.setAttribute('aria-busy', 'true');
    el.querySelectorAll<HTMLElement>('[data-n]').forEach(b => { const on = Number(b.dataset.n) === at; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    el.querySelectorAll<HTMLElement>('[data-s]').forEach(b => { const on = b.dataset.s === size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    el.querySelector('.sht')!.innerHTML = (it.photo ? check('photo', 'Use my photo', photoOn) : '') + (it.card?.kind === 'cook' && it.card.note ? check('note', 'Show my note', noteOn) : '');
    try {
      let photo: Photo | null = null;
      if (it.photo && photoOn) {
        if (!photos.has(at)) photos.set(at, load(it.photo).catch(e => { console.warn('photo not loaded', e); return null; }));
        photo = await photos.get(at)!;
        if (mine !== turn) return;
        if (!photo) { photos.delete(at); photoOn = false; say('The photo did not load.'); void draw(); return; }
      }
      const d = card ? await drawCard(card, it.chef, size, photo) : ready(it.picture!());
      if (mine !== turn) return;
      drawn = d;
      if (d.slack) d.place(pan);
      d.cv.setAttribute('role', 'img');
      d.cv.setAttribute('aria-label', it.caption);
      d.cv.style.aspectRatio = `${CARD[size].w} / ${CARD[size].h}`;
      d.cv.classList.toggle('drag', !!d.slack);
      stage.replaceChildren(d.cv);
      stage.setAttribute('aria-busy', 'false');
      await bake();
    } catch (e) {
      console.error(e);
      if (mine === turn) { stage.setAttribute('aria-busy', 'false'); say('The picture could not be made. Try again.'); }
    }
  };
  // a photo that is cut at its sides or its top can be moved
  stage.onpointerdown = e => {
    const d = drawn, s = d?.slack;
    if (!d || !s || e.target !== d.cv) return;
    const scale = d.cv.width / d.cv.getBoundingClientRect().width, start = s.axis === 'x' ? e.clientX : e.clientY, was = pan;
    d.cv.setPointerCapture(e.pointerId);
    turn++;
    d.cv.onpointermove = m => { pan = Math.min(1, Math.max(0, was - (((s.axis === 'x' ? m.clientX : m.clientY) - start) * scale) / s.px)); d.place(pan); };
    d.cv.onpointerup = d.cv.onpointercancel = () => { d.cv.onpointermove = d.cv.onpointerup = d.cv.onpointercancel = null; void bake(); };
  };
  const close = () => {
    turn++;
    el.hidden = true;
    removeEventListener('keydown', key, true);
    for (const p of photos.values()) void p.then(q => { if (q) URL.revokeObjectURL((q.img as HTMLImageElement).src); });
    from?.focus();
  };
  // keys stay in the sheet: a page or the reward scene may lie under it
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') { e.stopPropagation(); return; }
    const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled)')], i = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  };
  el.onclick = async e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.classList.contains('x')) { close(); return; }
    say('');
    if (b.dataset.n) { at = Number(b.dataset.n); pan = 0.5; void draw(); return; }
    if (b.dataset.s) { size = b.dataset.s as CardSize; void draw(); return; }
    if (b.dataset.t) { if (b.dataset.t === 'photo') photoOn = !photoOn; else noteOn = !noteOn; const t = b.dataset.t; void draw(); el.querySelector<HTMLElement>(`[data-t="${t}"]`)?.focus(); return; }
    const it = items[at];
    if (b.dataset.a === 'caption') say(await copy(it.caption) ? 'Caption copied.' : 'Could not copy the caption.');
    if (b.dataset.a === 'link') say(await copy(items[at].link ?? link!) ? 'Link copied.' : 'Could not copy the link.');
    if (!blob) return;
    if (b.dataset.a === 'save') {
      const a = document.createElement('a'), url = URL.createObjectURL(blob);
      a.href = url; a.download = it.file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    if (b.dataset.a === 'send') {
      try { await navigator.share({ files: [new File([blob], it.file, { type: 'image/png' })], text: it.caption }); }
      catch (x) { if ((x as Error).name !== 'AbortError') say('Sharing did not open. Save the picture instead.'); }
    }
  };
  addEventListener('keydown', key, true);
  el.hidden = false;
  el.querySelector<HTMLButtonElement>('.x')!.focus();
  void draw();
}
