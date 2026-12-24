// Two pages about progress: what each chef level opens (from the name tag) and what the star total gives the
// map (from the star count), with the switches of its effects. Numbers come from the saved progress.
import { closeX } from './art';
import { esc } from './core';
import { goldStar } from './flagpole';
import { OPENINGS } from './game/levels';
import { MAP_REWARDS, onMap, starsEver } from './game/mapstars';
import { MAP_STARS, RANKS } from './game/tables';
import { stagger } from './motion';
import { lockHtml, mapRewardHtml, openedHtml } from './opens';
import { asEl, imgHtml } from './pix';
import { currentState, player } from './player';
import { mailOn, turnMail } from './mailboats';
import { SWITCHES, isOn, turn, type Switch } from './sky';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const num = (n: number) => n.toLocaleString('en-US');
const head = (title: string, more = '') => `<div class="bh"><h2>${title}</h2>${more}<button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`;
/** Levels that share a rank. */
const PER_RANK = 5;

export async function openLevels(): Promise<void> {
  const el = $('#levels'), lv = currentState().level, at = Math.floor((lv.level - 1) / PER_RANK);
  const ranks = RANKS.map((rank, i) => {
    const from = i * PER_RANK + 1, to = from + PER_RANK - 1;
    const rows = OPENINGS.filter(o => o.level >= from && o.level <= to)
      .map(o => `<div class="nx${o.level > lv.level ? ' off' : ''}">${o.level > lv.level ? lockHtml(o.level) : `<span class="lvn">Level ${o.level}</span>`}<span>${openedHtml([o], Infinity)}</span></div>`).join('');
    return `<section${i === at ? ' class="now"' : ''}><h3>${esc(rank)}<span class="soft">Levels ${from} to ${to}</span></h3>${rows}</section>`;
  }).join('');
  el.innerHTML = head('Levels', player().signedIn ? '<button class="mb sm" data-a="share">Share my rank</button>' : '') + `<div class="cb lvs">${ranks}</div>`;
  el.hidden = false;
  // past the first rank, start at the chef's own
  const box = el.querySelector<HTMLElement>('.lvs')!, now = el.querySelector<HTMLElement>('.now');
  if (at > 0 && now) box.scrollTop = now.getBoundingClientRect().top - box.getBoundingClientRect().top - 16;
  if (!el.classList.contains('turning')) stagger(box.children, 30);
}

export async function openStars(): Promise<void> {
  const el = $('#starRoom'), n = starsEver(currentState());
  const rows = MAP_REWARDS.map(r => {
    const on = onMap(r, n);
    return `<div class="nx${on ? '' : ' off'}"><span class="ms">${imgHtml(goldStar(), 'px')}${MAP_STARS[r]}</span><span>${mapRewardHtml(r)}</span>`
      + (!on ? `<span class="soft">${n} / ${MAP_STARS[r]}</span>` : SWITCHES.includes(r) ? `<button class="mb sm" data-sw="${r}" aria-pressed="${isOn(r)}">${isOn(r) ? 'On' : 'Off'}</button>` : '<span class="soft">Reached</span>') + '</div>';
  }).join('');
  el.innerHTML = head('Stars') + `<div class="cb lvs"><div class="stt"><b>${num(n)} ${n === 1 ? 'star' : 'stars'}</b><span class="soft one">from every land</span></div><section>${rows}</section><section><h3>Post</h3><div class="nx"><span class="grow">Boats that bring postcards</span><button class="mb sm" data-sw="mail" aria-pressed="${mailOn()}">${mailOn() ? 'On' : 'Off'}</button></div></section></div>`;
  el.querySelector('.stt')!.prepend(asEl(goldStar(), '', 4));
  el.hidden = false;
  if (!el.classList.contains('turning')) stagger(el.querySelectorAll('.stt, .nx'), 30);
}

export function initLevelPages(): void {
  for (const id of ['#levels', '#starRoom']) $(id).addEventListener('click', e => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-sw]');
    if (t.closest('.x')) { $(id).hidden = true; return; }
    if (t.closest('[data-a="share"]')) void import('./sharesheet').then(m => m.shareRank());
    if (!b) return;
    const mail = b.dataset.sw === 'mail', r = b.dataset.sw as Switch;
    if (mail) turnMail(!mailOn()); else turn(r, !isOn(r));
    const on = mail ? mailOn() : isOn(r);
    b.textContent = on ? 'On' : 'Off';
    b.setAttribute('aria-pressed', String(on));
  });
}
