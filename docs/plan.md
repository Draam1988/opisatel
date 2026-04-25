# Описатель — План реализации MVP

## Этапы разработки

---

### Этап 1: Скилл-файлы (Компонент 1)

Создать папку `skill/` с универсальными инструкциями для AI-редакторов.

**Файлы:**
- `skill/CLAUDE.md` — для Claude Code
- `skill/AGENTS.md` — для Codex / ChatGPT
- `skill/cursor-rules.mdc` — для Cursor (`.cursor/rules/`)
- `skill/windsurfrules.md` — для Windsurf (`.windsurfrules`)
- `skill/install-skill.sh` — интерактивный установщик (bash)
- `skill/README.md` — инструкция по установке

**Логика скилла:**
1. При каждом коммите — анализировать diff и сообщение коммита
2. Оценить значимость: ВЫСОКАЯ / СРЕДНЯЯ / НИЗКАЯ
3. При ВЫСОКОЙ или СРЕДНЕЙ — спросить пользователя об контексте
4. Записать в `devlog.md` в корне проекта (формат ниже)
5. Закоммитить `devlog.md` вместе с остальными файлами

**Формат записи в devlog.md:**
```markdown
## YYYY-MM-DD — [заголовок из сообщения коммита]
**Тип:** [фича / баг-фикс / улучшение]
**Что сделано:** [из сообщения коммита]
**Зачем / контекст:** [слова пользователя или вывод агента]
**Детали:** [опционально]
**Коммит:** `[SHA]`
```

---

### Этап 2: Supabase схема + миграции

Создать папку `supabase/migrations/` с SQL-файлами.

**Таблицы:**

```sql
users (id, telegram_id, github_token, github_repo, created_at, is_active)
settings (id, user_id, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style, updated_at)
posts (id, user_id, content, platform, source_commits, period_from, period_to, created_at)
usage_log (id, user_id, generated_at, model, tokens_used, cost_usd, status, error_message)
```

**Доп. задачи:**
- Row Level Security политики для каждой таблицы
- Индексы на `telegram_id`, `user_id`, `created_at`
- `supabase/seed.sql` — тестовые данные для разработки

---

### Этап 3: Next.js скелет + Telegram webhook + /start

Инициализировать проект `opisatel-app/` и настроить базовую инфраструктуру.

**Файлы:**
- `opisatel-app/` — `create-next-app` с TypeScript + Tailwind
- `app/api/telegram/webhook/route.ts` — обработка `/start`, `/settings`, `/generate`, `/history`
- `app/api/health/route.ts` — health check
- `app/api/user/route.ts` — GET/POST настроек пользователя
- `lib/supabase.ts` — клиент Supabase (server + client)
- `lib/telegram.ts` — отправка сообщений, формирование кнопок
- `lib/crypto.ts` — AES-256 шифрование GitHub токенов
- `types/index.ts` — все TypeScript типы
- `middleware.ts` — проверка Telegram initData
- `.env.example` — все переменные с описанием

**Сообщение на /start:**
```
Привет! Помогу не забывать писать о своём проекте 👋
[кнопка «Начать» → открывает Mini App → онбординг]
```

---

### Этап 4: Онбординг Mini App (5 экранов)

Создать `app/onboarding/page.tsx` — 5-шаговый онбординг (только первый раз).

**Шаги:**
1. Введи GitHub токен + ссылка «Как получить токен?»
2. Введи репозиторий (формат: `username/repo-name`)
3. Выбери платформу: Twitter · LinkedIn · Telegram · Habr · Просто текст
4. Выбери стиль: Технический · Простым языком · Личный дневник + поле стиля
5. Настрой расписание: Каждый понедельник · Каждую пятницу · Раз в две недели · Вручную

**После онбординга:**
- Инструкция как установить скилл в редактор
- Сохранение всех данных в Supabase

---

### Этап 5: GitHub коннектор (lib/github.ts)

Реализовать получение данных из GitHub по токену пользователя.

**Функции:**
- `getCommits(token, repo, since, until)` — коммиты за период
- `getDevlog(token, repo)` — содержимое `devlog.md` из репо (raw)
- `validateRepo(token, repo)` — проверка доступа к репозиторию (для онбординга)

**Особенности:**
- Токен дешифровать через `crypto.ts` перед использованием
- Фильтровать коммиты по `devlog.md` (не включать в посты)
- Обработка ошибок: токен невалиден, репо не найден, нет доступа

