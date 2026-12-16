import { patchProfile } from './_lib/handlers.js';
import { body, route } from './_lib/http.js';
import { supabaseStore } from './_lib/supabaseStore.js';

export default route({ PATCH: async (req, uid) => patchProfile(supabaseStore(), uid, await body(req), new Date().toISOString()) });
