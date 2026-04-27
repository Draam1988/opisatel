import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_API_PATHS = [
  '/api/publishers',
  '/api/user',
  '/api/posts',
  '/api/generate',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtectedApi = PROTECTED_API_PATHS.some((p) => pathname.startsWith(p));
  if (!isProtectedApi) return NextResponse.next();

  if (process.env.NODE_ENV === 'development') return NextResponse.next();

  const initData = request.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing Telegram initData' }, { status: 401 });
  }

  const valid = await validateInitData(initData);
  if (!valid) {
    return NextResponse.json({ error: 'Invalid Telegram initData' }, { status: 401 });
  }

  return NextResponse.next();
}

async function validateInitData(initData: string): Promise<boolean> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return false;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return false;

  params.delete('hash');

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const secretKey = await crypto.subtle.sign('HMAC', keyMaterial, enc.encode(botToken));

  const signingKey = await crypto.subtle.importKey(
    'raw', secretKey,
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', signingKey, enc.encode(dataCheckString));

  const expectedHash = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return expectedHash === hash;
}

export const config = {
  matcher: ['/api/publishers/:path*', '/api/user/:path*', '/api/posts/:path*', '/api/generate/:path*'],
};
