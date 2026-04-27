-- 003_publishers.sql
-- Multi-project (publishers) architecture

-- Create publishers table
create extension if not exists "uuid-ossp";

create table if not exists public.publishers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  github_token text,
  github_repo text,
  platform text not null default 'text',
  tone text not null default 'popular',
  post_length text not null default 'medium',
  cron_schedule text not null default '0 10 * * 1',
  is_cron_enabled boolean not null default false,
  author_style text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.publishers enable row level security;

create policy "service role bypass publishers" on public.publishers
  using (true) with check (true);

-- Add publisher_id to posts
alter table public.posts
  add column if not exists publisher_id uuid references public.publishers(id) on delete cascade;

-- Add publisher_id to usage_log
alter table public.usage_log
  add column if not exists publisher_id uuid references public.publishers(id) on delete cascade;

-- Migrate existing data: create a publisher per user from their existing settings
insert into public.publishers (user_id, name, github_token, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style)
select
  u.id as user_id,
  coalesce(u.github_repo, 'Мой проект') as name,
  u.github_token,
  u.github_repo,
  coalesce(s.platform, 'text') as platform,
  coalesce(s.tone, 'popular') as tone,
  coalesce(s.post_length, 'medium') as post_length,
  coalesce(s.cron_schedule, '0 10 * * 1') as cron_schedule,
  coalesce(s.is_cron_enabled, false) as is_cron_enabled,
  s.author_style
from public.users u
left join public.settings s on s.user_id = u.id
where u.is_active = true
on conflict do nothing;

-- Link existing posts to the migrated publisher (first publisher per user)
update public.posts p
set publisher_id = (
  select pub.id from public.publishers pub
  join public.users u on u.id = pub.user_id
  where u.id = (
    select user_id from public.posts pp where pp.id = p.id
  )
  order by pub.created_at asc
  limit 1
)
where p.publisher_id is null;

-- Update check_generation_limits to accept optional publisher_id
create or replace function check_generation_limits(p_user_id uuid, p_publisher_id uuid default null)
returns text language sql stable as $$
  select case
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
