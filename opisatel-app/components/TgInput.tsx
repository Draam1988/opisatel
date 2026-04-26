'use client';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  label?: string;
  hint?: string;
  error?: string;
  autoFocus?: boolean;
}

export default function TgInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  label,
  hint,
  error,
  autoFocus,
}: Props) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-sm font-medium text-[var(--tg-theme-hint-color,#6b7280)]">
          {label}
        </label>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full rounded-xl border border-[var(--tg-theme-hint-color,#d1d5db)] bg-[var(--tg-theme-secondary-bg-color,#f9fafb)] px-4 py-3 text-base text-[var(--tg-theme-text-color,#111)] outline-none focus:border-[var(--tg-theme-button-color,#3b82f6)]"
      />
      {hint && !error && (
        <p className="text-xs text-[var(--tg-theme-hint-color,#9ca3af)]">{hint}</p>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
