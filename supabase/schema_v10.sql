-- ============================================================
-- OnlyRPG — Phase 10 (scenes & GM tools)
-- Run in Supabase → SQL Editor → New query → Run.
-- Requires schema_v7 … schema_v9 to have been run.
-- This file grows one section per Phase-10 sub-feature; re-running
-- it is safe (everything is "if not exists" / "or replace").
-- ============================================================

-- ---------- 1) Multiple scenes per campaign ----------
-- The campaign now points at the ONE scene the whole table is looking
-- at right now. The GM moves everyone by changing this; the change
-- rides on the existing scenes/campaigns realtime feeds.
alter table campaigns
  add column if not exists active_scene_id uuid references scenes(id) on delete set null;

-- Backfill: existing campaigns adopt their earliest scene as the live one.
update campaigns c
  set active_scene_id = (
    select s.id from scenes s
    where s.campaign_id = c.id
    order by s.created_at asc
    limit 1
  )
  where active_scene_id is null;

-- campaigns already broadcast over realtime? scenes does (v3); make sure
-- campaigns row updates reach clients so the scene switch propagates.
alter table campaigns replica identity full;
do $$
begin
  alter publication supabase_realtime add table campaigns;
exception when duplicate_object then null;
end $$;

-- GM-only scene rename/delete already covered by the v3 scenes policies
-- ("gm insert/update/delete scenes"). No new policy needed here.

-- ---------- 2) GM-only hidden layer (staged monsters & private notes) ----------
-- A hidden row is readable ONLY by the GM. Because Supabase realtime honours
-- RLS, hidden tokens/notes are never even broadcast to players until revealed.
alter table tokens      add column if not exists hidden boolean not null default false;
alter table annotations add column if not exists hidden boolean not null default false;

-- tokens: members read non-hidden; the GM reads everything.
drop policy if exists "read tokens" on tokens;
create policy "read tokens" on tokens for select to authenticated
  using (
    (is_member_scene(scene_id) and coalesce(hidden, false) = false)
    or is_gm_scene(scene_id)
  );

-- annotations: same rule (hidden = a GM-only map note).
drop policy if exists "read annos" on annotations;
create policy "read annos" on annotations for select to authenticated
  using (
    (is_member_scene(scene_id) and coalesce(hidden, false) = false)
    or is_gm_scene(scene_id)
  );

-- ---------- 3) Journal & handouts (per-player visibility) ----------
-- GM-authored notes/handouts, campaign-scoped so they persist across scenes.
-- A player reads an entry only if it's shared with everyone or with them.
create table if not exists journal_entries (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  author      uuid not null default auth.uid() references auth.users(id),
  title       text not null default 'Untitled',
  body        text not null default '',
  image_url   text,
  share_all   boolean not null default false,
  shared_with uuid[] not null default '{}',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

alter table journal_entries enable row level security;

drop policy if exists "read journal" on journal_entries;
create policy "read journal" on journal_entries for select to authenticated
  using (
    is_gm(campaign_id)
    or (is_member(campaign_id) and (share_all or auth.uid() = any(shared_with)))
  );

drop policy if exists "gm write journal" on journal_entries;
create policy "gm write journal" on journal_entries for insert to authenticated
  with check (is_gm(campaign_id) and author = auth.uid());

drop policy if exists "gm update journal" on journal_entries;
create policy "gm update journal" on journal_entries for update to authenticated
  using (is_gm(campaign_id)) with check (is_gm(campaign_id));

drop policy if exists "gm delete journal" on journal_entries;
create policy "gm delete journal" on journal_entries for delete to authenticated
  using (is_gm(campaign_id));

alter table journal_entries replica identity full;
do $$
begin
  alter publication supabase_realtime add table journal_entries;
exception when duplicate_object then null;
end $$;

-- ---------- 4) Grid alignment per scene ----------
-- size = px per cell, offsetX/Y = where the grid starts. The GM aligns it to
-- an uploaded map; the change rides on the existing scenes realtime feed.
alter table scenes
  add column if not exists grid jsonb not null
  default '{"size":64,"offsetX":0,"offsetY":0}'::jsonb;
