import { deleteCook } from '../_lib/handlers.js';
import { body, bytes, lastSegment, route } from '../_lib/http.js';
import { PHOTO_BYTES, setPhoto } from '../_lib/photo.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  DELETE: (req, uid) => deleteCook(supabaseStore(), uid, lastSegment(req), new Date().toISOString()),
  // an image/jpeg body sets the cook's photo, { "photo": null } removes it
  PATCH: async (req, uid) => {
    if ((req.headers.get('content-type') ?? '').startsWith('image/jpeg')) {
      const file = await bytes(req, PHOTO_BYTES);
      if (!file) return { status: 413, body: { error: 'that photo is empty or too big' } };
      return setPhoto(supabaseStore(), uid, lastSegment(req), file);
    }
    const b = await body(req) as { photo?: unknown } | null | undefined;
    if (b?.photo !== null) return { status: 400, body: { error: 'expected a JPEG or { photo: null }' } };
    return setPhoto(supabaseStore(), uid, lastSegment(req), null);
  },
});
