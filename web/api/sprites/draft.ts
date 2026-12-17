import { anthropicModel } from '../_lib/ai.js';
import { body, isAdmin, route } from '../_lib/http.js';
import { postSpriteDraft } from '../_lib/spriteGen.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  POST: async (req, uid) => postSpriteDraft(supabaseStore(), anthropicModel, uid, await body(req), new Date().toISOString(), isAdmin(uid)),
});
