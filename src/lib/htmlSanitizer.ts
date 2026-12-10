// ============================================================================
// Strict Zero-Dependency HTML & SVG Sanitizer (DOMParser allowlist + fallback)
// Protects all `dangerouslySetInnerHTML` sinks (KaTeX math & R2 SVG diagrams)
// without breaking KaTeX HTML/MathML layout or SVG `#hint-layer` toggles.
// ============================================================================

const KATEX_ALLOWED_TAGS = new Set([
  'span',
  'div',
  'a',
  // MathML tags emitted by KaTeX (`output: 'htmlAndMathml'`)
  'math',
  'semantics',
  'mrow',
  'mi',
  'mn',
  'mo',
  'msup',
  'msub',
  'msubsup',
  'mfrac',
  'msqrt',
  'mroot',
  'mtable',
  'mtr',
  'mtd',
  'mtext',
  'mspace',
  'mover',
  'munder',
  'munderover',
  'mpadded',
  'mphantom',
  'menclose',
  'mstyle',
  'mglyph',
  'annotation',
  // Inline SVG tags emitted by KaTeX for radicals/stretchy accents
  'svg',
  'path',
  'line',
  'rect',
  'g',
  'use',
  'defs',
  'clippath',
]);

const SVG_ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'marker',
  'clippath',
  'mask',
  'pattern',
  'use',
  'title',
  'desc',
  'symbol',
]);

const DANGEROUS_URI_RE = /^\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg)/i;
const DANGEROUS_STYLE_RE = /(?:expression\s*\(|javascript\s*:|vbscript\s*:|@import|-moz-binding|behavior\s*:|url\s*\(\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*text\/html|https?:))/i;

function sanitizeAttributes(el: Element, allowExternalHref: boolean): void {
  const attrs = Array.from(el.attributes);
  for (const attr of attrs) {
    const name = attr.name.toLowerCase();
    const val = attr.value;

    // Strip all inline event handlers and dangerous form/frame attributes
    if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction') {
      el.removeAttribute(attr.name);
      continue;
    }

    // Validate URI-bearing attributes
    if (name === 'href' || name === 'xlink:href' || name === 'src') {
      const trimmed = val.trim();
      if (DANGEROUS_URI_RE.test(trimmed)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (!allowExternalHref && !trimmed.startsWith('#')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (allowExternalHref && !/^(?:#|https?:\/\/)/i.test(trimmed)) {
        el.removeAttribute(attr.name);
        continue;
      }
    }

    // Sanitize inline CSS
    if (name === 'style' && DANGEROUS_STYLE_RE.test(val)) {
      el.removeAttribute(attr.name);
    }
  }
}

function walkAndSanitize(root: Element, allowedTags: Set<string>, allowExternalHref: boolean): void {
  const children = Array.from(root.children);
  for (const child of children) {
    const tag = child.tagName.toLowerCase();
    if (!allowedTags.has(tag)) {
      child.remove();
      continue;
    }
    sanitizeAttributes(child, allowExternalHref);
    walkAndSanitize(child, allowedTags, allowExternalHref);
  }
}

function regexFallbackSanitize(raw: string): string {
  return raw
    .replace(/<(?:script|iframe|object|embed|foreignObject|link|meta|base|form)[\s\S]*?(?:<\/(?:script|iframe|object|embed|foreignObject|form)>|\/>|>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}

/**
 * Sanitizes KaTeX-generated HTML+MathML before passing to `dangerouslySetInnerHTML`.
 * Preserves all KaTeX layout classes, MathML semantics, and stretchy SVG symbols.
 */
export function sanitizeKatexHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return regexFallbackSanitize(rawHtml);
  }
  try {
    const doc = new DOMParser().parseFromString(`<div>${rawHtml}</div>`, 'text/html');
    const wrapper = doc.body.firstElementChild;
    if (!wrapper) return '';
    walkAndSanitize(wrapper, KATEX_ALLOWED_TAGS, false);
    return wrapper.innerHTML;
  } catch {
    return regexFallbackSanitize(rawHtml);
  }
}

/**
 * Strictly sanitizes remote SVG markup (e.g. R2 geometry diagrams) before rendering.
 * Removes scripts, foreignObject, event handlers, and external/javascript URIs while
 * keeping geometry elements and `#hint-layer` intact.
 */
export function sanitizeSvgHtml(rawSvg: string): string {
  if (!rawSvg || !rawSvg.includes('<svg')) return '';
  if (typeof DOMParser === 'undefined') {
    return regexFallbackSanitize(rawSvg);
  }
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(rawSvg, 'image/svg+xml');
    const parseError = xmlDoc.querySelector('parsererror');
    if (!parseError && xmlDoc.documentElement?.tagName.toLowerCase() === 'svg') {
      const svgEl = xmlDoc.documentElement;
      sanitizeAttributes(svgEl, false);
      walkAndSanitize(svgEl, SVG_ALLOWED_TAGS, false);
      return new XMLSerializer().serializeToString(svgEl);
    }

    // Fallback to HTML parser if the SVG has minor XML quirks
    const htmlDoc = parser.parseFromString(rawSvg, 'text/html');
    const svgEl = htmlDoc.querySelector('svg');
    if (!svgEl) return '';
    sanitizeAttributes(svgEl, false);
    walkAndSanitize(svgEl, SVG_ALLOWED_TAGS, false);
    return svgEl.outerHTML;
  } catch {
    return regexFallbackSanitize(rawSvg);
  }
}
