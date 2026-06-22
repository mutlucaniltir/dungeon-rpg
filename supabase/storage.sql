-- ============================================================
-- OnlyRPG — Phase 4 storage setup (maps & token images)
-- Run in Supabase → SQL Editor → New query → Run.
-- (Or create a public bucket named "assets" via the Storage UI instead.)
-- ============================================================

-- Public bucket so images load via plain URL on every player's screen.
insert into storage.buckets (id, name, public)
values ('assets', 'assets', true)
on conflict (id) do nothing;

-- Any signed-in user may upload; anyone may read (bucket is public).
drop policy if exists "auth upload assets" on storage.objects;
drop policy if exists "public read assets" on storage.objects;
drop policy if exists "owner delete assets" on storage.objects;

create policy "auth upload assets" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'assets');

create policy "public read assets" on storage.objects
  for select
  using (bucket_id = 'assets');

create policy "owner delete assets" on storage.objects
  for delete to authenticated
  using (bucket_id = 'assets' and owner = auth.uid());
