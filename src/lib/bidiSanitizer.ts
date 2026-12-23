/**
 * Strips invisible Unicode BiDi control characters that corrupt RTL/LTR ordering
 * across imported question batches and OCR text:
 *   - U+200E (LRM), U+200F (RLM)
 *   - U+202A..U+202E (LRE, RLE, PDF, LRO, RLO)
 *   - U+2066..U+2069 (LRI, RLI, FSI, PDI)
 */
export const BIDI_CONTROL_CHARS_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

export function stripBidiControlChars(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(BIDI_CONTROL_CHARS_RE, '');
}
