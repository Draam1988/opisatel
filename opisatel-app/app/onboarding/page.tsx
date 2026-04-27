'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TgButton from '@/components/TgButton';
import TgInput from '@/components/TgInput';
import OptionGrid from '@/components/OptionGrid';
import type { Platform, Tone } from '@/types';

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;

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
  { value: 'manual', label: 'Только вручную' },
];

function getInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData ?? '';
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);

  const [projectName, setProjectName] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [platform, setPlatform] = useState<Platform>('telegram');
  const [tone, setTone] = useState<Tone>('popular');
  const [authorStyle, setAuthorStyle] = useState('');
  const [schedule, setSchedule] = useState('0 10 * * 1');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function goTo(s: Step) { setError(''); setStep(s); }

  function validateName() {
    if (!projectName.trim()) { setError('Введи название проекта'); return; }
    goTo(2);
  }

  function validateToken() {
    if (!githubToken.trim()) { setError('Введи токен'); return; }
    goTo(3);
  }

  function validateRepo() {
    if (!githubRepo.trim()) { setError('Введи репозиторий'); return; }
    if (!/^[\w.-]+\/[\w.-]+$/.test(githubRepo.trim())) {
      setError('Формат: username/repo-name'); return;
    }
    goTo(4);
  }

  async function save() {
    setLoading(true);
    setError('');
    try {
      const isManual = schedule === 'manual';
      const res = await fetch('/api/publishers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify({
          name: projectName,
          github_token: githubToken,
          github_repo: githubRepo,
          platform,
          tone,
          author_style: authorStyle || null,
          cron_schedule: isManual ? 'manual' : schedule,
          is_cron_enabled: !isManual,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Ошибка сохранения'); setLoading(false); return; }
      goTo(7);
    } catch {
      setError('Ошибка сети, попробуй ещё раз');
    }
    setLoading(false);
  }

  const TOTAL = 6;
  const progressWidth = `${((step - 1) / TOTAL) * 100}%`;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tg-theme-bg-color,#fff)]">
      {step < 7 && (
        <div className="h-1 w-full bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)]">
          <div className="h-1 bg-[var(--tg-theme-button-color,#3b82f6)] transition-all duration-300" style={{ width: progressWidth }} />
        </div>
      )}

      <div className="flex flex-1 flex-col px-4 py-6">

        {/* Step 1: Project name */}
        {step === 1 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 1 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Название проекта</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Как называется проект о котором будешь писать?</p>
            </div>
            <TgInput value={projectName} onChange={setProjectName} placeholder="Мой стартап" label="Название" error={error} autoFocus />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={validateName} disabled={!projectName.trim()}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => router.push('/publishers')}>Отмена</TgButton>
            </div>
          </div>
        )}

        {/* Step 2: GitHub Token */}
        {step === 2 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 2 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">GitHub токен</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Нужен чтобы читать твои коммиты. Храним в зашифрованном виде.</p>
            </div>
            <TgInput value={githubToken} onChange={setGithubToken} placeholder="ghp_xxxxxxxxxxxxxxxxxxxx" label="Personal Access Token" hint="Нужны права: repo (read)" error={error} autoFocus />
            <a href="https://github.com/settings/tokens/new?scopes=repo&description=Opisatel" target="_blank" rel="noopener noreferrer"
              className="text-sm text-[var(--tg-theme-link-color,#3b82f6)] underline">
              Как получить токен →
            </a>
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={validateToken} disabled={!githubToken.trim()}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => goTo(1)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 3: GitHub Repo */}
        {step === 3 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 3 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Репозиторий</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Укажи репозиторий проекта «{projectName}».</p>
            </div>
            <TgInput value={githubRepo} onChange={setGithubRepo} placeholder="username/my-project" label="Репозиторий" hint="Формат: owner/repo" error={error} autoFocus />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={validateRepo} disabled={!githubRepo.trim()}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => goTo(2)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 4: Platform */}
        {step === 4 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 4 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Платформа</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Где будешь публиковать?</p>
            </div>
            <OptionGrid options={PLATFORMS} value={platform} onChange={setPlatform} />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={() => goTo(5)}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => goTo(3)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 5: Tone */}
        {step === 5 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 5 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Стиль</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Как ты обычно пишешь?</p>
            </div>
            <OptionGrid options={TONES} value={tone} onChange={setTone} />
            <TgInput value={authorStyle} onChange={setAuthorStyle} placeholder="Коротко, без воды, с юмором" label="Опиши свой стиль (необязательно)" />
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={() => goTo(6)}>Далее</TgButton>
              <TgButton variant="secondary" onClick={() => goTo(4)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 6: Schedule */}
        {step === 6 && (
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--tg-theme-hint-color,#9ca3af)]">Шаг 6 из {TOTAL}</p>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Расписание</h1>
              <p className="mt-1 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">Когда присылать черновик поста?</p>
            </div>
            <div className="flex flex-col gap-2">
              {SCHEDULES.map((s) => (
                <button key={s.value} type="button" onClick={() => setSchedule(s.value)}
                  className={`rounded-xl border-2 px-4 py-3 text-left text-base font-medium transition-colors ${
                    schedule === s.value
                      ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10 text-[var(--tg-theme-button-color,#3b82f6)]'
                      : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] text-[var(--tg-theme-text-color,#111)]'
                  }`}>
                  {s.label}
                </button>
              ))}
            </div>
            <div className="mt-auto flex flex-col gap-2">
              <TgButton onClick={save} loading={loading}>Создать проект</TgButton>
              {error && <p className="text-center text-sm text-red-500">{error}</p>}
              <TgButton variant="secondary" onClick={() => goTo(5)}>Назад</TgButton>
            </div>
          </div>
        )}

        {/* Step 7: Success */}
        {step === 7 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
            <div className="text-6xl">🎉</div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--tg-theme-text-color,#111)]">Проект создан!</h1>
              <p className="mt-2 text-sm text-[var(--tg-theme-hint-color,#6b7280)]">
                «{projectName}» готов к работе. Сгенерируй первый пост или дождись автоматической публикации.
              </p>
            </div>
            <div className="mt-auto w-full flex flex-col gap-2">
              <TgButton onClick={() => router.replace('/publishers')}>К проектам</TgButton>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
