import {
  formatExponentsAndLimits,
  isolateMathAndUnits,
  stripBackticks,
} from '../utils/textSanitizer';

/**
 * Shared frontend text sanitizer for question stems, reading passages, options,
 * explanations, and quick tricks.
 *
 * Keeps the underlying database untouched while ensuring students never see:
 * 1. Internal authoring/item IDs in STEP (e.g., `# Item 12`, `# Passage 4`, `# Case 2`).
 * 2. Leaked drafting/editorial remarks in GAT & explanations (e.g., `انتظر، ...`,
 *    `عذراً، ...`, `لنعدل ...`, `(ملاحظة: ...)`, `Wait, ...`, `Actually, ...`).
 * 3. Common Arabic/English spelling slips and minor stem inconsistencies.
 */

const INTERNAL_STEP_TAG_PATTERNS: RegExp[] = [
  // Bracketed or parenthesized internal IDs: (# Item 12), [Passage #3], (Case 4)
  /\(\s*#?\s*(?:Item|Passage|Case|Section|Part|Prompt)\s*#?\s*\d+\s*(?:[:\-–—][^)]*)?\)/gi,
  /\[\s*#?\s*(?:Item|Passage|Case|Section|Part|Prompt)\s*#?\s*\d+\s*(?:[:\-–—][^\]]*)?\]/gi,
  // Leading or inline `# Item 12:`, `Item #12 -`, `Passage #3`, `Case #2`
  /(?:^|\n)\s*#?\s*(?:Item|Passage|Case)\s*#?\s*\d+\s*[:\-–—.]?\s*/gim,
  /#\s*(?:Item|Passage|Case)\s*\d+\b\s*[:\-–—.]?\s*/gi,
  /\b(?:Item|Passage|Case)\s*#\s*\d+\b\s*[:\-–—.]?\s*/gi,
];

const LEAKED_EDITORIAL_PATTERNS: RegExp[] = [
  // Parenthetical / bracketed Arabic & English editorial notes
  /\(\s*(?:ملاحظة(?:\s+(?:تحريرية|للمراجع|مهمة))?|تعديل|تم التعديل|بدلاً من|انتظر|عذراً|لحظة|لنعدل|دعنا نعدل|Note(?:\s+to\s+editor)?|Draft|Correction)\s*[:\-–—،]?\s*[^)]*\)/gi,
  /\[\s*(?:ملاحظة(?:\s+(?:تحريرية|للمراجع|مهمة))?|تعديل|تم التعديل|بدلاً من|انتظر|عذراً|لحظة|لنعدل|دعنا نعدل|Note(?:\s+to\s+editor)?|Draft|Correction)\s*[:\-–—،]?\s*[^\]]*\]/gi,
  // Standalone leaked drafting sentences/clauses (Arabic)
  /(?:^|[.!؟\n؛])\s*(?:انتظر|عذراً|عذرًا|لحظة|لنعدل|لنعدّل|دعنا نعدل|دعنا نعدّل|دعنا نتحقق|ملاحظة للمراجع|ملاحظة تحريرية)\s*[،,:.\-–—][^.!؟\n]*(?=[.!؟\n]|$)/gim,
  // Trailing/inline meta-reference to array index
  /\bالإندكس\s*\d*\b/gi,
  // Standalone leaked drafting clauses (English)
  /(?:^|[.!?\n;])\s*(?:Wait|Actually|Let's\s+(?:adjust|fix|change|check|revise)|Note\s+to\s+(?:editor|reviewer))\s*[,:.\-–—][^.!?\n]*(?=[.!?\n]|$)/gim,
];

const SPELLING_FIXES: Array<[RegExp, string]> = [
  // Arabic common spelling fixes
  [/\b(?:الاجابه|الأجابه|الإجابه|الاجابة)\b/g, 'الإجابة'],
  [/\bالسوال\b/g, 'السؤال'],
  [/\b(?:المساله|المسأله)\b/g, 'المسألة'],
  [/\bالقاعده\b/g, 'القاعدة'],
  [/\bالنسبه\b/g, 'النسبة'],
  [/\b(?:المعادله|المعاده)\b/g, 'المعادلة'],
  [/\bالقيمه\b/g, 'القيمة'],
  [/\bالزاويه\b/g, 'الزاوية'],
  [/\bالمساحه\b/g, 'المساحة'],
  [/\bالدائره\b/g, 'الدائرة'],
  [/\bالفقره\b/g, 'الفقرة'],
  [/\bالجمله\b/g, 'الجملة'],
  [/\bالكلمه\b/g, 'الكلمة'],
  [/\bالقطعه\b/g, 'القطعة'],
  [/\bهذة\b/g, 'هذه'],
  [/\bهاذه\b/g, 'هذه'],
  [/\bهاذا\b/g, 'هذا'],
  [/\bذالك\b/g, 'ذلك'],
  [/\bلاكن\b/g, 'لكن'],
  [/\bإنشاء الله\b/g, 'إن شاء الله'],
  // Inequality phrasing & gender/spelling agreement fixes
  [/\bالمتباينه\b/g, 'المتباينة'],
  [/إذا\s+كان\s+المتباينة/g, 'إذا كانت المتباينة'],
  [/(المتباينة[^\n.؟!]*?)\s+صحيح(?:اً|ا)?\s+(لجميع|لكل)\s+(?:الاعداد|الأعداد)\s+(?:الحقيقيه|الحقيقية)/g, '$1 صحيحة لجميع الأعداد الحقيقية'],
  [/(?:الاعداد|الأعداد)\s+(?:الحقيقيه|الحقيقية)/g, 'الأعداد الحقيقية'],
  // Normalize "تكدسها" diacritic variants so passage & question text always match
  [/تكد[\u064B-\u0652]*سها/g, 'تكدسها'],
  // English common spelling & committee phrasing fixes
  [/\bThe committe\b/gi, 'The committee'],
  [/\bcommitee\b/gi, 'committee'],
  [/\bdecieded\b/gi, 'decided'],
  [/\brecieve\b/gi, 'receive'],
  [/\bseperate\b/gi, 'separate'],
  [/\boccured\b/gi, 'occurred'],
];

/**
 * Normalizes `The committee` collective-noun stems when ambiguous phrasing appears,
 * keeping consistency with standard STEP singular-unit agreement unless plural
 * member cues (`their`, `among themselves`) are explicitly present.
 */
function refineCommitteePhrasing(text: string): string {
  if (!/\bThe committee\b/i.test(text)) {
    return text;
  }

  let updated = text;
  // Fix awkward double-pronoun or mixed agreement hints in collective noun stems
  if (!/\b(?:their|themselves|members)\b/i.test(updated)) {
    updated = updated.replace(
      /\b(The committee)\s+(have|are|were)\s+(decided|agreed|announced|approved|met|ready)\b/gi,
      (_m, subj: string, verb: string, rest: string) => {
        const lower = verb.toLowerCase();
        const singular = lower === 'have' ? 'has' : lower === 'are' ? 'is' : 'was';
        return `${subj} ${singular} ${rest}`;
      }
    );
  }
  return updated;
}

export function sanitizeQuestionText(raw: string | null | undefined): string {
  if (!raw) return '';

  let cleaned = raw;

  for (const pattern of INTERNAL_STEP_TAG_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }

  for (const pattern of LEAKED_EDITORIAL_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  for (const [pattern, replacement] of SPELLING_FIXES) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  cleaned = refineCommitteePhrasing(cleaned);
  cleaned = isolateMathAndUnits(formatExponentsAndLimits(stripBackticks(cleaned)));

  // Clean up redundant spaces/newlines left after stripping tags or editorial clauses
  return cleaned
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
