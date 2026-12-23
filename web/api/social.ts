// Every public page in one function (the Hobby plan allows 12 per deployment). vercel.json rewrites
// /api/social/<path> here with ?route=<path>. Nothing here needs or reads a sign-in.
import { json, openRoute } from './_lib/http.js';
import { cardOf, findChef, linkPage } from './_lib/social.js';
import { supabaseStore } from './_lib/supabaseStore.js';

const SECONDS = 60;
const none = () => json({ status: 404, body: { error: 'no chef here' } });

export default {
  async fetch(req: Request): Promise<Response> {
    const u = new URL(req.url), [what, name = '', more] = (u.searchParams.get('route') ?? u.pathname.replace(/^\/api\/social\/?/, '')).split('/');
    if (more !== undefined || !['chef', 'page', 'card'].includes(what)) return json({ status: 404, body: { error: 'not found' } });
    return openRoute(req, SECONDS, async () => {
      const found = await findChef(supabaseStore(), what === 'card' ? name.replace(/\.png$/, '') : name);
      if (!found) return none();
      if (what === 'chef') return { status: 200, body: { chef: found.chef } };
      if (what === 'page') return new Response(linkPage(found.chef, u.origin), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
      return new Response(cardOf(found) as BodyInit, { headers: { 'Content-Type': 'image/png', 'X-Robots-Tag': 'noindex' } });
    });
  },
};
