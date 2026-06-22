-- ============================================================
-- OnlyRPG — schema v15 (initiative & combat QoL)
-- Roadmap Tier E3 (see ../FEATURE-ROADMAP.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- One jsonb column holding transient combat state synced per token:
--   { death: {s,f} | null, delayed: bool, dead: bool }
-- Existing owner-or-GM update RLS already covers it.
-- ============================================================

alter table tokens add column if not exists combat jsonb;
