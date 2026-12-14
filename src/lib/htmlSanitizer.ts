import DOMPurify from 'dompurify';

const KATEX_CONFIG = {
  USE_PROFILES: { html: true, mathMl: true },
  ALLOW_UNKNOWN_PROTOCOLS: false,
  ALLOWED_URI_REGEXP: /^(?:https?:|\/|#)/i,
  FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'style'],
  FORBID_ATTR: [
    'xlink:href',
    'onerror',
    'onload',
    'onclick',
    'onmouseover',
    'onmouseout',
    'onmouseenter',
    'onmouseleave',
    'onfocus',
    'onblur',
    'onchange',
    'onsubmit',
  ],
};

const SVG_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: false },
  ALLOW_UNKNOWN_PROTOCOLS: false,
  ALLOWED_URI_REGEXP: /^(?:https?:|\/|#)/i,
  FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'style'],
  FORBID_ATTR: [
    'xlink:href',
    'href',
    'onerror',
    'onload',
    'onclick',
    'onmouseover',
    'onmouseout',
    'onmouseenter',
    'onmouseleave',
    'onfocus',
    'onblur',
  ],
};

function fallbackSanitize(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/?>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject[^>]*\/?>/gi, '')
    .replace(/<(iframe|object|embed|form|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|form|style)[^>]*\/?>/gi, '')
    .replace(/\s+xlink:href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript|data)\s*:/gi, 'blocked:');
}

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
    return fallbackSanitize(rawHtml);
  }
  return String(purifier.sanitize(rawHtml, KATEX_CONFIG));
}

export function sanitizeSvgHtml(rawSvg: string): string {
  if (!rawSvg) return '';
  const purifier = getPurifier();
  if (!purifier || typeof purifier.sanitize !== 'function') {
    return fallbackSanitize(rawSvg);
  }
  return String(purifier.sanitize(rawSvg, SVG_CONFIG));
}