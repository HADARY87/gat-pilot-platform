import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  RefreshCw,
  Save,
  Search,
  Wrench,
} from 'lucide-react';
import { examService } from '../../services';
import type { AdminQuestion, Exam, OptionKey, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { BlueprintWeightGapPanel } from './BlueprintWeightGapPanel';

export type QuestionIssueType =
  | 'all'
  | 'missing_explanation'
  | 'missing_passage'
  | 'wrong_solution'
  | 'illogical_question'
  | 'duplicate_question'
  | 'step_non_english_or_quant'
  | 'missing_trick_or_distractors'
  | 'incomplete_question_or_options'
  | 'invalid_correct_option';

interface QuestionDraft {
  stem_ar: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation_ar: string;
  quick_trick: string;
  is_published: boolean;
}

export const ISSUE_LABELS: Record<Exclude<QuestionIssueType, 'all'>, string> = {
  missing_explanation: 'شرح مفقود',
  missing_passage: 'قطعة قراءة مفقودة',
  wrong_solution: 'حل خاطئ أو متعارض',
  illogical_question: 'سؤال غير منطقي أو متناقض',
  duplicate_question: 'سؤال مكرر',
  step_non_english_or_quant: 'مخالف لمعايير STEP (عربي أو كمي)',
  missing_trick_or_distractors: 'حيلة أو مشتتات ناقصة',
  incomplete_question_or_options: 'نص أو خيارات ناقصة',
  invalid_correct_option: 'إجابة صحيحة غير صالحة',
};

export type FaultFieldKey =
  | 'stem_ar'
  | 'option_a'
  | 'option_b'
  | 'option_c'
  | 'option_d'
  | 'correct_option'
  | 'explanation_ar'
  | 'quick_trick'
  | 'distractors';

export interface FaultTarget {
  field: FaultFieldKey;
  label: string;
  reason: string;
}

const VALID_OPTIONS: readonly OptionKey[] = ['A', 'B', 'C', 'D'];
const OPTION_FIELDS: readonly { field: 'option_a' | 'option_b' | 'option_c' | 'option_d'; key: OptionKey; label: string }[] = [
  { field: 'option_a', key: 'A', label: 'الخيار A' },
  { field: 'option_b', key: 'B', label: 'الخيار B' },
  { field: 'option_c', key: 'C', label: 'الخيار C' },
  { field: 'option_d', key: 'D', label: 'الخيار D' },
];

const PASSAGE_REFERENCE_RE =
  /(?:according to the passage|based on the passage|from the passage|in the passage|the passage above|in the paragraph|according to the paragraph|في القطعة|من النص|في النص|القطعة أعلاه|النص أعلاه|النص التالي|وفقاً للقطعة|بناءً على النص|الفقرة السابقة|الفقرة أعلاه)/i;
const LEAKED_AUTHORING_RE = /(?:انتظر\s*$|عذراً\s*$|لنعدل|دعنا ن|لحظة واحدة|let's rewrite|wait a second|i need to fix)/i;
const PLACEHOLDER_OPTION_RE = /^(?:\.{2,}|-{2,}|n\/a|none|null|undefined|غير محدد|لا يوجد)$/i;
const ARABIC_LETTER_TO_OPTION: Record<string, OptionKey> = {
  أ: 'A',
  ا: 'A',
  ب: 'B',
  ج: 'C',
  د: 'D',
};

export function isStepExamRecord(exam?: Pick<Exam, 'slug' | 'title_ar'> | null): boolean {
  if (!exam) return false;
  return exam.slug?.toLowerCase() === 'step' || /\bstep\b|ستيب/i.test(exam.title_ar ?? '');
}

export function normalizeStemForDuplicateCheck(rawStem: string): string {
  return rawStem
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function readQuestionFields(q: AdminQuestion): {
  stem: string;
  passage: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correctOption: string;
  explanation: string;
  quickTrick: string;
  distractors: Record<string, unknown>;
} {
  const raw = q as unknown as Record<string, unknown>;

  let optA = String(raw.option_a ?? '').trim();
  let optB = String(raw.option_b ?? '').trim();
  let optC = String(raw.option_c ?? '').trim();
  let optD = String(raw.option_d ?? '').trim();

  const rawOptions = raw.options;
  if (Array.isArray(rawOptions)) {
    optA = optA || String(rawOptions[0] ?? '').trim();
    optB = optB || String(rawOptions[1] ?? '').trim();
    optC = optC || String(rawOptions[2] ?? '').trim();
    optD = optD || String(rawOptions[3] ?? '').trim();
  } else if (rawOptions && typeof rawOptions === 'object') {
    const optMap = rawOptions as Record<string, unknown>;
    optA = optA || String(optMap.A ?? optMap.a ?? '').trim();
    optB = optB || String(optMap.B ?? optMap.b ?? '').trim();
    optC = optC || String(optMap.C ?? optMap.c ?? '').trim();
    optD = optD || String(optMap.D ?? optMap.d ?? '').trim();
  }

  let distractors: Record<string, unknown> = {};
  if (raw.distractor_explanations && typeof raw.distractor_explanations === 'object') {
    distractors = raw.distractor_explanations as Record<string, unknown>;
  } else if (typeof raw.distractor_explanations === 'string' && raw.distractor_explanations.trim()) {
    try {
      const parsed = JSON.parse(raw.distractor_explanations) as unknown;
      if (parsed && typeof parsed === 'object') {
        distractors = parsed as Record<string, unknown>;
      }
    } catch {
      distractors = {};
    }
  }

  return {
    stem: String(raw.stem_ar ?? raw.question_ar ?? raw.prompt ?? ''),
    passage: String(raw.passage_text ?? raw.passage ?? raw.paragraph ?? raw.reading_passage ?? ''),
    option_a: optA,
    option_b: optB,
    option_c: optC,
    option_d: optD,
    correctOption: String(raw.correct_option ?? raw.correct_answer ?? ''),
    explanation: String(raw.explanation_ar ?? raw.explanation ?? ''),
    quickTrick: String(raw.quick_trick ?? raw.quick_trick_ar ?? raw.trick ?? ''),
    distractors,
  };
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;
const ENGLISH_LETTER_RE = /[A-Za-z]/;
const STEP_ENGLISH_CONTEXT_RE =
  /(?:grammar|punctuation|capitaliz|spelling|pronoun|verb|noun|adjective|adverb|preposition|conjunction|tense|sentence|paragraph|passage|reading|comprehension|listening|dialogue|conversation|error identification|underlined|choose the correct|which sentence|correctly punctuated|grammatically correct)/i;
const STEP_ARABIC_OR_LATEX_MATH_RE =
  /(?:المقارنة|القيمة الأولى|القيمة الثانية|مثلث|مربع|مستطيل|دائرة|زاوية|قياس الزاوية|محيط|مساحة|جذر|معادلة|نسبة مئوية|\\frac|\\sqrt|\\times|\\div)/i;
const STEP_ENGLISH_MATH_RE =
  /(?:\bcalculate the area\b|\bperimeter\b|\btriangle\b|\brectangle\b|\balgebra\b|\bgeometry\b|\bsolve for\s+[xy]\b)/i;

export function analyzeQuestionFaults(
  q: AdminQuestion,
  duplicateStemCounts?: Map<string, number>,
  isStepExam = false
): {
  issues: Exclude<QuestionIssueType, 'all'>[];
  fieldTargets: FaultTarget[];
  faultByField: Partial<Record<FaultFieldKey, FaultTarget>>;
} {
  const fields = readQuestionFields(q);
  const raw = q as unknown as Record<string, unknown>;
  const issues = new Set<Exclude<QuestionIssueType, 'all'>>();
  const fieldTargets: FaultTarget[] = [];
  const faultByField: Partial<Record<FaultFieldKey, FaultTarget>> = {};

  const addFault = (field: FaultFieldKey, label: string, reason: string) => {
    if (faultByField[field]) return;
    const target: FaultTarget = { field, label, reason };
    faultByField[field] = target;
    fieldTargets.push(target);
  };

  if (!fields.stem.trim()) {
    issues.add('incomplete_question_or_options');
    addFault('stem_ar', 'نص السؤال', 'نص السؤال فارغ');
  } else if (LEAKED_AUTHORING_RE.test(fields.stem)) {
    issues.add('illogical_question');
    addFault('stem_ar', 'نص السؤال', 'نص السؤال يحتوي عبارة تأليف/تحرير متسربة');
  }

  if (isStepExam) {
    const combinedText = `${fields.stem} ${fields.passage}`;
    const hasEnglishContext = STEP_ENGLISH_CONTEXT_RE.test(combinedText);
    const isTrueMathOrComparison =
      String(raw.question_type ?? '').toLowerCase() === 'comparison' ||
      STEP_ARABIC_OR_LATEX_MATH_RE.test(fields.stem) ||
      (!hasEnglishContext && STEP_ENGLISH_MATH_RE.test(fields.stem));

    if (isTrueMathOrComparison) {
      issues.add('step_non_english_or_quant');
      addFault('stem_ar', 'نص السؤال (STEP)', 'سؤال كمي/رياضيات أو مقارنة موضوع تحت اختبار STEP');
    } else if (fields.stem.trim() && !ENGLISH_LETTER_RE.test(fields.stem)) {
      issues.add('step_non_english_or_quant');
      addFault(
        'stem_ar',
        'نص السؤال (STEP)',
        'نص سؤال STEP يجب أن يحتوي على النص الإنجليزي وليس العربية فقط'
      );
    }
  }

  const normStem = normalizeStemForDuplicateCheck(fields.stem);
  const normPassage = normalizeStemForDuplicateCheck(fields.passage);
  const dupKey = `${String(raw.section_id ?? '')}::${normStem}::${normPassage}`;
  if (normStem && normStem.length >= 12 && duplicateStemCounts && (duplicateStemCounts.get(dupKey) ?? 0) > 1) {
    issues.add('duplicate_question');
    addFault('stem_ar', 'نص السؤال', 'نص السؤال مكرر مع سؤال آخر في البنك');
  }

  const requiresPassage =
    PASSAGE_REFERENCE_RE.test(fields.stem) ||
    String(raw.question_type ?? '').toLowerCase() === 'reading' ||
    Boolean(raw.passage_id);
  if (requiresPassage && !fields.passage.trim()) {
    issues.add('missing_passage');
    addFault('stem_ar', 'نص السؤال / القطعة', 'السؤال يشير إلى قطعة/فقرة غير مرفقة أو فارغة');
  }

  const normalizedOpts = OPTION_FIELDS.map(({ field, label }) => ({
    field,
    label,
    val: fields[field].trim(),
  }));

  const seenOptCounts = new Map<string, number>();
  for (const item of normalizedOpts) {
    if (item.val) {
      // Preserve case and punctuation so STEP capitalization/punctuation options aren't treated as duplicates
      const exactNorm = item.val.replace(/\s+/g, ' ').trim();
      seenOptCounts.set(exactNorm, (seenOptCounts.get(exactNorm) ?? 0) + 1);
    }
  }

  for (const item of normalizedOpts) {
    const exactNorm = item.val.replace(/\s+/g, ' ').trim();
    if (!item.val) {
      issues.add('incomplete_question_or_options');
      addFault(item.field, item.label, `${item.label} فارغ`);
    } else if (PLACEHOLDER_OPTION_RE.test(item.val) || LEAKED_AUTHORING_RE.test(item.val)) {
      issues.add('illogical_question');
      addFault(item.field, item.label, `${item.label} غير منطقي أو يحتوي نصاً نائباً/متسرباً`);
    } else if ((seenOptCounts.get(exactNorm) ?? 0) > 1) {
      issues.add('incomplete_question_or_options');
      issues.add('illogical_question');
      addFault(item.field, item.label, `${item.label} مكرر ومطابق لخيار آخر`);
    } else if (isStepExam && ARABIC_CHAR_RE.test(item.val) && !ENGLISH_LETTER_RE.test(item.val)) {
      issues.add('step_non_english_or_quant');
      addFault(item.field, item.label, `${item.label} في STEP مكتوب بالعربية بدلاً من الإنجليزية`);
    }
  }

  const normalizedCorrect = fields.correctOption.trim().toUpperCase();
  const isValidCorrect = VALID_OPTIONS.includes(normalizedCorrect as OptionKey);
  if (!isValidCorrect) {
    issues.add('invalid_correct_option');
    issues.add('wrong_solution');
    addFault(
      'correct_option',
      'الإجابة الصحيحة',
      'الإجابة الصحيحة غير صالحة (يجب أن تكون A أو B أو C أو D)'
    );
  } else {
    const correctField = OPTION_FIELDS.find((o) => o.key === normalizedCorrect)?.field;
    if (correctField && !fields[correctField].trim()) {
      issues.add('wrong_solution');
      addFault(
        'correct_option',
        'الإجابة الصحيحة',
        `الإجابة الصحيحة (${normalizedCorrect}) تشير إلى خيار فارغ`
      );
    }
  }

  const trimmedExplanation = fields.explanation.trim();
  if (!trimmedExplanation) {
    issues.add('missing_explanation');
    addFault('explanation_ar', 'الشرح التفصيلي', 'الشرح التفصيلي فارغ');
  } else {
    if (LEAKED_AUTHORING_RE.test(trimmedExplanation)) {
      issues.add('illogical_question');
      addFault('explanation_ar', 'الشرح التفصيلي', 'الشرح يحتوي عبارة تأليف متسربة أو متناقضة');
    }

    if (isValidCorrect) {
      const expMatch = /\b(?:correct answer is|correct option is|الاجابة الصحيحة هي|الاجابة الصحيحة هو|الخيار الصحيح هو|الخيار الصحيح هي)\s*\(?([A-D])\)?/i.exec(trimmedExplanation);
      if (expMatch?.[1]) {
        const rawStated = expMatch[1].toUpperCase();
        const statedOption = ARABIC_LETTER_TO_OPTION[expMatch[1]] ?? rawStated;
        if (
          VALID_OPTIONS.includes(statedOption as OptionKey) &&
          statedOption !== normalizedCorrect
        ) {
          issues.add('wrong_solution');
          addFault(
            'explanation_ar',
            'الشرح التفصيلي',
            `الشرح يذكر (${statedOption}) كإجابة صحيحة بينما المفتاح المعتمد هو (${normalizedCorrect})`
          );
        }
      }
    }
  }

  const trimmedQuickTrick = fields.quickTrick.trim();
  if (!trimmedQuickTrick) {
    issues.add('missing_trick_or_distractors');
    addFault('quick_trick', 'الحيلة السريعة', 'الحيلة السريعة (quick_trick) فارغة');
  }

  const distractors = fields.distractors;
  const hasAnyDistractor = VALID_OPTIONS.some((key) => {
    if (key === normalizedCorrect) return false;
    const val = distractors[key];
    return typeof val === 'string' && val.trim().length > 0;
  });

  if (!hasAnyDistractor) {
    issues.add('missing_trick_or_distractors');
    addFault(
      'distractors',
      'شروح المشتتات',
      'شروح المشتتات (distractor_explanations) غير مكتملة للخيارات الخاطئة'
    );
  }

  return {
    issues: Array.from(issues),
    fieldTargets,
    faultByField,
  };
}

function buildInitialDraft(q: AdminQuestion): QuestionDraft {
  const fields = readQuestionFields(q);
  const rawCorrect = fields.correctOption.trim().toUpperCase();
  const correct_option: OptionKey = VALID_OPTIONS.includes(rawCorrect as OptionKey)
    ? (rawCorrect as OptionKey)
    : 'A';

  return {
    stem_ar: fields.stem,
    option_a: fields.option_a,
    option_b: fields.option_b,
    option_c: fields.option_c,
    option_d: fields.option_d,
    correct_option,
    explanation_ar: fields.explanation,
    quick_trick: fields.quickTrick,
    is_published: Boolean(q.is_published),
  };
}

export interface QuestionIssuesWorkbenchProps {
  exams: Exam[];
  activeExam?: Exam | null;
  initialExamId?: UUID | null;
  focusedQuestionId?: UUID | null;
  focusedExamId?: UUID | null;
  activeFindingId?: UUID | null;
  onResolveFinding?: (findingId: UUID) => Promise<void>;
  onBackToAuditSuite?: () => void;
  onQuestionsChanged?: () => Promise<void> | void;
}

export function QuestionIssuesWorkbench({
  exams,
  activeExam,
  focusedQuestionId,
  focusedExamId,
  activeFindingId,
  onResolveFinding,
  onBackToAuditSuite,
  onQuestionsChanged,
}: QuestionIssuesWorkbenchProps) {
  const queryClient = useQueryClient();
  const safeFocusedExamId =
    focusedExamId && !focusedExamId.startsWith('fallback-')
      ? focusedExamId
      : activeExam?.id && !activeExam.id.startsWith('fallback-')
        ? activeExam.id
        : 'all';
  const [selectedExamId, setSelectedExamId] = useState<string>(safeFocusedExamId);
  const lastFocusedRef = useRef<string | null>(null);
  const lastActiveExamIdRef = useRef<string | null>(
    activeExam?.id && !activeExam.id.startsWith('fallback-') ? activeExam.id : null
  );
  const userSelectedExamRef = useRef(false);
  const [loadedExams, setLoadedExams] = useState<Exam[]>([]);
  const [issueFilter, setIssueFilter] = useState<QuestionIssueType>('all');
  const [includeUnpublished, setIncludeUnpublished] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [visibleCount, setVisibleCount] = useState(50);
  const [editingId, setEditingId] = useState<UUID | null>(null);
  const [drafts, setDrafts] = useState<Record<UUID, QuestionDraft>>({});
  const [savingId, setSavingId] = useState<UUID | null>(null);
  const [unpublishingId, setUnpublishingId] = useState<UUID | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const realExams = useMemo(() => {
    const merged = new Map<string, Exam>();
    for (const ex of [...exams, ...loadedExams]) {
      if (ex?.id && !ex.id.startsWith('fallback-')) {
        merged.set(ex.id, ex);
      }
    }
    return Array.from(merged.values());
  }, [exams, loadedExams]);

  const examIdsKey = useMemo(
    () => (selectedExamId === 'all' ? realExams.map((e) => e.id).join(',') : selectedExamId),
    [realExams, selectedExamId]
  );

  const questionsQuery = useQuery({
    queryKey: ['workbench-questions', examIdsKey],
    staleTime: 30_000,
    queryFn: async () => {
      const sourceExams =
        realExams.length > 0 ? realExams : await examService.getActiveExams();
      if (realExams.length === 0 && sourceExams.length > 0) {
        setLoadedExams(sourceExams);
      }
      const targetIds =
        selectedExamId === 'all' || selectedExamId.startsWith('fallback-')
          ? sourceExams.map((e) => e.id).filter((id) => !id.startsWith('fallback-'))
          : [selectedExamId];
      if (targetIds.length === 0) return [];
      const batches = await Promise.all(targetIds.map((id) => examService.listAdminQuestions(id)));
      return batches.flat();
    },
  });

  const examTitleById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const ex of realExams) {
      map[ex.id] = ex.title_ar;
    }
    return map;
  }, [realExams]);

  useEffect(() => {
    if (
      !userSelectedExamRef.current &&
      focusedExamId &&
      !focusedExamId.startsWith('fallback-')
    ) {
      setSelectedExamId(focusedExamId);
    }
  }, [focusedExamId]);

  useEffect(() => {
    const nextId = activeExam?.id && !activeExam.id.startsWith('fallback-') ? activeExam.id : null;
    if (!nextId || nextId === lastActiveExamIdRef.current) return;
    lastActiveExamIdRef.current = nextId;
    userSelectedExamRef.current = false;
    setSelectedExamId(nextId);
    setVisibleCount(50);
  }, [activeExam?.id]);

  useEffect(() => {
    if (!focusedQuestionId || lastFocusedRef.current === focusedQuestionId) return;
    const match = (questionsQuery.data ?? []).find((item) => item.id === focusedQuestionId);
    if (!match) return;
    lastFocusedRef.current = focusedQuestionId;
    setEditingId(match.id);
    setDrafts((prev) => (prev[match.id] ? prev : { ...prev, [match.id]: buildInitialDraft(match) }));
    window.setTimeout(() => {
      const cardEl = fieldRefs.current[`card:${match.id}`];
      cardEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }, [focusedQuestionId, questionsQuery.data]);

  const stepExamIds = useMemo(() => {
    const set = new Set<string>();
    for (const ex of realExams) {
      if (ex.slug?.toLowerCase() === 'step' || /\bstep\b|ستيب/i.test(ex.title_ar ?? '')) {
        set.add(ex.id);
      }
    }
    return set;
  }, [realExams]);

  const flaggedItems = useMemo(() => {
    const all = questionsQuery.data ?? [];
    const duplicateStemCounts = new Map<string, number>();
    for (const q of all) {
      const norm = normalizeStemForDuplicateCheck(readQuestionFields(q).stem);
      if (norm) {
        duplicateStemCounts.set(norm, (duplicateStemCounts.get(norm) ?? 0) + 1);
      }
    }

    const mapped = all
      .filter((q) => includeUnpublished || q.is_published !== false || q.id === focusedQuestionId)
      .map((q) => {
        const analysis = analyzeQuestionFaults(q, duplicateStemCounts, stepExamIds.has(q.exam_id));
        return {
          question: q,
          issues: analysis.issues,
          fieldTargets: analysis.fieldTargets,
          faultByField: analysis.faultByField,
        };
      })
      .filter((entry) => entry.issues.length > 0 || entry.question.id === focusedQuestionId);

    if (focusedQuestionId) {
      mapped.sort((a, b) =>
        a.question.id === focusedQuestionId ? -1 : b.question.id === focusedQuestionId ? 1 : 0
      );
    }
    return mapped;
  }, [questionsQuery.data, focusedQuestionId, stepExamIds, includeUnpublished]);

  const remainingErrorItems = useMemo(
    () =>
      flaggedItems.filter(
        (entry) => entry.issues.length > 0 && (includeUnpublished || entry.question.is_published !== false)
      ),
    [flaggedItems, includeUnpublished]
  );

  const remainingErrorCount = remainingErrorItems.length;

  const countsByExam = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ex of realExams) {
      map[ex.id] = 0;
    }
    for (const item of remainingErrorItems) {
      map[item.question.exam_id] = (map[item.question.exam_id] ?? 0) + 1;
    }
    return map;
  }, [realExams, remainingErrorItems]);

  const countsByIssue = useMemo(() => {
    const counts: Record<QuestionIssueType, number> = {
      all: remainingErrorItems.length,
      missing_explanation: 0,
      missing_passage: 0,
      wrong_solution: 0,
      illogical_question: 0,
      duplicate_question: 0,
      step_non_english_or_quant: 0,
      missing_trick_or_distractors: 0,
      incomplete_question_or_options: 0,
      invalid_correct_option: 0,
    };
    for (const item of remainingErrorItems) {
      for (const issue of item.issues) {
        counts[issue] += 1;
      }
    }
    return counts;
  }, [remainingErrorItems]);

  const filteredItems = useMemo(() => {
    const qNorm = searchText.trim().toLowerCase();
    return flaggedItems.filter(({ question, issues }) => {
      if (issueFilter !== 'all' && !issues.includes(issueFilter)) {
        return false;
      }
      if (qNorm) {
        const fields = readQuestionFields(question);
        const hay = `${question.id} ${fields.stem} ${fields.explanation} ${fields.quickTrick}`.toLowerCase();
        if (!hay.includes(qNorm)) {
          return false;
        }
      }
      return true;
    });
  }, [flaggedItems, issueFilter, searchText]);

  const visibleItems = useMemo(() => {
    if (focusedQuestionId) {
      const idx = filteredItems.findIndex((item) => item.question.id === focusedQuestionId);
      if (idx >= visibleCount) {
        return [filteredItems[idx], ...filteredItems.slice(0, visibleCount - 1)];
      }
    }
    return filteredItems.slice(0, visibleCount);
  }, [filteredItems, visibleCount, focusedQuestionId]);

  async function refreshAfterMutation() {
    await queryClient.invalidateQueries({ queryKey: ['workbench-questions'] });
    await onQuestionsChanged?.();
  }

  function openEditor(q: AdminQuestion) {
    setEditingId((prev) => (prev === q.id ? null : q.id));
    setDrafts((prev) => (prev[q.id] ? prev : { ...prev, [q.id]: buildInitialDraft(q) }));
    window.setTimeout(() => {
      const cardEl = fieldRefs.current[`card:${q.id}`];
      cardEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 35);
  }

  function jumpToFaultField(q: AdminQuestion, field: FaultFieldKey) {
    setEditingId(q.id);
    setDrafts((prev) => (prev[q.id] ? prev : { ...prev, [q.id]: buildInitialDraft(q) }));
    window.setTimeout(() => {
      const targetKey = field === 'distractors' ? 'explanation_ar' : field;
      const el = fieldRefs.current[`${q.id}:${targetKey}`] ?? fieldRefs.current[`${q.id}:${field}`];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 45);
  }

  function updateDraftField<K extends keyof QuestionDraft>(
    questionId: UUID,
    field: K,
    value: QuestionDraft[K]
  ) {
    setDrafts((prev) => {
      const base = prev[questionId];
      if (!base) return prev;
      return { ...prev, [questionId]: { ...base, [field]: value } };
    });
  }

  function applyQuestionUpdateToCache(updated: AdminQuestion) {
    queryClient.setQueryData<AdminQuestion[]>(['workbench-questions', examIdsKey], (prev) =>
      prev ? prev.map((item) => (item.id === updated.id ? updated : item)) : prev
    );
  }

  async function handleSaveQuestion(q: AdminQuestion) {
    const draft = drafts[q.id] ?? buildInitialDraft(q);
    if (!draft.stem_ar.trim()) {
      setStatusBanner({ type: 'error', text: 'نص السؤال مطلوب قبل الحفظ.' });
      return;
    }

    setSavingId(q.id);
    setStatusBanner(null);
    try {
      const updated = await examService.updateAdminQuestion(q.id, {
        stem_ar: draft.stem_ar.trim(),
        option_a: draft.option_a.trim(),
        option_b: draft.option_b.trim(),
        option_c: draft.option_c.trim(),
        option_d: draft.option_d.trim(),
        correct_option: draft.correct_option,
        explanation_ar: draft.explanation_ar.trim(),
        quick_trick: draft.quick_trick.trim() || null,
        is_published: draft.is_published,
      });

      applyQuestionUpdateToCache(updated);

      if (activeFindingId && q.id === focusedQuestionId && onResolveFinding) {
        await onResolveFinding(activeFindingId);
      }

      setStatusBanner({ type: 'success', text: `تم حفظ تعديلات السؤال #${q.id.slice(0, 8)} بنجاح ✓` });
      setEditingId(null);
      await refreshAfterMutation();
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ تعديلات السؤال.',
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleQuickUnpublish(q: AdminQuestion) {
    setUnpublishingId(q.id);
    setStatusBanner(null);
    try {
      const updated = await examService.updateAdminQuestion(q.id, { is_published: false });
      applyQuestionUpdateToCache(updated);
      setDrafts((prev) =>
        prev[q.id] ? { ...prev, [q.id]: { ...prev[q.id], is_published: false } } : prev
      );
      setStatusBanner({ type: 'success', text: `تم إلغاء نشر السؤال #${q.id.slice(0, 8)} بنجاح.` });
      await refreshAfterMutation();
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر إلغاء نشر السؤال.',
      });
    } finally {
      setUnpublishingId(null);
    }
  }

  const blueprintExam = useMemo(() => {
    if (selectedExamId !== 'all') {
      return realExams.find((ex) => ex.id === selectedExamId) ?? activeExam ?? null;
    }
    return activeExam ?? realExams[0] ?? null;
  }, [selectedExamId, realExams, activeExam]);

  const blueprintQuestions = useMemo(() => {
    if (!blueprintExam || blueprintExam.id.startsWith('fallback-')) return undefined;
    const all = questionsQuery.data;
    if (!all) return undefined;
    if (selectedExamId === blueprintExam.id) return all;
    return all.filter((q) => q.exam_id === blueprintExam.id);
  }, [blueprintExam, questionsQuery.data, selectedExamId]);

  return (
    <div className="space-y-4">
      <BlueprintWeightGapPanel
        activeExam={blueprintExam}
        questions={blueprintQuestions}
        isLoadingQuestions={questionsQuery.isFetching}
      />

      <Card padding="md" className="space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                مُصلِح أخطاء ونواقص الأسئلة (Question Issues Workbench)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              فحص مباشر لجدول الأسئلة مع التصفية حسب نوع النقص والتعديل المباشر أو إلغاء النشر الفوري.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onBackToAuditSuite ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onBackToAuditSuite}
              >
                رجوع للوحة الفحص والتعديل اليدوي
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={questionsQuery.isFetching}
              startIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void questionsQuery.refetch()}
            >
              تحديث القائمة
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {statusBanner ? (
            <div
              role="status"
              className={[
                'flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold sm:text-sm',
                statusBanner.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800',
              ].join(' ')}
            >
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          ) : null}

          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1 text-white">
                  <span>الأسئلة المتبقية على خطأها:</span>
                  <strong className="text-sm tabular-nums">{remainingErrorCount}</strong>
                </span>
                <span>إجمالي المجلوب: {(questionsQuery.data ?? []).length}</span>
                <span>المطابق للفلتر: {filteredItems.length}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeUnpublished}
                    onChange={(e) => setIncludeUnpublished(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                  <span>تضمين الأسئلة غير المنشورة</span>
                </label>
                <span className="text-[11px] font-semibold text-slate-500">
                  {questionsQuery.isFetching
                    ? 'جارٍ الجلب...'
                    : questionsQuery.isError
                      ? `خطأ في الجلب: ${questionsQuery.error instanceof Error ? questionsQuery.error.message : 'فشل الاستعلام'}`
                      : 'محدّث'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  userSelectedExamRef.current = true;
                  setSelectedExamId('all');
                  setVisibleCount(50);
                }}
                className={[
                  'rounded-full px-2.5 py-1 font-bold transition-colors',
                  selectedExamId === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                الكل ({selectedExamId === 'all' ? remainingErrorCount : 'عرض الكل'})
              </button>
              {realExams.map((ex) => {
                const isActivePill = selectedExamId === ex.id;
                const countText =
                  selectedExamId === 'all' || isActivePill ? ` (${countsByExam[ex.id] ?? 0})` : '';
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      userSelectedExamRef.current = true;
                      setSelectedExamId(ex.id);
                      setVisibleCount(50);
                    }}
                    className={[
                      'rounded-full px-2.5 py-1 font-bold transition-colors',
                      isActivePill
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    {ex.title_ar}
                    {countText}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(Object.keys(ISSUE_LABELS) as Exclude<QuestionIssueType, 'all'>[])
                .filter((key) => countsByIssue[key] > 0 || issueFilter === key)
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setIssueFilter((prev) => (prev === key ? 'all' : key));
                      setVisibleCount(50);
                    }}
                    className={[
                      'rounded-full px-2.5 py-0.5 font-semibold transition-colors',
                      issueFilter === key
                        ? 'bg-rose-700 text-white'
                        : 'border border-rose-200 bg-white text-rose-800 hover:bg-rose-50',
                    ].join(' ')}
                  >
                    {ISSUE_LABELS[key]} ({countsByIssue[key]})
                  </button>
                ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">تصفية الاختبار</label>
              <select
                value={selectedExamId}
                onChange={(e) => {
                  userSelectedExamRef.current = true;
                  setSelectedExamId(e.target.value);
                  setVisibleCount(50);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[var(--brand-primary)] focus:outline-none"
              >
                <option value="all">جميع الاختبارات</option>
                {realExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title_ar}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">نوع المشكلة</label>
              <select
                value={issueFilter}
                onChange={(e) => {
                  setIssueFilter(e.target.value as QuestionIssueType);
                  setVisibleCount(50);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[var(--brand-primary)] focus:outline-none"
              >
                <option value="all">الكل ({countsByIssue.all})</option>
                <option value="missing_explanation">
                  شرح مفقود ({countsByIssue.missing_explanation})
                </option>
                <option value="missing_passage">
                  قطعة قراءة مفقودة ({countsByIssue.missing_passage})
                </option>
                <option value="wrong_solution">
                  حل خاطئ أو متعارض ({countsByIssue.wrong_solution})
                </option>
                <option value="illogical_question">
                  سؤال غير منطقي أو متناقض ({countsByIssue.illogical_question})
                </option>
                <option value="duplicate_question">
                  سؤال مكرر ({countsByIssue.duplicate_question})
                </option>
                <option value="step_non_english_or_quant">
                  مخالف لمعايير STEP ({countsByIssue.step_non_english_or_quant})
                </option>
                <option value="missing_trick_or_distractors">
                  حيلة أو مشتتات ناقصة ({countsByIssue.missing_trick_or_distractors})
                </option>
                <option value="incomplete_question_or_options">
                  نص أو خيارات ناقصة ({countsByIssue.incomplete_question_or_options})
                </option>
                <option value="invalid_correct_option">
                  إجابة صحيحة غير صالحة ({countsByIssue.invalid_correct_option})
                </option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">بحث نصي أو بالمعرّف</label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setVisibleCount(30);
                  }}
                  placeholder="ابحث في نص السؤال أو الشرح أو ID..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white ps-9 pe-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {questionsQuery.isLoading ? (
            <p className="py-6 text-center text-xs font-semibold text-slate-500">
              جارٍ فحص الأسئلة في قاعدة البيانات...
            </p>
          ) : questionsQuery.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {questionsQuery.error instanceof Error
                ? questionsQuery.error.message
                : 'تعذّر تحميل الأسئلة.'}
            </div>
          ) : filteredItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 px-4 py-6 text-center text-xs font-bold text-emerald-800">
              لا توجد أسئلة مطابقة لمرشّح المشاكل المحدد.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600">
                  النتائج المعروضة: {visibleItems.length} من أصل {filteredItems.length} سؤال (من إجمالي{' '}
                  {(questionsQuery.data ?? []).length} سؤال في القاعدة)
                </p>
                {filteredItems.length > visibleItems.length ? (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredItems.length)}
                    className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
                  >
                    عرض جميع النتائج ({filteredItems.length})
                  </button>
                ) : null}
              </div>

              {visibleItems.map(({ question: q, issues, fieldTargets, faultByField }) => {
                const isEditing = editingId === q.id;
                const draft = drafts[q.id] ?? buildInitialDraft(q);

                return (
                  <div
                    key={q.id}
                    ref={(el) => {
                      fieldRefs.current[`card:${q.id}`] = el;
                    }}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1.5 text-start">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            dir="ltr"
                            className="select-all rounded bg-slate-200 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800"
                          >
                            {q.id}
                          </span>
                          <Badge variant={q.is_published ? 'success' : 'warning'} size="sm">
                            {q.is_published ? 'منشور' : 'مسودة'}
                          </Badge>
                          {examTitleById[q.exam_id] ? (
                            <Badge variant="neutral" size="sm">
                              {examTitleById[q.exam_id]}
                            </Badge>
                          ) : null}
                          {issues.map((issue) => (
                            <Badge key={issue} variant="warning" size="sm">
                              {ISSUE_LABELS[issue]}
                            </Badge>
                          ))}
                        </div>
                        <p className="line-clamp-2 text-xs font-bold text-slate-900 sm:text-sm">
                          {q.stem_ar || '— (نص السؤال فارغ) —'}
                        </p>

                        {fieldTargets.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="text-[11px] font-extrabold text-rose-800">
                              موضع الخلل:
                            </span>
                            {fieldTargets.map((target) => (
                              <button
                                key={target.field}
                                type="button"
                                onClick={() => jumpToFaultField(q, target.field)}
                                title={target.reason}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-800 transition-colors hover:bg-rose-100"
                              >
                                <span>{target.label}:</span>
                                <span className="font-medium text-rose-700">{target.reason}</span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {q.is_published ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            isLoading={unpublishingId === q.id}
                            startIcon={<EyeOff className="h-3.5 w-3.5" />}
                            onClick={() => void handleQuickUnpublish(q)}
                          >
                            إلغاء النشر
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant={isEditing ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => openEditor(q)}
                        >
                          {isEditing ? 'إغلاق المحرر' : 'تعديل مباشر'}
                        </Button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3 border-t border-slate-200 pt-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-slate-700">
                              نص السؤال (stem_ar)
                            </label>
                            {faultByField.stem_ar ? (
                              <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                                خلل: {faultByField.stem_ar.reason}
                              </span>
                            ) : null}
                          </div>
                          <textarea
                            ref={(el) => {
                              fieldRefs.current[`${q.id}:stem_ar`] = el;
                            }}
                            rows={2}
                            value={draft.stem_ar}
                            onChange={(e) => updateDraftField(q.id, 'stem_ar', e.target.value)}
                            className={[
                              'w-full rounded-xl border px-3 py-2 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none',
                              faultByField.stem_ar
                                ? 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200'
                                : 'border-slate-300 bg-white',
                            ].join(' ')}
                          />
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          {OPTION_FIELDS.map(({ field, label }) => {
                            const fault = faultByField[field];
                            return (
                              <div key={field} className="space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <label className="block text-xs font-bold text-slate-700">
                                    {label}
                                  </label>
                                  {fault ? (
                                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                                      خلل: {fault.reason}
                                    </span>
                                  ) : null}
                                </div>
                                <input
                                  ref={(el) => {
                                    fieldRefs.current[`${q.id}:${field}`] = el;
                                  }}
                                  type="text"
                                  value={draft[field]}
                                  onChange={(e) => updateDraftField(q.id, field, e.target.value)}
                                  className={[
                                    'min-h-[38px] w-full rounded-xl border px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none',
                                    fault
                                      ? 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200'
                                      : 'border-slate-300 bg-white',
                                  ].join(' ')}
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <label className="block text-xs font-bold text-slate-700">
                                الإجابة الصحيحة (correct_option)
                              </label>
                              {faultByField.correct_option ? (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                                  خلل: {faultByField.correct_option.reason}
                                </span>
                              ) : null}
                            </div>
                            <select
                              ref={(el) => {
                                fieldRefs.current[`${q.id}:correct_option`] = el;
                              }}
                              value={draft.correct_option}
                              onChange={(e) =>
                                updateDraftField(
                                  q.id,
                                  'correct_option',
                                  e.target.value as OptionKey
                                )
                              }
                              className={[
                                'min-h-[38px] w-full rounded-xl border px-3 text-xs font-bold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none',
                                faultByField.correct_option
                                  ? 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200'
                                  : 'border-slate-300 bg-white',
                              ].join(' ')}
                            >
                              {VALID_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-end pb-1">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                              <input
                                type="checkbox"
                                checked={draft.is_published}
                                onChange={(e) =>
                                  updateDraftField(q.id, 'is_published', e.target.checked)
                                }
                                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>منشور للطلاب (is_published)</span>
                            </label>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-slate-700">
                              الشرح التفصيلي (explanation_ar)
                            </label>
                            {faultByField.explanation_ar ? (
                              <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                                خلل: {faultByField.explanation_ar.reason}
                              </span>
                            ) : null}
                          </div>
                          <textarea
                            ref={(el) => {
                              fieldRefs.current[`${q.id}:explanation_ar`] = el;
                            }}
                            rows={3}
                            value={draft.explanation_ar}
                            onChange={(e) =>
                              updateDraftField(q.id, 'explanation_ar', e.target.value)
                            }
                            className={[
                              'w-full rounded-xl border px-3 py-2 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none',
                              faultByField.explanation_ar
                                ? 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200'
                                : 'border-slate-300 bg-white',
                            ].join(' ')}
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-slate-700">
                              الحيلة السريعة (quick_trick / quick_trick_ar)
                            </label>
                            {faultByField.quick_trick ? (
                              <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                                خلل: {faultByField.quick_trick.reason}
                              </span>
                            ) : null}
                          </div>
                          <input
                            ref={(el) => {
                              fieldRefs.current[`${q.id}:quick_trick`] = el;
                            }}
                            type="text"
                            value={draft.quick_trick}
                            onChange={(e) => updateDraftField(q.id, 'quick_trick', e.target.value)}
                            className={[
                              'min-h-[38px] w-full rounded-xl border px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none',
                              faultByField.quick_trick
                                ? 'border-rose-400 bg-rose-50/40 ring-1 ring-rose-200'
                                : 'border-slate-300 bg-white',
                            ].join(' ')}
                          />
                        </div>

                        {faultByField.distractors ? (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                            ملاحظة المشتتات: {faultByField.distractors.reason}
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            isLoading={savingId === q.id}
                            startIcon={<Save className="h-3.5 w-3.5" />}
                            onClick={() => void handleSaveQuestion(q)}
                          >
                            حفظ التعديلات
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {filteredItems.length > visibleItems.length ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((c) => c + 50)}
                  >
                    عرض 50 إضافية ({filteredItems.length - visibleItems.length} متبقٍ)
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setVisibleCount(filteredItems.length)}
                  >
                    عرض الكل ({filteredItems.length})
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
