// HTTP glue for the route files: auth, body limits, JSON responses.
import type { Result } from './handlers';
import { serviceClient } from './supabaseStore';

const MAX_BODY = 8 * 1024;

export const json = (r: Result): Response =>
  Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });

export function isAdmin(uid: string): boolean {
  return (process.env.ADMIN_USER_IDS ?? '').split(',').map((s: string) => s.trim()).filter(Boolean).includes(uid);
}

/** The signed-in user's id from `Authorization: Bearer <access token>`, or null. */
async function userId(req: Request): Promise<string | null> {
  const m = /^Bearer ([\w.-]{20,4096})$/.exec(req.headers.get('authorization') ?? '');
  if (!m) return null;
  const { data, error } = await serviceClient().auth.getUser(m[1]);
  return error || !data.user ? null : data.user.id;
}

/** Parsed JSON body, or undefined when it is missing, too big or not JSON. */
export async function body(req: Request): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return undefined;
  const text = await req.text();
  if (text.length > MAX_BODY) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

type Handler = (req: Request, uid: string) => Promise<Result>;

/** One route file: methods it allows, each run only for a signed-in user. Errors never leak details. */
export function route(methods: Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE', Handler>>) {
  return {
    async fetch(req: Request): Promise<Response> {
      const h = methods[req.method as keyof typeof methods];
      if (!h) return json({ status: 405, body: { error: 'method not allowed' } });
      try {
        const uid = await userId(req);
        if (!uid) return json({ status: 401, body: { error: 'sign in first' } });
        return json(await h(req, uid));
      } catch (e) {
        console.error(e);
        return json({ status: 500, body: { error: 'server error' } });
      }
    },
  };
}
