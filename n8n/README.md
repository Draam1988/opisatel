# n8n воркфлоуы для Описателя

## Файлы

- `opisatel-cron.json` — автоматическая генерация по расписанию
- `opisatel-manual.json` — ручная генерация из Mini App

## Импорт воркфлоуов

1. Открой n8n → **Workflows** → **Import from File**
2. Импортируй сначала `opisatel-cron.json`, затем `opisatel-manual.json`
3. Настрой credentials (см. ниже)
4. Активируй оба воркфлоуа

## Credentials

### 1. Supabase Postgres

В n8n → **Credentials** → **Add Credential** → **Postgres**:
- **Name:** `Supabase Postgres`
- **Host:** `db.<project-ref>.supabase.co`
- **Database:** `postgres`
- **User:** `postgres`
- **Password:** твой database password из Supabase (Settings → Database)
- **Port:** `5432`
- **SSL:** On

### 2. N8N API Key (для webhook аутентификации)

В n8n → **Credentials** → **Add Credential** → **Header Auth**:
- **Name:** `N8N API Key`
- **Name (header):** `X-API-Key`
- **Value:** то же значение что в `N8N_API_KEY` в `.env` приложения

## Переменные окружения в n8n

Настрой в n8n → **Settings** → **Environment Variables**:

```
TELEGRAM_BOT_TOKEN=     # Токен бота
OPENROUTER_API_KEY=     # API ключ OpenRouter (openrouter.ai/keys)
ENCRYPTION_KEY=         # То же значение что в .env приложения (64 hex символа)
APP_URL=                # URL задеплоенного Mini App, например https://opisatel.vercel.app
```

## Webhook URL

После активации `opisatel-manual.json` скопируй URL вебхука:
- Открой воркфлоу → нода **Webhook Trigger** → скопируй Production URL
- Вставь этот URL в `.env` приложения как `N8N_WEBHOOK_URL`

## Как работает cron-воркфлоу

1. Запускается каждый час
2. Достаёт всех пользователей с активным кроном из Supabase
3. Для каждого пользователя проверяет совпадает ли `cron_schedule` с текущим временем
4. Проверяет лимиты (3/день, 15/месяц)
5. Если всё ок — забирает коммиты и devlog из GitHub
6. Генерирует пост через OpenRouter
7. Сохраняет в Supabase и отправляет в Telegram

## Как работает manual-воркфлоу

1. Принимает POST-запрос от Mini App с `{ user_id, platform?, tone? }`
2. Проверяет `X-API-Key` заголовок
3. Проверяет лимиты
4. Генерирует пост (та же логика что и cron)
5. Возвращает `{ success: true, post_id }` или `{ error: "..." }`

## Проверка работы

1. Открой `opisatel-manual.json` → нода **Webhook Trigger** → **Test URL**
2. Отправь тестовый запрос:
```bash
curl -X POST https://твой-n8n.com/webhook-test/opisatel-manual \
  -H "Content-Type: application/json" \
  -H "X-API-Key: твой_ключ" \
  -d '{"user_id": "00000000-0000-0000-0000-000000000001"}'
```
