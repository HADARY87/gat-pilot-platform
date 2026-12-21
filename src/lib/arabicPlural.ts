/**
 * Accurate Arabic pluralization helpers for student UI counters.
 * Rules:
 *  - 0      : 0 سؤال / 0 درجة
 *  - 1      : سؤال واحد / درجة واحدة
 *  - 2      : سؤالان / درجتان
 *  - 3..10  : N أسئلة / N درجات
 *  - 11+    : N سؤالاً / N درجة
 * Always outputs standard English digits (`0-9`) for UI counters.
 */
export function formatArabicQuestions(count: number, _arabicNotation = false): string {
  void _arabicNotation;
  const n = Math.max(0, Math.floor(count));
  const num = String(n);
  if (n === 0) return `${num} سؤال`;
  if (n === 1) return 'سؤال واحد';
  if (n === 2) return 'سؤالان';
  if (n >= 3 && n <= 10) return `${num} أسئلة`;
  return `${num} سؤالاً`;
}

export function formatArabicPoints(count: number, _arabicNotation = false): string {
  void _arabicNotation;
  const n = Math.max(0, Math.floor(count));
  const num = String(n);
  if (n === 0) return `${num} درجة`;
  if (n === 1) return 'درجة واحدة';
  if (n === 2) return 'درجتان';
  if (n >= 3 && n <= 10) return `${num} درجات`;
  return `${num} درجة`;
}
