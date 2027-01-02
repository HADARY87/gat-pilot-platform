import { sanitizeQuestionSvg } from '../../utils/sanitizeSvg';
import { resolveStepFoundationSample } from '../../lib/stepFoundationSamples';
import { resolveStepCapsule } from '../../lib/stepCapsules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { stripAnswerHintSuffix } from '../../lib/answerHint';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clapperboard,
  Eye,
  EyeOff,
  Layers,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { aiMediaService, practiceService } from '../../services';
import { PracticeRpcError, translateDbErrorToArabic } from '../../lib/dbErrors';
import { sanitizeSvgHtml } from '../../lib/htmlSanitizer';
import { buildMediaUrl } from '../../lib/media';
import { deduplicateQuestionsByStem } from '../../lib/questionWeighting';
import { isEnglishContent } from '../../lib/textDirection';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import { InlineDiagramSvg } from '../../components/quiz/InlineDiagramSvg';
import {
  extractAudioTranscript,
  extractQuestionAudioUrl,
  extractQuestionPassage,
  isListeningSkill,
  ReadingPassageCard,
  SmartListeningPlayer,
} from '../../components/quiz/QuestionStimulusPanel';
import { LiteSkillVideoPlayer } from '../../components/media/LiteSkillVideoPlayer';
import { StudentFlexCard } from '../../components/media/StudentFlexCard';
import { MathText, isNumericOrMathOption } from '../../components/math/MathText';
import { withTimeout } from '../../lib/asyncTimeout';
import {
  clearViewState,
  readNavScroll,
  readViewState,
  saveNavScroll,
  saveViewState,
  scheduleScrollRestore,
} from '../../lib/backNavigation';
import { LabShortcutLink } from '../labs/LabShortcutLink';
import { Badge, Button, Card, CardContent, CardHeader, OptionCard } from '../../components/ui';
import { resolveSkillWorkedExample } from './skillWorkedExamples';
import type {
  OptionKey,
  PublicQuestion,
  QuizSession,
  Skill,
  SubmitAnswerResult,
} from '../../types/domain';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const GAT_OPTION_LABELS: Record<OptionKey, string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

export interface FoundationLesson {
  title_ar?: string | null;
  core_rule_ar?: string | null;
  concept_ar?: string | null;
  summary_ar?: string | null;
  equation_ar?: string | null;
  shortcut_ar?: string | null;
  quick_trick_ar?: string | null;
  problem_ar?: string | null;
  worked_example_ar?: string | null;
  example_ar?: string | null;
  final_answer_ar?: string | null;
  common_trap_ar?: string | null;
  trap_ar?: string | null;
  steps?: string[] | null;
  diagram_rel_path?: string | null;
}

export type SmartBridgeSkill = Skill & {
  axis_order?: number | null;
  axis_ar?: string | null;
  foundation_lesson?: FoundationLesson | string | null;
  diagram_rel_path?: string | null;
};

interface AxisGroup {
  axisOrder: number;
  axisTitleAr: string;
  skills: SmartBridgeSkill[];
}

function isExponentsSkill(skill: SmartBridgeSkill): boolean {
  const hay = `${skill.slug ?? ''} ${skill.title_ar ?? ''}`.toLowerCase();
  return (
    hay.includes('الأسس') ||
    hay.includes('الاسس') ||
    hay.includes('أسس') ||
    hay.includes('القوى') ||
    hay.includes('power') ||
    hay.includes('exponent')
  );
}

function getExponentsFallbackLesson(): FoundationLesson {
  return {
    title_ar: 'قوانين الأسس: الفرق الحاسم بين الضرب والجمع',
    core_rule_ar:
      'عند ضرب قوى لها نفس الأساس نجمع الأسس: $٣^٢ \\times ٣^٣ = ٣^{٢+٣} = ٣^٥$.\nأما عند جمع الحدود الأسية فلا نجمع الأسس أبداً؛ بل نحسب كل حدّ أو نُخرج العامل المشترك: $٣^٢ + ٣^٣ = ٩ + ٢٧ = ٣٦$.',
    shortcut_ar:
      'في الجمع: أخرج أصغر أس كعامل مشترك مباشرةً، مثل $٣^٢ + ٣^٣ = ٣^٢(١ + ٣) = ٩ \\times ٤ = ٣٦$.',
    worked_example_ar:
      'قارن بين الناتجين:\n• الضرب (نفس الأساس): $٣^٢ \\times ٣^٣ = ٣^{٢+٣} = ٣^٥ = ٢٤٣$\n• الجمع (لا نجمع الأسس): $٣^٢ + ٣^٣ = ٩ + ٢٧ = ٣٦$ (أو بالعامل المشترك: $٣^٢(١ + ٣) = ٩ \\times ٤ = ٣٦$).',
    common_trap_ar:
      'فخ شائع: كتابة $٣^٢ + ٣^٣ = ٣^٥$ — تذكّر أن جمع الأسس يصح في الضرب فقط، وليس في الجمع أو الطرح.',
  };
}

function normalizeTokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1)
  );
}

function stemSimilarity(a: string, b: string): number {
  const setA = normalizeTokenSet(a);
  const setB = normalizeTokenSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const tok of setA) {
    if (setB.has(tok)) overlap += 1;
  }
  const union = setA.size + setB.size - overlap;
  return union > 0 ? overlap / union : 0;
}

function getOptionSetSignature(q: PublicQuestion): string {
  return [q.option_a, q.option_b, q.option_c, q.option_d]
    .map((o) => o.trim().toLowerCase().replace(/\s+/g, ' '))
    .sort()
    .join('||');
}

function selectVariedCapsuleQuestions(pool: PublicQuestion[], count: number): PublicQuestion[] {
  if (pool.length <= 1) return pool.slice(0, count);

  const selected: PublicQuestion[] = [pool[0]];
  const remaining = pool.slice(1);

  while (selected.length < count && remaining.length > 0) {
    const prev = selected[selected.length - 1];
    const prevOptSig = getOptionSetSignature(prev);
    const prevCorrect = (prev as PublicQuestion & { correct_option?: string }).correct_option;
    const allSelectedCorrect = new Set(
      selected
        .map((q) => (q as PublicQuestion & { correct_option?: string }).correct_option)
        .filter(Boolean)
    );

    let bestIdx = 0;
    let bestPenalty = Number.POSITIVE_INFINITY;

    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      let penalty = 0;

      // Avoid near-identical stems anywhere in the 3-question capsule
      for (const picked of selected) {
        const sim = stemSimilarity(picked.stem_ar, candidate.stem_ar);
        if (sim >= 0.65) penalty += 100;
        else if (sim >= 0.45) penalty += 40;
        else penalty += sim * 15;
      }

      // Avoid back-to-back identical option outputs / answer sets
      if (getOptionSetSignature(candidate) === prevOptSig) {
        penalty += 80;
      }

      // Avoid identical correct_option letters when metadata is available
      const candCorrect = (candidate as PublicQuestion & { correct_option?: string }).correct_option;
      if (candCorrect) {
        if (prevCorrect && candCorrect === prevCorrect) penalty += 35;
        if (selected.length === count - 1 && allSelectedCorrect.size === 1 && allSelectedCorrect.has(candCorrect)) {
          penalty += 60;
        }
      }

      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0]);
  }

  return selected;
}

