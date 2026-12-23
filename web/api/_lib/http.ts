// HTTP glue for the route files: auth, body limits, JSON responses.
import type { Result } from './handlers.js';
import { serviceClient } from './supabaseStore.js';

const MAX_BODY = 8 * 1024;

export const json = (r: Result): Response =>
  Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });

export function isAdmin(uid: string): boolean {
  return (process.env.ADMIN_USER_IDS ?? '').split(',').map((s: string) => s.trim()).filter(Boolean).includes(uid);
}

export interface Caller { uid: string; name?: string }

/** The signed-in user from `Authorization: Bearer <access token>`, or null. */
async function caller(req: Request): Promise<Caller | null> {
  const m = /^Bearer ([\w.-]{20,4096})$/.exec(req.headers.get('authorization') ?? '');
  if (!m) return null;
  // getClaims verifies the JWT locally against the project's published signing keys (no Auth
  // request per call) and falls back to asking Auth only for legacy symmetric keys.
  const { data, error } = await serviceClient().auth.getClaims(m[1]);
  const c = data?.claims;
  if (error || !c || c.role !== 'authenticated' || c.is_anonymous === true || typeof c.sub !== 'string') return null;
  const meta = (c.user_metadata ?? {}) as { full_name?: unknown; name?: unknown };
  const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : undefined;
  return { uid: c.sub, name };
}

/** Parsed JSON body, or undefined when it is missing, too big or not JSON. */
export async function body(req: Request): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return undefined;
  const text = await req.text();
  if (text.length > MAX_BODY) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

/** The raw body, or undefined when it is missing or larger than `max` bytes. */
export async function bytes(req: Request, max: number): Promise<Uint8Array | undefined> {
  if (Number(req.headers.get('content-length') ?? 0) > max) return undefined;
  const b = new Uint8Array(await req.arrayBuffer());
  return b.length && b.length <= max ? b : undefined;
}

/** The last part of the request path, decoded; '' when its percent escapes are broken. */
export function lastSegment(req: Request): string {
  try { return decodeURIComponent(new URL(req.url).pathname.split('/').pop() ?? ''); } catch { return ''; }
}

type Handler = (req: Request, uid: string, who: Caller) => Promise<Result>;

/** A GET that needs no sign-in. A good answer may be kept at the edge for `seconds`; it must be the same for everyone. */
export async function openRoute(req: Request, seconds: number, answer: () => Promise<Result | Response>): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ status: 405, body: { error: 'method not allowed' } });
  try {
    const a = await answer(), r = a instanceof Response ? a : json(a);
    // browsers ask again each time, so a chef who goes private is gone within `seconds`
    if (r.status === 200) r.headers.set('Cache-Control', `public, max-age=0, s-maxage=${seconds}`);
    return r;
  } catch (e) {
    console.error(e);
    return json({ status: 500, body: { error: 'server error' } });
  }
}

/** One route file: methods it allows, each run only for a signed-in user. Errors never leak details. */
export function route(methods: Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE', Handler>>) {
  return {
    async fetch(req: Request): Promise<Response> {
      const h = methods[req.method as keyof typeof methods];
      if (!h) return json({ status: 405, body: { error: 'method not allowed' } });
      try {
        const who = await caller(req);
        if (!who) return json({ status: 401, body: { error: 'sign in first' } });
        return json(await h(req, who.uid, who));
      } catch (e) {
        console.error(e);
        return json({ status: 500, body: { error: 'server error' } });
      }
    },
  };
}
