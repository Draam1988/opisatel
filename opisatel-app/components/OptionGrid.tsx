'use client';

interface Option<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
}

export default function OptionGrid<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex flex-col gap-0.5 rounded-xl border-2 px-3 py-3 text-left transition-colors ${
              selected
                ? 'border-[var(--tg-theme-button-color,#3b82f6)] bg-[var(--tg-theme-button-color,#3b82f6)]/10'
                : 'border-transparent bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)]'
            }`}
          >
            <span
              className={`text-sm font-semibold ${
                selected
                  ? 'text-[var(--tg-theme-button-color,#3b82f6)]'
                  : 'text-[var(--tg-theme-text-color,#111)]'
              }`}
            >
              {opt.label}
            </span>
            {opt.description && (
              <span className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">
                {opt.description}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
