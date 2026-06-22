-- schema_v21.sql — Map Pins (R1)
-- GM-placed persistent labeled markers on the map.

create table if not exists pins (
  id           uuid primary key default gen_random_uuid(),
  scene_id     uuid not null references scenes(id) on delete cascade,
  x            real not null,           -- board-px x
  y            real not null,           -- board-px y
  label        text not null default '',
  description  text,
  journal_id   uuid references journal_entries(id) on delete set null,
  icon         text not null default '📍',  -- emoji or game-icon key
  visible      boolean not null default true,  -- false = GM-only
  created_at   timestamptz default now()
);

alter table pins enable row level security;

-- GMs and members where visible=true can read pins.
create policy "read pins" on pins for select
  using (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = pins.scene_id
        and mb.user_id = auth.uid()
        and (pins.visible = true or mb.role = 'gm')
    )
  );

-- Only GMs can write pins.
create policy "gm manage pins" on pins
  using (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = pins.scene_id and mb.user_id = auth.uid() and mb.role = 'gm'
    )
  )
  with check (
    exists (
      select 1 from scenes sc
      join campaign_members mb on mb.campaign_id = sc.campaign_id
      where sc.id = pins.scene_id and mb.user_id = auth.uid() and mb.role = 'gm'
    )
  );

alter publication supabase_realtime add table pins;
