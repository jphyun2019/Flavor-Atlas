// Visiting another chef's map (/@name): the bar at the top, what stands there when the map is not open, and the
// question that opens a chef's own map to others. What a visitor may see is decided in game/publicSave.ts.
import { esc } from './core';
import { askReport } from './report';
import { follow, setBlock } from './social';
import { cover, nameProblem, onWho, suggestUsername, whoHtml } from './menu';
import { ApiError, player, saveProfile } from './player';
import { toast } from './hud';
import { fly as fly_ } from './view';
import { hubs as hubs_ } from './world';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;

export function initVisit(): void {
  const v = player().visiting!, mine = v.viewer ? 'Your map' : 'Start your own';
  $('#app').classList.add('visit');
  if (v.chef) {
    const title = `${v.chef.chefName}'s map`, bar = $('#visit');
    document.title = `${title}, Flavor Atlas`;
    bar.setAttribute('aria-label', title);
    const l = v.look, name = v.chef.chefName, at = v.chef.username;
    const draw = () => {
      bar.innerHTML = `<b>${esc(title)}</b>${l && !l.me ? (l.blocked ? '<button class="mb sm" data-a="unblock">Unblock</button>'
        : `<button class="mb sm${l.follows ? '' : ' main'}" data-a="follow">${l.follows ? 'Following' : 'Follow'}</button><button class="mb sm dots" data-a="more" aria-label="Report or block ${esc(name)}"><i></i></button>`) : ''}<a class="mb sm" href="/">${mine}</a>`;
    };
    bar.onclick = async e => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-a]');
      if (!b || !l) return;
      if (b.dataset.a === 'more') { askReport({ name, username: at, blocked: () => { l.blocked = true; l.follows = false; draw(); } }); return; }
      b.disabled = true;
      try {
        if (b.dataset.a === 'unblock') { await setBlock(at, false); l.blocked = false; }
        else { l.follows = await follow(at, !l.follows); if (l.follows) toast(`You follow ${name}. New cooks come to your Post page.`); }
      } catch (x) { toast(x instanceof ApiError && x.status === 429 ? 'That is enough following for today.' : 'That did not save. Try again.'); }
      draw();
    };
    draw();
    bar.hidden = false;
    return;
  }
  // no chef: the plain map behind a note, and the way out
  document.title = 'Flavor Atlas';
  const n = $('#note');
  n.innerHTML = `<div class="bh"><h2>${v.failed ? 'The map did not load' : 'No chef here'}</h2></div><div class="cb">`
    + `<p class="ink">${v.failed ? 'Check your connection and try again.' : v.username ? `There is no public map at @${esc(v.username)}.` : 'That is not a chef\'s address.'}</p>`
    + `<div class="ff"><span class="grow"></span>${v.failed ? '<button class="mb" data-a="again">Try again</button>' : ''}<a class="mb main" href="/">${mine}</a></div></div>`;
  n.querySelector<HTMLElement>('[data-a="again"]')?.addEventListener('click', () => location.reload());
  n.hidden = false;
  cover(true);
}

interface Hub { x: number; y: number; dishes: unknown[]; cs: { stars: number; points: number } }
/** From the whole world to the land the chef knows best, so a small screen does not open on an empty continent. */
export function flyToBest(): void {
  const best = (hubs_ as unknown as Hub[]).filter(h => h.dishes.length).sort((a, b) => b.cs.stars - a.cs.stars || b.cs.points - a.cs.points || b.dishes.length - a.dishes.length)[0];
  if (best) (fly_ as (v: { cx: number; cy: number; S: number }) => void)({ cx: best.x, cy: best.y, S: innerWidth < 700 ? 0.6 : 0.8 });
}

/** Asks a chef who signed up before maps could be visited, once, when nothing else is on the screen. */
export function askVisits(): void {
  const p = player(), prof = p.profile;
  if (!p.signedIn || p.loadFailed || !prof?.onboardedAt || prof.visibility !== null || !$('#note').hidden || !$('#party').hidden || !$('#signup').hidden || !$('#menu').hidden) return;
  const n = $('#note');
  let open = true;
  n.onclick = null;
  n.innerHTML = `<div class="bh"><h2>Let others visit?</h2></div><form class="cb cf ask" novalidate>`
    + `<p class="ink">Anyone with your link sees your map, dishes and stars under this name. Chefs who follow you get a postcard of each new cook, with its note and photo, unless you keep it private. Your home stays hidden.</p>`
    + `<label class="fr"><span class="fl1">Name</span><input name="n" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(prof.chefName ?? '')}"></label>`
    + `<label class="fr"><span class="fl1">Username</span><span class="at"><i>@</i><input name="u" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(prof.username ?? suggestUsername(prof.chefName ?? ''))}"></span></label>`
    + `<div class="fr"><span class="fl1">Who can visit</span>${whoHtml(open)}</div>`
    + `<div class="ff"><p class="ferr" role="alert"></p><button class="mb main sm">Save</button></div></form>`;
  const form = n.querySelector('form')!, field = (k: string) => form.querySelector<HTMLInputElement>(`input[name=${k}]`)!, bad = form.querySelector('.ferr')!;
  onWho(n, on => { open = on; });
  let busy = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const chefName = field('n').value.trim().replace(/\s+/g, ' '), username = field('u').value.trim().toLowerCase(), wrong = nameProblem(chefName, username);
    if (wrong) { bad.textContent = wrong.text; field(wrong.at).focus(); return; }
    busy = true;
    bad.textContent = '';
    try {
      const saved = await saveProfile({ chefName, username, visibility: open ? 'public' : 'private' });
      $('#chefName').textContent = saved.chefName ?? 'Chef';
      n.hidden = true;
      cover(false);
      toast(open ? 'Your map is open. Its link is on your profile.' : 'Only you can see your map.');
    } catch (x) {
      bad.textContent = x instanceof ApiError && x.status === 409 ? 'That username is taken. Try another.' : 'Could not save. Try again.';
    } finally { busy = false; }
  };
  n.hidden = false;
  cover(true);
}
