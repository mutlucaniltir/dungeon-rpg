-- ============================================================
-- OnlyRPG — Phase 3 schema (roles + shared combat + tighter RLS)
-- Run this in Supabase → SQL Editor → New query → Run.
-- This REBUILDS the three tables (demo data is reseeded by the app),
-- so the first person to open the app afterward becomes the GM.
-- ============================================================

drop table if exists tokens cascade;
drop table if exists scenes cascade;
drop table if exists campaigns cascade;

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner uuid not null default auth.uid() references auth.users(id),
  gm uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz default now()
);

create table scenes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  name text not null,
  map_url text,
  round int default 1,
  active_id text,
  created_at timestamptz default now()
);

create table tokens (
  id text primary key,
  scene_id uuid references scenes(id) on delete cascade,
  name text not null,
  emoji text default '',
  img text,
  color text default '#caa',
  ac int default 10,
  hp int default 10,
  max int default 10,
  cr text default '',
  init int default 10,
  cx int default 8,
  cy int default 6,
  is_player boolean default false,
  race text,
  owner uuid default auth.uid(),
  updated_at timestamptz default now()
);

-- ---------- GM helper functions (SECURITY DEFINER avoids RLS recursion) ----------
create or replace function is_gm(cid uuid) returns boolean
language sql security definer set search_path = public as $$
  select exists(select 1 from campaigns c where c.id = cid and c.gm = auth.uid());
$$;

create or replace function is_gm_scene(sid uuid) returns boolean
language sql security definer set search_path = public as $$
  select exists(
    select 1 from scenes s join campaigns c on c.id = s.campaign_id
    where s.id = sid and c.gm = auth.uid()
  );
$$;

-- ---------- Row Level Security ----------
alter table campaigns enable row level security;
alter table scenes enable row level security;
alter table tokens enable row level security;

-- campaigns: anyone signed in can read; you create your own; only GM edits/deletes
create policy "read campaigns"   on campaigns for select to authenticated using (true);
create policy "create campaigns" on campaigns for insert to authenticated with check (gm = auth.uid());
create policy "gm update camp"    on campaigns for update to authenticated using (gm = auth.uid()) with check (gm = auth.uid());
create policy "gm delete camp"    on campaigns for delete to authenticated using (gm = auth.uid());

-- scenes: anyone signed in reads; only the GM writes (this includes round/turn)
create policy "read scenes"      on scenes for select to authenticated using (true);
create policy "gm insert scenes" on scenes for insert to authenticated with check (is_gm(campaign_id));
create policy "gm update scenes" on scenes for update to authenticated using (is_gm(campaign_id)) with check (is_gm(campaign_id));
create policy "gm delete scenes" on scenes for delete to authenticated using (is_gm(campaign_id));

-- tokens: anyone signed in reads + updates (move/heal); only GM adds/removes
create policy "read tokens"      on tokens for select to authenticated using (true);
create policy "update tokens"    on tokens for update to authenticated using (true) with check (true);
create policy "gm insert tokens" on tokens for insert to authenticated with check (is_gm_scene(scene_id));
create policy "gm delete tokens" on tokens for delete to authenticated using (is_gm_scene(scene_id));

-- ---------- Realtime ----------
alter table tokens replica identity full;
alter table scenes replica identity full;
alter publication supabase_realtime add table tokens;
alter publication supabase_realtime add table scenes;