function buildConciseGoldenRule(
  skill: SmartBridgeSkill,
  foundationLesson: FoundationLesson | null,
  examSlug: string
): string {
  const fromLesson =
    foundationLesson?.core_rule_ar?.trim() ||
    foundationLesson?.concept_ar?.trim() ||
    foundationLesson?.summary_ar?.trim() ||
    foundationLesson?.shortcut_ar?.trim() ||
    foundationLesson?.quick_trick_ar?.trim();
  if (fromLesson) {
    return fromLesson;
  }

  const hay = `${skill.slug ?? ''} ${skill.title_ar ?? ''}`.toLowerCase();
  if (examSlug.toLowerCase() === 'step') {
    if (hay.includes('listen') || hay.includes('استماع') || hay.includes('مسموع')) {
      return `ركّز على الفكرة العامة ونبرة المتحدث والأرقام والمواعيد أثناء الاستماع.\nاقرأ السؤال أولاً لتعرف المعلومة المطلوبة قبل بدء المقطع.\nاستبعد الخيارات التي تكرر كلمات سطحية دون معنى السياق في مهارة «${stripAnswerHintSuffix(skill.title_ar)}».`;
    }
    if (hay.includes('read') || hay.includes('مقروء') || hay.includes('قراءة') || hay.includes('pronoun')) {
      return `ابدأ بقراءة السؤال ثم امسح القطعة سريعاً (Skimming & Scanning) للوصول للسطر المستهدف.\nاعتمد على الدليل النصي المباشر ولا تفترض معلومات خارج القطعة.\nفي مهارة «${stripAnswerHintSuffix(skill.title_ar)}»، راجع الجملة السابقة واللاحقة للتحقق من المعنى الدقيق.`;
    }
    if (hay.includes('punct') || hay.includes('order') || hay.includes('error') || hay.includes('كتاب')) {
      return `افحص بنية الجملة: الفاعل، الفعل، علامات الترقيم، والحروف الكبيرة (Capitalization).\nتحقق من ترابط الأفكار والروابط الانتقالية بين الجمل.\nفي مهارة «${stripAnswerHintSuffix(skill.title_ar)}»، استبعد الخيار الذي يكسر التوازي النحوي أو المعنى.`;
    }
    return `حدّد زمن الجملة وكلمتها المفتاحية وتوافق الفاعل مع الفعل قبل النظر للخيارات.\nطبّق القاعدة النحوية لـ «${stripAnswerHintSuffix(skill.title_ar)}» واستبعد الخيارات غير المتوافقة زمنياً أو تركيبياً.\nاقرأ الجملة كاملة بعد اختيار الإجابة للتأكد من سلاستها النحوية.`;
  }

  return `اقرأ المعطيات بدقة وحدّد المطلوب مباشرة قبل البدء بالحساب أو الاستبعاد.\nطبّق القاعدة الأساسية لمهارة «${stripAnswerHintSuffix(skill.title_ar)}» واستبعد الخيارات البعيدة منطقياً.\nتحقّق من الإجابة السريعة قبل الانتقال للسؤال التالي لتجنب فخاخ التسرّع.`;
}

function getOptionText(q: PublicQuestion, key: OptionKey): string {
  switch (key) {
    case 'A':
      return q.option_a;
    case 'B':
      return q.option_b;
    case 'C':
      return q.option_c;
    case 'D':
      return q.option_d;
  }
}

function normalizeFoundationLesson(
  raw: FoundationLesson | string | null | undefined
): FoundationLesson | null {
  if (!raw) return null;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === 'object') {
        obj = parsed as Record<string, unknown>;
      } else {
        return { core_rule_ar: trimmed };
      }
    } catch {
      return { core_rule_ar: trimmed };
    }
  } else if (typeof raw === 'object') {
    obj = raw as unknown as Record<string, unknown>;
  }
  if (!obj) return null;

  const pick = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const val = obj?.[k];
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim();
      }
    }
    return undefined;
  };

  const base = raw && typeof raw === 'object' ? (raw as FoundationLesson) : {};
  return {
    ...base,
    core_rule_ar: pick('core_rule_ar', 'core_rule', 'rule_ar', 'rule', 'concept_ar', 'concept', 'summary_ar', 'summary'),
    worked_example_ar: pick('worked_example_ar', 'worked_example', 'example_ar', 'example'),
    common_trap_ar: pick('common_trap_ar', 'common_trap', 'trap_ar', 'trap'),
    shortcut_ar: pick('shortcut_ar', 'shortcut', 'quick_trick_ar', 'quick_trick', 'tip_ar', 'tip'),
  };
}

