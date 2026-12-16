import { getMe } from './_lib/handlers';
import { route } from './_lib/http';
import { supabaseStore } from './_lib/supabaseStore';

export default route({ GET: (_req, uid) => getMe(supabaseStore(), uid, new Date().toISOString()) });
