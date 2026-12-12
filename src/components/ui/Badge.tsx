import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
  primary: 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-text)]',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-rose-200 bg-rose-50 text-[#E11D48]',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'ps-2.5 pe-2.5 py-0.5 text-xs',
  md: 'ps-3 pe-3 py-1 text-xs sm:text-sm',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  icon,
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex max-w-full items-center gap-1.5 rounded-full border font-semibold whitespace-normal break-words leading-snug',
        variantClasses[variant],
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      <span className="min-w-0 whitespace-normal break-words">{children}</span>
    </span>
  );
}
