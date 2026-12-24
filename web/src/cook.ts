// "Cooked it": search a dish, pick its sprite the first time anyone cooks it, add a date and a note,
// save. A dish that is not listed goes through the AI check and becomes a proposal for the queue.
// The server does every check and all scoring; this panel only shows what it answers. After a save
// the page reloads (the map modules read the save at load) and the reward shows once.
// Spec: docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md
import { D, esc } from './core';
import { countsFor, landName, nextPay } from './course';
import { loadDex } from './dex';
import { buildIndex, search, type SearchIndex } from './game/search';
import { levelFor } from './game/tables';
import {
  ApiError, checkDish, dishRow, drawSprites, logCook, player, playerDishes, setCookPhoto, submitDish, today,
  type BriefDish, type CookBody, type DishDraft, type SavedProgress, type SpriteSet, type Verdict,
} from './player';
import { checkFailure, submitFailure } from './cookErrors';
import { iCamera } from './kit';
import { lockOf, open } from './opens';
import { CANT_OPEN, choosePhoto, shrinkPhoto } from './photo';
import { asEl, imgHtml, up } from './pix';
import { closeX } from './art';
import { plateCanvas, spriteCanvas, stepsCanvas } from './spriteCanvas';
import { dishPicHtml, fillDishPics, spriteOf } from './dishpics';
import { flagIcon, fillFlags } from './menu';
import { onFlagLoad } from './flags';
import type { SpriteData } from './sprite/types';
import { arrivalOf, sendArrival } from './arrive';
import { SIZES, celebrate, type Reward } from './celebrate';
import { closeCover } from './cover';
import { mailed, saved } from './social';
import { burst, dust, mid } from './fx';
import { partyOf } from './game/party';
import { leafing, painting, simmer } from './icons';
import { play, pop, stagger } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Cuisine { id: string; name: string; native: string }
const CZ = new Map((D.cuisines as Cuisine[]).map(c => [c.id, c]));
const czName = (id: string) => CZ.get(id)?.name ?? id;
const NOTE_MAX = 500, NAME_MAX = 80, DESC_MAX = 200;

/** A dish the panel can log: from the signature lists or added by players. */
interface Pick { id: string; name: string; native: string | null; cuisine: string; status: string; sprite?: SpriteData | null }
/** What will be saved, built up screen by screen. */
interface Target {
  dish: Pick;
  clientId: string;
  /** A join check (pending dish of someone else's) or a new-dish check. */
  checkId?: string;
  draft?: DishDraft;
  pick?: { draftId: string; option: number; steps: SpriteSet['options'][number] };
  plate?: true;
  /** Shrunk and ready to send; saved right after the cook. */
  photo?: { jpeg: Blob; url: string };
  /** Keep it off the Post page. */
  hush?: boolean;
}
type Screen =
  | { k: 'search' }
  | { k: 'new' }
  | { k: 'wait'; text: string; show?: 'check' | 'draw' }
  | { k: 'verdict'; v: Verdict; name: string }
  | { k: 'draw'; t: Target }
  | { k: 'pick'; t: Target; set: SpriteSet }
  | { k: 'details'; t: Target; err?: string }
  | { k: 'taken'; t: Target; winner: SpriteData }
  | { k: 'error'; text: string; back: Screen };

let toast: (m: string) => void = () => {};
let screen: Screen = { k: 'search' };
let query = '', newName = '', newDesc = '';
let index: SearchIndex | null = null;
const byId = new Map<string, Pick>();

export function initCook(t: (m: string) => void): void {
  toast = t;
  const el = $('#cook');
  el.addEventListener('click', onClick);
  onFlagLoad(() => fillFlags(el));
  el.addEventListener('input', onInput);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.target as HTMLElement).id === 'cq') {
      const first = el.querySelector<HTMLElement>('.hit[data-id]');
      first?.click();
    }
  });
}

async function loadIndex(): Promise<void> {
  if (index) return;
  const [dex, extra] = await Promise.all([loadDex(), playerDishes().catch(() => [])]);
  for (const [cid, c] of Object.entries(dex.cuisines))
    for (const [id, name, native, roman] of c.dishes) if (!byId.has(id)) byId.set(id, { id, name, native: native || roman || null, cuisine: cid, status: 'live' });
  const live = extra.filter(d => d.status === 'live' || d.status === 'pending');
  for (const d of live) byId.set(d.id, { id: d.id, name: d.name, native: d.native, cuisine: d.cuisine, status: d.status, sprite: d.sprite });
  index = buildIndex(dex as never, live.map(d => ({ id: d.id, name: d.name, native: d.native, roman: d.roman, aliases: d.aliases })));
}

const newTarget = (dish: Pick, extra: Partial<Target> = {}): Target => ({ dish, clientId: crypto.randomUUID(), ...extra });

