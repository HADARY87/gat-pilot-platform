import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';

export interface InlineDiagramSvgProps {
  svg?: string | null;
  alt?: string;
  className?: string;
}

export function sanitizeDiagramSvg(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  if (!trimmed || !trimmed.includes('<svg')) return '';
  return DOMPurify.sanitize(trimmed, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus', 'href', 'xlink:href'],
  });
}

/**
 * Safely renders inline `diagram_svg` from `public.questions` above question options.
 * Isolated LTR container prevents RTL BiDi inversion of axis/number labels and scales cleanly at 360px.
 */
export const InlineDiagramSvg: React.FC<InlineDiagramSvgProps> = ({
  svg,
  alt = 'شكل توضيحي للسؤال',
  className = '',
}) => {
  const cleanSvg = useMemo(() => (svg ? sanitizeDiagramSvg(svg) : ''), [svg]);

  if (!cleanSvg) return null;

  return (
    <div
      dir="ltr"
      style={{ unicodeBidi: 'isolate' }}
      role="img"
      aria-label={alt}
      data-testid="inline-diagram-svg"
      className={`my-2 flex w-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xs sm:p-3 [&>svg]:h-auto [&>svg]:max-h-[260px] [&>svg]:w-full [&>svg]:max-w-[400px] ${className}`}
      // Sanitized strictly via DOMPurify SVG profile above
      dangerouslySetInnerHTML={{ __html: cleanSvg }}
    />
  );
};
