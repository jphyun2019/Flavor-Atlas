import { deleteCook } from '../_lib/handlers.js';
import { lastSegment, route } from '../_lib/http.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  DELETE: (req, uid) => deleteCook(supabaseStore(), uid, lastSegment(req), new Date().toISOString()),
});
