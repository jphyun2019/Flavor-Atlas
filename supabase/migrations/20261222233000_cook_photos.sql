-- Photos on cooks: one private file per cook, its path in cooks.photo_path.
-- Spec: docs/superpowers/specs/2026-12-22-cook-photos-design.md
-- Files are written and deleted only by the server (service role); there is no write policy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cook-photos', 'cook-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Paths are <player>/<cook>/<random>.jpg: a player reads only their own folder.
create policy "own cook photos" on storage.objects for select to authenticated using (
  bucket_id = 'cook-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);
