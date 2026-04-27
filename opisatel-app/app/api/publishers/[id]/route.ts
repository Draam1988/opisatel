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

async function getUserId(db: ReturnType<typeof getServiceClient>, telegramId: number): Promise<string | null> {
  const { data } = await db.from('users').select('id').eq('telegram_id', telegramId).single();
  return data?.id ?? null;
}

// GET /api/publishers/[id]
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const userId = await getUserId(db, telegramId);
  if (!userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { data, error } = await db
    .from('publishers')
    .select('id, name, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style, is_active, created_at')
    .eq('id', id)
    .eq('user_id', userId)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(data);
}

// PUT /api/publishers/[id]
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const userId = await getUserId(db, telegramId);
  if (!userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await request.json();
  const update: Record<string, unknown> = {};

  if (body.name !== undefined) update.name = (body.name as string).trim();
  if (body.platform !== undefined) update.platform = body.platform as Platform;
  if (body.tone !== undefined) update.tone = body.tone as Tone;
  if (body.post_length !== undefined) update.post_length = body.post_length as PostLength;
  if (body.author_style !== undefined) update.author_style = body.author_style;
  if (body.is_cron_enabled !== undefined) update.is_cron_enabled = body.is_cron_enabled as boolean;
  if (body.is_serial !== undefined) update.is_serial = body.is_serial as boolean;

  if (body.cron_schedule !== undefined) {
    const isManual = body.cron_schedule === 'manual';
    update.cron_schedule = isManual ? '0 10 * * 1' : (body.cron_schedule as string);
    if (isManual) update.is_cron_enabled = false;
  }

  if (body.github_token) {
    update.github_token = encrypt(body.github_token as string);
  }

  if (body.github_repo) {
    const tokenToUse = body.github_token as string | undefined;
    let repoToken = tokenToUse;
    if (!repoToken) {
      const { data: existing } = await db.from('publishers').select('github_token').eq('id', id).single();
      if (existing?.github_token) {
        const { decrypt } = await import('@/lib/crypto');
        repoToken = decrypt(existing.github_token);
      }
    }
    if (repoToken) {
      const valid = await validateRepo(repoToken, body.github_repo as string);
      if (!valid) return NextResponse.json({ error: 'Репозиторий не найден или нет доступа' }, { status: 400 });
    }
    update.github_repo = body.github_repo;
  }

  const { data, error } = await db
    .from('publishers')
    .update(update)
    .eq('id', id)
    .eq('user_id', userId)
    .select('id, name, github_repo, platform, tone, post_length, cron_schedule, is_cron_enabled, author_style')
    .single();

  if (error || !data) return NextResponse.json({ error: error?.message ?? 'Failed to update' }, { status: 500 });
  return NextResponse.json(data);
}

// DELETE /api/publishers/[id]
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const userId = await getUserId(db, telegramId);
  if (!userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Soft delete
  const { error } = await db
    .from('publishers')
    .update({ is_active: false })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
