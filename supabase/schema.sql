-- ============================================================
-- OnlyRPG — Phase 2 schema (thin slice)
-- Run this in Supabase → SQL Editor → New query → Run.
-- Safe to re-run: drops and recreates the three tables.
-- ============================================================

drop table if exists tokens cascade;
drop table if exists scenes cascade;
drop table if exists campaigns cascade;

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz default now()
);

create table scenes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  name text not null,
  map_url text,
  created_at timestamptz default now()
);

-- A token is a live entity on a scene (combatant + board position).
-- Character sheets become their own richer table in a later phase.
create table tokens (
  id text primary key,                 -- client id, e.g. 'lazarus'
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

-- ---------- Row Level Security ----------
-- Thin-slice policy: any authenticated user can read/write.
-- Tighten later with campaign membership + GM/player roles.
alter table campaigns enable row level security;
alter table scenes enable row level security;
alter table tokens enable row level security;

create policy "auth all campaigns" on campaigns
  for all to authenticated using (true) with check (true);
create policy "auth all scenes" on scenes
  for all to authenticated using (true) with check (true);
create policy "auth all tokens" on tokens
  for all to authenticated using (true) with check (true);

-- ---------- Realtime ----------
-- Broadcast row changes on tokens to subscribed clients.
alter table tokens replica identity full;
alter publication supabase_realtime add table tokens;
