-- Описатель: seed data for local development
-- Run after 001_initial_schema.sql

-- Test user (replace telegram_id with your own for local testing)
insert into public.users (id, telegram_id, github_repo, is_active)
values (
  '00000000-0000-0000-0000-000000000001',
  123456789,
  'testuser/my-pet-project',
  true
);

-- Settings for test user
insert into public.settings (user_id, platform, tone, post_length, cron_schedule, is_cron_enabled)
values (
  '00000000-0000-0000-0000-000000000001',
  'telegram',
  'personal',
  'medium',
  '0 10 * * 1',
  true
);

-- Sample post
insert into public.posts (user_id, content, platform, source_commits, period_from, period_to)
values (
  '00000000-0000-0000-0000-000000000001',
  'На этой неделе добавил авторизацию через GitHub. Это позволит системе читать коммиты автоматически без ручного ввода токена каждый раз. Попутно разобрался с OAuth callback в локальной разработке — пришлось немного поиграть с ngrok.',
  'telegram',
  '[{"sha": "abc1234", "message": "Add GitHub OAuth integration", "date": "2024-03-15"}]',
  '2024-03-08 00:00:00+00',
  '2024-03-15 23:59:59+00'
);

-- Sample usage log entry
insert into public.usage_log (user_id, model, tokens_used, cost_usd, status)
values (
  '00000000-0000-0000-0000-000000000001',
  'openai/gpt-4o-mini',
  1250,
  0.000375,
  'success'
);
