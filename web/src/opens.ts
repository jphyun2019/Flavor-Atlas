// How the pages show what a chef's level opens (game/levels.ts): the lock on things still closed, and the list
// of what a level opened, in the level-up scene and on the profile. The server checks every level itself.
import { seasonsPic } from './seasons';
import { esc } from './core';
import { gridPic, itemPic } from './fleet';
import { BOATS } from './shopart';
import { iCamera, iJar, iLock, iMap, iMoon, iScroll, iShop } from './kit';
import { sBoat, sPoster, sTicket } from './paperart';
import { imgHtml } from './pix';
import { currentState } from './player';
import { isOpen, type Feature, type Opening } from './game/levels';
import { itemOf } from './game/shop';
import type { MapReward } from './game/mapstars';
import { FEATURE_LEVEL } from './game/tables';
import { lighthousePic } from './sky';
import { weatherPic } from './weather';
import { auroraPic, compassPic, serpentPic } from './wonders';

export const myLevel = (): number => currentState().level.level;
export const open = (f: Feature): boolean => isOpen(f, myLevel());

/** A padlock and the level that opens it. */
export const lockHtml = (level: number): string => `<span class="lk">${imgHtml(iLock(true), 'px')}<span><i>Level </i>${level}</span></span>`;
export const lockOf = (f: Feature): string => lockHtml(FEATURE_LEVEL[f]);

const FEATURES: Record<Feature, [name: string, pic: () => HTMLCanvasElement]> = {
  weekly: ['Weekly tasks', sTicket], photos: ['Photos on your cooks', iCamera], shop: ['The shop', iShop], monthly: ['Monthly quests', iScroll],
  pantry: ['Pantry by cuisine', iJar], course: ['Set course', iMap], bounty: ['Bounties', sPoster], swap: ['A second quest swap each month', sTicket], courses: ['Two courses at once', sBoat],
};
/** A map reward of the star total: its picture and name. */
export const MAP_NAMES: Record<MapReward, string> = { lighthouses: 'Lighthouses', night: 'Day and night', weather: 'Rain, snow and fog', aurora: 'Northern lights', seasons: 'The four seasons', serpent: 'A sea serpent', compass: 'A gold compass' };
const MAP_PICS: Record<MapReward, () => HTMLCanvasElement> = { lighthouses: lighthousePic, night: iMoon, weather: weatherPic, aurora: auroraPic, seasons: seasonsPic, serpent: serpentPic, compass: compassPic };
export const mapRewardHtml = (r: MapReward): string => `<span class="op"><span class="opp tall">${imgHtml(MAP_PICS[r](), 'px')}</span>${MAP_NAMES[r]}</span>`;
/** What some levels opened, features first: a picture and a name each, at most `max` of them. */
export function openedHtml(all: Opening[], max = 6): string {
  const one = (pic: HTMLCanvasElement, name: string) => `<span class="op"><span class="opp">${imgHtml(pic, 'px')}</span>${esc(name)}</span>`;
  const list = [...all.flatMap(o => o.features).map(f => one(FEATURES[f][1](), FEATURES[f][0])), ...all.flatMap(o => o.items).map(i => one(i in BOATS ? gridPic(BOATS[i].frames[0]) : itemPic(i, null, 2), itemOf(i)!.name))];
  const shown = list.length > max ? list.slice(0, max - 1) : list;
  return shown.join('') + (list.length > shown.length ? `<span class="op">and ${list.length - shown.length} more</span>` : '');
}