/** Opens the panel at the search, or straight at the details of one dish ("Cooked it again"). */
export async function openCook(dishId?: string): Promise<void> {
  if (!player().signedIn) { toast('Sign in to log cooks.'); return; }
  screen = { k: 'wait', text: 'Opening your kitchen...' };
  render();
  $('#cook').hidden = false;
  await Promise.all([loadIndex(), dishId ? null : mailed]);
  if (dishId) {
    const mine = player().dishes.find(d => d.id === dishId);
    const dish = byId.get(dishId) ?? (mine && { id: mine.id, name: mine.name, native: mine.native, cuisine: mine.cuisine, status: 'live', sprite: mine.sprite });
    if (dish) { void choose(dish); return; }
  }
  query = '';
  screen = { k: 'search' };
  render();
  $('#cook').querySelector<HTMLInputElement>('#cq')?.focus();
}

/* ---------- rendering ---------- */
const sprImg = (cv: HTMLCanvasElement, cls = 'spr') => imgHtml(cv, cls);
const pickSprite = (p: Pick): HTMLCanvasElement => {
  const mine = player().dishes.find(d => d.id === p.id);
  if (mine) return spriteCanvas(mine.id, mine.sprite);
  return spriteCanvas(p.id, p.sprite ?? spriteOf(p.id));
};
const cooked = (id: string) => player().state.dishes[id]?.cooks ?? 0;

/** "2 of 5 sprite sets left today", or nothing when unlimited. */
export function leftLine(left: number | null, of: number, what: string): string {
  return left === null ? '' : `${left} of ${of} ${what} left today.`;
}
const setsLine = () => leftLine(player().ai.sprites, 5, 'sprite sets');
const checksLine = () => leftLine(player().ai.checks, 3, 'checks');

function head(title: string, back = false): string {
  return `<div class="bh">${back ? '<button class="mb sm" data-a="back">Back</button>' : ''}<h2>${esc(title)}</h2>`
    + `<button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`;
}

function hitRow(p: Pick, from: string | null = null): string {
  const course = countsFor(p, today()), n = cooked(p.id);
  return `<button class="hit" data-id="${esc(p.id)}">${dishPicHtml(p.id, p.sprite)}`
    + `<span class="nm"><b>${esc(p.name)}</b>${p.native && p.native !== p.name ? `<small>${esc(p.native)}</small>` : ''}`
    + (p.status === 'pending' ? '<small class="pend">Waiting for approval</small>' : n ? `<small>Cooked ${n}x</small>` : '') + (from ? `<small>From ${esc(from)}</small>` : '') + (course ? `<small class="onc">Course: ${nextPay(course)}</small>` : '') + '</span>'
    + `<span class="cz">${flagIcon(p.cuisine)}<span>${esc(czName(p.cuisine))}</span></span>`
    + '</button>';
}

/** Dishes saved from other chefs' postcards, newest first. */
const savedPicks = (): { p: Pick; from: string | null }[] => saved().slice(0, 5).map(x => ({ from: x.from, p: byId.get(x.id) ?? { id: x.id, name: x.name, native: x.native, cuisine: x.land, status: 'live' } }));
function searchHtml(): string {
  const kept = query.trim() ? [] : savedPicks();
  let list: Pick[];
  if (query.trim() && index) list = search(index, query, 6).map(h => byId.get(h.id)).filter((x): x is Pick => !!x);
  else {
    // nothing typed yet: the dishes cooked most, for a quick "again"
    list = [...player().dishes].sort((a, b) => b.count - a.count).slice(0, 5)
      .map(d => byId.get(d.id) ?? { id: d.id, name: d.name, native: d.native, cuisine: d.cuisine, status: 'live', sprite: d.sprite });
  }
  return head('What did you cook?')
    + `<div class="cb"><input id="cq" class="tx" type="search" autocomplete="off" spellcheck="false" maxlength="${NAME_MAX}" placeholder="Any dish, any language" value="${esc(query)}">`
    + `<div class="hits">${kept.length ? `<h4>Saved</h4>${kept.map(x => hitRow(x.p, x.from)).join('')}` : ''}${!query.trim() && list.length ? '<h4>Cooked often</h4>' : ''}${list.map(p => hitRow(p)).join('')}`
    + (query.trim() ? `<button class="hit new" data-a="new"><span class="plus">+</span><span class="nm"><b>It's not on the list</b><small>Propose it for the atlas</small></span></button>` : '')
    + '</div></div>';
}

