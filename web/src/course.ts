// How a course looks on every page: its route with eight stops, what the next cook pays, and which dishes count.
// Its progress and pay come from the server's save (game/course.ts).
import { D, esc } from './core';
import { coinHtml } from './quests';
import { route, sBoat } from './paperart';
import { imgHtml } from './pix';
import { currentState } from './player';
import { STAPLE_COOKS, COURSE_COIN, COURSE_COOKS, COURSE_DONE_XP, COURSE_XP } from './game/tables';
import { activeCourses, isDone, type Course } from './game/course';

export const landName = (id: string): string => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
/** The courses being sailed: one, or two from the level that opens a second. The one set last comes first. */
export const sailing = (): Course[] => activeCourses(currentState().courses);

/** The strip of route with the boat where it is now. */
export const marksHtml = (n: number): string => imgHtml(route(n), 'px cmk').replace('alt=""', `alt="${n} of ${COURSE_COOKS} cooks"`);
export const payHtml = (xp: number): string => `<span class="np">+${xp} XP${coinHtml(COURSE_COIN).replace('>', '>+')}</span>`;
/** What the next cook on this course adds; the last one brings the bonus. */
export const nextPay = (c: Course): string => payHtml(COURSE_XP + (c.n === COURSE_COOKS - 1 ? COURSE_DONE_XP : 0));

/** The course a cook of this dish would count toward, when it is dated `day` (the player's calendar). */
export function countsFor(dish: { id: string; cuisine: string; status: string }, day: string): Course | null {
  const c = sailing().find(x => x.land === dish.cuisine);
  if (!c || isDone(c) || dish.status !== 'live' || (currentState().dishes[dish.id]?.rewarded ?? 0) >= STAPLE_COOKS) return null;
  return c.legs.some(l => !l.to && day >= l.day) ? c : null;
}

/** The course on the quests page and in the list under the name. */
export const courseCard = (c: Course, flag: string): string => `<section class="qset"><button class="tc qc cc sea" data-land="${esc(c.land)}"><span class="qi">${flag}</span>`
  + `<span class="td">${esc(landName(c.land))} course</span>${marksHtml(c.n)}<span class="qp">Next cook ${nextPay(c)}</span></button></section>`;
export const courseRow = (c: Course): string => `<section class="qset"><h3>${imgHtml(sBoat(), 'px sg')}Course</h3><div class="q"><span class="qt">${esc(landName(c.land))}</span><i><b style="width:${(c.n / COURSE_COOKS) * 100}%"></b></i><em>${c.n}/${COURSE_COOKS}</em></div></section>`;
