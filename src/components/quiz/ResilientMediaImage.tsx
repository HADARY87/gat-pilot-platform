import { useEffect, useMemo, useState } from 'react';
import { ImageOff, RefreshCw } from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { localizeGatSvgXml } from '../../lib/arabicNotation';

export interface ResilientMediaImageProps {
  src: string;
  alt?: string;
  className?: string;
  /** Optional GAT mode: localizes SVG diagram digits (`٠-٩`) & variables (`س, ص, ع`). Auto-enabled for GAT; never touches STEP. */
  arabicNotation?: boolean;
  /** Optional callback invoked when the image fails to load even after fallback. */
  onLoadError?: () => void;
}

function resolveStaticQuestionSvgFallback(src: string): string | null {
  const marker = '/media/questions/svg/';
  const idx = src.indexOf(marker);
  if (idx === -1) return null;
  const tail = src.slice(idx + '/media'.length); // "/questions/svg/..."
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${tail}`;
  }
  return tail;
}

function isSvgUrl(url: string): boolean {
  return /\.svg(?:$|[?#])/i.test(url);
}

/**
 * Resilient question diagram/image renderer:
 * - Never breaks a question when a remote media asset fails to load.
 * - In GAT mode (`arabicNotation`), prefers bundled localized static SVGs (`/questions/svg/...`)
 *   and dynamically localizes `<text>`/`<tspan>` nodes of any remote SVG diagram (`٠-٩`, `س, ص, ع`,
 *   degree-sign bidi isolation) without touching STEP or non-SVG images.
 * - Displays a calm Arabic fallback notice with a working "إعادة المحاولة" retry button.
 */
export function ResilientMediaImage({
  src,
  alt = 'شكل توضيحي للسؤال',
  className = 'mx-auto max-h-64 w-auto rounded-lg object-contain',
  arabicNotation,
  onLoadError,
}: ResilientMediaImageProps) {
  const { activeExam } = useActiveExam();
  const effectiveArabicNotation =
    arabicNotation ?? (activeExam?.slug ?? '').toLowerCase() === 'gat';

  const staticSvgUrl = useMemo(
    () => (effectiveArabicNotation ? resolveStaticQuestionSvgFallback(src) : null),
    [effectiveArabicNotation, src]
  );

  const [useUpstreamFallback, setUseUpstreamFallback] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [localizedBlobUrl, setLocalizedBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    setUseUpstreamFallback(false);
    setHasError(false);
    setRetryCount(0);
  }, [src, effectiveArabicNotation]);

  const baseCandidateSrc = !useUpstreamFallback && staticSvgUrl ? staticSvgUrl : src;
  const effectiveSrc =
    retryCount > 0
      ? `${baseCandidateSrc}${baseCandidateSrc.includes('?') ? '&' : '?'}retry=${retryCount}`
      : baseCandidateSrc;

  useEffect(() => {
    if (!effectiveArabicNotation || !isSvgUrl(effectiveSrc)) {
      setLocalizedBlobUrl(null);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    async function fetchAndLocalizeSvg() {
      try {
        const resp = await fetch(effectiveSrc);
        if (!resp.ok) {
          throw new Error(`HTTP_${resp.status}`);
        }
        const rawXml = await resp.text();
        if (cancelled || !/<svg\b/i.test(rawXml)) return;
        const localizedXml = localizeGatSvgXml(rawXml);
        createdObjectUrl = URL.createObjectURL(
          new Blob([localizedXml], { type: 'image/svg+xml;charset=utf-8' })
        );
        if (!cancelled) {
          setLocalizedBlobUrl(createdObjectUrl);
        }
      } catch {
        if (!cancelled) {
          if (!useUpstreamFallback && staticSvgUrl) {
            setUseUpstreamFallback(true);
          } else {
            setLocalizedBlobUrl(null);
          }
        }
      }
    }

    void fetchAndLocalizeSvg();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [effectiveArabicNotation, effectiveSrc, staticSvgUrl, useUpstreamFallback]);

  return (
    <div
      dir={effectiveArabicNotation ? 'rtl' : undefined}
      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3 text-center"
    >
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
          key={`${baseCandidateSrc}-${retryCount}`}
          src={localizedBlobUrl ?? effectiveSrc}
          alt={alt}
          loading="eager"
          style={{ unicodeBidi: 'isolate' }}
          onError={() => {
            if (!useUpstreamFallback && staticSvgUrl) {
              setLocalizedBlobUrl(null);
              setUseUpstreamFallback(true);
            } else {
              setHasError(true);
              onLoadError?.();
            }
          }}
          className={className}
        />
      )}
    </div>
  );
}
