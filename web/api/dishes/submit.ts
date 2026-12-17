import { submitDish } from '../_lib/dishCheck.js';
import { body, isAdmin, route } from '../_lib/http.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  POST: async (req, uid) => submitDish(supabaseStore(), uid, await body(req), new Date().toISOString(), isAdmin(uid)),
});
