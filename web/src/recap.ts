// The recap viewer: the pictures of a month or a year one after the other, over the whole page. It fetches the cooks,
// gets the photos and sprites ready, and draws each picture (recapart.ts) when it is looked at.
import { closeX } from './art';
import { esc } from './core';
import { loadDex } from './dex';
import { factsOf, fullNameOf, isOpen, isYear, type RecapCook, type RecapData } from './game/recap';
import { fileName } from './game/postcard';
import { levelFor } from './game/tables';
import { toast } from './hud';
import { simmer } from './icons';
import { play } from './motion';
import { imgHtml } from './pix';
import { currentState, player, today } from './player';
import { MONTH_PICTURES, YEAR_PICTURES, readyFor, type Picture } from './recapart';
import type { Scene, Shot } from './recappage';
import { RM } from './rm';
import { mail, recap, retell } from './social';
import { spriteCanvas } from './spriteCanvas';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
/** Photos are kept at this size at most: larger than they are ever shown. */
const SIDE = 1000;

/* ---------- which recaps there are ---------- */
const SEEN = 'fa.recap';
/** Months and years this player can look at, newest first. */
export const recaps = (): { period: string; cooks: number }[] => (mail().recaps ?? []).filter(r => isOpen(r.period, today()));
const lastOf = (period: string) => (isYear(period) ? `${period}-12-27` : `${period}-32`);
/** The newest recap while it has not been opened, unless it is from longer ago than last month. */
export function newRecap(): string | null {
  const top = recaps().sort((a, b) => lastOf(b.period).localeCompare(lastOf(a.period)))[0]?.period, d = new Date(`${today()}T12:00:00`);
  if (!top) return null;
  const last = new Date(d.getFullYear(), d.getMonth() - 1, 1), month = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}`;
  let seen = '';
  try { seen = localStorage.getItem(SEEN) ?? ''; } catch { /* no storage: it stays new */ }
  return lastOf(top) >= month && lastOf(top) > seen ? top : null;
}
function markOpened(period: string): void {
  try { if (lastOf(period) > (localStorage.getItem(SEEN) ?? '')) localStorage.setItem(SEEN, lastOf(period)); retell(); } catch { /* no storage */ }
}

/* ---------- getting ready ---------- */
async function shotOf(c: RecapCook): Promise<[string, Shot] | null> {
  if (!c.photo) return null;
  try {
    const r = await fetch(c.photo);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const bmp = await createImageBitmap(await r.blob()), k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'), q = cv.getContext('2d')!;
    cv.width = Math.round(bmp.width * k);
    cv.height = Math.round(bmp.height * k);
    q.imageSmoothingQuality = 'high';
    q.drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close();
    return [c.id, { img: cv, w: cv.width, h: cv.height, plate: c.plate }];
  } catch (e) { console.warn('photo not loaded', e); return null; }
}
/** The photos of the cooks most likely to be shown, a few at a time. */
async function shotsOf(cooks: RecapCook[]): Promise<Map<string, Shot>> {
  const all = cooks.filter(c => c.photo).slice(0, 40), out = new Map<string, Shot>();
  await Promise.all(Array.from({ length: 6 }, async () => { for (let c = all.shift(); c; c = all.shift()) { const s = await shotOf(c); if (s) out.set(...s); } }));
  return out;
}
function sceneOf(data: RecapData, shots: Map<string, Shot>): Scene {
  const p = player().profile, name = p?.chefName ?? 'Chef', made = new Map<string, HTMLCanvasElement>();
  const sprite = (id: string) => { let s = made.get(id); if (!s) made.set(id, s = spriteCanvas(id, storedSprite(id, data.dishes[id]?.sprite as SpriteData | null))); return s; };
  return { data, facts: factsOf(data)!, shots, sprite, by: p?.visibility === 'public' && p.username ? `@${p.username}` : name, chef: name, rank: levelFor(currentState().xp).rank };
}

/* ---------- the viewer ---------- */
let turn = 0;
export async function openRecap(period: string): Promise<void> {
  const el = $('#recap'), from = document.activeElement as HTMLElement | null, mine = ++turn;
  let pictures: Picture[] = isYear(period) ? YEAR_PICTURES : MONTH_PICTURES;
  let scene: Scene | null = null, at = 0;
  const made = new Map<string, HTMLCanvasElement>();
  el.innerHTML = `<div class="rch"><h2>${esc(fullNameOf(period))}</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="rcs" role="tablist" aria-label="Pictures"></div>`
    + '<div class="rcv"><div class="rcp"></div><button class="rcn prev" data-go="-1" aria-label="Previous picture"></button><button class="rcn next" data-go="1" aria-label="Next picture"></button></div>'
    + '<div class="rcf"></div>';
  const box = el.querySelector<HTMLElement>('.rcp')!, foot = el.querySelector<HTMLElement>('.rcf')!;
  const close = () => { turn++; el.hidden = true; removeEventListener('keydown', key, true); box.replaceChildren(); from?.isConnected && from.focus(); };
  const key = (e: KeyboardEvent) => {
    if (!$('#share').hidden) return;
    if (e.key === 'Tab') {
      const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter(b => b.offsetParent), i = all.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') return;
    e.stopPropagation();
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') go(at + 1, 1);
    if (e.key === 'ArrowLeft') go(at - 1, -1);
  };
  const drawn = (i: number): HTMLCanvasElement => { let cv = made.get(pictures[i].key); if (!cv) { cv = pictures[i].draw(scene!); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${pictures[i].name}, ${fullNameOf(period)}`); made.set(pictures[i].key, cv); } return cv; };
  const paint = (way: number) => {
    el.querySelectorAll<HTMLElement>('[data-n]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === at)); b.classList.toggle('on', i <= at); });
    el.querySelector<HTMLButtonElement>('.prev')!.disabled = at === 0;
    el.querySelector<HTMLButtonElement>('.next')!.disabled = at === pictures.length - 1;
    const share = foot.querySelector<HTMLButtonElement>('[data-a="share"]')!;
    try { box.replaceChildren(drawn(at)); share.disabled = false; } catch (e) { console.error(e); share.disabled = true; box.innerHTML = '<p class="rcm">This picture could not be made.</p>'; }
    if (way && !RM) void play(box, [{ translate: `${way * 48}px 0`, opacity: 0 }, { translate: `${way * -4}px 0`, opacity: 1, offset: 0.75 }, { translate: '0 0' }], 220);
    // the next one is drawn ahead, once this one is on the screen
    if (at + 1 < pictures.length) setTimeout(() => { if (mine === turn && !el.hidden) try { drawn(at + 1); } catch (e) { console.error(e); } }, 260);
  };
  const go = (to: number, way: number) => { if (!scene || to < 0 || to >= pictures.length || to === at) return; at = to; paint(way); };
  el.onclick = e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.classList.contains('x')) { close(); return; }
    if (b.dataset.a === 'again') { void start(); return; }
    if (!scene) return;
    if (b.dataset.n) { const n = Number(b.dataset.n); go(n, Math.sign(n - at)); return; }
    if (b.dataset.go) { go(at + Number(b.dataset.go), Number(b.dataset.go)); return; }
    if (b.dataset.a === 'share') void import('./sharesheet').then(m => m.shareRecap(period, fileName(`${fullNameOf(period)} ${pictures[at].name}`), drawn(at)));
  };
  // a swipe turns the picture as a press on its side does
  let down: number | null = null;
  const stage = el.querySelector<HTMLElement>('.rcv')!;
  stage.onpointerdown = e => { down = e.clientX; };
  stage.onpointerup = e => { const d = down === null ? 0 : e.clientX - down; down = null; if (Math.abs(d) > 48) { go(at + (d < 0 ? 1 : -1), d < 0 ? 1 : -1); const eat = (x: Event) => { x.stopPropagation(); x.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60); } };
  const start = async () => {
    const w = document.createElement('div');
    w.className = 'rcm';
    w.append(simmer());
    box.replaceChildren(w);
    foot.replaceChildren();
    try {
      const [data] = await Promise.all([recap(period), loadDex().catch(() => null)]);
      const all = factsOf(data)!;
      await readyFor(data, all, player().profile?.chefName ?? 'Chef');
      const shots = await shotsOf(all.picks);
      if (mine !== turn) return;
      scene = sceneOf(data, shots);
      markOpened(period);
      pictures = pictures.filter(q => !q.when || q.when(data));
      el.querySelector('.rcs')!.innerHTML = pictures.map((q, i) => `<button role="tab" data-n="${i}" aria-label="${q.name}"><i></i></button>`).join('');
      foot.innerHTML = '<button class="mb sm main" data-a="share">Share</button>';
      paint(0);
      foot.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
      const missing = all.picks.filter(c => c.photo).slice(0, 40).length - shots.size;
      if (missing > 0) toast(missing === 1 ? 'One photo did not load.' : `${missing} photos did not load.`);
    } catch (e) {
      console.warn('recap not loaded', e);
      if (mine === turn) box.innerHTML = '<div class="rcm"><p>The recap did not load.</p><button class="mb sm" data-a="again">Try again</button></div>';
    }
  };
  addEventListener('keydown', key, true);
  el.hidden = false;
  el.querySelector<HTMLElement>('.x')!.focus();
  await start();
}
