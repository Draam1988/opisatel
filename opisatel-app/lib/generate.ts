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
  isSerial: boolean;
  commits: Array<{ sha: string; message: string; date: string }>;
  devlog: string | null;
  recentPosts: Post[];
  extraContext?: string | null;
  previousContent?: string | null;
}): { system: string; user: string } {
  const { platform, tone, postLength, authorStyle, isSerial, commits, devlog, recentPosts, extraContext, previousContent } = params;

  const system = [
    SYSTEM_BASE,
    '\n' + (PLATFORM_ANGLE[platform] ?? PLATFORM_ANGLE.text),
    TONE_LAYER[tone] ?? TONE_LAYER.popular,
    LENGTH_LAYER[postLength] ?? LENGTH_LAYER.medium,
    authorStyle ? `\nГолос автора (подражай этому стилю, не упоминай его явно): ${authorStyle}` : '',
  ]
    .filter(Boolean)
    .join('\n');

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
    if (isSerial) {
      parts.push(`ПРЕДЫДУЩИЕ ПОСТЫ (режим сериала — читатель следит за проектом и уже видел эти посты. Продолжай историю: ссылайся на прогресс, показывай развитие, не начинай с нуля. Не повторяй уже сказанное дословно):\n${recent}`);
    } else {
      parts.push(`ПРЕДЫДУЩИЕ ПОСТЫ (не повторяй эти темы и формулировки):\n${recent}`);
    }
  }

  if (previousContent) {
    parts.push(`ПРЕДЫДУЩАЯ ВЕРСИЯ (найди другой угол, не повторяй этот текст):\n${previousContent.slice(0, 600)}`);
  }

  if (extraContext) {
    parts.push(`ДОПОЛНЕНИЕ ОТ АВТОРА (используй как ключевой контекст для поста):\n${extraContext}`);
  }

  parts.push('Напиши пост.');

  return { system, user: parts.join('\n\n') };
}

// ─────────────────────────────────────────
// Limit checking
// ─────────────────────────────────────────

export type LimitStatus = 'ok' | 'daily_limit' | 'monthly_limit';

export async function checkLimits(userId: string, publisherId?: string): Promise<LimitStatus> {
  if (process.env.DISABLE_LIMITS === 'true') return 'ok';
  const db = getServiceClient();
  const { data, error } = await db.rpc('check_generation_limits', {
    p_user_id: userId,
    p_publisher_id: publisherId ?? null,
  });
  if (error) throw new Error(`Limit check failed: ${error.message}`);
  return (data as LimitStatus) ?? 'ok';
}

// ─────────────────────────────────────────
// Main generation function
// ─────────────────────────────────────────

export interface GenerateOptions {
  platformOverride?: Platform;
  toneOverride?: Tone;
  sendTelegram?: boolean;
  regenerate?: boolean;
  extraContext?: string;
}

export interface GenerateResult {
  post_id: string;
}

type PublisherRow = {
  id: string;
  name: string;
  github_token: string | null;
  github_repo: string | null;
  platform: string;
  tone: string;
  post_length: string;
  author_style: string | null;
  is_serial: boolean;
  last_commit_sha: string | null;
  last_commit_at: string | null;
  users: { id: string; telegram_id: number; is_active: boolean };
};

