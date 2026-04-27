-- 004_smart_commits.sql
-- Track last processed commit per publisher to avoid reusing commits

alter table public.publishers
  add column if not exists last_commit_sha text,
  add column if not exists last_commit_at timestamptz;
