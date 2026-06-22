-- ============================================================
-- OnlyRPG — Phase 7.1 hotfix
-- tokens.id was the GLOBAL primary key, but every campaign seeds
-- the same ids ("wolf", "lazarus", ...). Second campaign creation
-- failed with: duplicate key value violates "tokens_pkey".
-- Fix: token ids are unique PER SCENE (composite primary key).
-- Run in Supabase → SQL Editor → Run. No app redeploy needed.
-- ============================================================

delete from tokens where scene_id is null;          -- safety: orphans, if any
alter table tokens alter column scene_id set not null;
alter table tokens drop constraint tokens_pkey;
alter table tokens add constraint tokens_pkey primary key (scene_id, id);
