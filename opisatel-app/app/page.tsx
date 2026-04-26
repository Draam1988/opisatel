'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

interface TelegramWebApp {
  ready: () => void;
  initData: string;
}

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg) return;
    tg.ready();

    fetch('/api/user', {
      headers: { 'x-telegram-init-data': tg.initData },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error || !data.user?.github_repo) {
          router.replace('/onboarding');
        } else {
          router.replace('/history');
        }
      })
      .catch(() => router.replace('/onboarding'));
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
    </div>
  );
}
