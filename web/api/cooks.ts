import { postCook } from './_lib/handlers.js';
import { body, route } from './_lib/http.js';
import { supabaseStore } from './_lib/supabaseStore.js';

export default route({ POST: async (req, uid) => postCook(supabaseStore(), uid, await body(req), new Date().toISOString()) });
