-- ============================================================
-- OnlyRPG — schema v16 (token rotation)
-- Fix #2 (see ../../GAP-ANALYSIS.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- One additive column; existing owner-or-GM update RLS covers it.
-- (Map pings are ephemeral realtime broadcasts — no table needed.)
-- ============================================================

alter table tokens add column if not exists rot int not null default 0;
