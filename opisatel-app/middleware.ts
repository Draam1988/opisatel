import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'crypto';

// Pages that require Telegram initData validation
const PROTECTED_PATHS = ['/onboarding', '/generate', '/history', '/settings'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  // During development, skip validation
  if (process.env.NODE_ENV === 'development') {
    return NextResponse.next();
  }

  const initData = request.headers.get('x-telegram-init-data') ||
    request.nextUrl.searchParams.get('initData');

  if (!initData) {
    return NextResponse.json({ error: 'Missing Telegram initData' }, { status: 401 });
  }

  if (!validateInitData(initData)) {
    return NextResponse.json({ error: 'Invalid Telegram initData' }, { status: 401 });
  }

  return NextResponse.next();
}

function validateInitData(initData: string): boolean {
  const botToken = process.env.TELEGRAM_BOT_TOKEN!;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return false;

  params.delete('hash');

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expectedHash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  return expectedHash === hash;
}

export const config = {
  matcher: ['/onboarding/:path*', '/generate/:path*', '/history/:path*', '/settings/:path*'],
};
