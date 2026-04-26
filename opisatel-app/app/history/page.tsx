'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Post, Platform } from '@/types';

const PLATFORM_LABELS: Record<Platform, string> = {
  twitter: 'Twitter / X',
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  habr: 'Хабр',
  text: 'Текст',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function HistoryPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/posts', {
      headers: { 'x-telegram-init-data': getInitData() },
    })
      .then((r) => r.json())
      .then((data) => {
        setPosts(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (selectedPost) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)] px-4 py-6">
        <button
          onClick={() => setSelectedPost(null)}
          className="mb-4 flex items-center gap-1 text-sm text-[var(--tg-theme-link-color,#3b82f6)]"
        >
          ← Назад
        </button>
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-full bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] px-2 py-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)]">
            {PLATFORM_LABELS[selectedPost.platform as Platform] ?? selectedPost.platform}
          </span>
          <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
            {formatDate(selectedPost.created_at)}
          </span>
        </div>
        {selectedPost.period_from && selectedPost.period_to && (
          <p className="mb-4 text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
            Период: {formatDate(selectedPost.period_from)} — {formatDate(selectedPost.period_to)}
            {Array.isArray(selectedPost.source_commits) && selectedPost.source_commits.length > 0 && (
              <> · {selectedPost.source_commits.length} коммит{selectedPost.source_commits.length === 1 ? '' : selectedPost.source_commits.length < 5 ? 'а' : 'ов'}</>
            )}
          </p>
        )}
        <div className="flex-1 whitespace-pre-wrap rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4 text-sm text-[var(--tg-theme-text-color,#111)]">
          {selectedPost.content}
        </div>
        <div className="mt-4">
          <button
            onClick={() => copyToClipboard(selectedPost.content)}
            className="w-full rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] py-3 text-base font-semibold text-[var(--tg-theme-button-text-color,#fff)] transition-opacity active:opacity-80"
          >
            {copied ? '✓ Скопировано!' : '📋 Скопировать'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4">
        <h1 className="text-xl font-bold text-[var(--tg-theme-text-color,#111)]">История постов</h1>
        <button
          onClick={() => router.push('/generate')}
          className="rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] px-3 py-1.5 text-sm font-semibold text-[var(--tg-theme-button-text-color,#fff)]"
        >
          + Новый
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <div className="text-5xl">📭</div>
          <p className="text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Постов пока нет</p>
          <p className="text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
            Сгенерируй первый пост вручную или дождись автоматической генерации по расписанию.
          </p>
          <button
            onClick={() => router.push('/generate')}
            className="rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] px-6 py-3 text-sm font-semibold text-[var(--tg-theme-button-text-color,#fff)]"
          >
            Сгенерировать сейчас
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 px-4 pb-6">
          {posts.map((post) => (
            <button
              key={post.id}
              onClick={() => setSelectedPost(post)}
              className="flex flex-col gap-1 rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4 text-left transition-opacity active:opacity-80"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white px-2 py-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)] shadow-sm">
                  {PLATFORM_LABELS[post.platform as Platform] ?? post.platform}
                </span>
                <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
                  {formatDate(post.created_at)}
                </span>
              </div>
              <p className="line-clamp-3 text-sm text-[var(--tg-theme-text-color,#111)]">
                {post.content}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