function newHtml(err = ''): string {
  return head('A new dish', true)
    + `<div class="cb"><p class="ink">Tell us what you made. A check makes sure it is a real dish that is not listed yet, and finds its cuisine.</p>`
    + `<label class="fl1" for="nn">Name</label><input id="nn" class="tx" maxlength="${NAME_MAX}" value="${esc(newName)}" placeholder="Kimchi jeon">`
    + `<label class="fl1" for="nd">What is it? <span class="soft">(optional)</span></label><input id="nd" class="tx" maxlength="${DESC_MAX}" value="${esc(newDesc)}" placeholder="Pancake with kimchi in the batter">`
    + `<div class="ff">${err ? `<p class="ferr">${esc(err)}</p>` : `<span class="soft grow">${esc(checksLine())}</span>`}<button class="mb main" data-a="check">Check it</button></div></div>`;
}

function briefCard(d: BriefDish): string {
  return `<div class="dc">${sprImg(up(d.sprite ? spriteCanvas(d.id, d.sprite) : plateCanvas()), 'spr up')}<div><b>${esc(d.name)}</b>`
    + `${d.native ? `<small>${esc(d.native)}</small>` : ''}<span class="cz">${flagIcon(d.cuisines[0])}<span>${esc(czName(d.cuisines[0]))}</span></span></div></div>`;
}

function verdictHtml(v: Verdict, name: string): string {
  if (v.verdict === 'listed') return head('Already on the list', true)
    + `<div class="cb"><p class="ink">"${esc(name)}" is this dish:</p>${briefCard(v.dish)}<div class="ff"><span class="grow"></span><button class="mb main" data-a="listed">Log this dish</button></div></div>`;
  if (v.verdict === 'join') return head('Already proposed', true)
    + `<div class="cb"><p class="ink">Another chef proposed this dish. It is waiting for approval; your cook is saved now and counts once it is approved.</p>${briefCard(v.dish)}`
    + `<div class="ff"><span class="grow"></span><button class="mb main" data-a="join">Log a cook of it</button></div></div>`;
  if (v.verdict === 'stop') return head('Can\'t add this dish', true)
    + `<div class="cb"><p class="ink">${esc(v.reason)}</p><div class="ff"><span class="grow"></span><button class="mb" data-a="back">Back to search</button></div></div>`;
  const d = v.draft;
  return head('Add this dish?', true)
    + `<div class="cb"><div class="dc">${sprImg(up(plateCanvas()), 'spr up dim')}<div><b>${esc(d.name)}</b>${d.native ? `<small>${esc(d.native)}${d.roman ? `, ${esc(d.roman)}` : ''}</small>` : ''}`
    + `<span class="cz">${flagIcon(d.cuisine)}<span>${esc(czName(d.cuisine))}</span></span></div></div>`
    + `<p class="ink">${esc(v.reason)}</p>`
    + (d.ingredients.length ? `<p class="soft">Flavor ingredients: ${d.ingredients.map(i => esc(i.replace(/_/g, ' '))).join(', ')}</p>` : '')
    + (d.also?.length ? `<p class="soft">Also in it: ${esc(d.also.join(', '))}</p>` : '')
    + (d.lineage?.length ? `<p class="soft">Lineage: ${d.lineage.map(c => esc(czName(c))).join(', ')}. ${esc(d.lineageNote ?? '')}</p>` : '')
    + (v.close.length ? `<p class="soft">Close to: ${v.close.map(c => esc(c.name)).join(', ')}</p>` : '')
    + `<p class="soft">It waits for approval before it earns anything.</p>`
    + `<div class="ff"><span class="soft grow">${esc(setsLine())}</span>${player().ai.sprites === 0 ? '' : '<button class="mb main" data-a="confirm">Draw its sprite</button>'}</div></div>`;
}

function drawHtml(t: Target): string {
  return head('A new sprite', true)
    + `<div class="cb"><div class="dc">${sprImg(up(plateCanvas()), 'spr up dim')}<div><b>${esc(t.dish.name)}</b>`
    + `${t.dish.native && t.dish.native !== t.dish.name ? `<small>${esc(t.dish.native)}</small>` : ''}`
    + `<span class="cz">${flagIcon(t.dish.cuisine)}<span>${esc(czName(t.dish.cuisine))}</span></span></div></div>`
    + `<p class="ink">No one has cooked this dish yet, so it has no sprite. Draw three to pick from; your pick becomes its sprite for every chef.</p>`
    + `<div class="ff"><span class="soft grow">${esc(setsLine())}</span><button class="mb main" data-a="draw">Draw sprites</button></div></div>`;
}

function pickHtml(t: Target, set: SpriteSet): string {
  return head('Pick a sprite', true)
    + `<div class="cb"><b class="dn">${esc(t.dish.name)}</b><p class="ink">You are the first to cook this dish here. Your pick becomes its sprite for every chef.</p>`
    + `<div class="opts">${set.options.map((s, i) => `<button class="opt" data-o="${i}" aria-label="Option ${i + 1}">${sprImg(up(stepsCanvas(s, t.dish.id)), 'spr up2')}</button>`).join('')}</div></div>`;
}

