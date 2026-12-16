import { postDish } from './_lib/handlers';
import { body, isAdmin, route } from './_lib/http';
import { supabaseStore } from './_lib/supabaseStore';

export default route({ POST: async (req, uid) => postDish(supabaseStore(), uid, await body(req), isAdmin(uid)) });
