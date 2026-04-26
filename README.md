# Описатель

Система автоматической генерации постов о прогрессе проекта для соло-разработчиков.

**Как работает:** AI-редактор ведёт `devlog.md` при каждом коммите → n8n по расписанию генерирует черновик поста → черновик приходит в Telegram.

---

## Структура проекта

```
описатель/
  skill/              → скилл-файлы для AI-редакторов
  opisatel-app/       → Next.js Mini App (деплой на Vercel)
  supabase/           → SQL-миграции
  n8n/                → воркфлоуы для n8n
```

---

## Быстрый старт

### 1. Установи скилл в AI-редактор

```bash
bash skill/install-skill.sh
```

Или вручную — см. [skill/README.md](skill/README.md).

### 2. Создай Telegram бота

1. Напиши [@BotFather](https://t.me/BotFather) → `/newbot`
2. Сохрани токен бота
3. Включи Mini App: `/newapp` → выбери бота → укажи URL задеплоенного приложения

### 3. Создай проект в Supabase

1. Зайди на [supabase.com](https://supabase.com) → **New project**
2. Открой **SQL Editor** → запусти `supabase/migrations/001_initial_schema.sql`
3. Запусти `supabase/migrations/002_limits_helpers.sql`
4. Из **Settings → API** скопируй: `Project URL`, `anon key`, `service_role key`
5. Из **Settings → Database** скопируй пароль для n8n

### 4. Задеплой Mini App на Vercel

```bash
cd opisatel-app
cp .env.example .env.local
# Заполни .env.local своими значениями
```

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

1. Импортируй репозиторий в Vercel
2. Папка проекта: `opisatel-app`
3. Добавь все переменные из `.env.example` в настройках проекта
4. После деплоя скопируй URL (например `https://opisatel.vercel.app`)

### 5. Зарегистрируй Telegram webhook

```bash
curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://opisatel.vercel.app/api/telegram/webhook",
    "secret_token": "<TELEGRAM_SECRET_TOKEN>"
  }'
```

### 6. Настрой n8n

1. Установи [n8n](https://n8n.io) на своём сервере (Docker рекомендуется):
   ```bash
   docker run -d --name n8n -p 5678:5678 \
     -e ENCRYPTION_KEY=your_key \
     -e N8N_BASIC_AUTH_ACTIVE=true \
     -e N8N_BASIC_AUTH_USER=admin \
     -e N8N_BASIC_AUTH_PASSWORD=password \
     -v n8n_data:/home/node/.n8n \
     n8nio/n8n
   ```
2. Импортируй воркфлоуы из `n8n/opisatel-cron.json` и `n8n/opisatel-manual.json`
3. Настрой credentials и переменные окружения — см. [n8n/README.md](n8n/README.md)
4. Скопируй webhook URL и добавь в `.env.local` как `N8N_WEBHOOK_URL`
5. Активируй оба воркфлоуа

---

## Переменные окружения

Все переменные описаны в [opisatel-app/.env.example](opisatel-app/.env.example).

| Переменная | Где взять |
|-----------|-----------|
| `TELEGRAM_BOT_TOKEN` | @BotFather |
| `TELEGRAM_SECRET_TOKEN` | Любая случайная строка |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API |
| `N8N_WEBHOOK_URL` | n8n → Webhook Trigger → Production URL |
| `N8N_API_KEY` | Придумай сам, укажи и в n8n |
| `ENCRYPTION_KEY` | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NEXT_PUBLIC_APP_URL` | URL задеплоенного Mini App |

---

## Лимиты генерации

- **3 генерации в сутки** на пользователя
- **15 генераций в месяц** на пользователя

При превышении бот присылает сообщение «Лимит исчерпан» без генерации.

---

## Локальная разработка

```bash
cd opisatel-app
npm install
cp .env.example .env.local
# Заполни .env.local
npm run dev
```

Mini App доступен на `http://localhost:3000`.

Для тестирования Telegram webhook используй [ngrok](https://ngrok.com):
```bash
ngrok http 3000
# Зарегистрируй https://<subdomain>.ngrok.io/api/telegram/webhook
```

---

## Технологии

- **Mini App:** Next.js 14, TypeScript, Tailwind CSS
- **База данных:** Supabase (PostgreSQL)
- **Автоматизация:** n8n (self-hosted)
- **AI:** OpenRouter API
- **Деплой:** Vercel
- **Интерфейс:** Telegram Mini App + Bot API
