import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  isLoading?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--brand-primary)] text-white shadow-sm hover:bg-[var(--brand-primary-hover)] active:bg-[var(--brand-primary-active)] focus-visible:ring-[var(--brand-primary)]',
  secondary:
    'bg-slate-900 text-white shadow-sm hover:bg-slate-800 active:bg-slate-950 focus-visible:ring-slate-700',
  outline:
    'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 focus-visible:ring-[var(--brand-primary)]',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 active:bg-slate-200/70 focus-visible:ring-slate-500',
  danger:
    'bg-[#E11D48] text-white shadow-sm hover:bg-rose-700 active:bg-rose-800 focus-visible:ring-rose-600',
};

/**
 * Mobile-first touch target sizing:
 * `md` (default) and `lg` guarantee >= 52px height on mobile viewports (360px–430px).
 */
const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] ps-3.5 pe-3.5 py-2 text-xs sm:text-sm rounded-xl',
  md: 'min-h-[52px] ps-5 pe-5 py-3 text-sm sm:text-base rounded-xl',
  lg: 'min-h-[56px] ps-6 pe-6 py-3.5 text-base font-bold rounded-2xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    isLoading = false,
    startIcon,
    endIcon,
    disabled,
    className = '',
    type = 'button',
    children,
    ...rest
  },
  ref
) {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2.5 font-semibold transition-all duration-150 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-55 active:scale-[0.99]',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : startIcon ? (
        <span className="inline-flex shrink-0 items-center">{startIcon}</span>
      ) : null}

      <span>{children}</span>

      {!isLoading && endIcon ? (
        <span className="inline-flex shrink-0 items-center">{endIcon}</span>
      ) : null}
    </button>
  );
});
