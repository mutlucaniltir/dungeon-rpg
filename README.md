# OnlyRPG — Virtual Tabletop

A React + TypeScript + Vite + Tailwind + React-Konva virtual tabletop with a
Supabase backend for accounts, persistence, and live multiplayer.

- **Phase 1** — front-end + game logic (local).
- **Phase 2** — Supabase auth, saved scene, real-time token/HP sync.
- **Phase 3** — GM/Player roles, GM-only encounter control, shared combat tracker.
- **Phase 4** — cloud image storage + a **shared map** all players see.
- **Phase 7** — campaign tables (lobby + invite codes), synced chat & dice,
  owner-locked tokens. SQL: `schema_v7.sql` + `schema_v7_1.sql`.
- **Phase 8** — synced drawings/labels, token conditions + right-click menu,
  damage proposals with GM approval, online presence. SQL: `schema_v8.sql`.
- **Phase 9 (current)** — D&D 5e SRD character sheets: all 319 SRD spells,
  36 weapons, attack rolls vs AC with crits & advantage, spell slots, save DCs,
  12 class presets in the builder. **Run `supabase/schema_v9.sql` before
  deploying.** ← you are here
- Next — see `../IMPROVEMENT-PLAN.md`.

### SRD content & license
`src/data/spells.json`, `weapons.json`, and `conditions.json` are generated from
the [5e-bits/5e-database](https://github.com/5e-bits/5e-database) (SRD 5.1,
CC-BY-4.0). Only SRD content may be bundled — do not add non-SRD WotC material.

## What works now
- **Accounts**, **roles** (GM / Player), and **shared combat** (round + turn sync).
- **Cloud asset storage** — the GM's **Upload Map** and **Add Token** images go to
  Supabase Storage and load from a URL, so:
  - the **map background is shared** — set it once and every player sees it live;
  - token art is stored as a URL (not bloated base64 in the database).
- Persistence + live sync of map, token position, HP, new tokens, and combat turn.
- Konva map (pan, snap-to-grid drag, ruler), initiative tracker, dice roller with
  inline `{1d20 + dex + prof}`, chat.

> Next (Phase 5): a guided character builder, and per-player token ownership.

---

## Setup

### 1. Database (if not already done)
Run `supabase/schema_v3.sql` in Supabase → SQL Editor (roles + shared combat).

### 2. Storage (new this phase)
Run `supabase/storage.sql` in Supabase → SQL Editor. It creates a public bucket
named **assets** and the upload/read policies.
(Alternative: Storage → New bucket → name `assets`, toggle **Public**.)

### 3. Auth settings
Enable **Anonymous** sign-ins; optionally turn **Confirm email** off for testing.

### 4. Run
```bash
cd onlyrpg-app
npm install
npm run dev
```
No new npm packages this phase (storage uses the Supabase client you already have).

---

## Test the shared map + storage
1. Open as **GM**, open a second window as a **Player** (Guest).
2. In the GM window click **Upload Map** and pick an image.
3. The map background appears in **both** windows. Same for **Add Token** with a
   token image — it shows up on the player's board too, drag-syncing as before.
4. Players don't see the upload buttons (map/roster are GM-controlled).

---

## How storage works
`src/lib/storage.ts` `uploadAsset(file)` uploads to the public `assets` bucket
under `<userId>/<timestamp>.<ext>` and returns the public URL. The GM's map URL is
saved on the `scenes.map_url` column and broadcast via realtime (so it loads on
every client); token image URLs are saved on the token row. Because the files live
in storage (not as base64 in the database), rows stay small and images are cached.

## Project structure (Phase 4 additions/touches in **bold**)
```
onlyrpg-app/
├─ supabase/
│  ├─ schema_v3.sql     # Phase 3 — roles + shared combat
│  └─ storage.sql       # Phase 4 — run this (assets bucket + policies)
├─ src/
│  ├─ lib/
│  │  ├─ storage.ts     # uploadAsset() → Supabase Storage
│  │  └─ db.ts          # ensureScene returns map_url; updateSceneMap()
│  ├─ store.ts          # setSceneMap (GM), mapImage synced via applyRemoteScene
│  ├─ App.tsx           # realtime scene handler carries map_url
│  └─ components/
│     └─ LeftPanel.tsx  # uploads go through storage; GM-only
```

## Reset tip
Clean start / re-take GM: in SQL Editor run `delete from campaigns;` then reload.

## Next: Phase 5
Guided character builder (the "make a D&D character in minutes" flow) and
per-player token ownership (each player can move/edit only their own character,
enforced by RLS on `tokens.owner`).
