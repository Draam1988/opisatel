import { getServiceClient } from '@/lib/supabase';
import { decrypt } from '@/lib/crypto';
import { getCommits, getDevlog } from '@/lib/github';
import { complete } from '@/lib/openrouter';
import { sendMessage, miniAppButton } from '@/lib/telegram';
import type { Platform, Tone, PostLength, Post } from '@/types';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? '';

// ─────────────────────────────────────────
// Prompt building
// ─────────────────────────────────────────

// The interesting part of any dev work is the gap between expectation and reality.
// Prompts are built to surface that gap, not summarise a changelog.

const SYSTEM_BASE = `Ты помогаешь соло-разработчику находить историю в своей работе и рассказывать о ней.

Твоя задача — не пересказывать что было сделано. Changelog никому не интересен.
Ищи в материале одно из трёх:
1. Разрыв между ожиданием и реальностью — что пошло не так, оказалось сложнее, удивило
2. Инсайт — что разработчик теперь знает, чего не знал раньше
3. Зачем — какую настоящую проблему решала эта работа, не техническую а человеческую

Если devlog содержит слова самого разработчика — это золото. Используй их как основу, не переписывай.
Если devlog пустой — ищи историю в самих коммитах: что менялось, в каком порядке, где были правки.`;

const PLATFORM_ANGLE: Record<Platform, string> = {
  twitter:
    `Формат: Twitter/X, строго до 280 символов.
Найди один самый неожиданный или честный момент из работы — сделай его первым предложением.
Читатель должен почувствовать что-то узнаваемое или захотеть узнать продолжение.
2–3 хэштега в конце.`,

  linkedin:
    `Формат: LinkedIn, 150–300 слов.
Найди профессиональный урок — что разработчик теперь сделал бы иначе, или что понял про свою область.
Начни не с «я сделал X», а с ситуации или вопроса который зацепит читателя.
Заверши конкретным выводом, не общими словами.`,

  telegram:
    `Формат: Telegram-канал, свободная длина.
Расскажи историю от первого лица — начни с проблемы или момента удивления, не с решения.
Живой разговорный стиль. Можно с эмодзи если уместно.
Читатель должен почувствовать что разработчик говорит с ним, а не отчитывается.`,

  habr:
    `Формат: Хабр, 200–400 слов.
Найди нетривиальное техническое решение или неочевидный вывод из этой работы.
Объясни почему стандартный подход не подошёл, или что стало неожиданным в реализации.
Структура: проблема → что попробовал → что сработало и почему.`,

  text:
    `Формат: универсальный текст, средняя длина.
Найди центральную идею — одно главное что произошло за этот период — и строй пост вокруг неё.
Не перечисляй всё подряд. Лучше одна история рассказанная полно, чем пять упомянутых вскользь.`,
};

const TONE_LAYER: Record<Tone, string> = {
  technical:
    'Аудитория — разработчики. Можно использовать термины, но объясняй решения а не называй их.',
  popular:
    'Аудитория — люди без технического фона. Никакого жаргона. Если нужен термин — одним словом объясни его.',
  personal:
    'Стиль — личный дневник. Эмоции и сомнения уместны. Читатель должен чувствовать человека, не продукт.',
};

const LENGTH_LAYER: Record<PostLength, string> = {
  short: 'Длина: коротко и точно — до 100 слов. Каждое предложение должно работать.',
  medium: 'Длина: 100–250 слов.',
  long:   'Длина: 250+ слов. Можно развернуть историю полностью.',
};

