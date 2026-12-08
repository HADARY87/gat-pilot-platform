/**
 * Accurate Arabic pluralization helpers for student UI counters.
 * Rules:
 *  - 0      : 0 سؤال / 0 درجة
 *  - 1      : سؤال واحد / درجة واحدة
 *  - 2      : سؤالان / درجتان
 *  - 3..10  : N أسئلة / N درجات
 *  - 11+    : N سؤالاً / N درجة
 */
export function formatArabicQuestions(count: number): string {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return '0 سؤال';
  if (n === 1) return 'سؤال واحد';
  if (n === 2) return 'سؤالان';
  if (n >= 3 && n <= 10) return `${n} أسئلة`;
  return `${n} سؤالاً`;
}

export function formatArabicPoints(count: number): string {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return '0 درجة';
  if (n === 1) return 'درجة واحدة';
  if (n === 2) return 'درجتان';
  if (n >= 3 && n <= 10) return `${n} درجات`;
  return `${n} درجة`;
}
