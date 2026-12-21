// The game HUD: level circle with a chosen icon, name, rank and XP, gold, the date, a small
// quest tracker, and the bottom dock. Every number shown here comes from the rules module.
import { D, ING, RM, esc } from './core';
import { st } from './state';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes, hubs as hubs_ } from './world';
import { boxOf, fly, viewFor } from './view';
import { currentState, isAdmin, markNoticesSeen, player } from './player';
import { initCook, openCook, rewardNote, showNote, takeReward } from './cook';
import { initQueue, openQueue } from './queue';
import { spriteCanvas } from './spriteCanvas';
import { initMenu, menuOpen, showMenu, startScreens } from './menu';
import { initProfile, openProfile } from './profile';
import { clearLabels } from './landmark';
import { installArt } from './art';
import { initBook, openBook } from './book';
import { initPantry, openPantry } from './pantry';
import { RED, asEl, canvas, disc, discShadow, outlinedText, put, ringOf } from './pix';
import { K, installKit, iBasket, iBook, iCoin, iJar, iClip, iLetter, iMap, iPot, iScroll, slotCanvas } from './kit';

// sprites.ts and world.ts are still untyped; give their exports the shapes used here.
const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const hubs = hubs_ as unknown[];
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const GS = currentState();
const LV = GS.level;

/* ---------- toast for things that come in later phases ---------- */
let toastTimer = 0;
export function toast(msg: string): void {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 2600);
}

/* ---------- profile: chosen icon in a circle, XP as a ring, level in a badge ---------- */
const cooked = dishes.filter((o: { n: number }) => o.n > 0);
let icon: string | null = null;
function chosenIcon(): string | null {
  if (icon && DSPR[icon]) return icon;
  const saved = player().profile?.avatarDish;
  if (saved && DSPR[saved]) return saved;
  const top = [...cooked].sort((a: { n: number }, b: { n: number }) => b.n - a.n)[0];
  return top ? top.d.id : null;
}

/** The avatar as a fresh 50 x 50 canvas shown at 2x. */
function avatarCanvas(): HTMLCanvasElement {
  // a wood ring with the XP filling it in gold, the chosen dish inside, the level in a red badge
  const R = 22, cx = 24, cy = 24, frac = LV.next ? LV.into / LV.next : 1, seg = 36, lit = Math.round(frac * seg);
  const { cv, c } = canvas(50, 50);
  discShadow(c, cx, cy, R);
  for (let y = -R; y < R; y++)
    for (let x = -R; x < R; x++) {
      const k = ringOf(R, x, y);
      if (k < 0 || k > 6) continue;
      const a = (Math.atan2(x + 0.5, -(y + 0.5)) + Math.PI * 2) % (Math.PI * 2), si = Math.floor((a / (Math.PI * 2)) * seg);
      const s = x + y + 1, on = si < lit;
      // outline, wood bevel, a three-pixel XP trough (gold where earned), wood lip, dark inner line
      const col = k === 0 || k === 6 ? K.out
        : k === 1 ? (s < 0 ? K.woodH : K.woodD)
        : k === 2 ? (on ? K.goldL : '#5c3a20')
        : k === 3 ? (on ? K.gold : '#4a2c18')
        : k === 4 ? (on ? '#d08a1c' : '#3c2312')
        : (s < 0 ? K.woodH : K.wood);
      put(c, cx + x, cy + y, col);
    }
  disc(c, cx, cy, R - 7, { k: K.out, d: K.paperS, m: K.paper, l: K.paperL, h: '#fff8e0' });
  const ic = chosenIcon();
  if (ic) c.drawImage(DSPR[ic], cx - 12, cy - 13);
  const bx = cx + 16, by = cy + 16;
  discShadow(c, bx, by, 8);
  disc(c, bx, by, 8, RED);
  const t = outlinedText(String(LV.level), '8px Galmuri7', '#ffffff', '#3a1010');
  c.drawImage(t, bx - Math.floor(t.width / 2), by - Math.floor(t.height / 2));
  return asEl(cv);
}
function drawAvatar(): void {
  $('#avatar').replaceChildren(avatarCanvas());
}

/* ---------- quests: a small chip that opens a short list ---------- */
// Quests are picked by the rules module in Phase 6; until then the list is a labelled preview.
const PREVIEW = [
  { text: 'Cook a noodle dish from Southeast Asia', n: 0, of: 1 },
  { text: 'Use sumac for the first time', n: 0, of: 1 },
  { text: 'Make doenjang-jjigae a staple', n: 2, of: 3 },
];
function buildQuests(): void {
  const done = PREVIEW.filter(q => q.n >= q.of).length;
  $('#questN').textContent = `${done}/${PREVIEW.length}`;
  $('#questIcon').replaceChildren(asEl(iScroll()));
  const month = new Date().toLocaleString('en-US', { month: 'long' });
  const list = $('#questList');
  list.innerHTML = `<h3>${esc(month)} quests <small>preview</small></h3>` + PREVIEW.map(q =>
    `<div class="q"><span>${esc(q.text)}</span><i><b style="width:${Math.round((q.n / q.of) * 100)}%"></b></i><em>${q.n}/${q.of}</em></div>`).join('');
  const chip = $('#questChip');
  chip.onclick = () => {
    list.hidden = !list.hidden;
    chip.setAttribute('aria-expanded', String(!list.hidden));
  };
}