function dayOptions(): string {
  const out: string[] = [];
  // an undated cook from before the log: no daily slot, so it is outside the five a day
  for (let k = 0; k < 7; k++) {
    const d = new Date(Date.now() - k * 864e5);
    const label = k === 0 ? 'Today' : k === 1 ? 'Yesterday' : d.toLocaleString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    out.push(`<option value="${k}">${esc(label)}</option>`);
  }
  out.push('<option value="import">Before I used the atlas (no date)</option>');
  return out.join('');
}

function photoField(t: Target, busy = false, err = ''): string {
  if (!open('photos')) return `<div class="phf"><button class="mb sm" disabled>${imgHtml(iCamera(), 'px')}Add a photo</button>${lockOf('photos')}</div>`;
  if (busy) return '<div class="phf"><span class="soft">Getting the photo ready...</span></div>';
  if (!t.photo) return `<div class="phf"><button class="mb sm" data-a="photo">${imgHtml(iCamera(), 'px')}Add a photo</button>${err ? `<p class="ferr">${esc(err)}</p>` : ''}</div>`;
  return `<div class="phf"><img class="pht" src="${esc(t.photo.url)}" alt="Your photo"><button class="mb sm" data-a="photo">Change</button><button class="mb sm" data-a="nophoto">Remove</button>${err ? `<p class="ferr">${esc(err)}</p>` : ''}</div>`;
}

/** What the cook would add to the course being sailed, for the day chosen in the form. */
function courseLine(t: Target, when = '0'): string {
  const c = t.draft || when === 'import' ? null : countsFor(t.dish, atFor(Number(when)).slice(0, 10));
  return c ? `On your ${esc(landName(c.land))} course: ${nextPay(c)}` : '';
}
const mapOpen = () => Boolean(player().profile?.visibility);
/** Whether this cook makes a postcard for followers: only one of today, once they chose who sees them. */
const seen = (t: Target, when = '0') => mapOpen() && when === '0' && !t.hush;
const whoSees = (t: Target, when = '0') => `(optional, ${seen(t, when) ? 'followers see it' : 'only you see it'})`;
const hushBox = (t: Target) => `<button type="button" class="chk" role="checkbox" data-a="hush" aria-checked="${!!t.hush}"><i></i>Keep private</button>`;
/** The words that say who sees the cook, after the day or the box changed. */
function drawWho(t: Target): void {
  const el = $('#cook'), when = el.querySelector<HTMLSelectElement>('#cd')!.value, box = el.querySelector<HTMLElement>('[data-a="hush"]');
  el.querySelectorAll('[data-who]').forEach(x => { x.textContent = whoSees(t, when); });
  if (box) { box.hidden = when !== '0'; box.setAttribute('aria-checked', String(!!t.hush)); }
}
function detailsHtml(t: Target, err = ''): string {
  const cv = spriteFor(t);
  const status = t.draft ? 'New dish, waits for approval' : t.dish.status === 'pending' ? 'Waiting for approval' : t.plate ? 'Sprite coming soon' : '';
  return head('Cooked it', !!(t.draft || t.pick))
    + `<div class="cb"><div class="dc">${sprImg(up(cv), 'spr up')}<div><b>${esc(t.draft?.name ?? t.dish.name)}</b>`
    + `${t.dish.native && t.dish.native !== t.dish.name ? `<small>${esc(t.dish.native)}</small>` : ''}`
    + `<span class="cz">${flagIcon(t.dish.cuisine)}<span>${esc(czName(t.dish.cuisine))}</span></span>${status ? `<span class="pend">${esc(status)}</span>` : ''}</div></div>`
    + `<label class="fl1" for="cd">When</label><select id="cd" class="tx">${dayOptions()}</select><p class="onc" data-course>${courseLine(t)}</p>`
    + `<label class="fl1" for="cn">Note <span class="soft" data-who>${whoSees(t)}</span></label><textarea id="cn" class="tx" rows="2" maxlength="${NOTE_MAX}" placeholder="Less sugar next time"></textarea>`
    + `<span class="fl1">Photo <span class="soft" data-who>${whoSees(t)}</span></span>${photoField(t)}</div>`
    + `<div class="ff foot">${mapOpen() ? hushBox(t) : ''}${err ? `<p class="ferr">${esc(err)}</p>` : '<span class="grow"></span>'}<button class="mb main" data-a="save">Save</button></div>`;
}

function takenHtml(t: Target, winner: SpriteData): string {
  return head('Another chef picked first', false)
    + `<div class="cb"><p class="ink">While you were choosing, another chef cooked ${esc(t.dish.name)} and picked its sprite. Your cook was not saved yet.</p>`
    + `<div class="dc">${sprImg(up(spriteCanvas(t.dish.id, winner)), 'spr up')}<div><b>${esc(t.dish.name)}</b></div></div>`
    + `<div class="ff"><span class="grow"></span><button class="mb main" data-a="mine">Log my cook</button></div></div>`;
}

