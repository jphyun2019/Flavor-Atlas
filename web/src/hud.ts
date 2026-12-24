// The game HUD: level circle with a chosen icon, name, rank and XP, gold, the date, a small
// quest tracker, and the bottom dock. Every number shown here comes from the rules module.
import { newRecap } from './recap';
import { esc } from './core';
import { st } from './state';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes, hubs as hubs_ } from './world';
import { boxOf, fly, viewFor } from './view';
import { currentState, isAdmin, markNoticesSeen, player } from './player';
import { initCook, openCook, rewardNote, showNote, takePhotoFailure, takeReward } from './cook';
import { arrivalOf, arrive, growBack, sendArrival } from './arrive';
import { SIZES, celebrate, levelUp } from './celebrate';
import { closeCover, revealed } from './cover';
import { partyOf } from './game/party';
import type { Goal } from './game/quests';
import { RM } from './rm';
import { burst, mid, orbs } from './fx';
import { liveIcon } from './icons';
import { fillBar, hop, play, press, stagger, tween } from './motion';
import { endTurn, turn } from './pages';
import { initQueue, openQueue } from './queue';
import { spriteCanvas } from './spriteCanvas';
import { initMenu, menuOpen, showMenu, startScreens } from './menu';
import { initProfile, openProfile } from './profile';
import { initLevelPages, openLevels, openStars } from './levelpages';
import { clearLabels } from './landmark';
import { goldStar } from './flagpole';
import { installArt } from './art';
import { installPapers } from './paperart';
import { initBook, openBook } from './book';
import { initPantry, openPantry, openPantryAt } from './pantry';
import { initQuests, openQuests, questCount, questListHtml, questsIn, toClaim } from './quests';
import { initShop, openShop } from './shop';
import { setMail } from './mailboats';
import { initPost, openPost } from './post';
import { loadMail, onMail } from './social';
import { initTravel, openTravel } from './travel';
import { askVisits, flyToBest, initVisit, showLinked } from './visit';
import { ingName, loadDex } from './dex';
import { asEl, canvas, disc, discShadow, levelDisc, put, ringOf } from './pix';
import { K, installKit, iBook, iCoin, iJar, iClip, iLetter, iMap, iPot, iScroll, iShop, slotCanvas } from './kit';

// sprites.ts and world.ts are still untyped; give their exports the shapes used here.
const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const hubs = hubs_ as unknown[];
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
let LV = currentState().level;

/* ---------- toast for things that come in later phases ---------- */
let toastTimer = 0;
export function toast(msg: string): void {
  const t = $('#toast');
  t.textContent = msg;
  const again = !t.hidden;
  t.hidden = false;
  if (again) void play(t, [{ translate: '0 -6px' }, { translate: '0 0' }], 160);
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
  c.drawImage(levelDisc(LV.level), cx + 7, cy + 7);
  return asEl(cv);
}
function drawAvatar(): void {
  $('#avatar').replaceChildren(avatarCanvas());
}

/** The avatar bounces with a ring of sparks (a new icon, a new chef). */
function cheer(): void {
  const a = $('#avatar'), p = mid(a);
  void hop(a, 10);
  burst(p.x, p.y, { n: 12, speed: 200, life: 0.5, from: 44 });
}

