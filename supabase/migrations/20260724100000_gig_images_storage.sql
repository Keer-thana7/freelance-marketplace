-- Supabase Storage: gig-images bucket with public read access
-- Run in Supabase SQL Editor if not applied via CLI.

insert into storage.buckets (id, name, public)
values ('gig-images', 'gig-images', true)
on conflict (id) do update set public = excluded.public;

create policy "gig_images_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'gig-images');

create policy "gig_images_authenticated_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'gig-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "gig_images_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'gig-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'gig-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "gig_images_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'gig-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
