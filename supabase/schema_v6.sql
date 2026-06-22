-- ============================================================
-- OnlyRPG — Phase 6 (Fog of War sync)
-- Run in Supabase → SQL Editor → New query → Run.
-- Purely additive: adds a fog column to scenes. Nothing else changes,
-- so existing features keep working.
-- ============================================================

alter table scenes
  add column if not exists fog jsonb not null default '{"enabled":false,"revealed":[]}'::jsonb;

-- fog updates ride on the existing GM-only scenes UPDATE policy, so only the
-- GM can change what's revealed. Realtime already broadcasts scenes changes.
