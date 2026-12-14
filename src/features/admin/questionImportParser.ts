import { sanitizeQuestionText } from '../../lib/questionTextSanitizer';
import type {
  CreateQuestionInput,
  DifficultyLevel,
  OptionKey,
  QuestionType,
  Section,
  Skill,
  UUID,
} from '../../types/domain';

export interface ParsedImportRow {
  rowNumber: number;
  stemPreview: string;
  correctOption: string;
  skillLabel: string;
  sectionLabel: string;
  sectionSlug: string;
  isValid: boolean;
  isDuplicate: boolean;
  errors: string[];
  payload?: CreateQuestionInput;
}

export interface ImportParseResult {
  rows: ParsedImportRow[];
  validCount: number;
  newCount: number;
  duplicateCount: number;
  invalidCount: number;
  sectionCounts: Record<string, number>;
  fatalError: string | null;
}

/**
 * Deterministic lightweight FNV-1a content hash for section-level deduplication.
 */
export function computeQuestionContentHash(
  stem: string,
  optionA: string,
  optionB: string,
  optionC: string,
  optionD: string
): string {
  const normalized = [stem, optionA, optionB, optionC, optionD]
    .map((s) => s.trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|');
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `q_${(hash >>> 0).toString(16).padStart(8, '0')}_${normalized.length}`;
}

const STEP_SECTION_ALIASES: Record<string, string> = {
  reading: 'step-reading',
  'reading-comprehension': 'step-reading',
  'step-reading': 'step-reading',
  grammar: 'step-grammar',
  'grammar-structure': 'step-grammar',
  'step-grammar': 'step-grammar',
  listening: 'step-listening',
  'listening-comprehension': 'step-listening',
  'step-listening': 'step-listening',
  compositional: 'step-compositional',
  'compositional-analysis': 'step-compositional',
  writing: 'step-compositional',
  'step-compositional': 'step-compositional',
};

const VALID_OPTIONS = new Set<OptionKey>(['A', 'B', 'C', 'D']);

/**
 * RFC-4180 CSV parser supporting quoted commas and embedded newlines.
 */
function parseCsvToRecords(rawText: string): Record<string, string>[] {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    matrix.push(row);
  }

  if (matrix.length < 2) return [];

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const records: Record<string, string>[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const values = matrix[r];
    if (values.every((v) => v === '')) continue;

    const rec: Record<string, string> = {};
    headers.forEach((header, idx) => {
      rec[header] = values[idx] ?? '';
    });
    records.push(rec);
  }

  return records;
}

function pickField(record: Record<string, unknown>, aliases: string[]): string {
  for (const alias of aliases) {
    const val = record[alias] ?? record[alias.toLowerCase()] ?? record[alias.toUpperCase()];
    if (val !== undefined && val !== null && String(val).trim().length > 0) {
      return String(val).trim();
    }
  }
  return '';
}

