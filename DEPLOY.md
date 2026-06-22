# Deploying OnlyRPG to the web (Vercel)

Right now the app only runs on your computer at `localhost`. Deploying puts it on
a public URL so players on other devices can join. This is free on Vercel's hobby
plan.

**The one thing that trips everyone up:** your `.env` file is NOT uploaded (it's
private). So you must re-enter the two Supabase values as **Environment Variables**
in Vercel, or the live site won't connect to your database.

The two values (from `onlyrpg-app/.env`):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

---

## Easiest path — Vercel CLI (no GitHub needed)

In a terminal:

```bash
# 1. Install the Vercel CLI (one time)
npm install -g vercel

# 2. Go to the app folder
cd onlyrpg-app

# 3. Log in (opens your browser)
vercel login

# 4. First deploy — accept the defaults.
#    Vercel auto-detects Vite. When asked "In which directory is your code?"
#    just press Enter (current folder).
vercel

# 5. Add your two environment variables (paste each value when prompted,
#    and select all environments: Production, Preview, Development)
vercel env add VITE_SUPABASE_URL
vercel env add VITE_SUPABASE_ANON_KEY

# 6. Deploy to production with the env vars baked in
vercel --prod
```

The final command prints your live URL, e.g. `https://onlyrpg-app.vercel.app`.
That's the link you share.

> Re-deploying later: just run `vercel --prod` again from the folder.

---

## Recommended — GitHub + Vercel auto-deploy

The repo is already on GitHub (root contains the planning docs + the app in
`onlyrpg-app/`). Connect it once and every `git push` auto-deploys:
1. On vercel.com → **Add New → Project** → import `mutlucaniltir/onlyrpg`.
2. **Root Directory: `onlyrpg-app`** (important — the app isn't at the repo root).
3. Framework preset: **Vite** (auto-detected); build `npm run build`, output `dist`.
4. **Environment Variables**: add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   (and optionally `VITE_HCAPTCHA_SITEKEY`, `VITE_PLAUSIBLE_DOMAIN`).
5. **Deploy.** From then on, `git push` to `main` ships to production and PRs get
   preview URLs — no more manual `vercel --prod`. Reverting a bad deploy is one
   click in the Vercel dashboard.

---

## One Supabase setting (recommended)
In Supabase → **Authentication → URL Configuration**, set **Site URL** to your new
Vercel URL (e.g. `https://onlyrpg-app.vercel.app`). Not strictly required for
email/guest login, but it's correct and saves trouble if you add Google/Discord
login later.

---

## Test it
Open the live URL on your computer (you'll be GM) and on your **phone** or another
device (Continue as Guest = a Player). Move a token / change the turn and watch it
sync across devices. That's real multiplayer. 🎉

---

## Before you share the link widely (important)
This is a public **test** deployment with deliberately loose security:
- Anonymous guests can join, and the permissive RLS lets any signed-in user edit
  the scene; the first visitor becomes GM.
- Each anonymous guest counts as a Supabase monthly active user, and uploads use
  your 1 GB storage — fine for testing, watch it if the link spreads.

Before a real public launch, do the Phase 5 hardening: per-player token ownership,
tighter RLS, turning email confirmation back on, and enabling captcha on anonymous
sign-ins (Supabase → Authentication → Attack Protection). Keep the link to friends
for now.

---

## Phase 11 — ops for a wider audience

Built in / already handled:
- **Image compression on upload.** Maps, tokens and handout images are resized to
  ≤2048px and re-encoded as WebP client-side before hitting Storage, so the 1 GB
  free quota lasts far longer. (Audio isn't compressed — prefer *linking* track
  URLs in the Jukebox over uploading large files.)
- **Error boundary.** A render crash shows a friendly "reload" screen instead of a
  white page.
- **Reproducible deploys.** GitHub + Vercel auto-deploy (above).

Optional, enable when you want them:
- **Error monitoring (Sentry, free tier).** Create a project at sentry.io, copy its
  **Loader Script** `<script>` tag, and paste it into `onlyrpg-app/index.html`
  inside `<head>`. The app already forwards uncaught errors and render crashes to
  `window.Sentry`, so that's all the wiring needed.
- **Analytics (Plausible).** Set `VITE_PLAUSIBLE_DOMAIN` (env var, e.g.
  `onlyrpg.vercel.app`). The script loads automatically and `track()` events
  (`create_campaign`, `join_campaign`) fire; with it unset, analytics is a no-op.
- **Supabase Pro ($25/mo).** Plan for it around ~10+ weekly-active tables, when the
  free tier's MAU / storage / realtime limits start to bite. Watch usage under
  Supabase → Reports.
