-- schema_v20.sql — Scene Regions (F8)
-- Polygonal areas on the map that fire triggers when tokens enter them.

create table if not exists regions (
  id         uuid primary key default gen_random_uuid(),
  scene_id   uuid not null references scenes(id) on delete cascade,
  label      text,
  points     jsonb not null default '[]',   -- [{x, y}, ...] board-px coords
  trigger    text not null default 'damage', -- 'damage' | 'handout' | 'sound' | 'teleport'
  config     jsonb not null default '{}',   -- trigger-specific params (see SceneRegion type)
  visible    boolean not null default false, -- show fill to players?
  created_at timestamptz default now()
);

alter table regions enable row level security;

-- All scene members can read regions (needed for client-side entry detection).
create policy "members read regions" on regions for select
  using (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = regions.scene_id and mb.user_id = auth.uid()
    )
  );

-- Only GMs can write regions.
create policy "gm manage regions" on regions
  using (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = regions.scene_id and mb.user_id = auth.uid() and mb.role = 'gm'
    )
  )
  with check (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = regions.scene_id and mb.user_id = auth.uid() and mb.role = 'gm'
    )
  );

alter publication supabase_realtime add table regions;
