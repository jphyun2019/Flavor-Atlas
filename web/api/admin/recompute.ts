import { postRecompute } from '../_lib/handlers.js';
import { isAdmin, route } from '../_lib/http.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({ POST: (_req, uid) => postRecompute(supabaseStore(), isAdmin(uid), new Date().toISOString()) });
