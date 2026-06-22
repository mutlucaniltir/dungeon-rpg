-- ============================================================
-- OnlyRPG — schema v14 (light sources & darkness)
-- Roadmap Tier D2 (see ../FEATURE-ROADMAP.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- Also persists token vision/light radii (vision was previously app-only).
-- ============================================================

-- Per-token sight + emitted light radii (feet). vision null = client default.
alter table tokens add column if not exists vision int;
alter table tokens add column if not exists light  int not null default 0;

-- Per-scene darkness: when on, vision needs light (rides scenes realtime).
alter table scenes add column if not exists dark boolean not null default false;

-- Placed light sources (torches, lamps, braziers).
create table if not exists lights (
  id         uuid primary key default gen_random_uuid(),
  scene_id   uuid not null references scenes(id) on delete cascade,
  x double precision not null,
  y double precision not null,
  radius double precision not null default 40, -- feet
  color  text default '#ffd9a0',
  created_at timestamptz default now()
);

alter table lights enable row level security;

drop policy if exists "read lights" on lights;
create policy "read lights" on lights for select to authenticated
  using (is_member_scene(scene_id) or is_gm_scene(scene_id));

drop policy if exists "gm insert lights" on lights;
create policy "gm insert lights" on lights for insert to authenticated
  with check (is_gm_scene(scene_id));

drop policy if exists "gm update lights" on lights;
create policy "gm update lights" on lights for update to authenticated
  using (is_gm_scene(scene_id)) with check (is_gm_scene(scene_id));

drop policy if exists "gm delete lights" on lights;
create policy "gm delete lights" on lights for delete to authenticated
  using (is_gm_scene(scene_id));

alter table lights replica identity full;
do $$
begin
  alter publication supabase_realtime add table lights;
exception when duplicate_object then null;
end $$;