/* ---------- travel: the list of world regions ---------- */
function buildTravel(): void {
  const t = $('#travel');
  type Hub = { c: { region: string }; disc: boolean };
  const rows = D.regions.map((r: { id: string; name: string; hue: number }) => {
    const L = (hubs as Hub[]).filter(H => H.c.region === r.id), n = L.filter(H => H.disc).length;
    return `<button data-r="${esc(r.id)}"><i style="background:hsl(${r.hue} 50% 55%)"></i><span>${esc(r.name)}</span><b>${n}/${L.length}</b></button>`;
  }).join('');
  t.innerHTML = `<h3>Travel</h3><div class="tl">${rows}<button data-r="*"><i style="background:#fff4dc"></i><span>Whole world</span><b>${(hubs as Hub[]).filter(H => H.disc).length}/${hubs.length}</b></button></div>`;
  t.onclick = e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (!b) return;
    const r = b.dataset.r!;
    fly(viewFor(boxOf(r === '*' ? hubs : (hubs as Hub[]).filter(H => H.c.region === r), 20)));
    t.hidden = true;
  };
}

/* ---------- dock ---------- */
interface DockItem { key: string; label: string; icon: () => HTMLCanvasElement; act: () => void; main?: boolean; badge?: string; room?: string }
let openSheet: () => void = () => {};
export function setSheetOpener(f: () => void): void {
  openSheet = f;
}
const popups = ['#travel'];
const ROOMS = ['#book', '#pantry', '#sheet', '#profile', '#cook', '#queue'];
/** Only one full-size room (dish book, pantry) at a time. */
function closeRooms(keep: string): void {
  for (const r of ROOMS) if (r !== keep) $(r).hidden = true;
}
function only(sel: string | null): void {
  for (const p of popups) if (p !== sel) $(p).hidden = true;
  if (sel) $(sel).hidden = !$(sel).hidden;
}
/** Open a room with a short rise-in, or flip over from the room already open (like turning a page).
 *  Opening a room closes the map card; the same key again closes the room. */
function room(sel: string, open: () => Promise<void>): void {
  const cur = ROOMS.find(r => !$(r).hidden);
  st.sel = null;
  $('#card').hidden = true;
  if (cur === sel) { $(sel).hidden = true; return; }
  const show = (cls: string) => void open().then(() => play($(sel), cls));
  if (!cur) { show('rise-in'); return; }
  if (RM) { $(cur).hidden = true; show(''); return; }
  play($(cur), 'flip-out').then(() => { $(cur).hidden = true; show('flip-in'); });
}
function play(el: HTMLElement, cls: string): Promise<void> {
  return new Promise(res => {
    if (!cls || RM) { res(); return; }
    el.classList.remove('rise-in', 'flip-in', 'flip-out');
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener('animationend', () => { el.classList.remove(cls); res(); }, { once: true });
  });
}
/** Press the toolbar button of whichever room is open. */
function syncDock(): void {
  document.querySelectorAll<HTMLElement>('.dk[data-room]').forEach(b => b.classList.toggle('on', !$(b.dataset.room!).hidden));
  if ($('#queue').hidden && waiting === 0) $('#queueChip').hidden = true;
}

const ITEMS: DockItem[] = [
  { key: 'E', label: 'Cooked it', icon: iPot, act: () => room('#cook', () => openCook()), main: true, room: '#cook' },
  { key: '1', label: 'Quests', icon: iScroll, act: () => $('#questChip').click() },
  { key: '2', label: 'Dish book', icon: iBook, act: () => room('#book', () => openBook()), room: '#book' },
  { key: '3', label: 'Pantry', icon: iJar, act: () => room('#pantry', () => openPantry()), room: '#pantry' },
  { key: '4', label: 'Travel', icon: iMap, act: () => only('#travel') },
  { key: '5', label: 'Share', icon: iLetter, act: () => toast('Share cards arrive in Phase 8.') },
  { key: '6', label: 'Market', icon: iBasket, act: () => toast('The market opens with gold in Phase 6.') },
];
/** Jonny's queue: a chip under the quests, shown to admins only while dishes are waiting (not on the dock). */
const openQ = () => room('#queue', () => openQueue());

