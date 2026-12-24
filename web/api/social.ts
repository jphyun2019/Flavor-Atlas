// Every page about other chefs in one function (the Hobby plan allows 12 per deployment). vercel.json rewrites
// /api/social/<path> here with ?route=<path>. chef, page, card and open (one postcard) are open to anyone and the same for everyone;
// all the others need a sign-in and are never kept.
import { waitUntil } from '@vercel/functions';
import { anthropicModel } from './_lib/ai.js';
import { countsFor, getChefs, getFeed, getLook, getMail, getMine, getPeople, getPosted, getView, onePost, postAnswer, postBlock, postFollow, postLike, postReport, postSave, postSeenNow } from './_lib/feed.js';
import { body, json, openRoute, route } from './_lib/http.js';
import { getRecap } from './_lib/recap.js';
import { retryPhotos } from './_lib/photoCheck.js';
import { cardOf, cardOfPost, findChef, linkPage } from './_lib/social.js';
import { supabaseStore } from './_lib/supabaseStore.js';

const SECONDS = 60;
const none = () => json({ status: 404, body: { error: 'no chef here' } });
const now = () => new Date().toISOString();
const param = (req: Request, name: string) => new URL(req.url).searchParams.get(name);

const signedIn: Record<string, ReturnType<typeof route>> = {
  mail: route({ GET: (_req, uid) => getMail(supabaseStore(), uid) }),
  feed: route({ GET: (req, uid) => getFeed(supabaseStore(), uid, param(req, 'before')) }),
  mine: route({ GET: (req, uid) => getMine(supabaseStore(), uid, param(req, 'before')) }),
  chefs: route({ GET: (req, uid) => getChefs(supabaseStore(), uid, param(req, 'q')) }),
  people: route({ GET: (_req, uid) => getPeople(supabaseStore(), uid) }),
  seen: route({ POST: async (_req, uid) => {
    const s = supabaseStore(), at = now(), r = await postSeenNow(s, uid, at);
    waitUntil(retryPhotos(s, anthropicModel, uid, at).catch(e => console.error('photos not checked', e)));
    return r;
  } }),
  follow: route({ POST: async (req, uid) => postFollow(supabaseStore(), uid, await body(req), now()) }),
  answer: route({ POST: async (req, uid) => postAnswer(supabaseStore(), uid, await body(req), now()) }),
  like: route({ POST: async (req, uid) => postLike(supabaseStore(), uid, await body(req), now()) }),
  save: route({ POST: async (req, uid) => postSave(supabaseStore(), uid, await body(req), now()) }),
  block: route({ POST: async (req, uid) => postBlock(supabaseStore(), uid, await body(req), now()) }),
  report: route({ POST: async (req, uid) => postReport(supabaseStore(), uid, await body(req), now()) }),
};

export default {
  async fetch(req: Request): Promise<Response> {
    const u = new URL(req.url), [what, name = '', more, ...rest] = (u.searchParams.get('route') ?? u.pathname.replace(/^\/api\/social\/?/, '')).split('/');
    if (!name && Object.hasOwn(signedIn, what)) return signedIn[what].fetch(req);
    if (what === 'look' && name && more === undefined) return route({ GET: (_req, uid) => getLook(supabaseStore(), uid, name) }).fetch(req);
    if (what === 'posted' && name && more === undefined) return route({ GET: (_req, uid) => getPosted(supabaseStore(), uid, name) }).fetch(req);
    if (what === 'recap' && name && more === undefined) return route({ GET: (_req, uid) => getRecap(supabaseStore(), uid, name) }).fetch(req);
    if (what === 'view' && name && more === undefined) return route({ GET: (_req, uid) => getView(supabaseStore(), uid, name) }).fetch(req);
    if (rest.length || !['chef', 'page', 'card', 'open'].includes(what) || (more !== undefined && !['page', 'card'].includes(what))) return json({ status: 404, body: { error: 'not found' } });
    return openRoute(req, SECONDS, async () => {
      const s = supabaseStore(), png = (b: Uint8Array) => new Response(b as BodyInit, { headers: { 'Content-Type': 'image/png', 'X-Robots-Tag': 'noindex' } });
      // one postcard of a public chef, for someone signed out
      if (what === 'open') { const post = await onePost(s, null, name); return post ? { status: 200, body: { post } } : none(); }
      const found = await findChef(s, what === 'card' ? name.replace(/\.png$/, '') : name);
      if (!found) return none();
      if (what === 'chef') return { status: 200, body: { chef: found.chef, ...(await countsFor(s, found.id)) } };
      // a postcard that is gone, or is not this chef's, shows the chef
      const one = more ? await onePost(s, null, more.replace(/\.png$/, '')) : null, post = one?.chef.username === found.chef.username ? one : undefined;
      if (what === 'page') return new Response(linkPage(found.chef, u.origin, post), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
      return png(post ? cardOfPost(post) : cardOf(found));
    });
  },
};