---

### Этап 6: n8n воркфлоуы (два JSON файла)

Создать папку `n8n/` с экспортированными воркфлоуами.

**Файлы:**
- `n8n/opisatel-cron.json` — автоматический запуск по расписанию

  Ноды: Schedule Trigger → Supabase (пользователи с активным кроном) → Loop → Supabase (settings) → Supabase (usage_log проверка) → IF (лимит) → GitHub API (коммиты) → GitHub API (devlog.md) → Supabase (последние 3 поста) → Code (собрать контекст) → OpenRouter (генерация) → Supabase (сохранить пост) → Supabase (usage_log запись) → Telegram (отправить сообщение) + Error Handler

- `n8n/opisatel-manual.json` — ручной запуск из Mini App

  То же самое, но вместо Schedule Trigger — Webhook Trigger. Принимает `{ user_id, platform, tone }`, возвращает `{ success: true, post_id }` или `{ error: "..." }`

- `n8n/README.md` — инструкция по импорту, настройке credentials и переменных

---

### Этап 7: Генерация поста (lib/n8n.ts + app/generate/page.tsx)

**lib/n8n.ts:**
- `triggerGeneration(userId, platform, tone)` — вызов n8n webhook с `X-API-Key`
- Обработка ответа и ошибок

**app/api/generate/route.ts:**
- Принимает запрос из Mini App
- Проверяет initData через middleware
- Вызывает `n8n.ts`
- Возвращает `{ post_id }` или ошибку

**app/generate/page.tsx:**
- Выбор платформы и тона (переопределение настроек по умолчанию)
- Кнопка «Сгенерировать»
- Статус: загрузка → готово → переход в /history

---

### Этап 8: История постов (app/history/page.tsx)

**Функции:**
- Список всех постов пользователя (из Supabase)
- Карточка поста: дата, платформа, превью текста
- Нажатие → полный текст + кнопка «Скопировать»
- Информация о периоде и количестве коммитов в посте

---

### Этап 9: Настройки (app/settings/page.tsx)

**Настройки которые можно изменить в любой момент:**
- Платформа для постов
- Стиль (тон)
- Длина поста (short / medium / long)
- Расписание (включить/выключить, выбрать частоту)
- Стиль автора (текстовое поле)
- GitHub репозиторий (с валидацией)
- GitHub токен (с валидацией)

---

### Этап 10: Лимиты, usage_log, защита от злоупотреблений

Убедиться что все защиты реализованы в n8n и Mini App.

**Лимиты:**
- Не более 3 генераций в сутки на пользователя
- Не более 15 генераций в месяц на пользователя

**Поведение при достижении лимита:**
- n8n: пропустить пользователя без генерации
- Manual (через Mini App): бот присылает «Лимит на сегодня исчерпан, попробуй завтра»

**Логирование:**
- Каждая генерация (успешная или нет) → `usage_log`
- Поля: `model`, `tokens_used`, `cost_usd`, `status`, `error_message`

---

### Этап 11: Полировка, README, деплой на Vercel

**README.md в корне проекта:**
1. Что такое Описатель
2. Как установить скилл в AI-редактор
3. Деплой Mini App на Vercel (пошагово)
4. Настройка Supabase (создание таблиц через миграции)
5. Создание Telegram бота через @BotFather
6. Импорт воркфлоуов в n8n
7. Настройка всех переменных окружения

**Полировка:**
- Мобильная адаптация всех экранов Mini App
- Telegram тема (цвета из `window.Telegram.WebApp.themeParams`)
- Обработка edge cases: нет коммитов за период, devlog.md отсутствует
- Проверка что все TypeScript типы строгие (нет `any`)

---

## Зависимости между этапами

```
1 (скилл)
2 (Supabase) ──────────────────────────────────┐
3 (Next.js скелет) ── 4 (онбординг) ──────────┤
                   └── 5 (GitHub lib) ─────────┤
                                       6 (n8n) ─┤
                                       7 (генерация)
                                       8 (история)
                                       9 (настройки)
                                       10 (лимиты)
                                       11 (полировка)
```

Этапы 1 и 2 независимы, можно делать параллельно.
Этап 3 требует Supabase (Этап 2).
Этапы 4, 5 требуют Этап 3.
Этап 6 требует понимания схемы (Этап 2) и GitHub lib (Этап 5).
Этапы 7–10 требуют Этапы 3–6.
Этап 11 — финальный, после всего.
