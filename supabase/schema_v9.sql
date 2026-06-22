-- ============================================================
-- OnlyRPG — Phase 9 (D&D 5e SRD character sheets)
-- Run in Supabase → SQL Editor → New query → Run.
-- Purely additive: a jsonb column on tokens holding the sheet
-- (abilities, attacks, known spells, spell slots). Existing RLS
-- (owner-or-GM update) already covers it.
-- ============================================================

alter table tokens add column if not exists data jsonb;
