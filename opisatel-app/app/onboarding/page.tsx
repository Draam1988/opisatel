'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TgButton from '@/components/TgButton';
import TgInput from '@/components/TgInput';
import OptionGrid from '@/components/OptionGrid';
import type { Platform, Tone } from '@/types';

type Step = 1 | 2 | 3 | 4 | 5 | 6;

const PLATFORMS: { value: Platform; label: string; description: string }[] = [
  { value: 'twitter', label: 'Twitter / X', description: 'до 280 символов' },
  { value: 'linkedin', label: 'LinkedIn', description: '150–300 слов' },
  { value: 'telegram', label: 'Telegram', description: 'свободный формат' },
  { value: 'habr', label: 'Хабр', description: 'технически, с деталями' },
  { value: 'text', label: 'Просто текст', description: 'нейтральный формат' },
];

const TONES: { value: Tone; label: string; description: string }[] = [
  { value: 'technical', label: 'Технический', description: 'для разработчиков' },
  { value: 'popular', label: 'Простым языком', description: 'для широкой аудитории' },
  { value: 'personal', label: 'Личный дневник', description: 'от первого лица' },
];

const SCHEDULES = [
  { value: '0 10 * * 1', label: 'Каждый понедельник' },
  { value: '0 10 * * 5', label: 'Каждую пятницу' },
  { value: '0 10 * * 1/2', label: 'Раз в две недели' },
  { value: 'manual', label: 'Вручную' },
];

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);

  const [githubToken, setGithubToken] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [platform, setPlatform] = useState<Platform>('telegram');
  const [tone, setTone] = useState<Tone>('popular');
  const [authorStyle, setAuthorStyle] = useState('');
  const [schedule, setSchedule] = useState('0 10 * * 1');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function validateToken() {
    if (!githubToken.trim()) {
      setError('Введи токен');
      return;
    }
    setError('');
    setStep(2);
  }

  async function validateRepo() {
    if (!githubRepo.trim()) {
      setError('Введи репозиторий');
      return;
    }
    if (!/^[\w.-]+\/[\w.-]+$/.test(githubRepo.trim())) {
      setError('Формат: username/repo-name');
      return;
    }
    setError('');
    setStep(3);
  }

  async function save() {
    setLoading(true);
    setError('');
    try {
      const isManual = schedule === 'manual';
      const res = await fetch('/api/user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify({
          github_token: githubToken,
          github_repo: githubRepo,
          platform,
          tone,
          author_style: authorStyle || null,
          cron_schedule: isManual ? '0 10 * * 1' : schedule,
          is_cron_enabled: !isManual,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Ошибка сохранения');
        setLoading(false);
        return;
      }
      setStep(6);
    } catch {
      setError('Ошибка сети, попробуй ещё раз');
    }
    setLoading(false);
  }

  const progressWidth = `${((step - 1) / 5) * 100}%`;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {/* Progress bar */}
      {step < 6 && (
        <div className="h-1 w-full bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)]">
          <div
            className="h-1 bg-[var(--tg-theme-button-color,#3b82f6)] transition-all duration-300"
            style={{ width: progressWidth }}
          />
        </div>
      )}

      <div className="flex flex-1 flex-col px-4 py-6">
        {/* Step 1: GitHub Token */}
        {step === 1 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">
                Шаг 1 из 5
              </p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                GitHub токен
              </h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Нужен чтобы читать твои коммиты. Храним в зашифрованном виде.
              </p>
            </div>
            <TgInput
              value={githubToken}
              onChange={setGithubToken}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              label="Personal Access Token"
              hint="Нужны права: repo (read)"
              error={error}
              autoFocus
            />
            <a
              href="https://github.com/settings/tokens/new?scopes=repo&description=Opisatel"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--tg-theme-link-color,#3b82f6)] underline"
            >
              Как получить токен →
            </a>
            <div className="mt-auto">
              <TgButton onClick={validateToken} disabled={!githubToken.trim()}>
                Далее
              </TgButton>
            </div>
          </div>
        )}

        {/* Step 2: GitHub Repo */}
        {step === 2 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">
                Шаг 2 из 5
              </p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                Репозиторий
              </h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Укажи репозиторий проекта о котором хочешь писать.
              </p>
            </div>
            <TgInput
              value={githubRepo}
              onChange={setGithubRepo}
              placeholder="username/my-project"
              label="Репозиторий"
              hint="Формат: owner/repo"
              error={error}
              autoFocus
            />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={validateRepo} disabled={!githubRepo.trim()}>
                Далее
              </TgButton>
              <TgButton variant="secondary" onClick={() => { setError(''); setStep(1); }}>
                Назад
              </TgButton>
            </div>
          </div>
        )}

        {/* Step 3: Platform */}
        {step === 3 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">
                Шаг 3 из 5
              </p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                Платформа
              </h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Где будешь публиковать посты? Влияет на формат и длину.
              </p>
            </div>
            <OptionGrid options={PLATFORMS} value={platform} onChange={setPlatform} />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={() => setStep(4)}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => setStep(2)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 4: Tone */}
        {step === 4 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">
                Шаг 4 из 5
              </p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                Стиль
              </h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Как ты обычно пишешь?
              </p>
            </div>
            <OptionGrid options={TONES} value={tone} onChange={setTone} />
            <TgInput
              value={authorStyle}
              onChange={setAuthorStyle}
              placeholder="Например: пишу коротко, без воды, с юмором"
              label="Опиши свой стиль (необязательно)"
            />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={() => setStep(5)}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => setStep(3)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 5: Schedule */}
        {step === 5 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">
                Шаг 5 из 5
              </p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                Расписание
              </h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Когда присылать черновик поста?
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {SCHEDULES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setSchedule(s.value)}
                  className={`rounded-xl border-2 px-4 py-3 text-left text-base font-medium transition-colors ${
                    schedule === s.value
                      ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10 text-[var(--tg-theme-button-color,#3b82f6)]'
                      : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] text-[var(--tg-theme-text-color,#111)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={save} loading={loading}>
                Готово
              </TgButton>
              {error && <p className="text-center text-sm text-red-500">{error}</p>}
              <TgButton variant="secondary" onClick={() => setStep(4)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 6: Success */}
        {step === 6 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
            <div className="text-6xl">🎉</div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">
                Всё готово!
              </h1>
              <p className="mt-2 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                Описатель настроен. Теперь установи скилл в свой AI-редактор чтобы автоматически вести devlog.
              </p>
            </div>
            <div className="w-full rounded-xl bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] p-4 text-left">
              <p className="mb-2 text-sm font-semibold text-[var(--tg-theme-text-color,#111)]">
                Установка скилла:
              </p>
              <div className="flex flex-col gap-1 text-xs text-[var(--tg-theme-hint-color,#6b7280)]">
                <p>
                  <span className="font-medium">Claude Code:</span> скопируй{' '}
                  <code className="rounded bg-gray-200 px-1">skill/CLAUDE.md</code> в корень проекта
                </p>
                <p>
                  <span className="font-medium">Cursor:</span> скопируй в{' '}
                  <code className="rounded bg-gray-200 px-1">.cursor/rules/</code>
                </p>
                <p>
                  <span className="font-medium">Windsurf:</span> скопируй как{' '}
                  <code className="rounded bg-gray-200 px-1">.windsurfrules</code>
                </p>
              </div>
            </div>
            <div className="mt-auto w-full">
              <TgButton onClick={() => router.replace('/history')}>
                Перейти к постам
              </TgButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