function normalizeGroupLabel(raw?: string | null): string {
  return stripAnswerHintSuffix(raw ?? '')
    .replace(/^(?:القسم|قسم|محور|المحور)\s+/u, '')
    .replace(/^ال(?=[أ-ي])/u, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function groupSkillsByAxis(skills: SmartBridgeSkill[]): AxisGroup[] {
  const map = new Map<string, AxisGroup>();

  for (const sk of skills) {
    const order = typeof sk.axis_order === 'number' && Number.isFinite(sk.axis_order)
      ? sk.axis_order
      : 999;
    const title = sk.axis_ar?.trim() || 'محور المهارات الأساسية';
    const normAxis = normalizeGroupLabel(sk.axis_ar);
    const normSkill = normalizeGroupLabel(sk.title_ar);
    // Exclude redundant skill entries whose normalized title mirrors the parent axis/section label or equals "كمي" / "القسم الكمي"
    if (normSkill === 'كمي' || (normAxis && normSkill && normAxis === normSkill)) {
      continue;
    }
    const key = `${order}::${title}`;

    const existing = map.get(key);
    if (existing) {
      existing.skills.push(sk);
    } else {
      map.set(key, {
        axisOrder: order,
        axisTitleAr: title,
        skills: [sk],
      });
    }
  }

  return Array.from(map.values())
    .filter((group) => normalizeGroupLabel(group.axisTitleAr) !== 'كمي')
    .map((group) => ({
      ...group,
      skills: [...group.skills].sort(
        (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
      ),
    }))
    .sort((a, b) => {
      if (a.axisOrder !== b.axisOrder) return a.axisOrder - b.axisOrder;
      return a.axisTitleAr.localeCompare(b.axisTitleAr, 'ar');
    });
}

function sanitizeSvgMarkup(rawSvg: string): string {
  return sanitizeSvgHtml(rawSvg);
}

function R2SvgDiagramCard({
  diagramRelPath,
  skillTitleAr,
}: {
  diagramRelPath: string;
  skillTitleAr: string;
}) {
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [isLoadingSvg, setIsLoadingSvg] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [showHintLayer, setShowHintLayer] = useState(false);

  const diagramUrl = useMemo(() => {
    try {
      return buildMediaUrl(diagramRelPath);
    } catch {
      return null;
    }
  }, [diagramRelPath]);

  const isSvgAsset = useMemo(
    () => /\.svg(\?.*)?$/i.test(diagramRelPath.trim()),
    [diagramRelPath]
  );

  useEffect(() => {
    if (!diagramUrl || !isSvgAsset) {
      setSvgMarkup(null);
      setFetchFailed(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingSvg(true);
    setFetchFailed(false);

    fetch(diagramUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('SVG fetch failed');
        return res.text();
      })
      .then((text) => {
        if (!text.includes('<svg')) {
          throw new Error('Invalid SVG');
        }
        setSvgMarkup(sanitizeSvgMarkup(text));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFetchFailed(true);
          setSvgMarkup(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingSvg(false);
        }
      });

    return () => controller.abort();
  }, [diagramUrl, isSvgAsset]);

  if (!diagramUrl) return null;

  const hasHintLayerInSvg = Boolean(svgMarkup && svgMarkup.includes('hint-layer'));

  return (
    <div className="space-y-2.5 rounded-2xl border border-[#E2E8F0] bg-[#FAF8F5] p-3.5 text-start">
      <style>{`
        .r2-svg-stage svg {
          width: 100%;
          height: auto;
          max-height: 280px;
          display: block;
          margin: 0 auto;
        }
        .r2-svg-stage[data-hint-visible="false"] #hint-layer {
          opacity: 0;
          pointer-events: none;
          transition: opacity 200ms ease;
        }
        .r2-svg-stage[data-hint-visible="true"] #hint-layer {
          opacity: 1;
          transition: opacity 200ms ease;
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-xs font-bold text-[#090D16]">
          <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
          <span className="truncate">الشكل التوضيحي التفاعلي</span>
        </span>

        {isSvgAsset && !fetchFailed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            startIcon={
              showHintLayer ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )
            }
            onClick={() => setShowHintLayer((prev) => !prev)}
          >
            {showHintLayer ? 'إخفاء طبقة التلميح' : 'إظهار طبقة التلميح'}
          </Button>
        ) : null}
      </div>

      {isLoadingSvg ? (
        <div className="flex items-center justify-center py-8 text-xs font-medium text-slate-500">
          <Loader2 className="me-2 h-4 w-4 animate-spin text-[var(--brand-primary)]" />
          <span>جارٍ تحميل الرسم التوضيحي...</span>
        </div>
      ) : svgMarkup && !fetchFailed ? (
        <div
          className="r2-svg-stage w-full min-w-0 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-3"
          data-hint-visible={showHintLayer ? 'true' : 'false'}
          aria-label={`رسم توضيحي لمهارة ${skillTitleAr}`}
          dangerouslySetInnerHTML={{ __html: sanitizeQuestionSvg(svgMarkup) ?? "" }}
        />
      ) : (
        <ResilientMediaImage
          src={diagramUrl}
          alt={`رسم توضيحي لمهارة ${skillTitleAr}`}
          className="mx-auto max-h-64 rounded-xl border border-[#E2E8F0] bg-white object-contain"
        />
      )}

      {svgMarkup && !fetchFailed && hasHintLayerInSvg ? (
        <p className="text-[11px] text-slate-500">
          {showHintLayer
            ? 'طبقة التلميح (#hint-layer) ظاهرة الآن لمساعدتك على ربط المعطيات.'
            : 'يمكنك إظهار طبقة التلميح (#hint-layer) عند الحاجة لكشف خطوة مساعدة.'}
        </p>
      ) : null}
    </div>
  );
}

export interface SkillCapsuleJourneyProps {
  examId: string;
  examSlug: string;
  examTitleAr: string;
  skill: SmartBridgeSkill;
  /** Optional full list of active exam skills so the Smart Bridge can group by `axis_order` & `axis_ar` */
  allSkills?: SmartBridgeSkill[];
  /** Optional real count of published questions linked to this `skill_id` */
  skillQuestionCount?: number | null;
  /** Optional handler to switch active skill directly from the axis-grouped navigator */
  onSelectSkill?: (skill: Skill) => void;
  /** Initial stage when opening the capsule (defaults to 'foundation' standalone worked example) */
  initialStage?: 'foundation' | 'questions';
  /** Incrementing request counter to re-trigger stage focus when re-selecting the same skill */
  stageRequestKey?: number;
  currentReadinessPct: number;
  studentName?: string | null;
  watermarkText?: string | null;
  backLabel?: string;
  onStageChange?: (
    stage: 'foundation' | 'questions' | 'done',
    options?: { pushHistory?: boolean }
  ) => void;
  onExit: () => void;
}

interface SavedCapsuleState {
  questions: PublicQuestion[];
  session: QuizSession | null;
  currentIdx: number;
  selectedOption: OptionKey | null;
  feedback: SubmitAnswerResult | null;
  quickTrick: string | null;
  correctCount: number;
  missedCount: number;
  totalTimeSec: number;
  scrollY: number;
}

export function SkillCapsuleJourney({
  examId,
  examSlug,
  examTitleAr,
  skill,
  allSkills,
  skillQuestionCount = null,
  onSelectSkill,
  initialStage = 'foundation',
  stageRequestKey = 0,
  currentReadinessPct,
  studentName = null,
  watermarkText = null,
  backLabel = 'العودة إلى مساري',
  onStageChange,
  onExit,
}: SkillCapsuleJourneyProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isGatExam = examSlug.toLowerCase() === 'gat';

  const isStepExam = examSlug.toLowerCase() === 'step';

  const foundationLesson = useMemo(() => {
    const parsed = normalizeFoundationLesson(skill.foundation_lesson);
    if (isStepExam) {
      const fallback =
        resolveStepCapsule(skill.slug, skill.title_ar) ??
        resolveStepFoundationSample(skill.slug, skill.title_ar);
      if (!parsed) return fallback;
      const hasCore = Boolean(
        parsed.core_rule_ar?.trim() || parsed.concept_ar?.trim() || parsed.summary_ar?.trim()
      );
      return {
        ...fallback,
        ...parsed,
        core_rule_ar: hasCore ? parsed.core_rule_ar : fallback.core_rule_ar,
        worked_example_ar:
          parsed.worked_example_ar?.trim() || parsed.example_ar?.trim() || fallback.worked_example_ar,
        common_trap_ar:
          parsed.common_trap_ar?.trim() || parsed.trap_ar?.trim() || fallback.common_trap_ar,
        shortcut_ar:
          parsed.shortcut_ar?.trim() || parsed.quick_trick_ar?.trim() || fallback.shortcut_ar,
      };
    }
    if (!isExponentsSkill(skill)) {
      return parsed;
    }
    const fallback = getExponentsFallbackLesson();
    if (!parsed) {
      return fallback;
    }
    const hasCore = Boolean(
      parsed.core_rule_ar?.trim() || parsed.concept_ar?.trim() || parsed.summary_ar?.trim()
    );
    return {
      ...fallback,
      ...parsed,
      core_rule_ar: hasCore ? parsed.core_rule_ar : fallback.core_rule_ar,
      worked_example_ar:
        parsed.worked_example_ar?.trim() || parsed.example_ar?.trim() || fallback.worked_example_ar,
      common_trap_ar:
        parsed.common_trap_ar?.trim() || parsed.trap_ar?.trim() || fallback.common_trap_ar,
      shortcut_ar:
        parsed.shortcut_ar?.trim() || parsed.quick_trick_ar?.trim() || fallback.shortcut_ar,
    };
  }, [skill]);

  const workedExample = useMemo(
    () => resolveSkillWorkedExample(skill, examSlug),
    [skill, examSlug]
  );

  const diagramRelPath = useMemo(() => {
    const raw = skill.diagram_rel_path?.trim() || foundationLesson?.diagram_rel_path?.trim() || '';
    return raw || null;
  }, [skill.diagram_rel_path, foundationLesson?.diagram_rel_path]);

  const hasVideo = Boolean(skill.video_url?.trim());
  // Every skill always has a standalone worked example view (merged with foundation_lesson when present)
  const hasFoundationContent = true;

  const [isAxisNavOpen, setIsAxisNavOpen] = useState(false);
  const [showAllSectionSkills, setShowAllSectionSkills] = useState(false);

  // Strictly scope navigator skills to the same section (never mix Quant & Verbal)
  const sectionSkills = useMemo(() => {
    const source = allSkills && allSkills.length > 0 ? allSkills : [skill];
    const sameSection = source.filter((s) => s.section_id === skill.section_id);
    return sameSection.length > 0 ? sameSection : [skill];
  }, [allSkills, skill]);

  const axisScopedSkills = useMemo(() => {
    if (showAllSectionSkills || !skill.axis_ar) {
      return sectionSkills;
    }
    const sameAxis = sectionSkills.filter((s) => s.axis_ar === skill.axis_ar);
    return sameAxis.length > 0 ? sameAxis : sectionSkills;
  }, [sectionSkills, skill.axis_ar, showAllSectionSkills]);

  const axisGroups = useMemo(
    () => groupSkillsByAxis(axisScopedSkills),
    [axisScopedSkills]
  );

  const hasMoreSectionSkills = sectionSkills.length > axisScopedSkills.length || showAllSectionSkills;

  const capsuleStateKey = `capsule_state:${examSlug.toLowerCase()}:${skill.id}`;
  const foundationScrollKey = `capsule_scroll:${examSlug.toLowerCase()}:${skill.id}:foundation`;

  const getSavedCapsule = (key: string): SavedCapsuleState | null => {
    const saved = readViewState<SavedCapsuleState>(key);
    return saved && Array.isArray(saved.questions) && saved.questions.length > 0 ? saved : null;
  };

  const workedExampleFocusRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState<'foundation' | 'questions' | 'done'>(initialStage);
  const [questions, setQuestions] = useState<PublicQuestion[]>(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.questions ?? []) : []
  );
  const [session, setSession] = useState<QuizSession | null>(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.session ?? null) : null
  );
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [currentIdx, setCurrentIdx] = useState(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.currentIdx ?? 0) : 0
  );
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.selectedOption ?? null) : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SubmitAnswerResult | null>(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.feedback ?? null) : null
  );
  const [quickTrick, setQuickTrick] = useState<string | null>(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.quickTrick ?? null) : null
  );
  const [showReplayVideo, setShowReplayVideo] = useState(false);

  const [correctCount, setCorrectCount] = useState(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.correctCount ?? 0) : 0
  );
  const [missedCount, setMissedCount] = useState(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.missedCount ?? 0) : 0
  );
  const [totalTimeSec, setTotalTimeSec] = useState(() =>
    initialStage === 'questions' ? (getSavedCapsule(capsuleStateKey)?.totalTimeSec ?? 0) : 0
  );
  const [questionStartMs, setQuestionStartMs] = useState<number>(() => Date.now());
  const [isFlexCardOpen, setIsFlexCardOpen] = useState(false);
  const prevSkillIdRef = useRef<string>(skill.id);
  const prevStageRef = useRef<'foundation' | 'questions'>(initialStage);

  function persistCapsuleState(customScrollY?: number) {
    if (questions.length === 0) return;
    const scrollY =
      typeof customScrollY === 'number'
        ? customScrollY
        : typeof window !== 'undefined'
          ? window.scrollY
          : 0;
    saveViewState<SavedCapsuleState>(capsuleStateKey, {
      questions,
      session,
      currentIdx,
      selectedOption,
      feedback,
      quickTrick,
      correctCount,
      missedCount,
      totalTimeSec,
      scrollY,
    });
  }

  // Sync stage cleanly with URL-driven initialStage and restore preserved state when returning from Lab / Back
  useEffect(() => {
    const skillChanged = prevSkillIdRef.current !== skill.id;
    const stageChanged = prevStageRef.current !== initialStage;
    prevSkillIdRef.current = skill.id;
    prevStageRef.current = initialStage;

    setStage(initialStage);
    setIsAxisNavOpen(false);
    setShowAllSectionSkills(false);
    setShowReplayVideo(false);

    if (initialStage === 'questions') {
      const saved = getSavedCapsule(capsuleStateKey);
      if (saved) {
        setLoadError(null);
        setIsLoadingQuestions(false);
        setQuestions(saved.questions);
        setSession(saved.session ?? null);
        setCurrentIdx(Math.max(0, Math.min(saved.questions.length - 1, saved.currentIdx ?? 0)));
        setSelectedOption(saved.selectedOption ?? null);
        setFeedback(saved.feedback ?? null);
        setQuickTrick(saved.quickTrick ?? null);
        setCorrectCount(saved.correctCount ?? 0);
        setMissedCount(saved.missedCount ?? 0);
        setTotalTimeSec(saved.totalTimeSec ?? 0);
        setQuestionStartMs(Date.now());
        scheduleScrollRestore(saved.scrollY ?? null);
        return;
      }
      if (skillChanged || stageChanged) {
        setLoadError(null);
        setIsLoadingQuestions(false);
        setQuestions([]);
        setSession(null);
        setCurrentIdx(0);
        setSelectedOption(null);
        setFeedback(null);
        setQuickTrick(null);
        setCorrectCount(0);
        setMissedCount(0);
        setTotalTimeSec(0);
        setQuestionStartMs(Date.now());
      }
      return;
    }

    if (initialStage === 'foundation') {
      setIsLoadingQuestions(false);
      const savedScroll = readNavScroll(foundationScrollKey);
      if (savedScroll !== null && savedScroll > 0) {
        scheduleScrollRestore(savedScroll);
      }
      // Only reset question state when switching to a DIFFERENT skill; preserve saved questions for quick return!
      if (skillChanged) {
        setLoadError(null);
        setQuestions([]);
        setSession(null);
        setCurrentIdx(0);
        setSelectedOption(null);
        setFeedback(null);
        setQuickTrick(null);
        setCorrectCount(0);
        setMissedCount(0);
        setTotalTimeSec(0);
        setQuestionStartMs(Date.now());
      }
    }
  }, [skill.id, initialStage, stageRequestKey, capsuleStateKey, foundationScrollKey]);

  // Continuously persist active capsule question state so browser Back from a Lab restores everything
  useEffect(() => {
    if (stage !== 'questions' || questions.length === 0) return;
    persistCapsuleState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, questions, session, currentIdx, selectedOption, feedback, quickTrick, correctCount, missedCount, totalTimeSec]);

  useEffect(() => {
    if (stage !== 'foundation') return;
    const savedScroll = readNavScroll(foundationScrollKey);
    if (savedScroll !== null && savedScroll > 0) return;
    window.requestAnimationFrame(() => {
      workedExampleFocusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      workedExampleFocusRef.current?.focus({ preventScroll: true });
    });
  }, [stage, skill.id, stageRequestKey, foundationScrollKey]);

// Preload 3 skill-focused questions when entering questions stage (always resolves within timeout)
  useEffect(() => {
    if (stage !== 'questions') {
      setIsLoadingQuestions(false);
      return;
    }
    if (questions.length > 0 || loadError) {
      setIsLoadingQuestions(false);
      return;
    }
    // Synchronously check persisted state before issuing any network fetch (prevents mount/back race hang)
    const saved = getSavedCapsule(capsuleStateKey);
    if (saved) {
      setQuestions(saved.questions);
      setSession(saved.session ?? null);
      setCurrentIdx(Math.max(0, Math.min(saved.questions.length - 1, saved.currentIdx ?? 0)));
      setSelectedOption(saved.selectedOption ?? null);
      setFeedback(saved.feedback ?? null);
      setQuickTrick(saved.quickTrick ?? null);
      setCorrectCount(saved.correctCount ?? 0);
      setMissedCount(saved.missedCount ?? 0);
      setTotalTimeSec(saved.totalTimeSec ?? 0);
      setIsLoadingQuestions(false);
      scheduleScrollRestore(saved.scrollY ?? null);
      return;
    }
    let cancelled = false;

    async function loadSkillQuestions() {
      setIsLoadingQuestions(true);
      setLoadError(null);
      try {
        const rawFetched = await withTimeout(
          practiceService.getQuizQuestions({
            examSlug,
            mode: 'daily_plan',
            skillIds: [skill.id],
            limit: 12,
          }),
          12_000,
          'انتهت مهلة تحميل أسئلة هذه المهارة؛ اضغط إعادة المحاولة.'
        );
        const uniquePool = deduplicateQuestionsByStem(rawFetched, 12);
        const fetched = selectVariedCapsuleQuestions(uniquePool, 3);
        if (cancelled) return;
        if (fetched.length === 0) {
          setLoadError('لا توجد أسئلة منشورة لهذه المهارة حالياً.');
          return;
        }
        const createdSession = await withTimeout(
          practiceService.createQuizSession({
            examId,
            mode: 'daily_plan',
            totalQuestions: fetched.length,
          }),
          10_000,
          'انتهت مهلة بدء جلسة التدريب؛ اضغط إعادة المحاولة.'
        );
        if (cancelled) return;
        setQuestions(fetched);
        setSession(createdSession);
        setQuestionStartMs(Date.now());
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            translateDbErrorToArabic(
              err instanceof Error ? err.message : '',
              'تعذّر تحميل أسئلة المهارة؛ حاول مجدداً.'
            )
          );
        }
      } finally {
        if (!cancelled) setIsLoadingQuestions(false);
      }
    }

    void loadSkillQuestions();
    return () => {
      cancelled = true;
    };
  }, [stage, questions.length, loadError, retryNonce, examSlug, examId, skill.id]);

  const currentQuestion = questions[currentIdx] ?? null;
  const isEnglish = isEnglishContent(currentQuestion?.stem_ar, examSlug);

  const mediaUrl = useMemo(() => {
    if (!currentQuestion?.media_rel_path) return null;
    try {
      return buildMediaUrl(currentQuestion.media_rel_path);
    } catch {
      return null;
    }
  }, [currentQuestion?.media_rel_path]);

  async function handleCheckAnswer() {
    if (!currentQuestion || !selectedOption || isSubmitting || feedback) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const spentSec = Math.max(1, Math.min(300, Math.round((Date.now() - questionStartMs) / 1000)));
    try {
      let activeSession = session;
      if (!activeSession) {
        activeSession = await withTimeout(
          practiceService.createQuizSession({
            examId,
            mode: 'daily_plan',
            totalQuestions: questions.length,
          }),
          10_000,
          'تعذّر بدء جلسة التدريب؛ اضغط إعادة المحاولة.'
        );
        setSession(activeSession);
      }

      const res = await withTimeout(
        practiceService.submitQuestionAnswer({
          sessionId: activeSession.id,
          questionId: currentQuestion.id,
          selectedOption,
          timeSpentSec: spentSec,
        }),
        10_000,
        'انتهت مهلة التحقق من الإجابة؛ اضغط إعادة المحاولة.'
      );
      setFeedback(res);
      setTotalTimeSec((prev) => prev + spentSec);
      if (res.is_correct) {
        setCorrectCount((prev) => prev + 1);
      } else {
        setMissedCount((prev) => prev + 1);
      }
      if (res.quick_trick?.trim()) {
        setQuickTrick(res.quick_trick.trim());
      } else {
        // Non-blocking fallback enrichment only after answer is revealed
        void aiMediaService
          .fetchQuestionSolution(currentQuestion.id)
          .then((sol) => setQuickTrick(sol?.quick_trick?.trim() || null))
          .catch(() => setQuickTrick(null));
      }
    } catch (err) {
      const baseMsg = translateDbErrorToArabic(
        err instanceof Error ? err.message : '',
        'تعذّر التحقق من إجابتك حالياً؛ اضغط إعادة المحاولة.'
      );
      const code = err instanceof PracticeRpcError && err.code ? err.code : null;
      setSubmitError(code ? `${baseMsg} [${code}]` : baseMsg);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleNextQuestion() {
    if (!session) return;
    const isLast = currentIdx >= questions.length - 1;
    if (!isLast) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
      setFeedback(null);
      setQuickTrick(null);
      setShowReplayVideo(false);
      setQuestionStartMs(Date.now());
      return;
    }

    try {
      await practiceService.completeQuizSession(session.id, questions.length);
      await queryClient.invalidateQueries({ queryKey: ['student-analytics-overview'] });
    } catch {
      // Non-blocking completion sync
    }
    clearViewState(capsuleStateKey);
    setStage('done');
    onStageChange?.('done');
  }

  /** Forward Bridge: launch a full skill-scoped drill in QuizSessionPage */
  function handleLaunchSkillDrill() {
    saveNavScroll(foundationScrollKey);
    persistCapsuleState();
    navigate('/practice/daily-plan', {
      state: {
        examId,
        examSlug,
        focusSkillIds: [skill.id],
        focusSectionTitleAr: stripAnswerHintSuffix(skill.title_ar),
        returnToFoundationSkillId: skill.id,
        returnTo: `/dashboard?skill=${encodeURIComponent(skill.id)}&stage=foundation`,
        returnLabel: 'العودة إلى بطاقة التأسيس',
        fromInApp: true,
      },
    });
  }

  /** Reverse Bridge: return from weak/missed skill back to its Foundation Card */
  function handleReturnToFoundationCard(pushHistory = true) {
    persistCapsuleState();
    if (onStageChange) {
      onStageChange('foundation', { pushHistory });
      return;
    }
    setStage('foundation');
    setShowReplayVideo(false);
    scheduleScrollRestore(readNavScroll(foundationScrollKey) ?? 0);
  }

  const accuracyPct =
    questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const isWeakOutcome = missedCount > 0 || (questions.length > 0 && accuracyPct < 75);
  const avgSpeedSec =
    questions.length > 0 ? Math.round(totalTimeSec / questions.length) : null;
  const boostedReadiness = Math.min(
    100,
    Math.round(currentReadinessPct + (accuracyPct >= 66 ? 1.5 : 0.5))
  );

  const coreRuleText =
    foundationLesson?.core_rule_ar?.trim() ||
    foundationLesson?.concept_ar?.trim() ||
    foundationLesson?.summary_ar?.trim() ||
    null;
  const conciseGoldenRule = buildConciseGoldenRule(skill, foundationLesson, examSlug);
  const equationText =
    foundationLesson?.equation_ar?.trim() || workedExample.equationOrPatternAr;
  const shortcutText =
    foundationLesson?.shortcut_ar?.trim() || foundationLesson?.quick_trick_ar?.trim() || null;
  const problemText =
    foundationLesson?.problem_ar?.trim() || workedExample.problemAr;
  const workedExampleText =
    foundationLesson?.worked_example_ar?.trim() || foundationLesson?.example_ar?.trim() || null;
  const finalAnswerText =
    foundationLesson?.final_answer_ar?.trim() || workedExample.finalAnswerAr;
  const commonTrapText =
    foundationLesson?.common_trap_ar?.trim() || foundationLesson?.trap_ar?.trim() || null;
  const lessonSteps = Array.isArray(foundationLesson?.steps)
    ? foundationLesson.steps.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-36 md:pb-8">
      {/* Focused Journey Header */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={stage === 'questions' ? () => handleReturnToFoundationCard(true) : onExit}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{stage === 'questions' ? 'العودة إلى بطاقة التأسيس' : backLabel}</span>
        </button>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {skill.axis_ar ? (
            <Badge variant="neutral" size="sm" className="hidden sm:inline-flex">
              {skill.axis_ar === 'الأحياء' ? 'الأحياء وعلوم البيئة' : skill.axis_ar}
            </Badge>
          ) : null}
          <Badge variant="primary" size="md" className="max-w-full truncate">
            {stripAnswerHintSuffix(skill.title_ar)}
          </Badge>
        </div>
      </div>

      {/* Collapsible Axis-Grouped Skill Navigator (collapsed by default so Worked Example appears immediately on mobile) */}
      {axisGroups.length > 0 && sectionSkills.length > 1 && onSelectSkill ? (
        <div className="w-full min-w-0 rounded-2xl border border-[#E2E8F0] bg-white">
          <button
            type="button"
            aria-expanded={isAxisNavOpen}
            onClick={() => setIsAxisNavOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full min-w-0 flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-start text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className="truncate">تبديل المهارة / خريطة المهارات</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                isAxisNavOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isAxisNavOpen ? (
            <div className="space-y-2.5 border-t border-slate-100 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  {showAllSectionSkills
                    ? 'مهارات القسم الحالي'
                    : skill.axis_ar
                      ? skill.axis_ar === 'الأحياء'
                        ? 'الأحياء وعلوم البيئة'
                        : skill.axis_ar
                      : 'خريطة المهارات'}
                </span>
                {hasMoreSectionSkills ? (
                  <button
                    type="button"
                    onClick={() => setShowAllSectionSkills((prev) => !prev)}
                    className="text-[11px] font-bold text-[var(--brand-primary)] hover:underline"
                  >
                    {showAllSectionSkills ? 'العودة للمحور الحالي' : 'عرض كل مهارات القسم'}
                  </button>
                ) : null}
              </div>
              <div className="space-y-2.5">
                {axisGroups.map((group) => (
                  <div key={`${group.axisOrder}-${group.axisTitleAr}`} className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500">
                      {group.axisTitleAr === 'الأحياء' ? 'الأحياء وعلوم البيئة' : group.axisTitleAr}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.skills.map((item) => {
                        const isCurrent = item.id === skill.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectSkill(item)}
                            className={[
                              'rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors',
                              isCurrent
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                                : 'border-[#E2E8F0] bg-[#FAF8F5] text-slate-700 hover:bg-slate-100',
                            ].join(' ')}
                          >
                            {stripAnswerHintSuffix(item.title_ar)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Stage A: Standalone Worked Example & Foundation Card (always rendered before any question input) */}
      {stage === 'foundation' ? (
        <div
          ref={workedExampleFocusRef}
          tabIndex={-1}
          className="scroll-mt-4 focus:outline-none"
        >
          <Card padding="md" className="space-y-4 border-[#E2E8F0] bg-white shadow-xs">
            <div className="space-y-1 text-start">
              <p className="flex flex-wrap items-center gap-1 text-xs font-bold text-[var(--brand-primary)]">
                <span>شرح ومثال محلول</span>
                <bdi aria-hidden="true" style={{ unicodeBidi: 'isolate' }} className="mx-1 inline-block opacity-70">
                  •
                </bdi>
                <span>بطاقة التأسيس</span>
              </p>
              <h2 className="text-lg font-extrabold text-[#090D16] sm:text-xl">
                {isGatExam
                  ? fmtGat(stripAnswerHintSuffix(foundationLesson?.title_ar?.trim() || skill.title_ar))
                  : stripAnswerHintSuffix(foundationLesson?.title_ar?.trim() || skill.title_ar)}
              </h2>
            </div>

            {/* (a) القاعدة الذهبية */}
            <div
              dir="rtl"
              className="w-full min-w-0 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-start shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-extrabold text-[#090D16] sm:text-sm">
                  <BookOpen className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>القاعدة الذهبية</span>
                </div>
                {!hasVideo ? (
                  <Badge variant="neutral" size="sm" className="shrink-0">
                    ملخص مكتوب
                  </Badge>
                ) : null}
              </div>
              <MathText
                as="div"
                className="mt-2 text-sm leading-relaxed text-slate-800"
                text={coreRuleText || workedExample.ruleAr || conciseGoldenRule}
                arabicNotation={isGatExam}
              />
            </div>

            {/* (b) المعادلة أو الصيغة المفتاحية */}
            <div
              dir="rtl"
              className="w-full min-w-0 overflow-x-auto rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-start"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>المعادلة / الصيغة المفتاحية</span>
              </div>
              <MathText
                as="div"
                className="mt-1.5 text-sm font-bold leading-relaxed text-emerald-950"
                text={equationText}
                arabicNotation={isGatExam}
              />
              {shortcutText ? (
                <MathText
                  as="div"
                  className="mt-1.5 border-t border-emerald-200/70 pt-1.5 text-xs font-medium leading-relaxed text-emerald-900"
                  text={shortcutText}
                  arabicNotation={isGatExam}
                />
              ) : null}
            </div>

            {/* (c) المثال المحلول والاستدلال خطوة بخطوة */}
            <div
              dir="rtl"
              className="w-full min-w-0 space-y-3 overflow-x-auto rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-4 text-start"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 sm:text-sm">
                <Lightbulb className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>المثال المحلول والاستدلال خطوة بخطوة</span>
              </div>

              {/* RTL 4-step reasoning flow (right-to-left visual arrows) */}
              <div
                dir="rtl"
                aria-label="خطوات الحل بالترتيب"
                className="flex flex-wrap items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-white/90 px-2.5 py-2 text-[11px] font-bold text-emerald-900"
              >
                <span className="rounded-md bg-emerald-100 px-2 py-0.5">المعطيات</span>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="rounded-md bg-emerald-100 px-2 py-0.5">القانون</span>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="rounded-md bg-emerald-100 px-2 py-0.5">التبسيط</span>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-white">التحقق</span>
              </div>

              <div className="w-full min-w-0 overflow-x-auto rounded-lg border border-emerald-200/80 bg-white/95 p-3">
                <MathText
                  as="div"
                  className="text-sm font-bold leading-relaxed text-[#090D16]"
                  text={problemText}
                  arabicNotation={isGatExam}
                />
              </div>

              <ol className="list-none space-y-1.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
                {(lessonSteps.length > 0 ? lessonSteps : workedExample.reasoningSteps).map(
                  (step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="shrink-0 font-bold text-emerald-900">
                        {isGatExam ? fmtGat(`${i + 1}.`) : `${i + 1}.`}
                      </span>
                      <div className="min-w-0 flex-1 overflow-x-auto">
                        <MathText text={step} arabicNotation={isGatExam} />
                      </div>
                    </li>
                  )
                )}
              </ol>

              {workedExampleText ? (
                <div className="w-full min-w-0 overflow-x-auto rounded-lg border border-emerald-200/70 bg-white/80 p-2.5">
                  <MathText
                    as="div"
                    className="text-xs leading-relaxed text-slate-700 sm:text-sm"
                    text={workedExampleText}
                    arabicNotation={isGatExam}
                  />
                </div>
              ) : null}

              <div className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-950 sm:text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span>الإجابة النهائية: </span>
                  <MathText as="span" text={finalAnswerText} arabicNotation={isGatExam} />
                </div>
              </div>
            </div>

            {/* (d) الفخ الشائع */}
            <div
              dir="rtl"
              className="w-full min-w-0 overflow-x-auto rounded-xl border border-emerald-300 bg-emerald-50/80 p-3.5 text-start"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>انتبه لهذا الفخ الشائع</span>
              </div>
              <MathText
                as="div"
                className="mt-1.5 text-xs leading-relaxed text-emerald-950 sm:text-sm"
                text={commonTrapText || workedExample.commonTrapAr}
                arabicNotation={isGatExam}
              />
            </div>

            {/* R2 SVG Diagram with #hint-layer toggle */}
            {diagramRelPath ? (
              <R2SvgDiagramCard diagramRelPath={diagramRelPath} skillTitleAr={stripAnswerHintSuffix(skill.title_ar)} />
            ) : null}

            {/* Optional 1-Minute Skill Video */}
            {hasVideo ? (
              <div className="space-y-2 text-center">
                <LiteSkillVideoPlayer
                  videoUrl={skill.video_url!.trim()}
                  startSec={skill.video_start_sec ?? 0}
                  endSec={skill.video_end_sec ?? null}
                  title={`شرح مهارة: ${stripAnswerHintSuffix(skill.title_ar)}`}
                  watermarkText={watermarkText}
                />
              </div>
            ) : null}

            {/* Primary Action CTA underneath Worked Example -> Transition to Practice Questions */}
            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
              <Button
                variant="primary"
                size="md"
                startIcon={<Play className="h-4 w-4 fill-current" />}
                onClick={() => {
                  saveNavScroll(foundationScrollKey);
                  if (onStageChange) {
                    onStageChange('questions');
                  } else {
                    setStage('questions');
                  }
                }}
              >
                {typeof skillQuestionCount === 'number' && skillQuestionCount > 0
                  ? isGatExam
                    ? fmtGat(`ابدأ التدريب (${Math.min(3, skillQuestionCount)} أسئلة)`)
                    : `ابدأ التدريب (${Math.min(3, skillQuestionCount)} أسئلة)`
                  : 'ابدأ الأسئلة التطبيقية'}
              </Button>
              <Button
                variant="outline"
                size="md"
                startIcon={<Target className="h-4 w-4" />}
                onClick={handleLaunchSkillDrill}
              >
                تدرب على هذه المهارة
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Stage B: Live Skill Application Questions */}
      {stage === 'questions' ? (
        isLoadingQuestions ? (
          <Card
            padding="lg"
            className="flex flex-col items-center justify-center gap-3 border-[#E2E8F0] bg-white py-14 text-center"
          >
            <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-primary)]" />
            <p className="text-sm font-semibold text-slate-700">
              {`جارٍ تجهيز الأسئلة التطبيقية لمهارة «${stripAnswerHintSuffix(skill.title_ar)}»...`}
            </p>
          </Card>
        ) : loadError ? (
          <Card padding="lg" className="space-y-4 border-amber-200 bg-white text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-slate-800">{loadError}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="primary"
                startIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => {
                  setLoadError(null);
                  setRetryNonce((n) => n + 1);
                }}
              >
                إعادة المحاولة
              </Button>
              {hasFoundationContent ? (
                <Button variant="outline" onClick={() => handleReturnToFoundationCard(true)}>
                  العودة لبطاقة التأسيس
                </Button>
              ) : null}
              <Button variant="ghost" onClick={onExit}>
                العودة إلى مساري
              </Button>
            </div>
          </Card>
        ) : currentQuestion ? (
          <Card padding="md" className="space-y-5 border-[#E2E8F0] bg-white shadow-xs">
            <CardHeader>
              <span className="min-w-0 flex-1 text-xs font-extrabold text-[var(--brand-primary)]">
                {fmtGat(`السؤال ${currentIdx + 1} من ${questions.length}`)}
              </span>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {hasFoundationContent ? (
                  <button
                    type="button"
                    onClick={() => handleReturnToFoundationCard(true)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" />
                    <span>بطاقة التأسيس</span>
                  </button>
                ) : null}
                {hasVideo ? (
                  <button
                    type="button"
                    onClick={() => setShowReplayVideo((p) => !p)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Clapperboard className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" />
                    <span>{showReplayVideo ? 'إخفاء الفيديو' : 'شرح في دقيقة'}</span>
                  </button>
                ) : null}
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {showReplayVideo && hasVideo ? (
                <LiteSkillVideoPlayer
                  videoUrl={skill.video_url!.trim()}
                  startSec={skill.video_start_sec ?? 0}
                  endSec={skill.video_end_sec ?? null}
                  title={`شرح مهارة: ${stripAnswerHintSuffix(skill.title_ar)}`}
                  watermarkText={watermarkText}
                />
              ) : null}

              {(() => {
                const isListening =
                  isListeningSkill(skill) ||
                  Boolean(currentQuestion.listening_script?.trim()) ||
                  Boolean(currentQuestion.audio_url?.trim());
                const { transcript: listeningScript, cleanedStem } = extractAudioTranscript(
                  currentQuestion,
                  isListening
                );
                const audioUrl = extractQuestionAudioUrl(currentQuestion);
                const passage = extractQuestionPassage(currentQuestion, isListening);

                return (
                  <>
                    {passage ? (
                      <ReadingPassageCard
                        passage={passage}
                        examSlug={isEnglish ? 'step' : 'gat'}
                        variant="mobile-collapsible"
                      />
                    ) : null}

                    {audioUrl || listeningScript || isListening ? (
                      <SmartListeningPlayer
                        audioUrl={audioUrl}
                        listeningScript={listeningScript}
                        isListeningQuestion={isListening}
                        revealScript={Boolean(feedback)}
                      />
                    ) : null}

                    <div
                      dir={isEnglish ? 'ltr' : 'rtl'}
                      className={isEnglish ? 'font-en text-left leading-relaxed' : 'text-start'}
                    >
                      <MathText
                        as="div"
                        className="text-base font-semibold leading-loose text-[#090D16] sm:text-lg"
                        text={cleanedStem}
                        arabicNotation={isGatExam && !isEnglish}
                      />
                    </div>
                  </>
                );
              })()}

              {currentQuestion.diagram_svg ? (
                <InlineDiagramSvg
                  svg={currentQuestion.diagram_svg}
                  alt="رسم توضيحي للسؤال"
                />
              ) : null}

              {mediaUrl ? (
                <ResilientMediaImage
                  src={mediaUrl}
                  alt="رسم توضيحي للسؤال"
                  arabicNotation={isGatExam && !isEnglish}
                  className="mx-auto max-h-60 rounded-xl border border-[#E2E8F0] bg-white object-contain"
                />
              ) : null}

              <div className="space-y-2.5">
                {OPTION_KEYS.map((key) => {
                  const state = !feedback
                    ? selectedOption === key
                      ? 'selected'
                      : 'default'
                    : key === feedback.correct_option
                      ? 'correct'
                      : selectedOption === key
                        ? 'wrong'
                        : 'default';

                  const optText = getOptionText(currentQuestion, key);
                  const isLtrMathOpt = isEnglish || (!isGatExam && isNumericOrMathOption(optText));

                  return (
                    <OptionCard
                      key={key}
                      optionKey={key}
                      contentDir={isLtrMathOpt ? 'ltr' : 'rtl'}
                      arabicLabels={isGatExam && !isEnglish}
                      state={state}
                      disabled={Boolean(feedback)}
                      onClick={() => setSelectedOption(key)}
                    >
                      {isLtrMathOpt ? (
                        <span
                          dir="ltr"
                          style={{ unicodeBidi: 'isolate' }}
                          className="inline-block max-w-full tabular-nums"
                        >
                          <MathText
                            text={optText}
                            className="text-sm font-medium text-[#090D16] sm:text-base"
                            arabicNotation={false}
                          />
                        </span>
                      ) : (
                        <MathText
                          text={optText}
                          className="text-sm font-medium text-[#090D16] sm:text-base"
                          arabicNotation={isGatExam && !isEnglish}
                        />
                      )}
                    </OptionCard>
                  );
                })}
              </div>

              {/* Post-Answer Secure RPC Feedback + Reverse Bridge on missed question */}
              {feedback ? (
                <>
                  <div
                    className={[
                      'space-y-3 rounded-2xl border p-4 text-start',
                      feedback.is_correct
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-amber-200 bg-amber-50/70',
                    ].join(' ')}
                  >
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#090D16]">
                    {feedback.is_correct ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Lightbulb className="h-5 w-5 text-amber-600" />
                    )}
                    <span>
                      {feedback.is_correct
                        ? 'إجابة صحيحة! أحسنت'
                        : `الإجابة الصحيحة هي (${
                            isGatExam && !isEnglish
                              ? GAT_OPTION_LABELS[feedback.correct_option]
                              : feedback.correct_option
                          })`}
                    </span>
                  </div>

                  {quickTrick ? (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>تريكّة الحل السريع</span>
                      </div>
                      <MathText
                        as="div"
                        className="mt-1 text-xs font-semibold text-[#090D16] sm:text-sm"
                        text={quickTrick}
                        arabicNotation={isGatExam && !isEnglish}
                      />
                    </div>
                  ) : null}

                  <MathText
                    as="div"
                    className="text-xs leading-relaxed text-slate-800 sm:text-sm"
                    text={feedback.explanation_ar}
                    arabicNotation={isGatExam && !isEnglish}
                  />

                  {!feedback.is_correct && feedback.selected_distractor_reason ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
                      <span className="font-extrabold">سبب الخطأ في اختيارك: </span>
                      <MathText
                        as="span"
                        text={feedback.selected_distractor_reason}
                        arabicNotation={isGatExam && !isEnglish}
                      />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {hasFoundationContent ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        startIcon={<BookOpen className="h-3.5 w-3.5" />}
                        onClick={() => handleReturnToFoundationCard(true)}
                      >
                        مراجعة بطاقة التأسيس لهذه المهارة
                      </Button>
                    ) : null}

                    {hasVideo && !showReplayVideo ? (
                      <button
                        type="button"
                        onClick={() => setShowReplayVideo(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] underline"
                      >
                        <Clapperboard className="h-3.5 w-3.5" />
                        <span>إعادة مشاهدة فيديو المهارة</span>
                      </button>
                    ) : null}
                  </div>
                </div>
                <LabShortcutLink
                  track={examSlug}
                  conceptId={currentQuestion.concept_id ?? null}
                  skillId={currentQuestion.skill_id ?? skill.id}
                  skillTitle={skill.title_ar ?? null}
                  skillSlug={skill.slug ?? null}
                  subject={currentQuestion.subject ?? skill.axis_ar ?? null}
                  returnLabel="العودة إلى السؤال"
                  onBeforeOpen={() => persistCapsuleState()}
                />
                </>
              ) : null}

              {submitError && !feedback ? (
                <div
                  role="alert"
                  data-testid="capsule-submit-error"
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-900"
                >
                  <span>{submitError}</span>
                  <button
                    type="button"
                    onClick={() => void handleCheckAnswer()}
                    className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : null}

              <div
                data-testid="capsule-action-bar"
                className="relative z-10 mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xs sm:mt-5 md:border-0 md:bg-transparent md:p-0 md:shadow-none"
              >
                {!feedback ? (
                  <Button
                    variant="primary"
                    fullWidth
                    disabled={!selectedOption}
                    isLoading={isSubmitting}
                    startIcon={<Check className="h-4 w-4" />}
                    onClick={() => void handleCheckAnswer()}
                  >
                    تحقق من إجابتي
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    fullWidth
                    endIcon={<ChevronLeft className="h-4 w-4" />}
                    onClick={() => void handleNextQuestion()}
                  >
                    {currentIdx < questions.length - 1 ? 'السؤال التالي' : 'إنهاء الكبسولة'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null
      ) : null}

      {/* Stage C: Concise Completion Screen + Reverse Bridge on Weak Outcome + Forward Bridge Drill */}
      {stage === 'done' ? (
        <Card padding="lg" className="space-y-5 border-[#E2E8F0] bg-white text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-[#090D16]">
              أحسنت! أتممت كبسولة «{stripAnswerHintSuffix(skill.title_ar)}»
            </h2>
            <p className="text-sm text-slate-600">
              جاهزيتك التقديرية الآن:{' '}
              <span dir="ltr" className="font-en font-extrabold text-emerald-700">
                {fmtGat(`${boostedReadiness}%`)}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#FAF8F5] p-4">
            <div>
              <p dir="ltr" className="font-en text-2xl font-extrabold text-[#090D16]">
                {fmtGat(`${accuracyPct}%`)}
              </p>
              <p className="text-xs font-medium text-slate-600">
                {fmtGat(`${correctCount} من ${questions.length} صحيحة`)}
              </p>
            </div>
            <div>
              <p dir={isGatExam ? 'rtl' : 'ltr'} className="font-en text-2xl font-extrabold text-[#090D16]">
                {avgSpeedSec ? (isGatExam ? fmtGat(`${avgSpeedSec} ث`) : `${avgSpeedSec}s`) : '—'}
              </p>
              <p className="text-xs font-medium text-slate-600">متوسط زمن الحل</p>
            </div>
          </div>

          {/* Reverse Bridge prompt when student missed questions / scored below mastery */}
          {isWeakOutcome && hasFoundationContent ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-start space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <ArrowLeftRight className="h-4 w-4 text-amber-700" />
                <span>جسر المراجعة الذكي (Reverse Bridge)</span>
              </div>
              <p className="text-xs text-amber-950">
                لديك {missedCount > 0 ? fmtGat(`${missedCount} أخطاء`) : 'فرصة لرفع دقتك'} في هذه المهارة.
                ننصحك بمراجعة بطاقة التأسيس سريعاً قبل الانتقال للمهارة التالية.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                startIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => handleReturnToFoundationCard(true)}
              >
                العودة إلى بطاقة التأسيس
              </Button>
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center">
            <Button
              variant="primary"
              startIcon={<Target className="h-4 w-4" />}
              onClick={handleLaunchSkillDrill}
            >
              تدرّب أكثر على هذه المهارة
            </Button>
            <Button
              variant="outline"
              startIcon={<Award className="h-4 w-4" />}
              onClick={() => setIsFlexCardOpen(true)}
            >
              بطاقة الفخر الشخصية
            </Button>
            <Button variant="ghost" onClick={onExit}>
              العودة إلى مساري
            </Button>
          </div>
        </Card>
      ) : null}

      <StudentFlexCard
        isOpen={isFlexCardOpen}
        onClose={() => setIsFlexCardOpen(false)}
        achievementTitleAr={`إتقان مهارة: ${stripAnswerHintSuffix(skill.title_ar)}`}
        examTitleAr={examTitleAr}
        accuracyPct={accuracyPct}
        avgSpeedSec={avgSpeedSec}
        readinessPct={boostedReadiness}
        studentName={profileName(studentName)}
      />
    </div>
  );
}

function profileName(v: string | null): string | null {
  const t = v?.trim();
  return t ? t : null;
}

