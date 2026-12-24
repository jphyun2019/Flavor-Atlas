// Reported postcards and chefs, for the admin page: look, then hide or keep.
import type { Result } from './handlers.js';
import type { Store } from './store.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const err = (status: number, error: string): Result => ({ status, body: { error } });

export interface Reported { kind: 'post' | 'chef'; id: string; chef: string; username: string; dish: string | null; note: string | null; photo: string | null; hidden: boolean; reasons: string[]; at: string }

const groups = async (s: Store) => {
  const by = new Map<string, { kind: 'post' | 'chef'; id: string; reasons: string[]; at: string }>();
  for (const r of await s.openReports()) {
    const kind = r.post ? 'post' : 'chef', id = (r.post ?? r.chef)!, g = by.get(kind + id);
    if (g) g.reasons.push(r.reason); else by.set(kind + id, { kind, id, reasons: [r.reason], at: r.createdAt });
  }
  return [...by.values()];
};

/** Things waiting for the admin: proposed dishes and reported pages. */
export async function waitingFor(s: Store): Promise<number> {
  const [dishes, reports] = await Promise.all([s.pendingDishes(), groups(s)]);
  return dishes.length + reports.length;
}

export async function reportsOf(s: Store): Promise<Reported[]> {
  const gs = await groups(s);
  if (!gs.length) return [];
  const posts = new Map((await s.postsById(gs.filter(g => g.kind === 'post').map(g => g.id))).map(p => [p.id, p]));
  const [cooks, dishes, people] = await Promise.all([
    s.cooksById([...posts.values()].map(p => p.cook)), s.dishes([...new Set([...posts.values()].map(p => p.dish))]),
    s.profilesById([...new Set(gs.map(g => (g.kind === 'post' ? posts.get(g.id)?.player : g.id)).filter((x): x is string => !!x))]),
  ]);
  const links = await s.photoLinks(cooks.flatMap(c => c.photo ?? []));
  return gs.flatMap((g): Reported[] => {
    const post = posts.get(g.id), who = people.find(p => p.id === (g.kind === 'post' ? post?.player : g.id));
    if (!who || (g.kind === 'post' && !post)) return [];
    const cook = post && cooks.find(c => c.id === post.cook);
    return [{ ...g, chef: who.chefName ?? '', username: who.username ?? '', dish: post ? dishes.find(d => d.id === post.dish)?.name ?? post.dish : null,
      note: cook?.note ?? null, photo: cook?.photo ? links.get(cook.photo) ?? null : null, hidden: !!(post ? post.hiddenAt : who.hiddenAt) }];
  });
}

/** POST /api/admin/reports/:id { kind: 'post' | 'chef', action: 'hide' | 'keep' } */
export async function adminReport(s: Store, id: string, body: unknown, now: string, admin: boolean): Promise<Result> {
  if (!admin) return err(403, 'admin only');
  const b = (body ?? {}) as { kind?: unknown; action?: unknown };
  if ((b.kind !== 'post' && b.kind !== 'chef') || (b.action !== 'hide' && b.action !== 'keep')) return err(400, 'expected { kind, action }');
  if (!UUID.test(id)) return err(404, 'no such report');
  const at = b.action === 'hide' ? now : null;
  if (b.kind === 'post') await s.patchPost(id, { hiddenAt: at }); else await s.hideChef(id, at);
  await s.resolveReports(b.kind === 'post' ? { post: id } : { chef: id }, now);
  return { status: 200, body: { ok: true } };
}
