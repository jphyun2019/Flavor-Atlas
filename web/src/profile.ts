// The profile page, opened from the avatar: who the chef is, how far they have come, where home is
// and what they cook most fondly; the icon picker; edit, main menu and sign out. Numbers come from
// the saved progress (the rules module), never from this page.
import { D, esc } from './core';
import { currentState, player, setAvatar, signOut } from './player';
import { closeX } from './art';
import { asEl, canvas, imgHtml } from './pix';
import { flagBadge, tierOf } from './landmark';
import { onFlagLoad } from './flags';
import { cuisineAt, homeView, mapReady } from './minimap';
import { fillFlags, showChefForm, showMenu } from './menu';
import { fillBar, hop, stagger, tween } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Cuisine { id: string; name: string; native: string }
interface Cooked { d: { id: string; name: string }; n: number }

export interface ProfileDeps {
  /** The HUD's avatar (level ring, icon, level badge) as a fresh canvas. */
  avatar: () => HTMLCanvasElement;
  cooked: Cooked[];
  sprites: Record<string, HTMLCanvasElement>;
  /** Show a new icon right away; returns a function that puts the old one back. */
  pickIcon: (id: string) => () => void;
  toast: (msg: string) => void;
}

let deps: ProfileDeps;
let drawFav: () => void = () => {};
// flags load on first use; draw the favorite's badge again once its flag is in
onFlagLoad(() => drawFav());
export function initProfile(d: ProfileDeps): void { deps = d; }

const num = (n: number) => n.toLocaleString('en-US');

function stats(): [string, number][] {
  const s = currentState();
  const dishes = Object.values(s.dishes), cuisines = Object.values(s.cuisines);
  return [
    ['Cooks', dishes.reduce((a, d) => a + d.cooks, 0)],
    ['Dishes', dishes.filter(d => d.cooks > 0).length],
    ['Cuisines', cuisines.filter(c => c.dishes > 0).length],
    ['Stars', cuisines.reduce((a, c) => a + c.stars, 0)],
  ];
}

export async function openProfile(): Promise<void> {
  const el = $('#profile'), p = player(), prof = p.profile, lv = currentState().level;
  const fav = (D.cuisines as Cuisine[]).find(c => c.id === prof?.favoriteCuisine) ?? null;
  const favStars = fav ? currentState().cuisines[fav.id] : undefined;
  const since = prof?.createdAt ? new Date(prof.createdAt).toLocaleString('en-US', { month: 'long', year: 'numeric' }) : '';
  const hasHome = prof?.homeX != null && prof.homeY != null;
  el.innerHTML = `<div class="bh"><h2>${esc(prof?.chefName ?? 'Chef')}${prof?.username ? ` <small>@${esc(prof.username)}</small>` : ''}</h2>`
    + `<button class="mb sm" data-a="edit">Edit</button>`
    + `<button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="pf">`
    + `<div class="pid"><span class="pav"></span><div class="plv"><b>${esc(lv.rank)}</b><span>Level ${lv.level}</span>`
    + `<div class="xp"><i style="width:${lv.next ? (lv.into / lv.next) * 100 : 100}%"></i></div>`
    + `<span class="soft">${lv.next ? `${num(lv.into)} / ${num(lv.next)} XP` : 'Max level'}</span></div></div>`
    + `<div class="pst">${stats().map(([k, v]) => `<div class="st"><b>${num(v)}</b><span>${k}</span></div>`).join('')}</div>`
    + `<div class="pcards">`
    + `<section class="pc"><h3>Favorite cuisine</h3>${fav
      ? `<div class="pfav"><span class="fb"></span><div><b>${esc(fav.name)}</b><span class="soft">${esc(fav.native)}</span></div></div>`
      : `<p class="soft">None picked yet.</p>`}</section>`
    + `<section class="pc"><h3>Home</h3>${hasHome
      ? `<div class="phome"><span class="hv"></span><b class="hn"></b></div>`
      : `<p class="soft">Not set yet.</p>`}</section>`
    + `</div>`
    + `<section class="pc picon"><h3>Icon</h3>${deps.cooked.length ? '<div class="pick"></div>' : '<p class="soft">Cook a dish to use it as your icon.</p>'}</section>`
    + `<div class="pfoot"><span class="soft">${since ? `Cooking since ${esc(since)}` : ''}</span>`
    + `<button class="mb sm" data-a="menu">Main menu</button><button class="mb sm" data-a="out">Sign out</button></div>`
    + `</div>`;
  el.querySelector('.pav')!.append(deps.avatar());
  if (fav) {
    drawFav = () => {
      const b = flagBadge(fav.id, tierOf(true, favStars?.stars ?? 0), 2);
      b.style.width = '80px'; b.style.height = '108px';
      el.querySelector('.fb')?.replaceChildren(b);
    };
    drawFav();
  }
  if (hasHome) {
    void mapReady().then(() => {
      el.querySelector('.hv')?.append(homeView(prof!.homeX!, prof!.homeY!, 224, 112));
      const hn = el.querySelector('.hn');
      if (hn) hn.textContent = cuisineAt(prof!.homeX!, prof!.homeY!)?.name ?? 'At sea';
    });
  }
  const grid = el.querySelector('.pick');
  const current = prof?.avatarDish;
  for (const o of deps.cooked) {
    const b = document.createElement('button');
    b.title = o.d.name;
    b.setAttribute('aria-label', o.d.name);
    b.setAttribute('aria-pressed', String(o.d.id === current));
    if (o.d.id === current) b.classList.add('on');
    const { cv, c } = canvas(24, 24);
    c.drawImage(deps.sprites[o.d.id], 0, 0);
    b.append(asEl(cv));
    b.onclick = () => {
      const undo = deps.pickIcon(o.d.id);
      void hop(b.firstElementChild!, 10);
      grid!.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      el.querySelector('.pav')!.replaceChildren(deps.avatar());
      setAvatar(o.d.id).catch(() => { undo(); el.querySelector('.pav')!.replaceChildren(deps.avatar()); deps.toast('Could not save your icon. Try again.'); });
    };
    grid?.append(b);
  }
  fillFlags(el);
  const close = () => { el.hidden = true; };
  el.querySelector<HTMLElement>('.x')!.onclick = close;
  el.querySelector<HTMLElement>('[data-a="edit"]')!.onclick = () => { close(); showChefForm(false); };
  el.querySelector<HTMLElement>('[data-a="menu"]')!.onclick = () => { close(); showMenu(); };
  el.querySelector<HTMLElement>('[data-a="out"]')!.onclick = () => void signOut();
  el.hidden = false;
  stagger(el.querySelectorAll('.pid, .st, .pc, .pfoot'), 35);
  fillBar(el.querySelector<HTMLElement>('.plv .xp i'), 200);
  // the four numbers count up together
  const nums = [...el.querySelectorAll('.st b')], vals = stats().map(x => x[1]);
  void tween(600, u => nums.forEach((b, i) => { b.textContent = num(Math.round(vals[i] * (1 - (1 - u) ** 3))); }));
}
