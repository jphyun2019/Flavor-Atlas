import { postIngredient } from './_lib/handlers';
import { body, isAdmin, route } from './_lib/http';
import { supabaseStore } from './_lib/supabaseStore';

export default route({ POST: async (req, uid) => postIngredient(supabaseStore(), uid, await body(req), isAdmin(uid)) });
