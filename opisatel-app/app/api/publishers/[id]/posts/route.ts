import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';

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

// GET /api/publishers/[id]/posts
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const { data: user } = await db.from('users').select('id').eq('telegram_id', telegramId).single();
  if (!user) return NextResponse.json([], { status: 200 });

  // Verify publisher belongs to user
  const { data: publisher } = await db
    .from('publishers')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!publisher) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { data: posts, error } = await db
    .from('posts')
    .select('id, content, platform, source_commits, period_from, period_to, created_at')
    .eq('publisher_id', id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(posts ?? []);
}
