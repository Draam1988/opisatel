import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { generatePostForPublisher, LimitError, NoCommitsError } from '@/lib/generate';
import type { Platform, Tone } from '@/types';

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

// POST /api/publishers/[id]/generate
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const { data: user } = await db.from('users').select('id').eq('telegram_id', telegramId).single();
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  // Verify publisher belongs to user
  const { data: publisher } = await db
    .from('publishers')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!publisher) return NextResponse.json({ error: 'Publisher not found' }, { status: 404 });

  const body = await request.json();
  const platform = body.platform as Platform | undefined;
  const tone = body.tone as Tone | undefined;
  const regenerate = body.regenerate as boolean | undefined;
  const extraContext = body.extra_context as string | undefined;

  try {
    const result = await generatePostForPublisher(id, {
      platformOverride: platform,
      toneOverride: tone,
      sendTelegram: true,  // always send to Telegram for manual generation too
      regenerate: regenerate ?? false,
      extraContext,
    });
    return NextResponse.json({ success: true, post_id: result.post_id });
  } catch (err) {
    if (err instanceof LimitError) return NextResponse.json({ error: err.message }, { status: 429 });
    if (err instanceof NoCommitsError) return NextResponse.json({ error: 'Нет коммитов за этот период' }, { status: 422 });
    const message = err instanceof Error ? err.message : 'Generation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
