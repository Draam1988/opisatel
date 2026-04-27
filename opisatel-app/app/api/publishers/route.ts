import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { encrypt } from '@/lib/crypto';
import { validateRepo } from '@/lib/github';
import type { Platform, Tone, PostLength } from '@/types';

function getTelegramId(request: NextRequest): number | null {
  const initData = request.headers.get('x-telegram-init-data');
  if (!initData) return null;
  try {
    const params = new URLSearchParams(initData);
    const userStr = params.get('user');
    if (!userStr) return null;
    return JSON.parse(userStr).id ?? null;
  } catch {
    return null;
  }
}

async function getOrCreateUser(db: ReturnType<typeof getServiceClient>, telegramId: number) {
  const { data, error } = await db
    .from('users')
    .upsert({ telegram_id: telegramId }, { onConflict: 'telegram_id' })
    .select('id')
    .single();
  if (error || !data) throw new Error('Failed to upsert user');
  return data.id as string;
}

// GET /api/publishers — list publishers for current user
export async function GET(request: NextRequest): Promise<NextResponse> {
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const { data: user } = await db
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single();

  if (!user) return NextResponse.json([], { status: 200 });

  const { data: publishers, error } = await db
    .from('publishers')
    .select('id, name, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style, is_active, created_at')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(publishers ?? []);
}

// POST /api/publishers — create publisher
export async function POST(request: NextRequest): Promise<NextResponse> {
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { name, github_token, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style } = body;

  if (!name?.trim()) return NextResponse.json({ error: 'Название обязательно' }, { status: 400 });
  if (!github_token?.trim()) return NextResponse.json({ error: 'Токен GitHub обязателен' }, { status: 400 });
  if (!github_repo?.trim()) return NextResponse.json({ error: 'Репозиторий обязателен' }, { status: 400 });

  const db = getServiceClient();
  const userId = await getOrCreateUser(db, telegramId);

  // Check duplicate repo for this user
  const { data: existing } = await db
    .from('publishers')
    .select('id')
    .eq('user_id', userId)
    .eq('github_repo', (github_repo as string).trim())
    .eq('is_active', true)
    .single();

  if (existing) return NextResponse.json({ error: 'Этот репозиторий уже подключён к другому проекту' }, { status: 409 });

  // Validate repo access
  const valid = await validateRepo(github_token as string, github_repo as string);
  if (!valid) return NextResponse.json({ error: 'Репозиторий не найден или нет доступа' }, { status: 400 });

  const encryptedToken = encrypt(github_token as string);
  const isManual = cron_schedule === 'manual' || !cron_schedule;

  const { data: publisher, error } = await db
    .from('publishers')
    .insert({
      user_id: userId,
      name: (name as string).trim(),
      github_token: encryptedToken,
      github_repo: (github_repo as string).trim(),
      platform: (platform as Platform) ?? 'text',
      tone: (tone as Tone) ?? 'popular',
      post_length: (post_length as PostLength) ?? 'medium',
      cron_schedule: isManual ? '0 10 * * 1' : (cron_schedule as string),
      is_cron_enabled: isManual ? false : (is_cron_enabled ?? true),
      author_style: author_style ?? null,
    })
    .select('id, name, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, created_at')
    .single();

  if (error || !publisher) return NextResponse.json({ error: error?.message ?? 'Failed to create' }, { status: 500 });
  return NextResponse.json(publisher, { status: 201 });
}
