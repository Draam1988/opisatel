-- Описатель: initial schema
-- Run this in Supabase SQL editor or via supabase db push

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────
create table public.users (
  id              uuid primary key default uuid_generate_v4(),
  telegram_id     bigint unique not null,
  github_token    text,                          -- AES-256 encrypted
  github_repo     text,                          -- format: owner/repo
  created_at      timestamptz not null default now(),
  is_active       boolean not null default true
);

create index users_telegram_id_idx on public.users (telegram_id);

-- ─────────────────────────────────────────
-- SETTINGS
-- ─────────────────────────────────────────
create table public.settings (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users (id) on delete cascade,
  platform        text not null default 'text',  -- twitter|linkedin|telegram|habr|text
  tone            text not null default 'popular', -- technical|popular|personal
  post_length     text not null default 'medium', -- short|medium|long
  cron_schedule   text not null default '0 10 * * 1', -- every monday at 10:00
  is_cron_enabled boolean not null default true,
  author_style    text,
  updated_at      timestamptz not null default now()
);

create unique index settings_user_id_idx on public.settings (user_id);

-- ─────────────────────────────────────────
-- POSTS
-- ─────────────────────────────────────────
create table public.posts (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users (id) on delete cascade,
  content         text not null,
  platform        text not null,
  source_commits  jsonb not null default '[]',
  period_from     timestamptz,
  period_to       timestamptz,
  created_at      timestamptz not null default now()
);

create index posts_user_id_idx on public.posts (user_id);
create index posts_created_at_idx on public.posts (created_at desc);

-- ─────────────────────────────────────────
-- USAGE LOG
-- ─────────────────────────────────────────
create table public.usage_log (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users (id) on delete cascade,
  generated_at    timestamptz not null default now(),
  model           text,
  tokens_used     integer,
  cost_usd        numeric(10, 6),
  status          text not null default 'success', -- success|error
  error_message   text
);

create index usage_log_user_id_idx on public.usage_log (user_id);
create index usage_log_generated_at_idx on public.usage_log (generated_at desc);

-- ─────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────
alter table public.users enable row level security;
alter table public.settings enable row level security;
alter table public.posts enable row level security;
alter table public.usage_log enable row level security;

-- Service role bypasses RLS (used by n8n and server-side Next.js)
-- No policies needed for service role — it has full access by default.

-- Anon/authenticated users have no direct access.
-- All access goes through Next.js API routes using service role key.