/* ---------- quests: a small chip that opens a short list (the page is quests.ts) ---------- */
function buildQuests(): void {
  showClaims();
  $('#questIcon').replaceChildren(asEl(iScroll()));
  const chip = $('#questChip'), list = $('#questList');
  chip.onclick = () => {
    list.hidden = !list.hidden;
    chip.setAttribute('aria-expanded', String(!list.hidden));
    if (!list.hidden) { list.innerHTML = questListHtml(); questsIn(list); }
  };
  list.onclick = () => { list.hidden = true; chip.setAttribute('aria-expanded', 'false'); if ($('#questRoom').hidden) room('#questRoom', openQuests); };
}
/** How many quests are done, and a badge for rewards to claim, on the chip and the toolbar. */
function showClaims(): void {
  const n = toClaim();
  $('#questN').textContent = questCount();
  for (const b of document.querySelectorAll<HTMLElement>('#questC, .dk[data-key="1"] .bdg')) {
    b.hidden = n === 0;
    b.textContent = String(n);
    b.setAttribute('aria-label', `${n} to claim`);
  }
}
/** The page that helps with a quest: its dish, its land, its ingredient, or the cook log. */
function openGoal(g: Goal): void {
  if (g.t === 'staple') cookAgain(g.dish);
  else if (g.t === 'dish' && g.cuisine && g.rare) room('#book', () => openBook(g.cuisine));
  else if (g.t === 'star' || (g.t === 'dish' && g.cuisine)) room('#travel', () => openTravel(g.cuisine));
  else if (g.t === 'dish' && g.rare) room('#book', () => openBook());
  else if (g.t === 'chart' || (g.t === 'dish' && (g.first || g.fresh))) room('#travel', () => openTravel(null));
  else if ((g.t === 'use' || g.t === 'level') && currentState().ingredients[g.ingredient]) room('#pantry', () => openPantryAt(g.ingredient));
  else room('#cook', () => openCook());
}
/** A claimed reward flies from its card to the coins and to the XP bar, which count up. */
function payOut(from: { x: number; y: number }, coins: number, xp: number): void {
  const was = LV, gold = player().gold;
  LV = currentState().level;
  showClaims();
  if (coins > 0) {
    const n = $('#goldN'), icon = $('#goldIcon');
    orbs(from, () => mid(icon), 6 + Math.round(coins / 10), () => {});
    void tween(RM ? 0 : 620, () => {})
      .then(() => { void hop(icon, 8); return tween(RM ? 0 : 320, u => { n.textContent = Math.round(gold - coins * (1 - u)).toLocaleString('en-US'); }); })
      .then(() => { n.textContent = player().gold.toLocaleString('en-US'); });
  }
  if (xp <= 0) return;
  orbs(from, () => mid($('#me .xp')), 4 + Math.round(xp / 12), () => {});
  void tween(RM ? 0 : 640, () => {}).then(async () => {
    showLevel();
    drawAvatar();
    const up = LV.level > was.level;
    fillBar($('#xpFill'), 0, up || !was.next ? 0 : (was.into / was.next) * 100);
    if (up) { cheer(); await levelUp({ level: LV.level, rank: LV.rank, newRank: LV.rank !== was.rank }, was.level); }
  });
}
/** Coins spent: the count runs down. */
function coinsOut(coins: number): void {
  const n = $('#goldN'), left = player().gold;
  void hop($('#goldIcon'), 8);
  void tween(RM ? 0 : 420, u => { n.textContent = Math.round(left + coins * (1 - u)).toLocaleString('en-US'); }).then(() => { n.textContent = player().gold.toLocaleString('en-US'); });
}
function showLevel(): void {
  $('#rank').textContent = LV.rank;
  const chef = player().visiting?.chef;
  if (chef) { $('#xpTxt').textContent = `@${chef.username}`; $('#nameTag').setAttribute('aria-label', `Profile of ${chef.chefName}`); return; }
  $('#xpTxt').textContent = LV.next ? `${LV.into.toLocaleString('en-US')} / ${LV.next.toLocaleString('en-US')} XP` : 'Max level';
  $('#xpFill').style.width = (LV.next ? (LV.into / LV.next) * 100 : 100) + '%';
  $('#nameTag').setAttribute('aria-label', player().signedIn ? `Levels: ${LV.rank}, level ${LV.level}` : 'Sign in');
  $('#me').title = LV.next ? `Level ${LV.level}: ${LV.into} of ${LV.next} XP` : `Level ${LV.level}`;
}

