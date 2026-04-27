'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import type { Post, Publisher, Platform, Tone } from '@/types';

const PLATFORM_LABELS: Record<Platform, string> = {
  twitter: 'Twitter / X', linkedin: 'LinkedIn',
  telegram: 'Telegram', habr: 'Хабр', text: 'Текст',
};

const PLATFORMS: { value: Platform; label: string }[] = [
  { value: 'twitter', label: 'Twitter / X' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'habr', label: 'Хабр' },
  { value: 'text', label: 'Текст' },
];

const TONES: { value: Tone; label: string }[] = [
  { value: 'technical', label: 'Технический' },
  { value: 'popular', label: 'Простым языком' },
  { value: 'personal', label: 'Личный' },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

type View = 'project' | 'post';

export default function PublisherPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [publisher, setPublisher] = useState<Publisher | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  // Current view
  const [view, setView] = useState<View>('project');
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  // Generate panel state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [platform, setPlatform] = useState<Platform | undefined>(undefined);
  const [tone, setTone] = useState<Tone | undefined>(undefined);
  const [showGenPanel, setShowGenPanel] = useState(false);

  // Regenerate / extra context
  const [extraContext, setExtraContext] = useState('');
  const [showExtraInput, setShowExtraInput] = useState(false);

  // Copy state
  const [copied, setCopied] = useState(false);

  // Delete post state
  const [confirmDeletePost, setConfirmDeletePost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);

  useEffect(() => {
    const headers = { 'x-telegram-init-data': getInitData() };
    Promise.all([
      fetch(`/api/publishers/${id}`, { headers }).then((r) => r.json()),
      fetch(`/api/publishers/${id}/posts`, { headers }).then((r) => r.json()),
    ]).then(([pub, postsData]) => {
      setPublisher(pub.error ? null : pub);
      setPosts(Array.isArray(postsData) ? postsData : []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  async function generate(opts: { regenerate?: boolean; extraCtx?: string } = {}) {
    setGenerating(true);
    setGenError('');
    try {
      const res = await fetch(`/api/publishers/${id}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify({
          platform,
          tone,
          regenerate: opts.regenerate ?? false,
          extra_context: opts.extraCtx ?? extraContext ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error ?? 'Ошибка генерации');
        return;
      }
      // Refresh posts
      const updatedPosts = await fetch(`/api/publishers/${id}/posts`, {
        headers: { 'x-telegram-init-data': getInitData() },
      }).then((r) => r.json());
      setPosts(Array.isArray(updatedPosts) ? updatedPosts : []);
      setShowGenPanel(false);
      setExtraContext('');
      setShowExtraInput(false);
      // Show the new post
      const newPost = Array.isArray(updatedPosts) && updatedPosts.length > 0 ? updatedPosts[0] : null;
      if (newPost) { setSelectedPost(newPost); setView('post'); }
    } finally {
      setGenerating(false);
    }
  }

  async function deletePost(postId: string) {
    setDeletingPost(true);
    try {
      await fetch(`/api/publishers/${id}/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'x-telegram-init-data': getInitData() },
      });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setView('project');
      setSelectedPost(null);
      setConfirmDeletePost(false);
    } finally {
      setDeletingPost(false);
    }
  }

  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
    </div>;
  }

  if (!publisher) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-8 text-center">
      <p className="text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Проект не найден</p>
      <button onClick={() => router.replace('/publishers')} className="text-sm text-[var(--tg-theme-link-color,#3b82f6)]">← Назад</button>
    </div>;
  }

  // ── POST DETAIL VIEW ──────────────────────────────────────
  if (view === 'post' && selectedPost) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)] px-4 py-6">
        <button onClick={() => { setView('project'); setSelectedPost(null); setShowExtraInput(false); setExtraContext(''); setConfirmDeletePost(false); }}
          className="mb-4 flex items-center gap-1 text-sm text-[var(--tg-theme-link-color,#3b82f6)]">
          ← Назад к проекту
        </button>

        <div className="mb-2 flex items-center gap-2 flex-wrap">
          <span className="rounded-full bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] px-2 py-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)]">
            {PLATFORM_LABELS[selectedPost.platform as Platform] ?? selectedPost.platform}
          </span>
          <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
            {formatDate(selectedPost.created_at)}
          </span>
          {Array.isArray(selectedPost.source_commits) && selectedPost.source_commits.length > 0 && (
            <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
              · {selectedPost.source_commits.length} коммит{selectedPost.source_commits.length === 1 ? '' : selectedPost.source_commits.length < 5 ? 'а' : 'ов'}
            </span>
          )}
        </div>

        <div className="flex-1 whitespace-pre-wrap rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4 text-sm text-[var(--tg-theme-text-color,#111)]">
          {selectedPost.content}
        </div>

        {/* Action buttons */}
        <div className="mt-4 flex flex-col gap-2">
          <button
            onClick={() => copyToClipboard(selectedPost.content)}
            className="w-full rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] py-3 text-base font-semibold text-[var(--tg-theme-button-text-color,#fff)] transition-opacity active:opacity-80"
          >
            {copied ? '✓ Скопировано!' : '📋 Скопировать'}
          </button>

          <button
            onClick={() => generate({ regenerate: true })}
            disabled={generating}
            className="w-full rounded-xl border-2 border-[var(--tg-theme-button-color,#3b82f6)] py-3 text-base font-semibold text-[var(--tg-theme-button-color,#3b82f6)] transition-opacity active:opacity-80 disabled:opacity-50"
          >
            {generating ? 'Генерирую...' : '🔄 Перегенерировать'}
          </button>

          {/* Add thought */}
          {!showExtraInput ? (
            <button
              onClick={() => setShowExtraInput(true)}
              className="w-full rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] py-3 text-base font-medium text-[var(--tg-theme-text-color,#111)] transition-opacity active:opacity-80"
            >
              💬 Добавить мысль
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <textarea
                value={extraContext}
                onChange={(e) => setExtraContext(e.target.value)}
                placeholder="Напиши что добавить или изменить в посте..."
                rows={3}
                className="w-full rounded-xl border border-[var(--tg-theme-hint-color,#d1d5db)] bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-3 text-sm text-[var(--tg-theme-text-color,#111)] outline-none focus:border-[var(--tg-theme-button-color,#3b82f6)]"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => { setShowExtraInput(false); setExtraContext(''); }}
                  className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-medium text-[var(--tg-theme-hint-color,#6b7280)]"
                >
                  Отмена
                </button>
                <button
                  onClick={() => generate({ regenerate: true, extraCtx: extraContext })}
                  disabled={generating || !extraContext.trim()}
                  className="flex-1 rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {generating ? '...' : 'Применить'}
                </button>
              </div>
            </div>
          )}

          {genError && <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm text-red-600">{genError}</p>}

          {/* Delete post */}
          {!confirmDeletePost ? (
            <button
              onClick={() => setConfirmDeletePost(true)}
              className="w-full rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] py-3 text-base font-medium text-red-500 transition-opacity active:opacity-80"
            >
              🗑 Удалить пост
            </button>
          ) : (
            <div className="flex flex-col gap-2 rounded-xl bg-red-50 p-4">
              <p className="text-center text-sm font-semibold text-red-700">Удалить этот пост?</p>
              <p className="text-center text-xs text-red-500">Действие необратимо</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmDeletePost(false)}
                  disabled={deletingPost}
                  className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-medium text-[var(--tg-theme-hint-color,#6b7280)]"
                >
                  Отмена
                </button>
                <button
                  onClick={() => deletePost(selectedPost.id)}
                  disabled={deletingPost}
                  className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {deletingPost ? '...' : 'Удалить'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── PROJECT DETAIL VIEW ───────────────────────────────────
  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4">
        <button onClick={() => router.push('/publishers')}
          className="text-sm text-[var(--tg-theme-link-color,#3b82f6)]">←</button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold text-[var(--tg-theme-text-color,#111)]">{publisher.name}</h1>
          <p className="truncate text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">{publisher.github_repo}</p>
        </div>
        <button
          onClick={() => router.push(`/publishers/${id}/settings`)}
          className="flex-shrink-0 rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] px-3 py-1.5 text-sm font-medium text-[var(--tg-theme-text-color,#111)]"
        >
          ⚙️
        </button>
      </div>

      {/* Generate button */}
      {!showGenPanel ? (
        <div className="px-4 pb-4">
          <button
            onClick={() => setShowGenPanel(true)}
            className="w-full rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] py-3 text-base font-semibold text-[var(--tg-theme-button-text-color,#fff)]"
          >
            ✍️ Сгенерировать пост
          </button>
        </div>
      ) : (
        <div className="mx-4 mb-4 flex flex-col gap-3 rounded-2xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4">
          {/* Platform selector */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Платформа</p>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => (
                <button key={p.value} onClick={() => setPlatform(p.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    platform === p.value
                      ? 'bg-[var(--tg-theme-button-color,#3b82f6)] text-white'
                      : 'bg-[var(--tg-theme-bg-color,#fff)] text-[var(--tg-theme-text-color,#111)]'
                  }`}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {/* Tone selector */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Стиль</p>
            <div className="flex flex-wrap gap-1.5">
              {TONES.map((t) => (
                <button key={t.value} onClick={() => setTone(t.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    tone === t.value
                      ? 'bg-[var(--tg-theme-button-color,#3b82f6)] text-white'
                      : 'bg-[var(--tg-theme-bg-color,#fff)] text-[var(--tg-theme-text-color,#111)]'
                  }`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {genError && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{genError}</p>}
          <div className="flex gap-2">
            <button onClick={() => { setShowGenPanel(false); setGenError(''); }}
              className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-medium text-[var(--tg-theme-hint-color,#6b7280)]">
              Отмена
            </button>
            <button onClick={() => generate()} disabled={generating}
              className="flex-1 rounded-xl bg-[var(--tg-theme-button-color,#3b82f6)] py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {generating ? 'Генерирую...' : 'Сгенерировать'}
            </button>
          </div>
        </div>
      )}

      {/* Posts list */}
      <div className="flex-1 px-4 pb-6">
        <p className="mb-3 text-sm font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">
          {posts.length > 0 ? `История постов · ${posts.length}` : 'Постов ещё нет'}
        </p>
        {posts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <div className="text-4xl">📭</div>
            <p className="text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
              Сгенерируй первый пост — он появится здесь и придёт в Telegram.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {posts.map((post) => (
              <button
                key={post.id}
                onClick={() => { setSelectedPost(post); setView('post'); }}
                className="flex flex-col gap-1 rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] p-4 text-left transition-opacity active:opacity-80"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--tg-theme-bg-color,#fff)] px-2 py-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)] shadow-sm">
                    {PLATFORM_LABELS[post.platform as Platform] ?? post.platform}
                  </span>
                  <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
                    {formatDate(post.created_at)}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-[var(--tg-theme-text-color,#111)]">
                  {post.content}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
