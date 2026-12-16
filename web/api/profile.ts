import { patchProfile } from './_lib/handlers';
import { body, route } from './_lib/http';
import { supabaseStore } from './_lib/supabaseStore';

export default route({ PATCH: async (req, uid) => patchProfile(supabaseStore(), uid, await body(req)) });
