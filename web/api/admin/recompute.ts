import { postRecompute } from '../_lib/handlers';
import { isAdmin, route } from '../_lib/http';
import { supabaseStore } from '../_lib/supabaseStore';

export default route({ POST: (_req, uid) => postRecompute(supabaseStore(), isAdmin(uid), new Date().toISOString()) });
