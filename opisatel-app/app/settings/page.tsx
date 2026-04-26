'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TgButton from '@/components/TgButton';
import TgInput from '@/components/TgInput';
import OptionGrid from '@/components/OptionGrid';
import type { Platform, Tone, PostLength } from '@/types';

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

const LENGTHS: { value: PostLength; label: string; description: string }[] = [
  { value: 'short', label: 'Короткий', description: 'до 100 слов' },
  { value: 'medium', label: 'Средний', description: '100–250 слов' },
  { value: 'long', label: 'Длинный', description: '250+ слов' },
];

const SCHEDULES = [
  { value: '0 10 * * 1', label: 'Каждый понедельник' },
  { value: '0 10 * * 5', label: 'Каждую пятницу' },
  { value: '0 10 * * 1/2', label: 'Раз в две недели' },
  { value: 'manual', label: 'Вручную (без авто)' },
];

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const [platform, setPlatform] = useState<Platform>('telegram');
  const [tone, setTone] = useState<Tone>('popular');
  const [postLength, setPostLength] = useState<PostLength>('medium');
  const [authorStyle, setAuthorStyle] = useState('');
  const [schedule, setSchedule] = useState('0 10 * * 1');
  const [githubRepo, setGithubRepo] = useState('');
  const [newToken, setNewToken] = useState('');

  useEffect(() => {
    fetch('/api/user', {
      headers: { 'x-telegram-init-data': getInitData() },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.github_repo) setGithubRepo(data.user.github_repo);
        if (data.settings) {
          setPlatform(data.settings.platform ?? 'telegram');
          setTone(data.settings.tone ?? 'popular');
          setPostLength(data.settings.post_length ?? 'medium');
          setAuthorStyle(data.settings.author_style ?? '');
          const isCron = data.settings.is_cron_enabled;
          setSchedule(isCron ? (data.settings.cron_schedule ?? '0 10 * * 1') : 'manual');
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const isManual = schedule === 'manual';
      const body: Record<string, unknown> = {
        platform,
        tone,
        post_length: postLength,
        author_style: authorStyle || null,
        cron_schedule: isManual ? '0 10 * * 1' : schedule,
        is_cron_enabled: !isManual,
        github_repo: githubRepo || undefined,
      };
      if (newToken.trim()) body.github_token = newToken.trim();

      const res = await fetch('/api/user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Ошибка сохранения');
      } else {
        setSaved(true);
        setNewToken('');
        setTimeout(() => setSaved(false), 2500);
      }
    } catch {
      setError('Ошибка сети');
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)] pb-8">
      <div className="sticky top-0 z-10 flex items-center justify-between bg-[var(--tg-theme-bg-color,#fff)] px-4 py-4">
        <h1 className="text-xl font-bold text-[var(--tg-theme-text-color,#111)]">Настройки</h1>
        <button
          onClick={() => router.back()}
          className="text-sm text-[var(--tg-theme-link-color,#3b82f6)]"
        >
          Закрыть
        </button>
      </div>

      <div className="flex flex-col gap-6 px-4">
        {/* Platform */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Платформа</h2>
          <OptionGrid options={PLATFORMS} value={platform} onChange={setPlatform} />
        </section>

        {/* Tone */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Стиль</h2>
          <OptionGrid options={TONES} value={tone} onChange={setTone} />
        </section>

        {/* Post length */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Длина поста</h2>
          <OptionGrid options={LENGTHS} value={postLength} onChange={setPostLength} />
        </section>

        {/* Author style */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Твой стиль</h2>
          <TgInput
            value={authorStyle}
            onChange={setAuthorStyle}
            placeholder="Например: пишу коротко, без воды, иногда с юмором"
            label="Необязательно — AI будет подражать этому стилю"
          />
        </section>

        {/* Schedule */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">Расписание</h2>
          <div className="flex flex-col gap-2">
            {SCHEDULES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setSchedule(s.value)}
                className={`rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-colors ${
                  schedule === s.value
                    ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10 text-[var(--tg-theme-button-color,#3b82f6)]'
                    : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] text-[var(--tg-theme-text-color,#111)]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>

        {/* GitHub */}
        <section>
          <h2 className="mb-2 text-base font-semibold text-[var(--tg-theme-text-color,#111)]">GitHub</h2>
          <div className="flex flex-col gap-3">
            <TgInput
              value={githubRepo}
              onChange={setGithubRepo}
              placeholder="username/repo-name"
              label="Репозиторий"
              hint="Формат: owner/repo"
            />
            <TgInput
              value={newToken}
              onChange={setNewToken}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              label="Новый токен (оставь пустым, если не меняешь)"
              type="password"
            />
          </div>
        </section>

        {/* Save */}
        <div className="flex flex-col gap-2 pt-2">
          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm text-red-600">{error}</p>
          )}
          {saved && (
            <p className="rounded-xl bg-green-50 px-4 py-3 text-center text-sm text-green-600">
              ✓ Сохранено
            </p>
          )}
          <TgButton onClick={handleSave} loading={saving}>
            Сохранить
          </TgButton>
        </div>
      </div>
    </div>
  );
}
