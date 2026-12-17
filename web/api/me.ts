import { getMe } from './_lib/handlers.js';
import { isAdmin, route } from './_lib/http.js';
import { supabaseStore } from './_lib/supabaseStore.js';

export default route({ GET: (_req, uid, who) => getMe(supabaseStore(), uid, new Date().toISOString(), who.name, isAdmin(uid)) });