function render(): void {
  const el = $('#cook'), s = screen;
  el.innerHTML = s.k === 'search' ? searchHtml() : s.k === 'new' ? newHtml() : s.k === 'verdict' ? verdictHtml(s.v, s.name)
    : s.k === 'draw' ? drawHtml(s.t) : s.k === 'pick' ? pickHtml(s.t, s.set) : s.k === 'details' ? detailsHtml(s.t, s.err) : s.k === 'taken' ? takenHtml(s.t, s.winner)
    : s.k === 'error' ? head('Something went wrong', false) + `<div class="cb"><p class="ink">${esc(s.text)}</p><div class="ff"><span class="grow"></span><button class="mb" data-a="retry">Back</button></div></div>`
    : head('Cooked it') + `<div class="cb"><div class="wv"></div><p class="ink wait">${esc(s.text)}</p></div>`;
  fillFlags(el);
  void fillDishPics(el);
  if (s.k === 'wait') el.querySelector('.wv')!.append(...(s.show === 'draw' ? [0, 1, 2].map(k => { const t = document.createElement('span'); t.className = 'opt'; t.append(painting(k)); return t; }) : [s.show === 'check' ? leafing() : simmer()]));
  enter(el, s.k);
}

/** Each screen settles in: its rows arrive in order, and new sprites are uncovered one by one. */
function enter(el: HTMLElement, k: Screen['k']): void {
  if (k === 'pick') {
    el.querySelectorAll('.opt').forEach((o, i) => {
      const img = o.querySelector('img')!;
      void play(o, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 160, { delay: 120 + i * 220 });
      void pop(img, 240 + i * 220).then(() => { if (o.isConnected) { const p = mid(o); burst(p.x, p.y, { n: 10, speed: 220, life: 0.5, from: 60 }); } });
    });
    return;
  }
  stagger(el.querySelectorAll(k === 'search' ? '.hits > *' : '.cb > *'), 30);
  const pic = el.querySelector('.dc img');
  if (pic && k !== 'search') void pop(pic, 60);
}

/* ---------- actions ---------- */
function go(s: Screen): void { screen = s; render(); }

/** A dish picked from the search (or the card): fetch whether it has a sprite, draw one if not. */
async function choose(p: Pick, extra: Partial<Target> = {}): Promise<void> {
  const t = newTarget(p, extra);
  if (cooked(p.id) > 0 || (p.sprite ?? null) !== null) { go({ k: 'details', t }); return; }
  go({ k: 'wait', text: 'Getting the dish...' });
  const row = await dishRow(p.id).catch(() => null);
  if (row?.sprite) { t.dish = { ...p, sprite: row.sprite }; go({ k: 'details', t }); return; }
  // no sprite sets left: the server takes the cook with a plain plate
  if (player().ai.sprites === 0) { go({ k: 'details', t: { ...t, plate: true } }); return; }
  go({ k: 'draw', t });
}

async function draw(t: Target, body: { dish: string } | { checkId: string }): Promise<void> {
  go({ k: 'wait', text: 'Drawing three sprites to pick from. This takes about a minute...', show: 'draw' });
  try {
    const set = await drawSprites(body);
    if (set.setsLeft !== undefined) player().ai.sprites = set.setsLeft;
    go({ k: 'pick', t, set });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0;
    if (status === 429) player().ai.sprites = 0;
    if ('dish' in body && (status === 503 || status === 429)) { go({ k: 'details', t: { ...t, plate: true } }); return; }
    if ('dish' in body && status === 409) {
      const row = await dishRow(t.dish.id).catch(() => null);
      go({ k: 'details', t: { ...t, dish: { ...t.dish, sprite: row?.sprite ?? null } } });
      return;
    }
    const text = status === 429 ? 'You have drawn five sprite sets today. Try again tomorrow.'
      : status === 503 || status === 404 ? 'New dishes are closed for now. Try again later.' : 'Could not draw sprites. Try again.';
    go({ k: 'error', text, back: { k: 'search' } });
  }
}

/** The local time to save: now for today, the same clock time on an earlier day. */
function atFor(daysBack: number): string {
  const d = new Date(Date.now() - daysBack * 864e5), off = -d.getTimezoneOffset();
  const p = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const local = new Date(d.getTime() + off * 6e4).toISOString().slice(0, 19);
  return `${local}${off >= 0 ? '+' : '-'}${p(Math.trunc(off / 60))}:${p(off % 60)}`;
}

