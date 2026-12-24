// Every admin endpoint in one function (the Hobby plan allows 12 per deployment). vercel.json
// rewrites /api/admin/<path> here with ?route=<path>; each action still checks isAdmin.
import { anthropicModel } from './_lib/ai.js';
import { postRecompute } from './_lib/handlers.js';
import { body, isAdmin, json, route } from './_lib/http.js';
import { adminDish, adminSprite, getPending } from './_lib/queue.js';
import { adminReport } from './_lib/reports.js';
import { supabaseStore } from './_lib/supabaseStore.js';

const now = () => new Date().toISOString();

const routes = {
  pending: route({ GET: (_req, uid) => getPending(supabaseStore(), isAdmin(uid)) }),
  recompute: route({ POST: (_req, uid) => postRecompute(supabaseStore(), isAdmin(uid), now()) }),
  dishes: (id: string) => route({ POST: async (req, uid) => adminDish(supabaseStore(), anthropicModel, uid, id, await body(req), now(), isAdmin(uid)) }),
  reports: (id: string) => route({ POST: async (req, uid) => adminReport(supabaseStore(), id, await body(req), now(), isAdmin(uid)) }),
  sprites: (id: string) => route({ POST: async (req, uid) => adminSprite(supabaseStore(), anthropicModel, uid, id, await body(req), now(), isAdmin(uid)) }),
};

/** The admin path after /api/admin/, split; null when its percent escapes are broken. */
export function adminPath(url: string): string[] | null {
  const u = new URL(url);
  const raw = u.searchParams.get('route') ?? u.pathname.replace(/^\/api\/admin\/?/, '');
  try { return raw.split('/').filter(Boolean).map(decodeURIComponent); } catch { return null; }
}

export default {
  async fetch(req: Request): Promise<Response> {
    const p = adminPath(req.url);
    const notFound = json({ status: 404, body: { error: 'not found' } });
    if (!p) return notFound;
    if (p.length === 1 && (p[0] === 'pending' || p[0] === 'recompute')) return routes[p[0]].fetch(req);
    if (p.length === 2 && (p[0] === 'dishes' || p[0] === 'sprites' || p[0] === 'reports')) return routes[p[0]](p[1]).fetch(req);
    return notFound;
  },
};
