-- ============================================================
-- OnlyRPG — Phase 7 (campaign tables/rooms, invite codes,
--                    synced chat, token-ownership lock)
-- Run in Supabase → SQL Editor → New query → Run.
-- Additive + policy tightening. Existing campaigns keep working:
-- the GM is backfilled as a member and gets a join code.
-- ============================================================

-- ---------- 1) Invite codes on campaigns ----------
alter table campaigns add column if not exists join_code text;
update campaigns
  set join_code = upper(substr(md5(random()::text), 1, 6))
  where join_code is null;
alter table campaigns
  alter column join_code set default upper(substr(md5(random()::text), 1, 6));
create unique index if not exists campaigns_join_code_idx on campaigns (join_code);

-- ---------- 2) Membership ----------
create table if not exists campaign_members (
  campaign_id uuid not null references campaigns(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'player',
  joined_at   timestamptz default now(),
  primary key (campaign_id, user_id)
);

-- Backfill: every existing GM becomes a member of their campaign.
insert into campaign_members (campaign_id, user_id, role)
select id, gm, 'gm' from campaigns
on conflict do nothing;

-- ---------- 3) Helper functions (SECURITY DEFINER avoids RLS recursion) ----------
create or replace function is_member(cid uuid) returns boolean
language sql security definer set search_path = public as $$
  select exists(
    select 1 from campaign_members m
    where m.campaign_id = cid and m.user_id = auth.uid()
  );
$$;

create or replace function is_member_scene(sid uuid) returns boolean
language sql security definer set search_path = public as $$
  select exists(
    select 1 from scenes s
    join campaign_members m on m.campaign_id = s.campaign_id
    where s.id = sid and m.user_id = auth.uid()
  );
$$;

-- GM auto-membership when a campaign is created.
create or replace function handle_new_campaign() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into campaign_members (campaign_id, user_id, role)
  values (new.id, new.gm, 'gm')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists campaign_gm_membership on campaigns;
create trigger campaign_gm_membership
  after insert on campaigns
  for each row execute function handle_new_campaign();

-- Join a table with its 6-char invite code.
create or replace function join_campaign(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select id into cid from campaigns where upper(join_code) = upper(trim(code));
  if cid is null then
    raise exception 'Invalid join code';
  end if;
  insert into campaign_members (campaign_id, user_id)
  values (cid, auth.uid())
  on conflict do nothing;
  return cid;
end $$;

-- ---------- 4) Synced chat ----------
create table if not exists messages (
  id         uuid primary key default gen_random_uuid(),
  scene_id   uuid not null references scenes(id) on delete cascade,
  author     uuid not null default auth.uid() references auth.users(id),
  chan       text not null default 'Scene',
  who        text,
  emoji      text default '',
  text       text not null,
  created_at timestamptz default now()
);

alter table messages enable row level security;

drop policy if exists "read messages" on messages;
create policy "read messages" on messages for select to authenticated
  using (
    is_member_scene(scene_id)
    and (chan <> 'Private' or author = auth.uid() or is_gm_scene(scene_id))
  );

drop policy if exists "insert own messages" on messages;
create policy "insert own messages" on messages for insert to authenticated
  with check (author = auth.uid() and is_member_scene(scene_id));

alter table messages replica identity full;
do $$
begin
  alter publication supabase_realtime add table messages;
exception when duplicate_object then null;
end $$;

-- ---------- 5) Tighter RLS (members-only reads, owner-locked updates) ----------
alter table campaign_members enable row level security;

drop policy if exists "read members" on campaign_members;
create policy "read members" on campaign_members for select to authenticated
  using (is_member(campaign_id));

drop policy if exists "leave campaign" on campaign_members;
create policy "leave campaign" on campaign_members for delete to authenticated
  using (user_id = auth.uid() or is_gm(campaign_id));

-- campaigns: only members (or the GM) can see a campaign now.
drop policy if exists "read campaigns" on campaigns;
create policy "read campaigns" on campaigns for select to authenticated
  using (gm = auth.uid() or is_member(id));

-- scenes: members-only.
drop policy if exists "read scenes" on scenes;
create policy "read scenes" on scenes for select to authenticated
  using (is_member(campaign_id) or is_gm(campaign_id));

-- tokens: members-only read; updates locked to the owner or the GM.
drop policy if exists "read tokens" on tokens;
create policy "read tokens" on tokens for select to authenticated
  using (is_member_scene(scene_id) or is_gm_scene(scene_id));

drop policy if exists "update tokens" on tokens;
drop policy if exists "update own or gm tokens" on tokens;
create policy "update own or gm tokens" on tokens for update to authenticated
  using (owner = auth.uid() or is_gm_scene(scene_id))
  with check (owner = auth.uid() or is_gm_scene(scene_id));
