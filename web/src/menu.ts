// The title screen (main menu) and the chef form: sign-up after the first Google sign-in, and the
// same form later for editing. Both sit over the live map; the HUD hides while either is open.
import { D, esc, shortLand } from './core';
import { ApiError, needsSignup, player, saveProfile, signInGoogle, signOut, type PlayerProfile } from './player';
import { closeX } from './art';
import { flagImg, FLAGS, onFlagLoad } from './flags';
import { canvas, crop, imgHtml, textMask } from './pix';
import { MiniMap, cuisineAt } from './minimap';
import { confetti } from './fx';
import { stagger } from './motion';
import { RM } from './rm';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Cuisine { id: string; name: string; native: string; region: string }
interface Region { id: string; name: string }
const CUISINES = D.cuisines as Cuisine[];
const REGIONS = D.regions as Region[];

let toastFn: (msg: string) => void = () => {};
let afterSave: (p: PlayerProfile) => void = () => {};
/** hud.ts hands over its toast and what to refresh after the profile changes. */
export function initMenu(toast: (msg: string) => void, saved: (p: PlayerProfile) => void): void {
  toastFn = toast;
  afterSave = saved;
}

/** True while the title screen or the chef form covers the game (the toolbar keys stay off). */
export const menuOpen = (): boolean => !$('#menu').hidden || !$('#signup').hidden;
export function cover(on: boolean): void {
  $('#app').classList.toggle('covered', on);
}

/* ---------- the title: pixel letters drawn at 1x and shown at 4x ---------- */
function titleArt(): HTMLCanvasElement {
  const font = 'bold 12px Galmuri11';
  const face = crop(textMask('Flavor Atlas', font, '#f3e9d8')), under = crop(textMask('Flavor Atlas', font, '#c99a4a'));
  const out = crop(textMask('Flavor Atlas', font, '#24130b'));
  // cream letters on a brass step, inside a dark outline (the step is the extruded side of the letters)
  const { cv, c } = canvas(face.width + 2, face.height + 4);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [-1, 2], [0, 2], [1, 2], [0, 3]]) c.drawImage(out, 1 + dx, 1 + dy);
  c.drawImage(under, 1, 2);
  c.drawImage(face, 1, 1);
  return cv;
}

