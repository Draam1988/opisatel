'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Publisher, Platform } from '@/types';

const PLATFORM_LABELS: Record<Platform, string> = {
  twitter: 'Twitter / X',
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  habr: 'Хабр',
  text: 'Текст',
};

const SCHEDULE_LABELS: Record<string, string> = {
  '0 10 * * 1': 'пн 10:00',
  '0 10 * * 5': 'пт 10:00',
  '0 10 * * 1/2': 'раз в 2 нед.',
};

function scheduleLabel(cron: string, enabled: boolean): string {
  if (!enabled) return 'вручную';
  return SCHEDULE_LABELS[cron] ?? cron;
}

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function PublishersPage() {
  const router = useRouter();
  const [publishers, setPublishers] = useState<Publisher[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch('/api/publishers', {
      headers: { 'x-telegram-init-data': getInitData() },
    })
      .then((r) => r.json())
      .then((data) => {
        setPublishers(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    setDeleting(true);
    try {
      await fetch(`/api/publishers/${id}`, {
        method: 'DELETE',
        headers: { 'x-telegram-init-data': getInitData() },
      });
      setPublishers((prev) => prev.filter((p) => p.id !== id));
    } finally {
      setConfirmDelete(null);
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4">
        <h1 className="text-xl font-bold text-[var(--tg-theme-text-color,#111)]">Мои проекты</h1>
        <button
          onClick={() => router.push('/onboarding')}
          className="rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] px-3 py-1.5 text-sm font-semibold text-[var(--tg-theme-button-text-color,#fff)]"
        >
          + Новый
        </button>
      </div>

      {publishers.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <div className="text-5xl">🚀</div>
          <p className="text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Нет проектов</p>
          <p className="text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
            Создай первый проект — подключи репозиторий и настрой публикацию.
          </p>
          <button
            onClick={() => router.push('/onboarding')}
            className="rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] px-6 py-3 text-sm font-semibold text-[var(--tg-theme-button-text-color,#fff)]"
          >
            Создать проект
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4 pb-6">
          {publishers.map((pub) => (
            <div key={pub.id} className="relative">
              {/* Delete confirmation overlay */}
              {confirmDelete === pub.id && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-red-50 p-4">
                  <p className="text-center text-sm font-semibold text-red-700">
                    Удалить «{pub.name}»?
                  </p>
                  <p className="text-center text-xs text-red-500">
                    Все посты проекта тоже удалятся.
                  </p>
                  <div className="flex w-full gap-2">
                    <button
                      onClick={() => setConfirmDelete(null)}
                      className="flex-1 rounded-xl border border-gray-300 py-2 text-sm font-medium text-gray-700"
                      disabled={deleting}
                    >
                      Отмена
                    </button>
                    <button
                      onClick={() => handleDelete(pub.id)}
                      className="flex-1 rounded-xl bg-red-500 py-2 text-sm font-semibold text-white"
                      disabled={deleting}
                    >
                      {deleting ? '...' : 'Удалить'}
                    </button>
                  </div>
                </div>
              )}

              {/* Publisher card */}
              <button
                onClick={() => router.push(`/publishers/${pub.id}`)}
                className="w-full rounded-2xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4 text-left transition-opacity active:opacity-75"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-bold text-[var(--tg-theme-text-color,#111)]">
                      {pub.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
                      {pub.github_repo ?? '—'}
                    </p>
                  </div>
                  {/* Delete button */}
                  <button
                    onClick={(e) => { e.stopPropagation(); setConfirmDelete(pub.id); }}
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[var(--tg-theme-hint-color,#9ca3af)] transition-colors hover:bg-red-100 hover:text-red-500"
                    aria-label="Удалить"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span className="rounded-full bg-[var(--tg-theme-button-color,#3b82f6)]/10 px-2 py-0.5 text-xs font-medium text-[var(--tg-theme-button-color,#3b82f6)]">
                    {PLATFORM_LABELS[pub.platform as Platform] ?? pub.platform}
                  </span>
                  <span className="rounded-full bg-[var(--tg-theme-secondary-bg-color,#e5e7eb)] px-2 py-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)]">
                    🕐 {scheduleLabel(pub.cron_schedule, pub.is_cron_enabled)}
                  </span>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
