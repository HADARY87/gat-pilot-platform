import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import type { OptionKey } from '../../types/domain';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingClasses: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'ps-4 pe-4 py-3.5',
  md: 'ps-5 pe-5 py-5 sm:ps-6 sm:pe-6 sm:py-6',
  lg: 'ps-6 pe-6 py-6 sm:ps-8 sm:pe-8 sm:py-8',
};

export function Card({ padding = 'md', className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={[
        'rounded-2xl border border-slate-200 bg-white text-start shadow-sm',
        paddingClasses[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mb-4 flex items-start justify-between gap-3 text-start ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardContent({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`text-start ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4 ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Quiz Option Card Primitive (Minimum 52px Mobile Touch Target)
// ----------------------------------------------------------------------------

export type OptionCardState = 'default' | 'selected' | 'correct' | 'wrong';

const OPTION_LABELS: Record<OptionKey, string> = {
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
};

export interface OptionCardProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  optionKey: OptionKey;
  state?: OptionCardState;
  contentDir?: 'rtl' | 'ltr' | 'auto';
  children: ReactNode;
  trailingBadge?: ReactNode;
}

const optionStateClasses: Record<OptionCardState, string> = {
  default:
    'border-slate-200 bg-white text-slate-900 hover:border-teal-400 hover:bg-teal-50/30',
  selected:
    'border-teal-600 bg-teal-50/70 text-teal-950 ring-1 ring-teal-600',
  correct:
    'border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-600',
  wrong:
    'border-rose-500 bg-rose-50/80 text-rose-950 ring-1 ring-rose-500',
};

const optionLetterClasses: Record<OptionCardState, string> = {
  default: 'bg-slate-100 text-slate-700 border-slate-200',
  selected: 'bg-teal-700 text-white border-teal-700',
  correct: 'bg-emerald-600 text-white border-emerald-600',
  wrong: 'bg-rose-600 text-white border-rose-600',
};

/**
 * Mobile-first RTL quiz option card with guaranteed >= 52px touch target (`min-h-[56px]`)
 * for effortless thumb selection on 360px–430px phone screens.
 */
export function OptionCard({
  optionKey,
  state = 'default',
  contentDir = 'auto',
  children,
  trailingBadge,
  className = '',
  type = 'button',
  ...rest
}: OptionCardProps) {
  const isLtr = contentDir === 'ltr';

  return (
    <button
      type={type}
      dir={isLtr ? 'ltr' : undefined}
      aria-pressed={state === 'selected' || undefined}
      className={[
        'group flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border ps-3.5 pe-4 py-3 text-start transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2',
        'disabled:cursor-default disabled:opacity-90 active:scale-[0.995]',
        optionStateClasses[state],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          dir="ltr"
          className={[
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-bold tracking-normal transition-colors',
            optionLetterClasses[state],
          ].join(' ')}
        >
          {OPTION_LABELS[optionKey]}
        </span>

        <span
          dir={contentDir}
          className={`min-w-0 flex-1 text-sm font-medium leading-relaxed sm:text-base ${isLtr ? 'text-left' : ''}`}
        >
          {children}
        </span>
      </span>

      {trailingBadge ? <span className="shrink-0">{trailingBadge}</span> : null}
    </button>
  );
}
