import { postCook } from './_lib/handlers';
import { body, route } from './_lib/http';
import { supabaseStore } from './_lib/supabaseStore';

export default route({ POST: async (req, uid) => postCook(supabaseStore(), uid, await body(req), new Date().toISOString()) });
