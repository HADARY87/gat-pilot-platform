import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

/**
 * Accessible RTL mobile-first Modal dialog.
 * Renders as an ergonomic bottom sheet on narrow mobile screens (360px–430px)
 * and a centered modal on larger viewports.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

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
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog Panel */}
      <div
        className={[
          'relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden bg-white text-start shadow-xl',
          'rounded-t-2xl border border-slate-200 sm:rounded-2xl',
          sizeClasses[size],
        ].join(' ')}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 ps-5 pe-3 py-4 sm:ps-6 sm:pe-4">
          <div className="min-w-0 flex-1 pt-1">
            <h2 id={titleId} className="text-base font-bold text-slate-900 sm:text-lg">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto ps-5 pe-5 py-5 sm:ps-6 sm:pe-6">{children}</div>

        {footer ? (
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 bg-slate-50/70 ps-5 pe-5 py-4 sm:flex-row sm:justify-end sm:ps-6 sm:pe-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
