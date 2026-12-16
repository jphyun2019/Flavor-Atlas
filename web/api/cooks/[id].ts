import { deleteCook } from '../_lib/handlers';
import { route } from '../_lib/http';
import { supabaseStore } from '../_lib/supabaseStore';

export default route({
  DELETE: (req, uid) => deleteCook(supabaseStore(), uid, decodeURIComponent(new URL(req.url).pathname.split('/').pop() ?? ''), new Date().toISOString()),
});
