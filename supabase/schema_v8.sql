-- ============================================================
-- OnlyRPG — Phase 8 (synced drawings, token statuses,
--                    damage proposals, owner token delete)
-- Run in Supabase → SQL Editor → New query → Run.
-- Requires schema_v7.sql and schema_v7_1.sql to have been run.
-- ============================================================

-- ---------- 1) Synced annotations (drawings + text labels) ----------
create table if not exists annotations (
  id         uuid primary key default gen_random_uuid(),
  scene_id   uuid not null references scenes(id) on delete cascade,
  owner      uuid not null default auth.uid() references auth.users(id),
  kind       text not null,           -- 'line' | 'text'
  data       jsonb not null,          -- {points,width,color} or {x,y,text,color}
  created_at timestamptz default now()
);

alter table annotations enable row level security;

drop policy if exists "read annos" on annotations;
create policy "read annos" on annotations for select to authenticated
  using (is_member_scene(scene_id));

drop policy if exists "insert own annos" on annotations;
create policy "insert own annos" on annotations for insert to authenticated
  with check (owner = auth.uid() and is_member_scene(scene_id));

drop policy if exists "delete own or gm annos" on annotations;
create policy "delete own or gm annos" on annotations for delete to authenticated
  using (owner = auth.uid() or is_gm_scene(scene_id));

alter table annotations replica identity full;
do $$
begin
  alter publication supabase_realtime add table annotations;
exception when duplicate_object then null;
end $$;

-- ---------- 2) Token status markers ----------
alter table tokens add column if not exists status jsonb not null default '[]'::jsonb;

-- ---------- 3) Damage proposals ride on chat messages ----------
alter table messages add column if not exists meta jsonb;

-- ---------- 4) Players may remove their own character ----------
drop policy if exists "gm delete tokens" on tokens;
drop policy if exists "delete own or gm tokens" on tokens;
create policy "delete own or gm tokens" on tokens for delete to authenticated
  using (owner = auth.uid() or is_gm_scene(scene_id));