/** The letters fall into place one after another, then a gleam crosses the title now and then. */
function playTitle(img: HTMLImageElement): void {
  if (RM) return;
  const art = titleArt(), w = art.width, h = art.height, src = art.getContext('2d')!, px = src.getImageData(0, 0, w, h).data;
  // letters are the runs of columns between the title's own light-coloured strokes
  const lit = (x: number) => { for (let y = 0; y < h; y++) { const k = (y * w + x) * 4; if (px[k + 3] && px[k] > 150) return true; } return false; };
  const cuts: number[] = [0];
  for (let x = 1; x < w; x++) if (lit(x) && !lit(x - 1) && x > 2) cuts.push(x - 1);
  cuts.push(w);
  const { cv, c } = canvas(w, h + 14);
  cv.className = 'px logo';
  cv.style.width = w * 4 + 'px';
  cv.style.margin = '-56px 0 0';
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Flavor Atlas');
  img.replaceWith(cv);
  const t0 = performance.now();
  const draw = (now: number) => {
    if (!cv.isConnected) return;
    const t = (now - t0) / 1000 - 0.15;
    c.clearRect(0, 0, w, h + 14);
    for (let i = 0; i < cuts.length - 1; i++) {
      const u = (t - i * 0.055) / 0.3;
      if (u <= 0) continue;
      const dy = u < 1 ? Math.round(-14 * (1 - u * u)) : u < 1.6 ? -Math.round(2 * Math.sin(((u - 1) / 0.6) * Math.PI)) : 0;
      c.drawImage(art, cuts[i], 0, cuts[i + 1] - cuts[i], h, cuts[i], 14 + dy, cuts[i + 1] - cuts[i], h);
    }
    const g = (t - 1.4) % 6;
    if (t > 1.4 && g < 0.7) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#fffdf2';
      const x = Math.round((g / 0.7) * (w + 20)) - 10;
      for (let y = 0; y < h; y++) { const X = x - (y >> 1); for (let k = 0; k < 4; k++) { const p = (y * w + X + k) * 4; if (X + k >= 0 && X + k < w && px[p] > 225) c.fillRect(X + k, 14 + y, 1, 1); } }
      c.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

/* ---------- main menu ---------- */
export function showMenu(): void {
  const m = $('#menu'), p = player();
  const name = p.profile?.chefName;
  const buttons = p.signedIn
    ? `<button class="mb main" data-a="go">Continue</button>`
      + `<button class="mb" data-a="profile">Profile</button>`
      + `<button class="mb" data-a="out">Sign out</button>`
    : `<button class="mb main" data-a="google">Sign in with Google</button>`
      + `<button class="mb" data-a="go">Explore the map</button>`;
  const user = p.profile?.username;
  const foot = p.signedIn ? (name ? `Signed in as ${esc(name)}${user ? ` <span class="un">@${esc(user)}</span>` : ''}` : '') : 'A world map of every dish you cook.';
  m.innerHTML = `<div class="ttl">${imgHtml(titleArt(), 'logo')}</div>`
    + `<nav class="mp paper" aria-label="Main menu">${buttons}</nav>`
    + (foot ? `<p class="mf">${foot}</p>` : '');
  const logo = m.querySelector<HTMLImageElement>('.logo')!;
  logo.width *= 2; logo.height *= 2;
  playTitle(logo);
  stagger(m.querySelectorAll('.mp, .mp .mb, .mf'), 90);
  m.querySelector('nav')!.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
    if (a === 'go') hideMenu();
    else if (a === 'profile') { hideMenu(); $('#avatar').click(); }
    else if (a === 'out') void signOut();
    else if (a === 'google') signInGoogle().catch(() => toastFn('Could not reach sign in. Try again.'));
  });
  m.hidden = false;
  cover(true);
  m.querySelector<HTMLButtonElement>('.mb.main')!.focus();
}
function hideMenu(): void {
  $('#menu').hidden = true;
  cover(!$('#signup').hidden);
}

/* ---------- chef form: name, home, favorite cuisine ---------- */
/** Everyone or Only me, the one pressed in red. */
const WHO_TEXT = { public: 'Anyone can see your map and follow you. You cannot block chefs.', private: 'Only followers you accept see your map. You can block chefs.' };
export const whoHtml = (open: boolean): string => `<span class="seg who2">${[['public', 'Public'], ['private', 'Private']].map(([k, name]) => `<button type="button" data-who="${k}" class="${(k === 'public') === open ? 'on' : ''}" aria-pressed="${(k === 'public') === open}">${name}</button>`).join('')}</span><p class="soft whot">${WHO_TEXT[open ? 'public' : 'private']}</p>`;
export function onWho(root: HTMLElement, pick: (open: boolean) => void): void {
  root.querySelectorAll<HTMLElement>('[data-who]').forEach((b, _i, all) => {
    b.onclick = () => { all.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); root.querySelector('.whot')!.textContent = WHO_TEXT[b.dataset.who as 'public' | 'private']; pick(b.dataset.who === 'public'); };
  });
}
/** What is wrong with a name or a username, or null. */
export const nameProblem = (n: string, u: string): { at: 'n' | 'u'; text: string } | null => !NAME_OK(n) ? { at: 'n', text: 'Use 2 to 24 characters, without < > * % , ( ) " or \\.' }
  : !USER_OK(u) ? { at: 'u', text: 'Usernames are 3 to 20 letters, numbers or _.' } : null;
