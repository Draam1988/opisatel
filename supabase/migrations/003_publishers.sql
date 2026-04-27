-- Migration 003: publishers table
-- Each publisher = one repo + its own settings.
-- Replaces the single github_token/github_repo on users + settings table.

-- ─────────────────────────────────────────
-- PUBLISHERS
-- ─────────────────────────────────────────
create table public.publishers (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  name            text not null,
  github_token    text,                          -- AES-256 encrypted
  github_repo     text,                          -- format: owner/repo
  platform        text not null default 'text',
  tone            text not null default 'popular',
  post_length     text not null default 'medium',
  cron_schedule   text not null default '0 10 * * 1',
  is_cron_enabled boolean not null default false,
  author_style    text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

create index publishers_user_id_idx on public.publishers(user_id);
alter table public.publishers enable row level security;

-- ─────────────────────────────────────────
-- MIGRATE EXISTING DATA
-- ─────────────────────────────────────────
insert into public.publishers
  (user_id, name, github_token, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style)
select
  u.id,
  coalesce(u.github_repo, 'Мой проект') as name,
  u.github_token,
  u.github_repo,
  coalesce(s.platform, 'text'),
  coalesce(s.tone, 'popular'),
  coalesce(s.post_length, 'medium'),
  coalesce(s.cron_schedule, '0 10 * * 1'),
  coalesce(s.is_cron_enabled, false),
  s.author_style
from public.users u
left join public.settings s on s.user_id = u.id
where u.github_repo is not null;

-- ─────────────────────────────────────────
-- LINK POSTS TO PUBLISHERS
-- ─────────────────────────────────────────
alter table public.posts add column publisher_id uuid references public.publishers(id) on delete cascade;

update public.posts p
set publisher_id = pub.id
from public.publishers pub
where pub.user_id = p.user_id;

-- ─────────────────────────────────────────
-- LINK USAGE_LOG TO PUBLISHERS
-- ─────────────────────────────────────────
alter table public.usage_log add column publisher_id uuid references public.publishers(id) on delete cascade;

update public.usage_log ul
set publisher_id = pub.id
from public.publishers pub
where pub.user_id = ul.user_id;

-- ─────────────────────────────────────────
-- UPDATE LIMITS FUNCTION (per-publisher)
-- ─────────────────────────────────────────
create or replace function check_generation_limits(p_user_id uuid, p_publisher_id uuid default null)
returns text
language sql
stable
as $$
  select
    case
      when (
        select count(*) from usage_log
        where user_id = p_user_id
          and (p_publisher_id is null or publisher_id = p_publisher_id)
          and status = 'success'
          and generated_at > now() - interval '1 day'
      ) >= 3 then 'daily_limit'
      when (
        select count(*) from usage_log
        where user_id = p_user_id
          and status = 'success'
          and generated_at > date_trunc('month', now())
      ) >= 15 then 'monthly_limit'
      else 'ok'
    end;
$$;
