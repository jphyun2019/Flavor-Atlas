import { postIngredient } from './_lib/handlers.js';
import { body, isAdmin, route } from './_lib/http.js';
import { supabaseStore } from './_lib/supabaseStore.js';

export default route({ POST: async (req, uid) => postIngredient(supabaseStore(), uid, await body(req), isAdmin(uid)) });
