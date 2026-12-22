# Photos on cooks

One optional photo per cook, added while logging it or later from the dish card. Only its owner can
see it. The share cards (Phase 8) will use it.

## Goals and limits

- A photo never affects points, and a failed photo never loses a cook.
- It must stay inside the Supabase free plan: one photo per cook, shrunk before it is sent.
- Out of scope: several photos per cook, cropping, showing photos to others, and judging a photo.

## Approaches

1. **The browser shrinks the photo and sends it to our endpoint, which checks and stores it (chosen).**
   Keeps the rule that clients never write. Vercel's request limit (4.5 MB) is no problem at this size.
2. The browser uploads straight to Supabase with a signed upload link. Allows bigger files, but the
   server would only see the file after it is stored. Not needed for shrunk photos.
3. A public bucket. Simpler links, but anyone with a link could open a photo forever.

## Design

- **Browser** (`web/src/photo.ts`): redraws the photo as a JPEG with a longest side of 1600 px (enough
  for a 1080 px wide share card). Any image the browser can open is accepted.
- **Endpoint:** `PATCH /api/cooks/:id`. A body of type `image/jpeg` sets or replaces the photo;
  `{ "photo": null }` removes it. It shares the function of `DELETE /api/cooks/:id`, because the Vercel
  plan allows 12 functions.
- **Checks** (`web/api/_lib/photo.ts`): own cook, at most 2 MB, a real JPEG with sides of at most
  2048 px. Metadata such as the GPS position is cut out of the file, whatever the browser sent.
- **Storage:** private bucket `cook-photos`, path `<player>/<cook>/<random>.jpg`, kept in
  `cooks.photo_path`. Players may read files under their own id and nothing else; there is no write
  policy. The site shows photos through links that expire after an hour.
- **Lifetime:** replacing or removing a photo, or deleting its cook, deletes the file.
- **Logging:** the cook is saved first, then the photo. If the photo fails, the cook stays and a
  message says to add it from the dish card.