export async function generatePostForPublisher(
  publisherId: string,
  options: GenerateOptions = {}
): Promise<GenerateResult> {
  const { platformOverride, toneOverride, sendTelegram = false, regenerate = false, extraContext } = options;
  const db = getServiceClient();

  // 1. Load publisher + user
  const { data: publisher, error: pubErr } = await db
    .from('publishers')
    .select('id, name, github_token, github_repo, platform, tone, post_length, author_style, is_serial, last_commit_sha, last_commit_at, users!inner(id, telegram_id, is_active)')
    .eq('id', publisherId)
    .eq('is_active', true)
    .single();

  if (pubErr || !publisher) throw new Error('Publisher not found');

  const pub = publisher as unknown as PublisherRow;
  if (!pub.users.is_active) throw new Error('User is not active');
  if (!pub.github_token || !pub.github_repo) throw new Error('GitHub not configured');

  const userId = pub.users.id;
  const telegramId = pub.users.telegram_id;

  const platform: Platform = platformOverride ?? pub.platform as Platform ?? 'text';
  const tone: Tone = toneOverride ?? pub.tone as Tone ?? 'popular';
  const postLength: PostLength = pub.post_length as PostLength ?? 'medium';
  const authorStyle: string | null = pub.author_style ?? null;

  // 2. Check limits
  const limitStatus = await checkLimits(userId, publisherId);
  if (limitStatus === 'daily_limit') throw new LimitError('Лимит на сегодня исчерпан, попробуй завтра');
  if (limitStatus === 'monthly_limit') throw new LimitError('Месячный лимит исчерпан');

  // 3. Determine period
  // For regeneration: load last post to reuse its commits
  const { data: lastPostRow } = regenerate
    ? await db
        .from('posts')
        .select('content, source_commits')
        .eq('publisher_id', publisherId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
    : { data: null };

  let since: Date;
  let previousContent: string | null = null;
  let fixedCommits: Array<{ sha: string; message: string; date: string }> | null = null;

  if (regenerate && lastPostRow) {
    // Reuse the exact same commits from the last post, find new angle
    previousContent = lastPostRow.content as string;
    fixedCommits = lastPostRow.source_commits as Array<{ sha: string; message: string; date: string }>;
    since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // wide window for devlog context only
  } else {
    // Smart commits: use last processed commit date, not post creation date
    // This prevents regenerated posts from shifting the "since" window
    since = pub.last_commit_at
      ? new Date(pub.last_commit_at)
      : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  }

  const until = new Date();

  // 4. Decrypt token and fetch data
  const token = decrypt(pub.github_token);

  const [devlog, recentPostsResult, fetchedCommits] = await Promise.all([
    getDevlog(token, pub.github_repo),
    db.from('posts').select('*').eq('publisher_id', publisherId).order('created_at', { ascending: false }).limit(3),
    fixedCommits ? Promise.resolve(fixedCommits) : getCommits(token, pub.github_repo, since, until),
  ]);

  const commits = fetchedCommits as Array<{ sha: string; message: string; date: string }>;
  const recentPosts = (recentPostsResult.data ?? []) as Post[];

  // 5. No commits — skip (only for fresh generation, not regen)
  if (!regenerate && commits.length === 0) {
    throw new NoCommitsError('No commits in period');
  }

  // 6. Build prompt and generate
  const { system, user: userPrompt } = buildPrompt({
    platform, tone, postLength, authorStyle,
    isSerial: pub.is_serial ?? false,
    commits, devlog, recentPosts,
    extraContext: extraContext ?? null,
    previousContent,
  });

  let completion;
  try {
    completion = await complete([
      { role: 'system', content: system },
      { role: 'user', content: userPrompt },
    ]);
  } catch (err) {
    await logUsage(db, userId, publisherId, null, 0, 0, 'error', String(err));
    throw err;
  }

  // 7. Save post
  const { data: savedPost, error: saveErr } = await db
    .from('posts')
    .insert({
      user_id: userId,
      publisher_id: publisherId,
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
  await logUsage(db, userId, publisherId, completion.model, completion.tokens_used, completion.cost_usd, 'success', null);

  // 8b. Update last processed commit marker (only for fresh generation, not regeneration)
  if (!regenerate && commits.length > 0) {
    // commits are ordered newest-first from GitHub API
    const latestCommit = commits[0];
    await db
      .from('publishers')
      .update({
        last_commit_sha: latestCommit.sha,
        last_commit_at: latestCommit.date,
      })
      .eq('id', publisherId);
  }

  // 9. Send Telegram notification
  if (sendTelegram) {
    const preview = completion.content.slice(0, 600);
    const ellipsis = completion.content.length > 600 ? '...' : '';
    const count = commits.length;
    const word = count === 1 ? 'коммит' : count < 5 ? 'коммита' : 'коммитов';
    const label = regenerate ? '🔄 Перегенерировано!' : '📝 Черновик готов!';

    await sendMessage(
      telegramId,
      `${label} <b>${pub.name}</b>\n\nЗа период: ${count} ${word}\n\n${preview}${ellipsis}`,
      miniAppButton('📋 Открыть пост', `${APP_URL}/publishers/${publisherId}`)
    ).catch(() => {});
  }

  return { post_id: savedPost.id };
}

export async function notifyNoCommits(publisherId: string, publisherName: string, telegramId: number): Promise<void> {
  await sendMessage(
    telegramId,
    `ℹ️ <b>${publisherName}</b>\n\nСвежих коммитов не найдено — пост не создан.`,
    miniAppButton('Открыть проект', `${APP_URL}/publishers/${publisherId}`)
  ).catch(() => {});
}

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────

async function logUsage(
  db: ReturnType<typeof getServiceClient>,
  userId: string,
  publisherId: string,
  model: string | null,
  tokensUsed: number,
  costUsd: number,
  status: 'success' | 'error',
  errorMessage: string | null
) {
  await db.from('usage_log').insert({
    user_id: userId,
    publisher_id: publisherId,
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
