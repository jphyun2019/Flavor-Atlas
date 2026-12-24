import { waitUntil } from '@vercel/functions';
import { anthropicModel } from '../_lib/ai.js';
import { deleteCook, setPrivate } from '../_lib/handlers.js';
import { body, bytes, lastSegment, route } from '../_lib/http.js';
import { checkPhoto } from '../_lib/photoCheck.js';
import { PHOTO_BYTES, setPhoto } from '../_lib/photo.js';
import { supabaseStore } from '../_lib/supabaseStore.js';

export default route({
  DELETE: (req, uid) => deleteCook(supabaseStore(), uid, lastSegment(req), new Date().toISOString()),
  // an image/jpeg body sets the cook's photo, { "photo": null } removes it, { "private": true } keeps the cook out of the feed
  PATCH: async (req, uid) => {
    if ((req.headers.get('content-type') ?? '').startsWith('image/jpeg')) {
      const file = await bytes(req, PHOTO_BYTES);
      if (!file) return { status: 413, body: { error: 'that photo is empty or too big' } };
      const s = supabaseStore(), id = lastSegment(req), r = await setPhoto(s, uid, id, file);
      // followers see the drawn dish until the photo has been looked at
      if (r.status === 200) waitUntil(checkPhoto(s, anthropicModel, id, new Date().toISOString()).catch(e => console.error('photo not checked', id, e)));
      return r;
    }
    const b = await body(req) as { photo?: unknown; private?: unknown } | null | undefined;
    if (b?.private !== undefined) return setPrivate(supabaseStore(), uid, lastSegment(req), b.private);
    if (b?.photo !== null) return { status: 400, body: { error: 'expected a JPEG or { photo: null } or { private }' } };
    return setPhoto(supabaseStore(), uid, lastSegment(req), null);
  },
});
