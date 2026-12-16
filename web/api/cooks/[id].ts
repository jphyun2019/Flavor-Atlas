import { deleteCook } from '../_lib/handlers.js';
import { route } from '../_lib/http.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  DELETE: (req, uid) => deleteCook(supabaseStore(), uid, decodeURIComponent(new URL(req.url).pathname.split('/').pop() ?? ''), new Date().toISOString()),
});
