# Описатель / Opisatel

> Telegram Mini App that turns your GitHub commits into story-driven posts — not changelogs.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![Vercel](https://img.shields.io/badge/Deployed-Vercel-black)
![Supabase](https://img.shields.io/badge/DB-Supabase-green)

## The problem

Developers ship things constantly but rarely talk about it. Not because they have nothing to say — they just don't notice what's interesting about their own work. And writing "fixed bug in auth module" as a post helps nobody.

## What it does

1. Connect your GitHub repo + token
2. Opisatel reads your commits on a schedule (or on demand)
3. Claude AI finds the *story* in your commits — the insight, the unexpected twist, the real problem being solved
4. You get a draft post in Telegram
5. Copy and publish yourself — no auto-posting

**Serial mode:** each post continues the story of the previous one, like episodes of a show.

## Stack

- **Next.js 16** (App Router) on Vercel
- **Supabase** — Postgres + RLS
- **Telegram Mini App + Bot API**
- **OpenRouter** → Claude Haiku (claude-3-5-haiku)
- **Vercel Cron** for scheduled generation

## Features

- Multi-project: one account → multiple repos
- Smart commit tracking: never reuse already-processed commits
- Serial mode: narrative continuity between posts
- Platforms: Twitter/X, LinkedIn, Telegram, Habr, plain text
- Tones: technical, plain language, personal diary
- Post history with delete
- Generation limits: 3 per day per project, 15 per month per account
- Duplicate repo protection: same repo can only be connected to one project

## Editor skill (optional but recommended)

The `skill/` folder contains an AI assistant for your code editor that closes the loop:

```
commit → editor asks one question → you answer → devlog.md → Opisatel generates a richer post
```

Instead of generating posts from dry commit messages alone, Opisatel uses your own words from the devlog as the primary source.

### Install

```bash
cd your-project
bash /path/to/opisatel/opisatel-app/skill/install-skill.sh
```

Or manually copy the file for your editor:

| Editor | File |
|--------|------|
| Claude Code | `skill/CLAUDE.md` → your project root |
| Cursor | `skill/cursor-rules.mdc` → `.cursor/rules/opisatel.mdc` |
| Windsurf | `skill/windsurfrules.md` → `.windsurf/rules/opisatel.md` |
| Codex | `skill/AGENTS.md` → your project root |

After each significant commit the AI will ask **one question** to pull out the story behind the work — not what you did, but why it mattered.

---

## Self-hosting

### 1. Clone and install

```bash
git clone https://github.com/Draam1988/opisatel
cd opisatel/opisatel-app
npm install
```

### 2. Environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Telegram
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_SECRET=

# Encryption key for GitHub tokens (32 chars)
ENCRYPTION_KEY=

# OpenRouter
OPENROUTER_API_KEY=
```

### 3. Database

Run migrations in Supabase SQL Editor in order:
- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_limits_helpers.sql`
- `supabase/migrations/003_publishers.sql`
- `supabase/migrations/004_smart_commits.sql`
- `supabase/migrations/005_serial_mode.sql`
- `supabase/migrations/006_unique_repo_per_user.sql`

### 4. Deploy

```bash
npx vercel --prod
```

Set your Telegram bot webhook:
```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://your-app.vercel.app/api/telegram/webhook&secret_token=<SECRET>
```

## License

MIT
