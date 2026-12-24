// The profile page, opened from the avatar: who the chef is, how far they have come, where home is
// and what they cook most fondly; the icon picker; edit, main menu and sign out. Numbers come from
// the saved progress (the rules module), never from this page.
import { mail } from './social';
import type { Counts } from './player';
import { D, esc } from './core';
import { currentState, player, setAvatar, signOut, type PlayerProfile } from './player';
import { closeX } from './art';
import { asEl, canvas, imgHtml } from './pix';
import { flagPole } from './flagpole';
import { onFlagLoad } from './flags';
import { cuisineAt, homeView, mapReady } from './minimap';
import { fillFlags, showChefForm, showMenu } from './menu';
import { fillBar, hop, play, stagger, tween } from './motion';
import { unlocked } from './game/unlocks';
import { bunting } from './unlocks';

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
let drawFav: () => void = () => {}, drawBunting: () => void = () => {};
// flags load on first use; draw the favorite's badge again once its flag is in
onFlagLoad(() => { drawFav(); drawBunting(); });
export function initProfile(d: ProfileDeps): void { deps = d; }

const copyLink = (url: string): Promise<boolean> => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => true, () => false) : Promise.resolve(false);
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

/** Cuisines whose colours hang on the profile (two stars and up), most stars first. */
const buntingOf = (): string[] => Object.entries(currentState().cuisines).filter(([, c]) => unlocked('bunting', c.stars))
  .sort((a, b) => b[1].stars - a[1].stars || b[1].points - a[1].points).map(([id]) => id);

/** Their own address to hand out, or that nobody can visit. */
function linkHtml(p: PlayerProfile | null): string {
  const on = p?.visibility && p.username;
  return `<section class="pc plink"><h3>Your map's link</h3>${on
    ? `<div><a href="/@${esc(p.username)}">${esc(location.host)}/@${esc(p.username)}</a><button class="mb sm" data-a="copy">Copy link</button></div>${p.visibility === 'private' ? '<p class="soft">Your profile is private. Only followers you accept see your map.</p>' : ''}`
    : `<div><span>Only you can see your map.</span><button class="mb sm" data-a="edit">Change</button></div>`}</section>`;
}

const countsHtml = (c: Counts | null): string => c ? `<span class="soft">${num(c.followers)} ${c.followers === 1 ? 'follower' : 'followers'}, ${num(c.following)} following</span>` : '';
export async function openProfile(): Promise<void> {
  const el = $('#profile'), p = player(), prof = p.profile, lv = currentState().level;
  const fav = (D.cuisines as Cuisine[]).find(c => c.id === prof?.favoriteCuisine) ?? null;
  const since = prof?.createdAt ? new Date(prof.createdAt).toLocaleString('en-US', { month: 'long', year: 'numeric' }) : '';
  const visit = player().visiting, hasHome = !visit && prof?.homeX != null && prof.homeY != null;
  el.innerHTML = `<div class="bh"><h2>${esc(prof?.chefName ?? 'Chef')}${prof?.username ? ` <small>@${esc(prof.username)}</small>` : ''}</h2>`
    + (visit ? '' : `<button class="mb sm" data-a="edit">Edit</button>`)
    + `<button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + (buntingOf().length ? '<div class="bunt" aria-hidden="true"></div>' : '')
    + `<div class="pf">`
    + `<div class="pid"><span class="pav"></span><div class="plv"><b>${esc(lv.rank)}</b><span>Level ${lv.level}</span>`
    + countsHtml(visit ? visit.counts : mail().counts)
    + (visit ? '</div></div>' : `<div class="xp"><i style="width:${lv.next ? (lv.into / lv.next) * 100 : 100}%"></i></div>`
      + `<span class="soft">${lv.next ? `${num(lv.into)} / ${num(lv.next)} XP` : 'Max level'}</span></div></div>`)
    + `<div class="pst">${stats().map(([k, v]) => `<div class="st"><b>${num(v)}</b><span>${k}</span></div>`).join('')}</div>`
    + `<div class="pcards">`
    + `<section class="pc"><h3>Favorite cuisine</h3>${fav
      ? `<div class="pfav"><span class="fb"></span><div><b>${esc(fav.name)}</b><span class="soft">${esc(fav.native)}</span></div></div>`
      : `<p class="soft">None picked yet.</p>`}</section>`
    + (visit ? '</div></div>' : `<section class="pc"><h3>Home</h3>${hasHome
      ? `<div class="phome"><span class="hv"></span><b class="hn"></b></div>`
      : `<p class="soft">Not set yet.</p>`}</section>`
    + `</div>`
    + linkHtml(prof)
    + `<section class="pc picon"><h3>Icon</h3>${deps.cooked.length ? '<div class="pick"></div>' : '<p class="soft">Cook a dish to use it as your icon.</p>'}</section>`
    + `<div class="pfoot"><span class="soft">${since ? `Cooking since ${esc(since)}` : ''}</span>`
    + `<button class="mb sm" data-a="menu">Main menu</button><button class="mb sm" data-a="out">Sign out</button></div>`
    + `</div>`);
  el.querySelector('.pav')!.append(deps.avatar());
  if (fav) {
    drawFav = () => {
      const f = flagPole(fav.id, true), { cv, c } = canvas(f.width, f.height);
      c.drawImage(f, 0, 0);
      el.querySelector('.fb')?.replaceChildren(asEl(cv, '', 3));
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
  for (const o of grid ? deps.cooked : []) {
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
  const on = (a: string, f: () => void) => el.querySelectorAll<HTMLElement>(`[data-a="${a}"]`).forEach(b => { b.onclick = f; });
  on('edit', () => { close(); showChefForm(false); });
  on('menu', () => { close(); showMenu(); });
  on('out', () => void signOut());
  on('copy', () => void copyLink(`${location.origin}/@${prof!.username}`).then(ok => deps.toast(ok ? 'Link copied.' : 'Could not copy. Select the link instead.')));
  el.hidden = false;
  drawBunting = () => { const b = el.querySelector('.bunt'); if (b?.clientWidth) b.replaceChildren(asEl(bunting(buntingOf(), b.clientWidth >> 1))); };
  drawBunting();
  void play(el.querySelector('.bunt') ?? el.querySelector('.pid')!, [{ transform: 'translateY(-16px)', opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 260);
  stagger(el.querySelectorAll('.pid, .st, .pc, .pfoot'), 35);
  fillBar(el.querySelector<HTMLElement>('.plv .xp i'), 200);
  // the four numbers count up together
  const nums = [...el.querySelectorAll('.st b')], vals = stats().map(x => x[1]);
  void tween(600, u => nums.forEach((b, i) => { b.textContent = num(Math.round(vals[i] * (1 - (1 - u) ** 3))); }));
}
