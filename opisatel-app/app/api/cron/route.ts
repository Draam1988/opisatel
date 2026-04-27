import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { generatePostForPublisher, notifyNoCommits, LimitError, NoCommitsError } from '@/lib/generate';
import type { Platform, Tone } from '@/types';

const CRON_SECRET = process.env.CRON_SECRET;

export const maxDuration = 300;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authHeader = request.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getServiceClient();

  const { data: publishers, error } = await db
    .from('publishers')
    .select('id, name, platform, tone, cron_schedule, is_cron_enabled, users!inner(id, telegram_id, is_active)')
    .eq('is_active', true)
    .eq('is_cron_enabled', true);

  if (error) {
    console.error('Cron: failed to load publishers', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const now = new Date();
  const results: Array<{ publisher_id: string; status: string; error?: string }> = [];

  for (const pub of publishers ?? []) {
    const user = Array.isArray(pub.users) ? pub.users[0] : pub.users;
    if (!user?.is_active) continue;
    if (!cronMatchesNow(pub.cron_schedule, now)) continue;

    try {
      await generatePostForPublisher(pub.id, {
        platformOverride: pub.platform as Platform,
        toneOverride: pub.tone as Tone,
        sendTelegram: true,
      });
      results.push({ publisher_id: pub.id, status: 'generated' });
    } catch (err) {
      if (err instanceof NoCommitsError) {
        // Notify user that there was nothing to post
        await notifyNoCommits(pub.id, pub.name, user.telegram_id).catch(() => {});
        results.push({ publisher_id: pub.id, status: 'skipped_no_commits' });
      } else if (err instanceof LimitError) {
        results.push({ publisher_id: pub.id, status: 'skipped_limit' });
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`Cron: failed for publisher ${pub.id}:`, msg);
        results.push({ publisher_id: pub.id, status: 'error', error: msg });
      }
    }
  }

  console.log('Cron run complete:', results);
  return NextResponse.json({ ok: true, processed: results.length, results });
}

function cronMatchesNow(cronExpr: string, now: Date): boolean {
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length < 5) return false;

  const [cronMin, cronHour, , , cronDow] = parts;
  const minute = now.getUTCMinutes();
  const hour = now.getUTCHours();
  const dow = now.getUTCDay();

  if (cronMin !== '*' && parseInt(cronMin) !== minute) return false;
  if (cronHour !== '*' && parseInt(cronHour) !== hour) return false;
  if (cronDow === '*') return true;

  if (cronDow.includes('/')) {
    const [base, step] = cronDow.split('/').map(Number);
    if (dow !== base) return false;
    return getISOWeek(now) % step === 0;
  }

  return parseInt(cronDow) === dow;
}

function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
