-- 006_unique_repo_per_user.sql
-- Prevent duplicate repos per user to avoid limit bypass

create unique index if not exists publishers_user_repo_unique
  on public.publishers (user_id, github_repo)
  where is_active = true and github_repo is not null;
