import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { triggerGeneration } from '@/lib/n8n';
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();

  const { data: user } = await db
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single();

  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const body = await request.json();
  const platform = body.platform as Platform | undefined;
  const tone = body.tone as Tone | undefined;

  try {
    const result = await triggerGeneration(user.id, platform, tone);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Generation failed';
    if (message.includes('429') || message.toLowerCase().includes('лимит')) {
      return NextResponse.json({ error: 'Лимит на сегодня исчерпан, попробуй завтра' }, { status: 429 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
