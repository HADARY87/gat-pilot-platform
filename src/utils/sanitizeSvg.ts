import DOMPurify from 'dompurify';

const FORBIDDEN_TAGS = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'animate', 'set'];
const FORBIDDEN_ATTR = ['onload', 'onerror', 'onclick', 'onloadstart', 'href', 'xlink:href'];

export function sanitizeQuestionSvg(rawSvg?: string | null): string | null {
  if (!rawSvg || !rawSvg.trim().startsWith('<svg')) return null;
  const clean = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTR,
  });
  return clean.trim().length > 0 ? clean : null;
}

export function sanitizeRichHtml(rawHtml?: string | null): string {
  if (!rawHtml) return '';
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true, mathMl: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTR,
  });
}