/* ---------- dock ---------- */
interface DockItem { key: string; label: string; icon: () => HTMLCanvasElement; act: () => void; main?: boolean; badge?: string; room?: string }
let openSheet: () => void = () => {};
export function setSheetOpener(f: () => void): void {
  openSheet = f;
}
/** Fly to a cuisine and open its card (set by ui.ts). */
let visit: (cuisine: string) => void = () => {};
export function setVisit(f: (cuisine: string) => void): void {
  visit = f;
}
/** Fly to a spot on the map (set by ui.ts). */
let look: (at: { x: number; y: number }) => void = () => {};
export function setLook(f: typeof look): void {
  look = f;
}
const ROOMS = ['#book', '#pantry', '#sheet', '#profile', '#levels', '#starRoom', '#cook', '#queue', '#questRoom', '#travel', '#shop', '#post'];
/** Only one full-size room at a time. */
function closeRooms(keep: string): void {
  endTurn();
  for (const r of ROOMS) if (r !== keep) $(r).hidden = true;
}
/** The order rooms sit in, so turning to a later one goes forward. */
const ORDER = ['#profile', '#levels', '#starRoom', '#cook', '#questRoom', '#book', '#pantry', '#travel', '#shop', '#post', '#sheet', '#queue'];
/** Open a room (it rises in, styles in motion.css), or turn over to it from the room already open,
 *  like a page. Opening a room closes the map card; the same key again closes the room. */
function room(sel: string, open: () => Promise<void>): void {
  endTurn();
  const was = ROOMS.find(r => !$(r).hidden);
  st.sel = null;
  $('#card').hidden = true;
  if (was === sel) { $(sel).hidden = true; return; }
  if (!was) { void open(); return; }
  const from = $(was), to = $(sel);
  // both pages are up during the turn: no fading on either, and the old one stops taking clicks
  from.classList.add('turning', 'leaving');
  to.classList.add('turning');
  // the new page may take a moment to load: the old one covers it until the turn starts
  from.style.zIndex = '5';
  void open().then(async () => {
    const forward = ORDER.indexOf(sel) > ORDER.indexOf(was);
    if (to.hidden) return;
    if (from.hidden) return;
    // the page being moved lies on top: the old one going forward, the new one going back
    if (!forward) { from.style.zIndex = ''; to.style.zIndex = '5'; }
    await turn(forward ? from : to, forward ? 'forward' : 'back');
  }).finally(() => {
    from.hidden = true;
    from.style.zIndex = to.style.zIndex = '';
    void from.offsetWidth;
    from.classList.remove('turning', 'leaving');
    to.classList.remove('turning');
  });
}
/** Press the toolbar button of whichever room is open. */
function syncDock(): void {
  document.querySelectorAll<HTMLElement>('.dk[data-room]').forEach(b => { const r = $(b.dataset.room!); b.classList.toggle('on', !r.hidden && !r.classList.contains('leaving')); });
  if ($('#queue').hidden && waiting === 0) $('#queueChip').hidden = true;
}

// every button opens a page
const ALL: DockItem[] = [
  { key: 'E', label: 'Cooked it', icon: iPot, act: () => room('#cook', () => openCook()), main: true, room: '#cook' },
  { key: '1', label: 'Quests', icon: iScroll, act: () => room('#questRoom', openQuests), room: '#questRoom' },
  { key: '2', label: 'Dish book', icon: iBook, act: () => room('#book', () => openBook()), room: '#book' },
  { key: '3', label: 'Pantry', icon: iJar, act: () => room('#pantry', () => openPantry()), room: '#pantry' },
  { key: '4', label: 'Travel', icon: iMap, act: () => room('#travel', () => openTravel()), room: '#travel' },
  { key: '5', label: 'Shop', icon: iShop, act: () => room('#shop', openShop), room: '#shop' },
  { key: '6', label: 'Post', icon: iLetter, act: () => room('#post', openPost), room: '#post' },
];
/** On another chef's map only their dishes are open. */
const ITEMS = player().visiting ? ALL.filter(i => i.key === '2') : ALL;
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
  const grew = n > 0 && $('#queueChip').hidden;
  $('#queueChip').hidden = !isAdmin() || (n === 0 && $('#queue').hidden);
  if (!grew) void hop($('#queueN'), 6);
}