/** Changes the photo field alone, so a note being written stays. */
function drawPhoto(t: Target, busy = false, err = ''): void {
  const el = $('#cook');
  el.querySelector('.phf')!.outerHTML = photoField(t, busy, err);
  el.querySelector<HTMLButtonElement>('[data-a="save"]')!.disabled = busy;
}
async function addPhoto(t: Target): Promise<void> {
  const here = () => screen.k === 'details' && screen.t === t;
  const file = await choosePhoto();
  if (!file || !here()) return;
  drawPhoto(t, true);
  const jpeg = await shrinkPhoto(file).catch(() => null);
  if (jpeg) dropPhoto(t);
  if (jpeg) t.photo = { jpeg, url: URL.createObjectURL(jpeg) };
  if (!here()) return;
  drawPhoto(t, false, jpeg ? '' : CANT_OPEN);
  const img = $('#cook').querySelector('.pht');
  if (img && jpeg) void pop(img);
}
function dropPhoto(t: Target): void {
  if (t.photo) URL.revokeObjectURL(t.photo.url);
  t.photo = undefined;
}
/** Sends the photo of a cook that was just saved. The cook stands without it, so a failure is only told. */
async function sendPhoto(t: Target, cook: string): Promise<void> {
  if (!t.photo) return;
  go({ k: 'wait', text: 'Saving your photo...' });
  try { await setCookPhoto(cook, t.photo.jpeg); } catch (e) {
    console.warn('photo not saved', e);
    sessionStorage.setItem('fa.nophoto', '1');
  }
}
/** True once, on the load after a cook whose photo did not save. */
export function takePhotoFailure(): boolean {
  const failed = sessionStorage.getItem('fa.nophoto') !== null;
  sessionStorage.removeItem('fa.nophoto');
  return failed;
}

async function save(t: Target): Promise<void> {
  const el = $('#cook');
  const when = el.querySelector<HTMLSelectElement>('#cd')?.value ?? '0';
  const time = when === 'import' ? { imported: true as const, at: undefined } : { at: atFor(Number(when)) };
  const note = el.querySelector<HTMLTextAreaElement>('#cn')?.value.trim() || undefined;
  const hush = t.hush ? { private: true as const } : {};
  go({ k: 'wait', text: 'Saving...' });
  try {
    if (t.draft && t.checkId && t.pick) {
      const r = await submitDish({ checkId: t.checkId, pick: { draftId: t.pick.draftId, option: t.pick.option }, ...time, note, ...hush, clientId: t.clientId });
      await sendPhoto(t, r.cook.id);
      void done(t, r.dish.id, r.dish.name, true, was(r.before), r.progress, note, time.at);
      return;
    }
    const body: CookBody = { dish: t.dish.id, ...time, note, ...hush, clientId: t.clientId };
    if (t.pick) body.pick = { draftId: t.pick.draftId, option: t.pick.option };
    if (t.plate) body.plate = true;
    if (t.checkId) body.checkId = t.checkId;
    const r = await logCook(body);
    await sendPhoto(t, r.cook.id);
    void done(t, t.dish.id, t.dish.name, t.dish.status === 'pending', was(r.before), r.progress, note, time.at);
  } catch (e) {
    const b = (e instanceof ApiError ? e.body : {}) as { error?: string; sprite?: SpriteData };
    if (e instanceof ApiError && b.error === 'picked_first' && b.sprite) { go({ k: 'taken', t: { ...t, pick: undefined }, winner: b.sprite }); return; }
    if (e instanceof ApiError && b.error === 'needs_sprite') { go({ k: 'draw', t }); return; }   // drawing always asks first
    const f = submitFailure(e instanceof ApiError ? e.status : 0, e instanceof ApiError ? e.body : {});
    if ('verdict' in f) { go({ k: 'verdict', v: f.verdict, name: t.draft?.name ?? t.dish.name }); return; }
    go({ k: 'details', t, err: f.message });
  }
}

/** A retried save comes back without the old progress; what this page loaded with is the same thing. */
const was = (b: SavedProgress | null | undefined): SavedProgress | null => b === undefined ? player().state : b;

/** Saved: play the reward, then close the iris and reload with the new save; the map picks the
 *  scene up from there (arrive.ts). If the page goes away in the middle, the next load shows the
 *  reward as a plain note instead. */
