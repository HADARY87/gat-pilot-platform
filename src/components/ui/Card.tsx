import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { Strikethrough } from 'lucide-react';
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
        'min-w-0 rounded-2xl border border-slate-200 bg-white text-start shadow-sm',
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
      className={`mb-4 flex min-w-0 flex-wrap items-start justify-between gap-2 text-start sm:gap-3 ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardContent({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`w-full min-w-0 overflow-x-auto text-start ${className}`.trim()} {...rest}>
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

const ARABIC_OPTION_LABELS: Record<OptionKey, string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

export interface OptionCardProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  optionKey: OptionKey;
  state?: OptionCardState;
  contentDir?: 'rtl' | 'ltr' | 'auto';
  /** Render Arabic choice letters (`أ، ب، ج، د`) for GAT while keeping `A, B, C, D` for STEP. */
  arabicLabels?: boolean;
  isStruck?: boolean;
  onToggleStrike?: () => void;
  children: ReactNode;
  trailingBadge?: ReactNode;
}

const optionStateClasses: Record<OptionCardState, string> = {
  default:
    'border-slate-200 bg-white text-slate-900 hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/50',
  selected:
    'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-slate-950 ring-1 ring-[var(--brand-primary)]',
  correct:
    'border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-600',
  wrong:
    'border-[#E11D48] bg-rose-50/80 text-rose-950 ring-1 ring-[#E11D48]',
};

const optionLetterClasses: Record<OptionCardState, string> = {
  default: 'bg-slate-100 text-slate-700 border-slate-200',
  selected: 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]',
  correct: 'bg-emerald-600 text-white border-emerald-600',
  wrong: 'bg-[#E11D48] text-white border-[#E11D48]',
};

/**
 * Mobile-first quiz option card with guaranteed >= 52px touch target (`min-h-[56px]`),
 * unified A/B/C/D labels, explicit LTR + Inter support for STEP/English,
 * and optional visual strikethrough toggle for eliminated choices.
 */
export function OptionCard({
  optionKey,
  state = 'default',
  contentDir = 'auto',
  arabicLabels = false,
  isStruck = false,
  onToggleStrike,
  children,
  trailingBadge,
  className = '',
  type = 'button',
  ...rest
}: OptionCardProps) {
  const isLtr = contentDir === 'ltr';
  const isRtl = contentDir === 'rtl';
  const displayLabel = arabicLabels ? ARABIC_OPTION_LABELS[optionKey] : OPTION_LABELS[optionKey];

  return (
    <div className="flex items-stretch gap-2">
      <button
        type={type}
        dir={isLtr ? 'ltr' : isRtl ? 'rtl' : undefined}
        aria-pressed={state === 'selected' || undefined}
        className={[
          'group flex min-h-[56px] flex-1 items-center justify-between gap-3 rounded-xl border ps-3.5 pe-4 py-3 text-start transition-all duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2',
          'disabled:cursor-default disabled:opacity-90 active:scale-[0.995]',
          optionStateClasses[state],
          isStruck ? 'opacity-50' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        <span className="option-row-fixed flex min-w-0 flex-1 items-center gap-3">
          <span
            dir={arabicLabels ? 'rtl' : 'ltr'}
            className={[
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-bold tracking-normal transition-colors',
              arabicLabels ? '' : 'font-en',
              optionLetterClasses[state],
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {displayLabel}
          </span>

          <span
            dir={contentDir}
            className={[
              isLtr ? 'option-value-ltr' : '',
              'min-w-0 flex-1 text-sm font-medium leading-relaxed sm:text-base',
              isLtr ? 'font-en text-left' : 'text-start',
              isStruck ? 'line-through decoration-slate-500 decoration-2' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {children}
          </span>
        </span>

        {trailingBadge ? <span className="shrink-0">{trailingBadge}</span> : null}
      </button>

      {onToggleStrike ? (
        <button
          type="button"
          onClick={onToggleStrike}
          aria-pressed={isStruck}
          aria-label={
            isStruck
              ? `إلغاء شطب الخيار ${displayLabel}`
              : `شطب الخيار المستبعد ${displayLabel}`
          }
          title={isStruck ? 'إلغاء الشطب' : 'شطب الخيار المستبعد'}
          className={[
            'inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]',
            isStruck
              ? 'border-rose-300 bg-rose-50 text-[#E11D48]'
              : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700',
          ].join(' ')}
        >
          <Strikethrough className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
