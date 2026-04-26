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

const PLATFORM_PROMPT: Record<Platform, string> = {
  twitter: 'Напиши пост для Twitter/X строго до 280 символов. Начни с цепляющей фразы. Добавь 2–3 хэштега в конце.',
  linkedin: 'Напиши пост для LinkedIn на 150–300 слов. Профессиональный тон, поделись инсайтом, заверши призывом к обсуждению.',
  telegram: 'Напиши пост для Telegram-канала. Свободный формат, живой стиль, можно использовать эмодзи.',
  habr: 'Напиши пост для Хабра. Технический стиль, опиши реализацию и принятые решения, используй структуру.',
  text: 'Напиши пост в нейтральном формате средней длины.',
};

const TONE_PROMPT: Record<Tone, string> = {
  technical: 'Пиши для технической аудитории: используй термины, объясняй архитектурные решения.',
  popular: 'Пиши простым языком, избегай жаргона, объясняй как для обычного человека.',
  personal: 'Пиши от первого лица в личном дневниковом стиле, делись эмоциями и мыслями.',
};

const LENGTH_PROMPT: Record<PostLength, string> = {
  short: 'Будь кратким — до 100 слов.',
  medium: 'Оптимальная длина — 100–250 слов.',
  long: 'Можешь писать развёрнуто — 250+ слов.',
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
    'Ты помогаешь соло-разработчику рассказывать о своём проекте.',
    PLATFORM_PROMPT[platform] ?? PLATFORM_PROMPT.text,
    TONE_PROMPT[tone] ?? TONE_PROMPT.popular,
    LENGTH_PROMPT[postLength] ?? LENGTH_PROMPT.medium,
    authorStyle ? `\nСтиль автора: ${authorStyle}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const commitLines = commits
    .map((c) => `- ${c.date.slice(0, 10)}: ${c.message}`)
    .join('\n');

  const recentContext =
    recentPosts.length > 0
      ? `\n\nПоследние посты (не повторяй темы и формулировки):\n${recentPosts
          .map((p) => `- ${p.content.slice(0, 200)}`)
          .join('\n')}`
      : '';

  const user = [
    `Коммиты за период:\n${commitLines}`,
    devlog ? `\nDevlog из репозитория:\n${devlog.slice(0, 3000)}` : '',
    recentContext,
    '\nНапиши черновик поста.',
  ]
    .filter(Boolean)
    .join('');

  return { system, user };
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
