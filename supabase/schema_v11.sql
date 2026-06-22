-- ============================================================
-- OnlyRPG — schema v11 (token display: sizes, auras, temp HP, nameplates)
-- Roadmap Tier A1 (see ../FEATURE-ROADMAP.md).
-- Run in Supabase → SQL Editor → New query → Run.
-- Purely additive columns on tokens; existing owner-or-GM update RLS
-- (schema_v7) already covers them.
-- ============================================================

alter table tokens add column if not exists size      int     not null default 1;     -- footprint in cells (1=Med, 2=Large, 3=Huge)
alter table tokens add column if not exists temp_hp   int     not null default 0;     -- temporary HP (absorbs damage first)
alter table tokens add column if not exists show_name boolean not null default false; -- render a nameplate under the token
alter table tokens add column if not exists aura      jsonb;                          -- {"radius":number,"color":string} or null
