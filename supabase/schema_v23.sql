-- schema_v23: S3 Campaign Chronicle — auto-logged and GM-curated session history

create table if not exists chronicle_events (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references campaigns(id) on delete cascade,
  kind         text not null,      -- 'death'|'level_up'|'monster_slain'|'scene_enter'|'note'
  actor        text,               -- character or monster name (null for scene/note events)
  detail       text not null,
  icon         text not null default '📜',
  session_num  integer not null default 1,
  occurred_at  timestamptz default now()
);

alter table chronicle_events enable row level security;

-- All campaign members can read the chronicle
create policy "chronicle_select"
  on chronicle_events for select
  using (
    exists (
      select 1 from campaign_members
      where campaign_id = chronicle_events.campaign_id and user_id = auth.uid()
    )
  );

-- Only GMs can write
create policy "chronicle_insert"
  on chronicle_events for insert
  with check (
    exists (
      select 1 from campaign_members
      where campaign_id = chronicle_events.campaign_id and user_id = auth.uid() and role = 'gm'
    )
  );

create policy "chronicle_delete"
  on chronicle_events for delete
  using (
    exists (
      select 1 from campaign_members
      where campaign_id = chronicle_events.campaign_id and user_id = auth.uid() and role = 'gm'
    )
  );

alter publication supabase_realtime add table chronicle_events;
