-- ============================================================
-- OnlyRPG — schema v17 (user profiles / display names)
-- Run in Supabase → SQL Editor → New query → Run.
--
-- Adds a public profiles table so a user's display name can be shown to
-- the rest of the table (presence, member lists). Each auth user gets one
-- row; a trigger seeds it on sign-up from the username passed at signup
-- (auth user_metadata.username). Readable by any authenticated user;
-- writable only by its owner.
--
-- Also configure in the dashboard (no SQL):
--   • Authentication → Providers → Google: enable + set client id/secret
--     (and add your Vercel URL to the redirect allow-list).
--   • Authentication → Providers → Anonymous: keep enabled (guest play).
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles readable by authenticated" on public.profiles;
create policy "profiles readable by authenticated"
  on public.profiles for select to authenticated using (true);

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile"
  on public.profiles for insert to authenticated with check (id = auth.uid());

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile"
  on public.profiles for update to authenticated using (id = auth.uid());

-- Seed a profile row whenever a new auth user is created (incl. anonymous,
-- OAuth, and email signups). Pulls the optional username from signup metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, nullif(new.raw_user_meta_data ->> 'username', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
