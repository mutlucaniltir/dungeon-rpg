-- schema_v22: P5 weather column on scenes, P6 cross-device explored fog

-- P5: scene weather effect (null = clear)
alter table scenes add column if not exists weather text;

-- P6: per-player explored cells, synced across devices
create table if not exists explored_fog (
  scene_id   uuid not null references scenes(id) on delete cascade,
  user_id    uuid not null,
  cells      jsonb not null default '[]',
  updated_at timestamptz default now(),
  primary key (scene_id, user_id)
);

alter table explored_fog enable row level security;

-- Players read and write only their own row
create policy "explored_fog_own_select"
  on explored_fog for select
  using (user_id = auth.uid());

create policy "explored_fog_own_insert"
  on explored_fog for insert
  with check (user_id = auth.uid());

create policy "explored_fog_own_update"
  on explored_fog for update
  using (user_id = auth.uid());
