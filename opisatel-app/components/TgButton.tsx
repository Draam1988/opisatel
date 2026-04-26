'use client';

interface Props {
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  type?: 'button' | 'submit';
  className?: string;
}

export default function TgButton({
  onClick,
  disabled,
  loading,
  children,
  variant = 'primary',
  type = 'button',
  className = '',
}: Props) {
  const base =
    'w-full rounded-xl px-4 py-3 text-base font-semibold transition-opacity disabled:opacity-50';

  const styles =
    variant === 'primary'
      ? 'bg-[var(--tg-theme-button-color,#3b82f6)] text-[var(--tg-theme-button-text-color,#fff)]'
      : 'bg-[var(--tg-theme-secondary-bg-color,#f3f4f6)] text-[var(--tg-theme-text-color,#111)]';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${styles} ${className}`}
    >
      {loading ? '...' : children}
    </button>
  );
}
