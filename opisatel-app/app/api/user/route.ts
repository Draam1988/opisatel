import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { encrypt, decrypt } from '@/lib/crypto';
import { validateRepo } from '@/lib/github';
import type { Settings, Platform, Tone, PostLength } from '@/types';

function getTelegramId(request: NextRequest): number | null {
  const initData = request.headers.get('x-telegram-init-data');
  if (!initData) return null;
  try {
    const params = new URLSearchParams(initData);
    const userStr = params.get('user');
    if (!userStr) return null;
    const user = JSON.parse(userStr);
    return user.id ?? null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();

  const { data: user, error: userError } = await db
    .from('users')
    .select('id, telegram_id, github_repo, created_at, is_active')
    .eq('telegram_id', telegramId)
    .single();

  if (userError || !user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { data: settings } = await db
    .from('settings')
    .select('*')
    .eq('user_id', user.id)
    .single();

  return NextResponse.json({ user, settings: settings ?? null });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const db = getServiceClient();

  // Upsert user
  const { data: user, error: userError } = await db
    .from('users')
    .upsert({ telegram_id: telegramId }, { onConflict: 'telegram_id' })
    .select()
    .single();

  if (userError || !user) {
    return NextResponse.json({ error: 'Failed to save user' }, { status: 500 });
  }

  // Update github_token if provided
  if (body.github_token) {
    const encrypted = encrypt(body.github_token as string);
    await db.from('users').update({ github_token: encrypted }).eq('id', user.id);
  }

  // Validate and update github_repo if provided
  if (body.github_repo) {
    const token = body.github_token as string | undefined;
    let decryptedToken: string | undefined;

    if (token) {
      decryptedToken = token;
    } else {
      // Load existing token
      const { data: existing } = await db
        .from('users')
        .select('github_token')
        .eq('id', user.id)
        .single();
      if (existing?.github_token) {
        decryptedToken = decrypt(existing.github_token);
      }
    }

    if (decryptedToken) {
      const valid = await validateRepo(decryptedToken, body.github_repo as string);
      if (!valid) {
        return NextResponse.json({ error: 'Репозиторий не найден или нет доступа' }, { status: 400 });
      }
    }

    await db.from('users').update({ github_repo: body.github_repo }).eq('id', user.id);
  }

  // Upsert settings
  const settingsPayload: Partial<Settings> & { user_id: string } = {
    user_id: user.id,
    updated_at: new Date().toISOString(),
  };

  if (body.platform) settingsPayload.platform = body.platform as Platform;
  if (body.tone) settingsPayload.tone = body.tone as Tone;
  if (body.post_length) settingsPayload.post_length = body.post_length as PostLength;
  if (body.cron_schedule !== undefined) settingsPayload.cron_schedule = body.cron_schedule as string;
  if (body.is_cron_enabled !== undefined) settingsPayload.is_cron_enabled = body.is_cron_enabled as boolean;
  if (body.author_style !== undefined) settingsPayload.author_style = body.author_style as string;

  await db.from('settings').upsert(settingsPayload, { onConflict: 'user_id' });

  return NextResponse.json({ success: true });
}
