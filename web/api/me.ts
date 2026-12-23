import { getMe, postQuest } from './_lib/handlers.js';
import { body, isAdmin, route } from './_lib/http.js';
import { supabaseStore } from './_lib/supabaseStore.js';

/** `?today=2027-01-04`: the player's own calendar day, which decides their quest week and month. */
const today = (req: Request) => new URL(req.url).searchParams.get('today');

export default route({
  GET: (req, uid, who) => getMe(supabaseStore(), uid, new Date().toISOString(), who.name, isAdmin(uid), today(req)),
  POST: async (req, uid) => postQuest(supabaseStore(), uid, await body(req), new Date().toISOString(), today(req)),
});
