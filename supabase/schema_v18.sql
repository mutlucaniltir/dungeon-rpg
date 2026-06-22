-- ============================================================
-- OnlyRPG — schema v18 (private whispers: a recipient on messages)
-- Run in Supabase → SQL Editor → New query → Run.
--
-- Adds `to_user` so a Private message can be whispered TO a specific player,
-- and widens the read policy so that recipient can see it (previously only the
-- author and the scene GM could). Scene/General messages are unchanged.
-- ============================================================

alter table messages add column if not exists to_user uuid references auth.users (id);

drop policy if exists "read messages" on messages;
create policy "read messages" on messages for select to authenticated
  using (
    is_member_scene(scene_id)
    and (
      chan <> 'Private'
      or author = auth.uid()
      or to_user = auth.uid()
      or is_gm_scene(scene_id)
    )
  );
