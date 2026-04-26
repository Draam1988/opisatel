-- Helper function: check if user has exceeded generation limits
-- Returns: 'ok' | 'daily_limit' | 'monthly_limit'
create or replace function check_generation_limits(p_user_id uuid)
returns text
language sql
stable
as $$
  select
    case
      when (
        select count(*) from usage_log
        where user_id = p_user_id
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

-- View for owner: daily cost report
create or replace view daily_cost_report as
select
  date_trunc('day', generated_at) as day,
  count(*) filter (where status = 'success') as successful_generations,
  count(*) filter (where status = 'error') as failed_generations,
  sum(cost_usd) as total_cost_usd,
  sum(tokens_used) as total_tokens
from usage_log
group by 1
order by 1 desc;
