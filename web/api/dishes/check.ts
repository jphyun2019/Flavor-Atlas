import { anthropicModel, type Model } from '../_lib/ai.js';
import { checkDish } from '../_lib/dishCheck.js';
import { body, isAdmin, route } from '../_lib/http.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  POST: async (req, uid) => {
    let m: Model;
    try { m = anthropicModel(); } catch { return { status: 503, body: { error: 'proposals_closed' } }; }
    return checkDish(supabaseStore(), m, uid, await body(req), new Date().toISOString(), isAdmin(uid));
  },
});
