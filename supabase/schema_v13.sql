-- ============================================================
-- OnlyRPG — schema v13 (dynamic lighting & line-of-sight vision)
-- Roadmap Tier D1 (see ../FEATURE-ROADMAP.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- Walls are GM-authored, scene-scoped segments (and doors). Clients read
-- them and compute each viewer's visibility locally — only the walls sync.
-- ============================================================

create table if not exists walls (
  id         uuid primary key default gen_random_uuid(),
  scene_id   uuid not null references scenes(id) on delete cascade,
  kind       text not null default 'wall', -- 'wall' | 'door'
  x1 double precision not null,
  y1 double precision not null,
  x2 double precision not null,
  y2 double precision not null,
  open       boolean not null default false, -- doors: open doors don't block
  created_at timestamptz default now()
);

alter table walls enable row level security;

-- Members read walls (needed to compute their own vision); only the GM edits.
drop policy if exists "read walls" on walls;
create policy "read walls" on walls for select to authenticated
  using (is_member_scene(scene_id) or is_gm_scene(scene_id));

drop policy if exists "gm insert walls" on walls;
create policy "gm insert walls" on walls for insert to authenticated
  with check (is_gm_scene(scene_id));

drop policy if exists "gm update walls" on walls;
create policy "gm update walls" on walls for update to authenticated
  using (is_gm_scene(scene_id)) with check (is_gm_scene(scene_id));

drop policy if exists "gm delete walls" on walls;
create policy "gm delete walls" on walls for delete to authenticated
  using (is_gm_scene(scene_id));

alter table walls replica identity full;
do $$
begin
  alter publication supabase_realtime add table walls;
exception when duplicate_object then null;
end $$;

-- Per-scene toggle for dynamic lighting (rides the existing scenes realtime).
alter table scenes add column if not exists los_enabled boolean not null default false;
