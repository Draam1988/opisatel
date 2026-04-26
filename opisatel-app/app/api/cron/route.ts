import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { generatePostForUser, LimitError, NoCommitsError } from '@/lib/generate';
import type { Platform, Tone } from '@/types';

// Vercel sets this automatically — used to protect the cron endpoint
const CRON_SECRET = process.env.CRON_SECRET;

export const maxDuration = 300; // 5 min max (requires Vercel Pro)

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Verify the request is from Vercel Cron
  const authHeader = request.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getServiceClient();

  const { data: users, error } = await db
    .from('users')
    .select(`
      id,
      settings (
        platform,
        tone,
        post_length,
        cron_schedule,
        is_cron_enabled
      )
    `)
    .eq('is_active', true);

  if (error) {
    console.error('Cron: failed to load users', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const now = new Date();
  const results: Array<{ user_id: string; status: string; error?: string }> = [];

  for (const user of users ?? []) {
    const settings = Array.isArray(user.settings) ? user.settings[0] : user.settings;

    if (!settings?.is_cron_enabled) continue;
    if (!cronMatchesNow(settings.cron_schedule, now)) continue;

    try {
      await generatePostForUser(user.id, {
        platformOverride: settings.platform as Platform,
        toneOverride: settings.tone as Tone,
        sendTelegram: true,
      });
      results.push({ user_id: user.id, status: 'generated' });
    } catch (err) {
      if (err instanceof NoCommitsError) {
        results.push({ user_id: user.id, status: 'skipped_no_commits' });
      } else if (err instanceof LimitError) {
        results.push({ user_id: user.id, status: 'skipped_limit' });
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`Cron: failed for user ${user.id}:`, msg);
        results.push({ user_id: user.id, status: 'error', error: msg });
        // Continue with next user — don't let one failure block others
      }
    }
  }

  console.log('Cron run complete:', results);
  return NextResponse.json({ ok: true, processed: results.length, results });
}

// ─────────────────────────────────────────
// Cron schedule matching
// ─────────────────────────────────────────
// Supports: "minute hour * * dow" where dow can be:
//   *     = every day
//   1     = every Monday
//   1/2   = every other Monday (by ISO week parity)

function cronMatchesNow(cronExpr: string, now: Date): boolean {
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length < 5) return false;

  const [cronMin, cronHour, , , cronDow] = parts;

  const minute = now.getUTCMinutes();
  const hour = now.getUTCHours();
  const dow = now.getUTCDay(); // 0 = Sunday, 1 = Monday...

  if (cronMin !== '*' && parseInt(cronMin) !== minute) return false;
  if (cronHour !== '*' && parseInt(cronHour) !== hour) return false;

  if (cronDow === '*') return true;

  if (cronDow.includes('/')) {
    const [base, step] = cronDow.split('/').map(Number);
    if (dow !== base) return false;
    // Use ISO week number parity
    const isoWeek = getISOWeek(now);
    return isoWeek % step === 0;
  }

  return parseInt(cronDow) === dow;
}

function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