async function done(t: Target, id: string, name: string, pending: boolean, before: SavedProgress | null, after: SavedProgress, note?: string, at?: string): Promise<void> {
  const r: Reward = { id, name, pending, before, after }, p = partyOf(id, before, after, SIZES, t.draft?.cuisine ?? t.dish.cuisine);
  sessionStorage.setItem('fa.reward', JSON.stringify(r));
  $('#cook').hidden = true;
  const sprite = spriteFor(t), land = t.draft?.cuisine ?? t.dish.cuisine, jpeg = t.photo?.jpeg;
  const share = async () => {
    const flavors = t.draft?.ingredients ?? player().dishes.find(d => d.id === id)?.flavors ?? [];
    await (await import('./sharesheet')).shareReward({ id, name, native: t.draft?.native ?? t.dish.native, land, sprite, flavors, note: note ?? null, date: at ? new Date(at) : null, photo: jpeg && (async () => jpeg) }, p, after);
  };
  await celebrate(r, p, sprite, share).catch(e => console.error(e));
  sessionStorage.removeItem('fa.reward');
  sendArrival({ ...arrivalOf(id, p), ...(pending ? { newCuisine: null } : {}) });
  const { V } = (await import('./view')) as unknown as { V: { cx: number; cy: number; S: number } };
  sessionStorage.setItem('fa.view', JSON.stringify({ cx: V.cx, cy: V.cy, S: V.S }));
  await closeCover();
  location.reload();
}
const spriteFor = (t: Target): HTMLCanvasElement => t.pick ? stepsCanvas(t.pick.steps, t.dish.id) : t.draft ? plateCanvas() : pickSprite(t.dish);

async function runCheck(): Promise<void> {
  const name = newName.trim();
  if (name.length < 2) { $('#cook').innerHTML = newHtml('Give the dish a name.'); return; }
  go({ k: 'wait', text: 'Checking the dish...', show: 'check' });
  try {
    const v = await checkDish(name, newDesc.trim() || undefined);
    if (v.checksLeft !== undefined) player().ai.checks = v.checksLeft;
    if (v.setsLeft !== undefined) player().ai.sprites = v.setsLeft;
    go({ k: 'verdict', v, name });
  } catch (e) {
    const msg = checkFailure(e instanceof ApiError ? e.status : 0, e instanceof ApiError ? e.body : {});
    screen = { k: 'new' };
    $('#cook').innerHTML = newHtml(msg);
  }
}

function onInput(e: Event): void {
  const t = e.target as HTMLInputElement;
  if (t.id === 'cq') {
    query = t.value;
    const hits = $('#cook').querySelector('.hits');
    const tmp = document.createElement('div');
    tmp.innerHTML = searchHtml();
    const fresh = tmp.querySelector('.hits');
    if (hits && fresh) { hits.replaceWith(fresh); fillFlags($('#cook')); void fillDishPics($('#cook')); }
  } else if (t.id === 'nn') newName = t.value;
  else if (t.id === 'nd') newDesc = t.value;
  else if (t.id === 'cd' && screen.k === 'details') { $('#cook').querySelector('[data-course]')!.innerHTML = courseLine(screen.t, t.value); drawWho(screen.t); }
}

