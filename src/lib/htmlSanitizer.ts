import DOMPurify from 'dompurify';

const KATEX_CONFIG = {
  USE_PROFILES: { html: true, mathMl: true },
  FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'style'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
};

const SVG_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: false },
  FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
};

function getPurifier() {
  const dp = DOMPurify as unknown as {
    sanitize?: (html: string, cfg?: Record<string, unknown>) => string;
    (win: unknown): { sanitize: (html: string, cfg?: Record<string, unknown>) => string };
  };
  if (typeof dp.sanitize === 'function') {
    return dp;
  }
  if (typeof globalThis !== 'undefined' && 'window' in globalThis && (globalThis as { window?: unknown }).window) {
    return dp((globalThis as { window?: unknown }).window);
  }
  return null;
}

export function sanitizeKatexHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  const purifier = getPurifier();
  if (!purifier || typeof purifier.sanitize !== 'function') {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  return String(purifier.sanitize(rawHtml, KATEX_CONFIG));
}

export function sanitizeSvgHtml(rawSvg: string): string {
  if (!rawSvg) return '';
  const purifier = getPurifier();
  if (!purifier || typeof purifier.sanitize !== 'function') {
    return rawSvg
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  return String(purifier.sanitize(rawSvg, SVG_CONFIG));
}