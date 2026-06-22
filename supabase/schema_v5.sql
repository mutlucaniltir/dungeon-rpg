-- ============================================================
-- OnlyRPG — Phase 5 (let players create characters they own)
-- Run in Supabase → SQL Editor → New query → Run.
-- Only changes the tokens INSERT policy; everything else is untouched,
-- so existing sync keeps working exactly as before.
-- ============================================================

-- Before: only the GM could add tokens.
-- After: any signed-in user can add a token they own (their character),
--        and the GM can still add anything.
drop policy if exists "gm insert tokens" on tokens;
drop policy if exists "insert own or gm tokens" on tokens;

create policy "insert own or gm tokens" on tokens
  for insert to authenticated
  with check (owner = auth.uid() OR is_gm_scene(scene_id));
