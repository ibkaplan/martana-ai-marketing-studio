# Martana AI Marketing Studio

Permanent, organic (**$0 ad budget**) social-media marketing assistant for Martana Kids Studio, LifeJoy, Martana Pet Spa and future businesses.
Next.js 15 · Supabase · Vercel · GitHub Actions (free scheduler + ffmpeg renderer).

## What works today (tested)
- Owner login, 12-page dashboard (desktop/tablet/mobile), global Pause, per-campaign pause/archive
- AI assistant: English + Russian text, voice via browser speech recognition; open-ended campaigns (no end date); refuses to spend money
- Content library + `/api/ingest/cartoon` (auto-prepares a campaign when a cartoon is marked ready) + `npm run sync-studio` (read-only bridge from local Martana AI Studio)
- Smart Reels renderer (`npm run render`): 1080×1920 full-bleed crop, captions, loudness-normalised audio, scene never reused, fingerprint history, source downloaded once
- Publishing workflow: Approval/Automatic modes, daily caps per platform, duplicate guard, 3 attempts with backoff, activity log
- Encrypted (AES-256-GCM) OAuth token storage, automatic refresh (TikTok, YouTube, Pinterest; Meta page tokens don't expire)
- 11 automated tests incl. a real ffmpeg render; `npm run typecheck`; `npm run build`

## What needs you / platform approval (NOT simulated)
See [docs/PLATFORMS.md](docs/PLATFORMS.md). Each platform needs a developer app created by you; until then the Connect button says "needs app credentials". Even after connecting: TikTok posts are private until audit, YouTube uploads are private until compliance audit, Pinterest pins are visible only to you until Standard access, Meta public use needs App Review.
Not yet built: automatic analytics sync from platform APIs (charts stay empty rather than invent numbers), face detection for reframing (uses a configurable focus point per cartoon, default centre), LLM-written captions (templates for now).

## Setup
1. `cp .env.example .env.local`, fill secrets. Without Supabase variables the app stores data in `.data/` (dev only).
2. Supabase: run `supabase/migrations/0001_init.sql`.
3. `npm i && npm run dev`
4. Vercel: import repo, add the env vars. GitHub repo secrets `APP_URL`, `CRON_SECRET` (scheduler, every 15 min) and Supabase secrets (renderer).
