'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import TgButton from '@/components/TgButton';
import TgInput from '@/components/TgInput';
import OptionGrid from '@/components/OptionGrid';
import type { Publisher, Platform, Tone } from '@/types';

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

const SCHEDULES = [
  { value: '0 10 * * 1', label: 'Каждый понедельник' },
  { value: '0 10 * * 5', label: 'Каждую пятницу' },
  { value: '0 10 * * 1/2', label: 'Раз в две недели' },
  { value: 'manual', label: 'Только вручную' },
];

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function PublisherSettingsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [publisher, setPublisher] = useState<Publisher | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<Platform>('text');
  const [tone, setTone] = useState<Tone>('popular');
  const [authorStyle, setAuthorStyle] = useState('');
  const [schedule, setSchedule] = useState('0 10 * * 1');
  const [cronEnabled, setCronEnabled] = useState(false);
  const [isSerial, setIsSerial] = useState(false);

  useEffect(() => {
    fetch(`/api/publishers/${id}`, {
      headers: { 'x-telegram-init-data': getInitData() },
    })
      .then((r) => r.json())
      .then((data: Publisher) => {
        setPublisher(data);
        setName(data.name);
        setPlatform(data.platform as Platform);
        setTone(data.tone as Tone);
        setAuthorStyle(data.author_style ?? '');
        setCronEnabled(data.is_cron_enabled);
        setIsSerial(data.is_serial ?? false);
        // Map cron to schedule value
        setSchedule(data.is_cron_enabled ? data.cron_schedule : 'manual');
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  async function save() {
    setSaving(true);
    setError('');
    const isManual = schedule === 'manual';
    try {
      const res = await fetch(`/api/publishers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-telegram-init-data': getInitData() },
        body: JSON.stringify({
          name,
          platform,
          tone,
          author_style: authorStyle || null,
          cron_schedule: isManual ? '0 10 * * 1' : schedule,
          is_cron_enabled: !isManual,
          is_serial: isSerial,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Ошибка сохранения'); return; }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError('Ошибка сети');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
    </div>;
  }

  if (!publisher) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <p className="text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Проект не найден</p>
      <button onClick={() => router.push('/publishers')} className="text-sm text-[var(--tg-theme-link-color,#3b82f6)]">← Назад</button>
    </div>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4">
        <button onClick={() => router.push(`/publishers/${id}`)}
          className="text-sm text-[var(--tg-theme-link-color,#3b82f6)]">← Назад</button>
        <h1 className="text-lg font-bold text-[var(--tg-theme-text-color,#111)]">Настройки</h1>
      </div>

      <div className="flex flex-col gap-6 px-4 pb-8">
        {/* Name */}
        <TgInput value={name} onChange={setName} label="Название проекта" placeholder="Мой стартап" />

        {/* Repo info (read-only) */}
        <div>
          <p className="mb-1 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Репозиторий</p>
          <p className="rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] px-4 py-3 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
            {publisher.github_repo ?? '—'}
          </p>
        </div>

        {/* Platform */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Платформа</p>
          <OptionGrid options={PLATFORMS} value={platform} onChange={setPlatform} />
        </div>

        {/* Tone */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Стиль</p>
          <OptionGrid options={TONES} value={tone} onChange={setTone} />
        </div>

        {/* Author style */}
        <TgInput
          value={authorStyle}
          onChange={setAuthorStyle}
          label="Стиль автора (необязательно)"
          placeholder="Коротко, без воды, с юмором"
        />

        {/* Schedule */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Расписание</p>
          <div className="flex flex-col gap-2">
            {SCHEDULES.map((s) => (
              <button key={s.value} type="button" onClick={() => setSchedule(s.value)}
                className={`rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-colors ${
                  schedule === s.value
                    ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10 text-[var(--tg-theme-button-color,#3b82f6)]'
                    : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] text-[var(--tg-theme-text-color,#111)]'
                }`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Serial mode */}
        <div>
          <p className="mb-1 text-xs font-semibold text-[var(--tg-theme-hint-color,#6b7280)]">Режим сериала</p>
          <button
            type="button"
            onClick={() => setIsSerial((v) => !v)}
            className={`w-full rounded-xl border-2 px-4 py-3 text-left transition-colors ${
              isSerial
                ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10'
                : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-medium ${isSerial ? 'text-[var(--tg-theme-button-color,#3b82f6)]' : 'text-[var(--tg-theme-text-color,#111)]'}`}>
                  📖 Продолжать историю
                </p>
                <p className="mt-0.5 text-xs text-[var(--tg-theme-hint-color,#6b7280)]">
                  {isSerial
                    ? 'Каждый пост продолжает предыдущий — читатель следит за проектом'
                    : 'Каждый пост самостоятельный — без отсылок к прошлому'}
                </p>
              </div>
              <div className={`ml-3 h-6 w-10 flex-shrink-0 rounded-full transition-colors ${isSerial ? 'bg-[var(--tg-theme-button-color,#3b82f6)]' : 'bg-[var(--tg-theme-hint-color,#d1d5db)]'}`}>
                <div className={`mt-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isSerial ? 'translate-x-4.5 ml-0.5' : 'ml-0.5'}`} />
              </div>
            </div>
          </button>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm text-red-600">{error}</p>}

        <TgButton onClick={save} loading={saving}>
          {saved ? '✓ Сохранено' : 'Сохранить'}
        </TgButton>
      </div>
    </div>
  );
}