/** Phones and tablets have no keys to press, so their tiles go without the letters. */
const KEYS = !matchMedia('(pointer:coarse)').matches;
function buildDock(): void {
  const dock = $('#dock');
  for (const it of ITEMS) {
    const b = document.createElement('button');
    b.className = 'dk' + (it.main ? ' main' : '');
    b.setAttribute('aria-label', `${it.label} (${it.key})`);
    b.innerHTML = `<span class="lb">${esc(it.label)}</span>${it.key === '1' || it.key === '6' ? '<b class="bdg" hidden></b>' : ''}`;
    const live = liveIcon(it.key, it.icon());
    live.el.className = 'px ic';
    b.prepend(asEl(slotCanvas(KEYS ? it.key : '', it.main), 'tile'), live.el);
    live.bind(b);
    b.onclick = () => { live.once(); it.act(); };
    b.dataset.key = it.key;
    if (it.room) b.dataset.room = it.room;
    dock.append(b);
  }
  $('#queueIcon').replaceChildren(asEl(iClip()));
  $('#queueChip').onclick = openQ;
  setBadge(player().pendingCount ?? 0);
  onMail(m => {
    setMail(m.boats);
    const b = document.querySelector<HTMLElement>('.dk[data-key="6"] .bdg'), n = m.posts + m.followers + m.requests + (newRecap() ? 1 : 0);
    if (!b) return;
    b.hidden = n === 0;
    b.textContent = n > 99 ? '99+' : String(n);
    b.setAttribute('aria-label', `${n} new`);
  });
  showClaims();
  // rooms can also close from their own X or Escape, so watch them
  const mo = new MutationObserver(syncDock);
  for (const r of ROOMS) mo.observe($(r), { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('keydown', e => {
    if (menuOpen() || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
    const it = ITEMS.find(i => i.key.toLowerCase() === e.key.toLowerCase());
    if (it) { const b = document.querySelector<HTMLElement>(`.dk[data-key="${it.key}"]`)!; press(b); b.click(); }
    if (e.key.toLowerCase() === 'q' && isAdmin() && waiting > 0) openQ();
    if (e.key === 'Escape') closeRooms('');
  });
}

/* ---------- build ---------- */
export function buildHud(): void {
  installKit();
  installArt();
  installPapers();
  initBook();
  initPantry();
  initQuests({ go: openGoal, land: id => room('#travel', () => openTravel(id)), paid: payOut, spent: coinsOut });
  initShop({ spent: coinsOut, see: at => look(at) });
  initPost({ paid: (from, coins) => payOut(from, coins, 0), edit: () => room('#profile', openProfile) });
  initTravel({ visit: id => visit(id), cook: cookAgain, spent: coinsOut });
  void loadDex(); // names of ingredients outside the first pantry
  initCook(toast);
  initQueue(setBadge);
  if (isAdmin() && new URLSearchParams(location.search).has('spike')) void import('./spike').then(m => m.openSpike());
  const visiting = player().visiting;
  if (visiting) initVisit();
  const showName = () => { $('#chefName').textContent = player().signedIn || visiting ? (player().profile?.chefName ?? 'Chef') : 'Sign in'; };
  showName();
  $('#avatar').setAttribute('aria-label', player().signedIn ? 'Your profile' : visiting ? 'Profile' : 'Main menu');
  showLevel();
  $('#goldN').textContent = player().gold.toLocaleString('en-US');
  $('#goldIcon').replaceChildren(asEl(iCoin()));
  $('#starIcon').replaceChildren(asEl(goldStar(), '', 3));
  $('#stars').setAttribute('aria-label', visiting ? 'Stars' : 'Stars and what they unlock');
  $('#starN').textContent = String(Object.values(currentState().cuisines).reduce((a, c) => a + c.stars, 0));
  const d = new Date();
  $('#dateTxt').textContent = `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  drawAvatar();
  initMenu(toast, () => { showName(); drawAvatar(); cheer(); });
  initProfile({
    avatar: avatarCanvas, cooked, sprites: DSPR, toast,
    pickIcon: id => { const was = icon; icon = id; drawAvatar(); cheer(); return () => { icon = was; drawAvatar(); }; },
  });
  initLevelPages();
  $('#nameTag').onclick = () => (visiting ? room('#profile', openProfile) : player().signedIn ? room('#levels', openLevels) : showMenu());
  $('#stars').onclick = () => (visiting ? room('#profile', openProfile) : room('#starRoom', openStars));
  $('#avatar').onclick = () => (player().signedIn || visiting ? room('#profile', openProfile) : showMenu());
  buildQuests();
  buildDock();
  // Canvas text needs the pixel font loaded; redraw anything drawn before it arrived.
  Promise.all(['12px Galmuri11', 'bold 12px Galmuri11', '10px Galmuri9', '8px Galmuri7'].map(f => document.fonts.load(f)))
    .then(() => { drawAvatar(); clearLabels(); }, () => {})
    .then(() => revealed)
    .then(() => {
      $('#app').classList.remove('wait');
      startScreens();
      // the HUD slides in from its edges and the XP bar fills
      void play($('#me'), [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
      for (const id of ['#stars', '#gold', '#today']) void play($(id), [{ transform: 'translateY(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, { delay: 60 });
      void play($('#quests'), [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, { delay: 80 });
      void play($('#dock'), [{ translate: '0 100px' }, { translate: '0 -6px', offset: 0.7 }, { translate: '0 0' }], 320, { delay: 80 });
      fillBar($('#xpFill'), 300);
      if (player().loadFailed) toast('Could not load your save. Reload to try again.');
      if (player().signedIn && !player().loadFailed) void loadMail();
      if (visiting) { flyToBest(); void showLinked(); }
      else void afterSave().then(askVisits);
    });
}

/* ---------- once per load: the reward of the cook just saved, then news from the queue ---------- */
const dishName = (id: string) => player().dishes.find(d => d.id === id)?.name ?? id.replace(/_/g, ' ');
/** Every approved dish that paid gets the scene of a cook; then the map shows what the last one changed. */
async function showApprovals(): Promise<void> {
  const stars = new Set<string>();
  let last: ReturnType<typeof arrivalOf> | null = null;
  for (const n of player().notices) {
    if (!n.reward) continue;
    const mine = player().dishes.find(d => d.id === n.dish), { before, after } = n.reward;
    const p = partyOf(n.dish, before, after, SIZES, mine?.cuisine);
    await celebrate({ id: n.dish, name: dishName(n.dish), pending: false, approved: true, before, after }, p, spriteCanvas(n.dish, mine?.sprite ?? null)).catch(e => console.error(e));
    void markNoticesSeen([n.id]);
    last = arrivalOf(n.dish, p);
    last.stars.forEach(id => stars.add(id));
  }
  if (!last) return;
  sendArrival({ ...last, stars: [...stars] });
  await closeCover();
  $('#party').hidden = true;
  growBack();
  await arrive();
}
async function afterSave(): Promise<void> {
  await showApprovals();
  const rest = player().notices.filter(n => !n.reward);
  const news = rest.map(n => n.kind === 'approved' ? `${dishName(n.dish)} was approved. Its cooks count now.`
    : n.kind === 'merged' ? `Your dish was merged into ${dishName(n.into ?? '')}. Its cooks moved there.`
    : `${dishName(n.dish)} was not approved. Its cooks stay in your history.`);
  const r = takeReward();
  const noPhoto = takePhotoFailure();
  if (noPhoto) news.unshift('Your photo did not save, but the cook did. Open the dish and press the camera to add it.');
  if (r) {
    const { title, lines } = rewardNote(r, ingName);
    const mine = player().dishes.find(d => d.id === r.id);
    showNote(title, [...lines, ...news], mine ? spriteCanvas(mine.id, mine.sprite) : undefined);
  } else if (news.length) showNote(noPhoto ? 'Cook saved' : 'From the dish queue', news);
  void markNoticesSeen(rest.map(n => n.id));
}