/** The picked sprite jumps up while the other two sink away. */
async function takeOption(opt: HTMLElement): Promise<void> {
  const all = [...$('#cook').querySelectorAll<HTMLElement>('.opt')];
  all.forEach(o => { o.style.pointerEvents = 'none'; if (o !== opt) void play(o, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(20px)', opacity: 0 }], 200, { fill: 'both' }); });
  const p = mid(opt);
  burst(p.x, p.y, { n: 14, speed: 280, life: 0.55, from: 60 });
  await play(opt.querySelector('img')!, [{ transform: 'none' }, { transform: 'scale(1.12,.88)', offset: 0.2 }, { transform: 'translateY(-24px) scale(.95,1.08)', offset: 0.55 }, { transform: 'scale(1.08,.92)', offset: 0.85 }, { transform: 'none' }], 420, { easing: 'ease-out' });
}

function onClick(e: Event): void {
  const el = e.target as HTMLElement, s = screen;
  if (el.closest('.x')) { $('#cook').hidden = true; return; }
  const hit = el.closest<HTMLElement>('.hit[data-id]');
  if (hit) { const p = byId.get(hit.dataset.id!); if (p) void choose(p); return; }
  const opt = el.closest<HTMLElement>('.opt[data-o]');
  if (opt && s.k === 'pick') {
    const option = Number(opt.dataset.o), next: Screen = { k: 'details', t: { ...s.t, pick: { draftId: s.set.draftId, option, steps: s.set.options[option] } } };
    void takeOption(opt).then(() => { if (screen === s) go(next); });
    return;
  }
  const a = el.closest<HTMLElement>('[data-a]')?.dataset.a;
  if (!a) return;
  if (a === 'back') { go(s.k === 'details' && s.t.pick ? { k: 'search' } : s.k === 'verdict' && s.v.verdict !== 'stop' ? { k: 'new' } : { k: 'search' }); return; }
  if (a === 'retry' && s.k === 'error') { go(s.back); return; }
  if (a === 'new') { newName = query.trim(); newDesc = ''; go({ k: 'new' }); return; }
  if (a === 'check') { void runCheck(); return; }
  if (s.k === 'verdict') {
    const v = s.v;
    if (a === 'listed' && v.verdict === 'listed') void choose({ id: v.dish.id, name: v.dish.name, native: v.dish.native, cuisine: v.dish.cuisines[0], status: 'live', sprite: v.dish.sprite });
    if (a === 'join' && v.verdict === 'join') void choose({ id: v.dish.id, name: v.dish.name, native: v.dish.native, cuisine: v.dish.cuisines[0], status: 'pending', sprite: v.dish.sprite }, { checkId: v.checkId });
    if (a === 'confirm' && v.verdict === 'new') {
      const d = v.draft, t = newTarget({ id: `new:${d.name}`, name: d.name, native: d.native, cuisine: d.cuisine, status: 'pending', sprite: null }, { checkId: v.checkId, draft: d });
      void draw(t, { checkId: v.checkId });
    }
    return;
  }
  if (a === 'photo' && s.k === 'details') { void addPhoto(s.t); return; }
  if (a === 'nophoto' && s.k === 'details') { dropPhoto(s.t); drawPhoto(s.t); return; }
  if (a === 'hush' && s.k === 'details') { s.t.hush = !s.t.hush; drawWho(s.t); return; }
  if (a === 'save' && s.k === 'details') { void save(s.t); return; }
  if (a === 'draw' && s.k === 'draw') { void draw(s.t, { dish: s.t.dish.id }); return; }
  if (a === 'mine' && s.k === 'taken') { go({ k: 'details', t: { ...s.t, dish: { ...s.t.dish, sprite: s.winner } } }); }
}

/* ---------- after the reload: what the cook earned ---------- */

/** Lines for the reward note; empty when nothing changed. */
export function rewardLines(r: Reward, ingName: (id: string) => string): string[] {
  const b = r.before, a = r.after, out: string[] = [];
  const xp = a.xp - (b?.xp ?? 0);
  if (xp > 0) out.push(`+${xp.toLocaleString('en-US')} XP`);
  const l0 = levelFor(b?.xp ?? 0), l1 = levelFor(a.xp);
  if (l1.level > l0.level) out.push(`Level ${l1.level}${l1.rank !== l0.rank ? `, ${l1.rank}` : ''}`);
  for (const [cid, c] of Object.entries(a.cuisines)) {
    const was = b?.cuisines[cid]?.stars ?? 0;
    if (c.stars > was) out.push(`${czName(cid)} ${'★'.repeat(c.stars)}`);
  }
  if (a.dishes[r.id]?.staple && !b?.dishes[r.id]?.staple) out.push(`${r.name} is now a staple`);
  for (const [iid, g] of Object.entries(a.ingredients)) {
    const was = b?.ingredients[iid]?.level ?? 0;
    if (g.level > was) out.push(`${ingName(iid)} level ${g.level}`);
  }
  const coins = (a.gold ?? 0) - (b?.gold ?? 0);
  if (coins > 0) out.push(`+${coins.toLocaleString('en-US')} coins`);
  return out;
}

export function rewardNote(r: Reward, ingName: (id: string) => string): { title: string; lines: string[] } {
  const lines = rewardLines(r, ingName);
  if (r.pending) return { title: 'Saved', lines: ['It counts once the dish is approved.'] };
  if (lines.length) return { title: 'Cooked it', lines };
  const paid = (r.after.dishes[r.id]?.rewarded ?? 0) > (r.before?.dishes[r.id]?.rewarded ?? 0);
  return { title: 'Saved', lines: [paid ? 'Logged in your history.' : 'Five of five rewarded cooks today. This one is saved without a reward.'] };
}

/** Shows a small note in the middle of the screen until OK. */
export function showNote(title: string, lines: string[], sprite?: HTMLCanvasElement): void {
  const n = $('#note');
  n.innerHTML = `<div class="bh"><h2>${esc(title)}</h2></div><div class="cb">${sprite ? `<div class="nsp"></div>` : ''}`
    + `<ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul><div class="ff"><span class="grow"></span><button class="mb main" data-a="ok">OK</button></div></div>`;
  if (sprite) n.querySelector('.nsp')!.append(asEl(up(sprite), 'spr'));
  n.hidden = false;
  stagger(n.querySelectorAll('li'), 70);
  if (sprite) { const s = n.querySelector('.nsp')!; void pop(s, 80).then(() => { const p = mid(s); dust(p.x, p.y + 40, 6); }); }
  n.querySelector<HTMLButtonElement>('[data-a="ok"]')!.focus();
  n.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="ok"]')) n.hidden = true; };
}

/** The reward of the cook saved just before this load, shown once. */
export function takeReward(): Reward | null {
  const s = sessionStorage.getItem('fa.reward');
  sessionStorage.removeItem('fa.reward');
  try { return s ? (JSON.parse(s) as Reward) : null; } catch { return null; }
}