/** "Cooked it again" from a dish card. */
export function cookAgain(dishId: string): void {
  if (!$('#cook').hidden) $('#cook').hidden = true;
  room('#cook', () => openCook(dishId));
}
let waiting = 0;
function setBadge(n: number): void {
  waiting = n;
  $('#queueN').textContent = String(n);
  // stays while the queue is open, so the last approval does not pull it from under the pointer
  $('#queueChip').hidden = !isAdmin() || (n === 0 && $('#queue').hidden);
}

function buildDock(): void {
  const dock = $('#dock');
  for (const it of ITEMS) {
    const b = document.createElement('button');
    b.className = 'dk' + (it.main ? ' main' : '');
    b.setAttribute('aria-label', `${it.label} (${it.key})`);
    b.innerHTML = `<span class="lb">${esc(it.label)}</span>`;
    b.prepend(asEl(slotCanvas(it.icon(), it.key, it.main)));
    b.onclick = it.act;
    if (it.room) b.dataset.room = it.room;
    dock.append(b);
  }
  $('#queueIcon').replaceChildren(asEl(iClip()));
  $('#queueChip').onclick = openQ;
  setBadge(player().pendingCount ?? 0);
  // rooms can also close from their own X or Escape, so watch them
  const mo = new MutationObserver(syncDock);
  for (const r of ROOMS) mo.observe($(r), { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('keydown', e => {
    if (menuOpen() || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
    const it = ITEMS.find(i => i.key.toLowerCase() === e.key.toLowerCase());
    if (it) it.act();
    if (e.key.toLowerCase() === 'q' && isAdmin() && waiting > 0) openQ();
    if (e.key === 'Escape') { only(null); closeRooms(''); }
  });
}

/* ---------- build ---------- */
export function buildHud(): void {
  installKit();
  installArt();
  initBook();
  initPantry();
  initCook(toast);
  initQueue(setBadge);
  if (isAdmin() && new URLSearchParams(location.search).has('spike')) void import('./spike').then(m => m.openSpike());
  const showName = () => { $('#chefName').textContent = player().signedIn ? (player().profile?.chefName ?? 'Chef') : 'Sign in'; };
  showName();
  $('#avatar').setAttribute('aria-label', player().signedIn ? 'Your profile' : 'Main menu');
  $('#rank').textContent = LV.rank;
  $('#xpTxt').textContent = LV.next ? `${LV.into.toLocaleString('en-US')} / ${LV.next.toLocaleString('en-US')} XP` : 'Max level';
  $('#xpFill').style.width = (LV.next ? (LV.into / LV.next) * 100 : 100) + '%';
  $('#me').title = LV.next ? `Level ${LV.level}: ${LV.into} of ${LV.next} XP` : `Level ${LV.level}`;
  $('#goldIcon').replaceChildren(asEl(iCoin()));
  const d = new Date();
  $('#dateTxt').textContent = `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  drawAvatar();
  initMenu(toast, () => { showName(); drawAvatar(); });
  initProfile({
    avatar: avatarCanvas, cooked, sprites: DSPR, toast,
    pickIcon: id => { const was = icon; icon = id; drawAvatar(); return () => { icon = was; drawAvatar(); }; },
  });
  $('#avatar').onclick = () => (player().signedIn ? room('#profile', openProfile) : showMenu());
  buildQuests();
  buildTravel();
  buildDock();
  // Canvas text needs the pixel font loaded; redraw anything drawn before it arrived.
  Promise.all(['12px Galmuri11', 'bold 12px Galmuri11', '10px Galmuri9', '8px Galmuri7'].map(f => document.fonts.load(f)))
    .then(() => { drawAvatar(); clearLabels(); }, () => {})
    .then(() => {
      startScreens();
      if (player().loadFailed) toast('Could not load your save. Reload to try again.');
      afterSave();
    });
}

/* ---------- once per load: the reward of the cook just saved, then news from the queue ---------- */
const dishName = (id: string) => player().dishes.find(d => d.id === id)?.name ?? id.replace(/_/g, ' ');
const ingName = (id: string) => (ING as Record<string, { name: string }>)[id]?.name ?? id.replace(/_/g, ' ');
function afterSave(): void {
  const news = player().notices.map(n => n.kind === 'approved' ? `${dishName(n.dish)} was approved. Its cooks count now.`
    : n.kind === 'merged' ? `Your dish was merged into ${dishName(n.into ?? '')}. Its cooks moved there.`
    : `${dishName(n.dish)} was not approved. Its cooks stay in your history.`);
  const r = takeReward();
  if (r) {
    const { title, lines } = rewardNote(r, ingName);
    const mine = player().dishes.find(d => d.id === r.id);
    showNote(title, [...lines, ...news], mine ? spriteCanvas(mine.id, mine.sprite) : undefined);
  } else if (news.length) showNote('From the dish queue', news);
  void markNoticesSeen(player().notices.map(n => n.id));
}
