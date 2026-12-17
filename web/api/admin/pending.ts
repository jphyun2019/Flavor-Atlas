import { isAdmin, route } from '../_lib/http.js';
import { getPending } from '../_lib/queue.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({ GET: (_req, uid) => getPending(supabaseStore(), isAdmin(uid)) });