export function parseQuestionsImport({
  rawInput,
  examId,
  sections,
  skills,
  publishImmediately,
  overrideSectionId = null,
  defaultBatchLabel = '',
  existingFingerprints,
}: {
  rawInput: string;
  examId: UUID;
  sections: Section[];
  skills: Skill[];
  publishImmediately: boolean;
  overrideSectionId?: UUID | null;
  defaultBatchLabel?: string;
  existingFingerprints?: { contentHashes: Set<string>; normalizedStems: Set<string> };
}): ImportParseResult {
  const trimmed = rawInput.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      rows: [],
      validCount: 0,
      newCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      sectionCounts: {},
      fatalError: null,
    };
  }

  let rawRecords: Record<string, unknown>[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        rawRecords = parsed.filter(
          (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
        );
      } else if (parsed && typeof parsed === 'object') {
        rawRecords = [parsed as Record<string, unknown>];
      }
    } catch {
      return {
        rows: [],
        validCount: 0,
        newCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
        sectionCounts: {},
        fatalError: 'صيغة JSON غير صالحة؛ تأكد من صحة الأقواس والفواصل.',
      };
    }
  } else {
    rawRecords = parseCsvToRecords(trimmed);
    if (rawRecords.length === 0) {
      return {
        rows: [],
        validCount: 0,
        newCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
        sectionCounts: {},
        fatalError: 'تعذّر قراءة صفوف CSV؛ تأكد من وجود سطر العناوين وصف واحد على الأقل.',
      };
    }
  }

  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const sectionBySlug = new Map(sections.map((s) => [s.slug.toLowerCase(), s]));
  const skillById = new Map(skills.map((s) => [s.id, s]));
  const skillBySlug = new Map(skills.map((s) => [s.slug.toLowerCase(), s]));
  const seenBatchHashes = new Set<string>();
  const seenBatchStems = new Set<string>();
  const sectionCounts: Record<string, number> = {};

  const rows: ParsedImportRow[] = rawRecords.map((rec, index) => {
    const errors: string[] = [];

    const stemAr = sanitizeQuestionText(pickField(rec, ['stem_ar', 'stem', 'question', 'question_text']));
    const optionA = sanitizeQuestionText(pickField(rec, ['option_a', 'a', 'choice_a']));
    const optionB = sanitizeQuestionText(pickField(rec, ['option_b', 'b', 'choice_b']));
    const optionC = sanitizeQuestionText(pickField(rec, ['option_c', 'c', 'choice_c']));
    const optionD = sanitizeQuestionText(pickField(rec, ['option_d', 'd', 'choice_d']));
    const correctRaw = pickField(rec, ['correct_option', 'correct', 'answer']).toUpperCase();
    const explanationAr = sanitizeQuestionText(pickField(rec, ['explanation_ar', 'explanation']));
    const difficultyRaw = pickField(rec, ['difficulty_level', 'difficulty']);
    const targetTimeRaw = pickField(rec, ['target_time_sec', 'target_time']);
    const questionTypeRaw = pickField(rec, ['question_type', 'type']).toLowerCase();
    const sectionRef = pickField(rec, ['section_id', 'section_slug', 'section']);
    const skillRef = pickField(rec, ['skill_id', 'skill_slug', 'skill']);
    const passageText = pickField(rec, ['passage_text', 'reading_passage', 'context']);
    const audioUrl = pickField(rec, ['audio_url']);
    const videoUrl = pickField(rec, ['video_url']);
    const listeningScript = pickField(rec, ['listening_script', 'audio_script', 'transcript']);
    const batchLabel = pickField(rec, ['batch_label', 'batch']) || defaultBatchLabel.trim();
    const lifecycleRaw = pickField(rec, ['lifecycle_status']).toLowerCase();
    const mediaRelPath = pickField(rec, ['media_rel_path']);

    if (!stemAr) errors.push('نص السؤال مفقود');
    if (!optionA) errors.push('الخيار A مفقود');
    if (!optionB) errors.push('الخيار B مفقود');
    if (!optionC) errors.push('الخيار C مفقود');
    if (!optionD) errors.push('الخيار D مفقود');
    if (optionA && optionB && optionC && optionD) {
      const uniqueOpts = new Set(
        [optionA, optionB, optionC, optionD].map((o) => o.trim().toLowerCase().replace(/\s+/g, ' '))
      );
      if (uniqueOpts.size < 4) {
        errors.push('توجد خيارات متطابقة داخل نفس السؤال؛ يجب أن تكون الخيارات الأربعة مميزة');
      }
    }
    if (!VALID_OPTIONS.has(correctRaw as OptionKey)) {
      errors.push('الإجابة الصحيحة يجب أن تكون A أو B أو C أو D');
    }
    if (!explanationAr) errors.push('الشرح (explanation_ar) مفقود');

    // Resolve skill & section (supports explicit section override OR automatic STEP section_slug routing)
    const canonicalSectionSlug =
      STEP_SECTION_ALIASES[sectionRef.toLowerCase()] ?? sectionRef.toLowerCase();

    let resolvedSkill =
      skillById.get(skillRef) ??
      skillBySlug.get(skillRef.toLowerCase()) ??
      null;

    let resolvedSection =
      (overrideSectionId ? sectionById.get(overrideSectionId) ?? null : null) ??
      sectionById.get(sectionRef) ??
      sectionBySlug.get(canonicalSectionSlug) ??
      (resolvedSkill ? sectionById.get(resolvedSkill.section_id) ?? null : null);

    if (!resolvedSkill && resolvedSection) {
      resolvedSkill = skills.find((s) => s.section_id === resolvedSection!.id) ?? null;
    }
    if (!resolvedSkill && skills.length > 0 && !skillRef) {
      resolvedSkill = skills[0];
    }
    if (!resolvedSection && resolvedSkill) {
      resolvedSection = sectionById.get(resolvedSkill.section_id) ?? null;
    }

    if (!resolvedSkill) {
      errors.push(`تعذّر مطابقة المهارة (${skillRef || 'غير محددة'})`);
    }
    if (!resolvedSection) {
      errors.push(`تعذّر مطابقة القسم (${sectionRef || 'غير محدد'})`);
    }
    if (resolvedSkill && resolvedSection && resolvedSkill.section_id !== resolvedSection.id) {
      errors.push('تضارب: المهارة المختارة لا تتبع القسم المحدد');
    }

    const parsedDifficulty = difficultyRaw ? Number(difficultyRaw) : 2;
    if (
      !Number.isInteger(parsedDifficulty) ||
      parsedDifficulty < 1 ||
      parsedDifficulty > 5
    ) {
      errors.push('مستوى الصعوبة يجب أن يكون رقماً بين 1 و3');
    }

    const parsedTime = targetTimeRaw ? Number(targetTimeRaw) : 45;
    if (!Number.isFinite(parsedTime) || parsedTime < 5 || parsedTime > 300) {
      errors.push('الزمن المستهدف غير صالح (5–300 ثانية)');
    }

    const questionType: QuestionType =
      questionTypeRaw === 'comparison' ? 'comparison' : 'mcq';

    const contentHash =
      pickField(rec, ['content_hash']) ||
      computeQuestionContentHash(stemAr, optionA, optionB, optionC, optionD);
    const sectionKey = resolvedSection?.id ?? '';
    const hashKey = `${sectionKey}::${contentHash}`;
    const stemKey = `${sectionKey}::${stemAr.trim().toLowerCase().replace(/\s+/g, ' ')}`;

    const isValid = errors.length === 0 && Boolean(resolvedSkill && resolvedSection);
    const isDuplicate =
      isValid &&
      (existingFingerprints?.contentHashes.has(hashKey) ||
        existingFingerprints?.normalizedStems.has(stemKey) ||
        seenBatchHashes.has(hashKey) ||
        seenBatchStems.has(stemKey));

    if (isValid && !isDuplicate) {
      seenBatchHashes.add(hashKey);
      seenBatchStems.add(stemKey);
      const secTitle = resolvedSection!.title_ar;
      sectionCounts[secTitle] = (sectionCounts[secTitle] ?? 0) + 1;
    }

    return {
      rowNumber: index + 1,
      stemPreview: stemAr || '—',
      correctOption: correctRaw || '—',
      skillLabel: resolvedSkill?.title_ar ?? (skillRef || '—'),
      sectionLabel: resolvedSection?.title_ar ?? (sectionRef || '—'),
      sectionSlug: resolvedSection?.slug ?? '',
      isValid,
      isDuplicate,
      errors,
      payload:
        isValid && !isDuplicate
          ? {
              exam_id: examId,
              section_id: resolvedSection!.id,
              skill_id: resolvedSkill!.id,
              question_type: questionType,
              stem_ar: stemAr,
              media_rel_path: mediaRelPath || null,
              option_a: optionA,
              option_b: optionB,
              option_c: optionC,
              option_d: optionD,
              correct_option: correctRaw as OptionKey,
              target_time_sec: Math.round(parsedTime),
              difficulty_level: Math.min(5, Math.max(1, parsedDifficulty)) as DifficultyLevel,
              explanation_ar: explanationAr,
              distractor_explanations: {},
              passage_text: passageText || null,
              audio_url: audioUrl || null,
              video_url: videoUrl || null,
              listening_script: listeningScript || null,
              content_hash: contentHash,
              lifecycle_status: lifecycleRaw === 'retired' ? 'retired' : 'active',
              batch_label: batchLabel || null,
              is_diagnostic_eligible: true,
              is_published: publishImmediately,
            }
          : undefined,
    };
  });

  const validCount = rows.filter((r) => r.isValid).length;
  const duplicateCount = rows.filter((r) => r.isValid && r.isDuplicate).length;
  const newCount = validCount - duplicateCount;

  return {
    rows,
    validCount,
    newCount,
    duplicateCount,
    invalidCount: rows.length - validCount,
    sectionCounts,
    fatalError: null,
  };
}

