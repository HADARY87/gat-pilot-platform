export function stripAnswerHintSuffix(label: string | null | undefined): string {
  if (!label) return '';
  const cleaned = label
    .replace(/\s*[\(\（]\s*د\s*[\)\）]\s*/g, ' ')
    // Fallback sanitizer for any stale Tahsili template labels ("الصف 10 - محور 01", "مفهوم 04")
    .replace(/^\s*الصف\s*[0-9\u0660-\u0669]{1,2}\s*[-–—:•|]\s*/g, '')
    .replace(/(?:^|[-–—:•|]\s*)(?:محور|مفهوم)\s*[0-9\u0660-\u0669]{1,3}\s*[-–—:•|]?\s*/g, ' ')
    .replace(/^\s*[-–—:•|]+\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || label.trim();
}
