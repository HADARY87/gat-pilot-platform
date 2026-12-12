export function stripAnswerHintSuffix(label: string): string {
  return label.replace(/\s*[\(\（]\s*د\s*[\)\）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
}
