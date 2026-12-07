import { useEffect, useState } from 'react';
import { ImageOff, RefreshCw } from 'lucide-react';

export interface ResilientMediaImageProps {
  src: string;
  alt?: string;
  className?: string;
}

/**
 * Resilient question diagram/image renderer:
 * - Never breaks a question when a remote media asset fails to load.
 * - Displays a calm Arabic fallback notice with a working "إعادة المحاولة" retry button.
 */
export function ResilientMediaImage({
  src,
  alt = 'شكل توضيحي للسؤال',
  className = 'mx-auto max-h-64 w-auto rounded-lg object-contain',
}: ResilientMediaImageProps) {
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setHasError(false);
    setRetryCount(0);
  }, [src]);

  const effectiveSrc =
    retryCount > 0
      ? `${src}${src.includes('?') ? '&' : '?'}retry=${retryCount}`
      : src;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
      {hasError ? (
        <div
          role="status"
          className="flex flex-col items-center justify-center gap-2.5 py-5 text-xs text-slate-600"
        >
          <ImageOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="font-semibold text-slate-700">
            تعذّر تحميل الصورة أو الشكل المرفق حالياً. يمكنك متابعة حل السؤال أو إعادة المحاولة.
          </p>
          <button
            type="button"
            onClick={() => {
              setHasError(false);
              setRetryCount((prev) => prev + 1);
            }}
            aria-label="إعادة محاولة تحميل الصورة"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        <img
          key={`${src}-${retryCount}`}
          src={effectiveSrc}
          alt={alt}
          loading="eager"
          onError={() => setHasError(true)}
          className={className}
        />
      )}
    </div>
  );
}
