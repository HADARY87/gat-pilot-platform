/**
 * Detects whether a question/option should render in explicit LTR + Inter font:
 * true when the active exam is STEP OR when Latin characters outnumber Arabic characters.
 */
export function isEnglishContent(
  text: string | null | undefined,
  examSlug?: string | null
): boolean {
  if (examSlug?.toLowerCase() === 'step') {
    return true;
  }
  if (!text) {
    return false;
  }

  // Strip LaTeX math spans so variable names like x, y don't trigger English detection on Arabic math
  const withoutMath = text.replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, '');
  const arabicMatches = withoutMath.match(/[\u0600-\u06FF]/g) ?? [];
  const latinMatches = withoutMath.match(/[A-Za-z]/g) ?? [];

  return latinMatches.length > 0 && latinMatches.length > arabicMatches.length;
}
