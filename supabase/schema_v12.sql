-- ============================================================
-- OnlyRPG — schema v12 (audio jukebox)
-- Roadmap Tier C1 (see ../FEATURE-ROADMAP.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- Additive jsonb columns on campaigns. The GM-only campaigns UPDATE
-- policy (schema_v3) already restricts writes; campaigns is already on
-- the realtime publication (schema_v10), so playback syncs to players.
-- ============================================================

-- The GM's track library for this campaign: [{id,title,url,kind}]
alter table campaigns add column if not exists playlist jsonb not null default '[]'::jsonb;

-- What's playing right now, synced to everyone:
--   { music: {trackId,startedAt,paused,volume} | null,
--     ambient: {...} | null,
--     sfx: {trackId, at} | null }
alter table campaigns add column if not exists now_playing jsonb;