const USER_OK = (u: string) => /^[a-z0-9_]{3,20}$/.test(u);
export const suggestUsername = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
const NAME_OK = (n: string) => n.length >= 2 && n.length <= 24 && !/[\u0000-\u001f<>*%,()"\\]/.test(n);

/** A flag slot, filled in by fillFlags once that flag has loaded. */
export function flagIcon(id: string): string {
  const code = FLAGS[id]?.[0];
  return code ? `<i class="fl" data-f="${code}"></i>` : '<i class="fl"></i>';
}
export function fillFlags(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('i.fl[data-f]').forEach(el => {
    const f = flagImg(el.dataset.f!);
    if (!f) return;
    const { cv, c } = canvas(32, 32);
    c.imageSmoothingEnabled = true;
    c.drawImage(f, 0, 0, 32, 32);
    cv.className = 'fl';
    el.replaceWith(cv);
  });
}
onFlagLoad(() => { fillFlags($('#signup')); fillFlags($('#profile')); });

const PICK_HOME = matchMedia('(pointer:coarse)').matches ? 'Tap the map' : 'Click the map';
/** Open the chef form. `fresh` is sign-up (no way out but finishing or signing out). */
export function showChefForm(fresh: boolean): void {
  const f = $('#signup'), prof = player().profile;
  let home = prof?.homeX != null && prof.homeY != null ? { x: prof.homeX, y: prof.homeY } : null;
  let fav = prof?.favoriteCuisine ?? null, homeShown = prof?.showHome === true;
  // a new chef starts on Public; one who was never asked stays on Private until they choose
  let open = prof?.visibility ? prof.visibility === 'public' : fresh;
  const groups = REGIONS.map(r => {
    const list = CUISINES.filter(c => c.region === r.id);
    return `<h4>${esc(r.name)}</h4>` + list.map(c =>
      `<button type="button" class="cz${c.id === fav ? ' on' : ''}" data-c="${esc(c.id)}" aria-pressed="${c.id === fav}">${flagIcon(c.id)}<span>${esc(shortLand(c.name))}</span></button>`).join('');
  }).join('');
  f.innerHTML = `<div class="bh"><h2>${fresh ? 'New chef' : 'Edit chef'}</h2>`
    + (fresh ? '' : `<button class="x" type="button" aria-label="Close">${imgHtml(closeX(), 'px')}</button>`) + `</div>`
    + `<form class="cf" novalidate>`
    + `<div class="names"><label class="fr"><span class="fl1">Name</span><input name="n" maxlength="24" autocomplete="name" spellcheck="false" value="${esc(prof?.chefName ?? '')}"></label>`
    + `<label class="fr"><span class="fl1">Username</span><span class="at"><i>@</i><input name="u" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(prof?.username ?? suggestUsername(prof?.chefName ?? ''))}"></span></label></div>`
    + `<p class="uwarn" hidden>Links to @${esc(prof?.username ?? '')} will stop working.</p>`
    + `<div class="fr visf"><span class="fl1">Profile</span>${whoHtml(open)}`
    + `<button type="button" class="chk" role="checkbox" data-home aria-checked="${homeShown}"><i></i>Show my home</button></div>`
    + `<div class="fr"><span class="fl1">Home</span><b class="pickd" id="homeName"></b></div>`
    + `<div class="mapw"><p class="mload">Loading map</p><span class="mtag" hidden></span></div>`
    + `<div class="fr"><span class="fl1">Favorite cuisine</span><b class="pickd" id="favName"></b></div>`
    + `<div class="czs">${groups}</div>`
    + `<div class="ff"><p class="ferr" role="alert"></p>`
    + (fresh ? `<button type="button" class="mb sm" data-a="out">Sign out</button>` : `<button type="button" class="mb sm" data-a="cancel">Cancel</button>`)
    + `<button type="submit" class="mb main sm">${fresh ? 'Start cooking' : 'Save'}</button></div>`
    + `</form>`;
  const form = f.querySelector('form')!, input = form.querySelector<HTMLInputElement>('input[name=n]')!, uInput = form.querySelector<HTMLInputElement>('input[name=u]')!, errEl = form.querySelector('.ferr')!;
  const homeName = f.querySelector('#homeName')!, favName = f.querySelector('#favName')!, tag = f.querySelector<HTMLElement>('.mtag')!;
  const showHome = () => { homeName.textContent = home ? (cuisineAt(home.x, home.y)?.name ?? 'At sea') : PICK_HOME; };
  const showFav = () => { favName.textContent = fav ? CUISINES.find(c => c.id === fav)?.name ?? '' : 'Pick one'; };
  showFav();
  homeName.textContent = home ? '' : PICK_HOME;

  const mini = new MiniMap(640, (x, y) => { home = { x, y }; showHome(); }, name => {
    tag.hidden = !name;
    if (name) tag.textContent = name;
  });
  if (home) mini.setPin(home.x, home.y);
  f.querySelector('.mapw')!.prepend(mini.el);
  void mini.load().then(() => { f.querySelector('.mload')?.remove(); showHome(); });
  mini.el.addEventListener('pointermove', e => {
    const r = mini.el.getBoundingClientRect();
    tag.style.left = `${e.clientX - r.left}px`;
    tag.style.top = `${e.clientY - r.top - 36}px`;
  });

  fillFlags(f);
  f.querySelector('.czs')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
    if (!b) return;
    fav = b.dataset.c!;
    f.querySelectorAll<HTMLElement>('.cz').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    showFav();
  });
  const homeBox = f.querySelector<HTMLElement>('[data-home]')!;
  onWho(f, on => { open = on; });
  homeBox.onclick = () => { homeShown = !homeShown; homeBox.setAttribute('aria-checked', String(homeShown)); };
  uInput.addEventListener('input', () => { f.querySelector<HTMLElement>('.uwarn')!.hidden = prof?.visibility !== 'public' || uInput.value.trim().toLowerCase() === prof.username; });
  const close = () => { f.hidden = true; cover(!$('#menu').hidden); };
  f.querySelector<HTMLElement>('.x')?.addEventListener('click', close);
  f.querySelector<HTMLElement>('[data-a="cancel"]')?.addEventListener('click', close);
  f.querySelector<HTMLElement>('[data-a="out"]')?.addEventListener('click', () => void signOut());
  f.onkeydown = e => { if (e.key === 'Escape' && !fresh) { e.stopPropagation(); close(); } };

  let busy = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const n = input.value.trim().replace(/\s+/g, ' ');
    const u = uInput.value.trim().toLowerCase(), bad = nameProblem(n, u);
    if (bad) {
      errEl.textContent = bad.text;
      (bad.at === 'n' ? input : uInput).focus();
      return;
    }
    busy = true;
    errEl.textContent = '';
    try {
      const saved = await saveProfile({ chefName: n, username: u, home, favoriteCuisine: fav, visibility: open ? 'public' : 'private', showHome: homeShown, ...(fresh ? { onboarded: true as const } : {}) });
      afterSave(saved);
      close();
      if (fresh) { toastFn(`Welcome, ${saved.chefName}.`); confetti(innerWidth * 0.3, innerHeight * 0.6, 40, 640); confetti(innerWidth * 0.7, innerHeight * 0.6, 40, 640); }
    } catch (x) {
      errEl.textContent = x instanceof ApiError && x.status === 409 ? 'That username is taken. Try another.' : 'Could not save. Try again.';
    } finally {
      busy = false;
    }
  };
  f.hidden = false;
  cover(true);
  if (!fresh) f.classList.remove('rise-in');
  input.focus();
}

/** At load: new chefs go straight to sign-up, signed-in chefs straight to their map, and only
 *  signed-out visitors see the title screen (it stays reachable from the profile). */
export function startScreens(): void {
  if (player().visiting) return;
  if (needsSignup()) showChefForm(true);
  else if (!player().signedIn) showMenu();
}
