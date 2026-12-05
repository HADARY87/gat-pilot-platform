import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SmartHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * SmartHubModal / BottomSheet (Daytime-First 2.0)
 * - Mobile: Ergonomic Bottom Sheet with rounded-t-3xl, top grab handle, backdrop-blur-sm,
 *   comfortable internal scroll, and 44px+ touch-friendly close button.
 * - Tablet / Desktop: Floating centered modal (rounded-3xl) with smooth open animation.
 * - Accessible: Closes on Escape key, backdrop click, or X button; locks background scroll.
 */
export function SmartHubModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  maxWidthClass = 'sm:max-w-3xl',
}: SmartHubModalProps) {
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
    >
      {/* Frosted Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet / Floating Panel */}
      <div
        className={[
          'relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden bg-[#F8FAFC] text-start shadow-2xl',
          'rounded-t-3xl border border-slate-200/90 sm:rounded-3xl',
          'animate-in fade-in slide-in-from-bottom-4 duration-200',
          maxWidthClass,
        ].join(' ')}
      >
        {/* Mobile Grab Handle */}
        <div className="flex justify-center bg-white pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>

        {/* Sticky Sheet Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white ps-5 pe-3 py-3.5 sm:ps-6 sm:pe-4 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon ? (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                {title}
              </h2>
              {subtitle ? (
                <p id={subtitleId} className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="overflow-y-auto overscroll-contain ps-4 pe-4 py-5 sm:ps-6 sm:pe-6">
          {children}
        </div>
      </div>
    </div>
  );
}