function buildPrompt(params: {
  platform: Platform;
  tone: Tone;
  postLength: PostLength;
  authorStyle: string | null;
  commits: Array<{ sha: string; message: string; date: string }>;
  devlog: string | null;
  recentPosts: Post[];
}): { system: string; user: string } {
  const { platform, tone, postLength, authorStyle, commits, devlog, recentPosts } = params;

  const system = [
    SYSTEM_BASE,
    '\n' + (PLATFORM_ANGLE[platform] ?? PLATFORM_ANGLE.text),
    TONE_LAYER[tone] ?? TONE_LAYER.popular,
    LENGTH_LAYER[postLength] ?? LENGTH_LAYER.medium,
    authorStyle ? `\nГолос автора (подражай этому стилю, не упоминай его явно): ${authorStyle}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  // Build user message — devlog first because it contains the human voice
  const parts: string[] = [];

  if (devlog) {
    parts.push(`DEVLOG (слова самого разработчика — приоритетный источник):\n${devlog.slice(0, 3000)}`);
  }

  const commitLines = commits
    .map((c) => `${c.date.slice(0, 10)} — ${c.message}`)
    .join('\n');
  parts.push(`КОММИТЫ ЗА ПЕРИОД:\n${commitLines}`);

  if (recentPosts.length > 0) {
    const recent = recentPosts
      .map((p) => `---\n${p.content.slice(0, 300)}`)
      .join('\n');
    parts.push(`ПРЕДЫДУЩИЕ ПОСТЫ (не повторяй эти темы и формулировки):\n${recent}`);
  }

  parts.push('Напиши пост.');

  return { system, user: parts.join('\n\n') };
}

// ─────────────────────────────────────────
// Limit checking
// ─────────────────────────────────────────

export type LimitStatus = 'ok' | 'daily_limit' | 'monthly_limit';

export async function checkLimits(userId: string): Promise<LimitStatus> {
  const db = getServiceClient();
  const { data, error } = await db.rpc('check_generation_limits', { p_user_id: userId });
  if (error) throw new Error(`Limit check failed: ${error.message}`);
  return (data as LimitStatus) ?? 'ok';
}

// ─────────────────────────────────────────
// Main generation function
// ─────────────────────────────────────────

export interface GenerateOptions {
  platformOverride?: Platform;
  toneOverride?: Tone;
  sendTelegram?: boolean; // true for cron, false for manual
}

export interface GenerateResult {
  post_id: string;
}

export async function generatePostForUser(
  userId: string,
  options: GenerateOptions = {}
): Promise<GenerateResult> {
  const { platformOverride, toneOverride, sendTelegram = false } = options;
  const db = getServiceClient();

  // 1. Load user + settings
  const { data: user, error: userErr } = await db
    .from('users')
    .select('id, telegram_id, github_token, github_repo, is_active')
    .eq('id', userId)
    .single();

  if (userErr || !user) throw new Error('User not found');
  if (!user.is_active) throw new Error('User is not active');
  if (!user.github_token || !user.github_repo) throw new Error('GitHub not configured');

  const { data: settings } = await db
    .from('settings')
    .select('*')
    .eq('user_id', userId)
    .single();

  const platform: Platform = platformOverride ?? settings?.platform ?? 'text';
  const tone: Tone = toneOverride ?? settings?.tone ?? 'popular';
  const postLength: PostLength = settings?.post_length ?? 'medium';
  const authorStyle: string | null = settings?.author_style ?? null;

  // 2. Check limits
  const limitStatus = await checkLimits(userId);
  if (limitStatus === 'daily_limit') throw new LimitError('Лимит на сегодня исчерпан, попробуй завтра');
  if (limitStatus === 'monthly_limit') throw new LimitError('Месячный лимит исчерпан');

  // 3. Determine period (since last post)
  const { data: lastPostRow } = await db
    .from('posts')
    .select('created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  const since = lastPostRow?.created_at
    ? new Date(lastPostRow.created_at)
    : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const until = new Date();

  // 4. Decrypt token and fetch GitHub data
  const token = decrypt(user.github_token);

  const [commits, devlog, recentPostsResult] = await Promise.all([
    getCommits(token, user.github_repo, since, until),
    getDevlog(token, user.github_repo),
    db
      .from('posts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(3),
  ]);

  const recentPosts = (recentPostsResult.data ?? []) as Post[];

  // 5. Skip silently if no commits
  if (commits.length === 0) {
    throw new NoCommitsError('No commits in period');
  }

  // 6. Build prompt and generate
  const { system, user: userPrompt } = buildPrompt({
    platform,
    tone,
    postLength,
    authorStyle,
    commits,
    devlog,
    recentPosts,
  });

  let completion;
  try {
    completion = await complete([
      { role: 'system', content: system },
      { role: 'user', content: userPrompt },
    ]);
  } catch (err) {
    await logUsage(db, userId, null, 0, 0, 'error', String(err));
    throw err;
  }

  // 7. Save post
  const { data: savedPost, error: saveErr } = await db
    .from('posts')
    .insert({
      user_id: userId,
      content: completion.content,
      platform,
      source_commits: commits,
      period_from: since.toISOString(),
      period_to: until.toISOString(),
    })
    .select('id')
    .single();

  if (saveErr || !savedPost) throw new Error(`Failed to save post: ${saveErr?.message}`);

  // 8. Log usage
  await logUsage(
    db,
    userId,
    completion.model,
    completion.tokens_used,
    completion.cost_usd,
    'success',
    null
  );

  // 9. Send Telegram notification (cron only)
  if (sendTelegram) {
    const preview = completion.content.slice(0, 200);
    const ellipsis = completion.content.length > 200 ? '...' : '';
    const count = commits.length;
    const word = count === 1 ? 'коммит' : count < 5 ? 'коммита' : 'коммитов';

    await sendMessage(
      user.telegram_id,
      `📝 <b>Черновик готов!</b>\n\nЗа период: ${count} ${word}\n\n${preview}${ellipsis}`,
      miniAppButton('📋 Открыть и скопировать', `${APP_URL}/history`)
    ).catch(() => {}); // Don't fail generation if Telegram send fails
  }

  return { post_id: savedPost.id };
}

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────

async function logUsage(
  db: ReturnType<typeof getServiceClient>,
  userId: string,
  model: string | null,
  tokensUsed: number,
  costUsd: number,
  status: 'success' | 'error',
  errorMessage: string | null
) {
  await db.from('usage_log').insert({
    user_id: userId,
    model,
    tokens_used: tokensUsed,
    cost_usd: costUsd,
    status,
    error_message: errorMessage,
  });
}

export class LimitError extends Error {
  readonly isLimitError = true;
}

export class NoCommitsError extends Error {
  readonly isNoCommitsError = true;
}