export function buildSampleCsvTemplate(defaultSectionSlug = 'quant', defaultSkillSlug = 'algebra-arithmetic'): string {
  return [
    'stem_ar,option_a,option_b,option_c,option_d,correct_option,explanation_ar,difficulty_level,target_time_sec,section_slug,skill_slug,passage_text,audio_url,video_url',
    `"إذا كان $2x + 6 = 14$ فأوجد قيمة $x$؟","3","4","5","6","B","بطرح 6 من الطرفين نحصل على $2x = 8$ ومنها $x = 4$.",1,40,"${defaultSectionSlug}","${defaultSkillSlug}","","",""`,
    `"ما قيمة $\\sqrt{81} + 3^2$؟","12","15","18","21","C","$\\sqrt{81} = 9$ و $3^2 = 9$ إذن المجموع $18$.",2,45,"${defaultSectionSlug}","${defaultSkillSlug}","","",""`,
  ].join('\n');
}

export function buildSampleJsonExample(defaultSectionSlug = 'quant', defaultSkillSlug = 'algebra-arithmetic'): string {
  return JSON.stringify(
    [
      {
        stem_ar: 'إذا كان $3x - 5 = 10$ فأوجد قيمة $x$؟',
        option_a: '3',
        option_b: '4',
        option_c: '5',
        option_d: '6',
        correct_option: 'C',
        explanation_ar: 'بإضافة 5 للطرفين نحصل على $3x = 15$ وبالقسمة على 3 تكون $x = 5$.',
        difficulty_level: 1,
        target_time_sec: 40,
        section_slug: defaultSectionSlug,
        skill_slug: defaultSkillSlug,
        passage_text: '',
        audio_url: '',
        video_url: '',
      },
    ],
    null,
    2
  );
}
