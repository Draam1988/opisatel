'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TgButton from '@/components/TgButton';
import OptionGrid from '@/components/OptionGrid';
import type { Platform, Tone } from '@/types';

const PLATFORMS: { value: Platform; label: string; description: string }[] = [
  { value: 'twitter', label: 'Twitter / X', description: 'до 280 символов' },
  { value: 'linkedin', label: 'LinkedIn', description: '150–300 слов' },
  { value: 'telegram', label: 'Telegram', description: 'свободный формат' },
  { value: 'habr', label: 'Хабр', description: 'технически' },
  { value: 'text', label: 'Просто текст', description: 'нейтральный' },
];

const TONES: { value: Tone; label: string; description: string }[] = [
  { value: 'technical', label: 'Технический', description: 'для разработчиков' },
  { value: 'popular', label: 'Простым языком', description: 'для всех' },
  { value: 'personal', label: 'Личный', description: 'дневниковый стиль' },
];

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function GeneratePage() {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform | undefined>(undefined);
  const [tone, setTone] = useState<Tone | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify({ platform, tone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Что-то пошло не так');
        setLoading(false);
        return;
      }
      router.replace('/history');
    } catch {
      setError('Ошибка сети, попробуй ещё раз');
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)] px-4 py-6">
      <h1 className="mb-1 text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
        Сгенерировать пост
      </h1>
      <p className="mb-6 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
        Используй настройки по умолчанию или выбери другую платформу и стиль для этого поста.
      </p>

      <div className="flex flex-col gap-6">
        <div>
          <p className="mb-2 text-sm font-semibold text-[var(--tg-theme-text-color,#111)]">
            Платформа <span className="font-normal text-[var(--tg-theme-hint-color,#9ca3af)]">(по умолчанию из настроек)</span>
          </p>
          <OptionGrid options={PLATFORMS} value={platform ?? 'text'} onChange={setPlatform} />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-[var(--tg-theme-text-color,#111)]">
            Стиль <span className="font-normal text-[var(--tg-theme-hint-color,#9ca3af)]">(по умолчанию из настроек)</span>
          </p>
          <OptionGrid options={TONES} value={tone ?? 'popular'} onChange={setTone} />
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-2 pt-6">
        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm text-red-600">{error}</p>
        )}
        <TgButton onClick={handleGenerate} loading={loading}>
          {loading ? 'Генерирую...' : '✍️ Сгенерировать'}
        </TgButton>
        <TgButton variant="secondary" onClick={() => router.back()}>
          Назад
        </TgButton>
      </div>
    </div>
  );
}
