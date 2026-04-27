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

// DELETE /api/publishers/[id]/posts/[postId]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; postId: string }> }
): Promise<NextResponse> {
  const { id, postId } = await params;
  const telegramId = getTelegramId(request);
  if (!telegramId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getServiceClient();
  const { data: user } = await db.from('users').select('id').eq('telegram_id', telegramId).single();
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Verify publisher belongs to user
  const { data: publisher } = await db
    .from('publishers')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!publisher) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Delete post (verify it belongs to this publisher)
  const { error } = await db
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('publisher_id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
