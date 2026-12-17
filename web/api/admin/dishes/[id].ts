import { anthropicModel } from '../../_lib/ai.js';
import { body, isAdmin, lastSegment, route } from '../../_lib/http.js';
import { adminDish } from '../../_lib/queue.js';
import { supabaseStore } from '../../_lib/supabaseStore.js';

export default route({
  POST: async (req, uid) => adminDish(supabaseStore(), anthropicModel, uid, lastSegment(req), await body(req), new Date().toISOString(), isAdmin(uid)),
});
