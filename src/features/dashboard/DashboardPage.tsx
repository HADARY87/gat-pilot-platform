import { MawhibaHubSection } from '../mawhiba/MawhibaHubSection';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  goBackOneStep,
  readNavScroll,
  readViewState,
  saveNavScroll,
  saveViewState,
  scheduleScrollRestore,
  type BackNavState,
} from '../../lib/backNavigation';
import { useQuery } from '@tanstack/react-query';
import { stripAnswerHintSuffix } from '../../lib/answerHint';
import { getTahsiliSkillMeta, normalizeTahsiliHeader } from '../../lib/tahsiliSkillMeta';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  FlaskConical,
  KeyRound,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import { analyticsService, examService } from '../../services';
import type { Section, Skill, SkillPerformanceMetric } from '../../types/domain';
import { Badge, Button, Card, SmartHubModal } from '../../components/ui';
import { StudyPlanCard } from '../../components/StudyPlanCard';
import { formatStudentDisplayName } from '../../lib/privacy';
import { buildUnifiedStepSections } from '../../lib/stepSections';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth/AuthContext';
import { findCleanLab, resolveSkillLab } from '../labs/cleanLabs';
import { matchSkillForLab } from '../labs/labIdentity';
import { calculateDaysRemaining } from './dailyPlanGenerator';

const AccessCodeRedemptionCard = lazy(() =>
  import('../auth/AccessCodeRedemptionCard').then((m) => ({
    default: m.AccessCodeRedemptionCard,
  }))
);
const SkillCapsuleJourney = lazy(() =>
  import('./SkillCapsuleJourney').then((m) => ({
    default: m.SkillCapsuleJourney,
  }))
);

interface DashboardParentSkillGroup {
  key: string;
  titleAr: string;
  weightLabel?: string;
  skills: Skill[];
}

const GAT_PARENT_GROUP_DEFS: Array<{
  key: string;
  titleAr: string;
  slugs: readonly string[];
}> = [
  {
    key: 'gat-numbers-ops',
    titleAr: 'الأعداد والعمليات والكسور',
    slugs: [
      'quant-divisibility',
      'quant-fractions',
      'quant-estimation-place-value',
      'quant-units-currency',
    ],
  },
  {
    key: 'gat-algebra-powers',
    titleAr: 'الجبر والأسس والجذور والمعادلات',
    slugs: [
      'algebra-arithmetic',
      'quant-powers',
      'quant-roots',
      'quant-linear-equations',
      'quant-identities',
      'quant-inequalities',
      'quant-patterns',
    ],
  },
  {
    key: 'gat-ratios-word',
    titleAr: 'النسب والتناسب والمسائل الحياتية',
    slugs: [
      'quant-ratios',
      'quant-percentages',
      'quant-speed-distance',
      'quant-work-ages',
      'quant-life-cycles',
      'quant-option-testing',
    ],
  },
  {
    key: 'gat-geometry',
    titleAr: 'الهندسة والقياس والأشكال',
    slugs: [
      'geometry',
      'quant-angles-polygons',
      'quant-triangles-pythagoras',
      'quant-similar-quadrilaterals',
      'quant-circles',
      'quant-shaded-areas',
      'quant-3d-solids',
      'quant-coordinate-geometry',
      'quant-scale-drawing',
    ],
  },
  {
    key: 'gat-stats-compare',
    titleAr: 'الإحصاء والرسوم والمقارنات',
    slugs: [
      'quant-averages-stats',
      'quant-charts-graphs',
      'quant-counting-probability',
      'quant-comparisons-core',
      'quant-insufficient-data',
    ],
  },
  {
    key: 'gat-analogy',
    titleAr: 'التناظر اللفظي',
    slugs: [
      'analogy',
      'verbal-analogy-basic',
      'verbal-analogy-function',
      'verbal-analogy-cause',
      'verbal-analogy-direction',
    ],
  },
  {
    key: 'gat-completion',
    titleAr: 'إكمال الجمل',
    slugs: [
      'sentence-completion',
      'verbal-completion-connectors',
      'verbal-completion-harmony',
    ],
  },
  {
    key: 'gat-contextual-error',
    titleAr: 'الخطأ السياقي والمفردة الشاذة',
    slugs: [
      'contextual-error',
      'verbal-error-splitting',
      'verbal-error-traps',
      'verbal-error-scope',
      'verbal-odd-one-out',
    ],
  },
  {
    key: 'gat-reading',
    titleAr: 'استيعاب المقروء وتحليل النصوص',
    slugs: [
      'reading-comprehension',
      'verbal-reading-scanning',
      'verbal-reading-centuries',
      'verbal-reading-main-idea',
      'verbal-reading-relations',
      'verbal-reading-inference-vocab',
    ],
  },
];

const GAT_SLUG_TO_GROUP_KEY = new Map<string, string>(
  GAT_PARENT_GROUP_DEFS.flatMap((def) => def.slugs.map((slug) => [slug, def.key] as const))
);

function buildDashboardParentGroups(
  filteredSkills: Skill[],
  sections: Section[],
  isStepExam: boolean,
  isTahsiliExam: boolean
): DashboardParentSkillGroup[] {
  if (filteredSkills.length === 0) return [];

  if (isStepExam) {
    const unified = buildUnifiedStepSections(sections, filteredSkills);
    return unified
      .filter((b) => b.skills.length > 0)
      .map((b) => ({
        key: `step:${b.key}`,
        titleAr: `${b.titleAr} (${b.titleEn})`,
        weightLabel: `${b.weightPct}%`,
        skills: b.skills,
      }));
  }

  if (isTahsiliExam) {
    const sectionById = new Map(sections.map((s) => [s.id, s] as const));
    const axisMap = new Map<
      string,
      { axisOrder: number; titleAr: string; weightLabel: string; skills: Skill[] }
    >();

    for (const sk of filteredSkills) {
      const sec = sectionById.get(sk.section_id);
      const axisOrder =
        typeof sk.axis_order === 'number' && Number.isFinite(sk.axis_order)
          ? sk.axis_order
          : (sec?.sort_order ?? 999);
      const rawTitleAr = sk.axis_ar?.trim() || sec?.title_ar || 'مهارات التحصيلي';
      const titleAr = normalizeTahsiliHeader(rawTitleAr);
      const weightPct =
        typeof sec?.weight === 'number' && Number.isFinite(sec.weight)
          ? Math.round(sec.weight * 100)
          : 25;
      const key = `tahsili:${titleAr}`;
      const existing = axisMap.get(key);
      if (existing) {
        existing.axisOrder = Math.min(existing.axisOrder, axisOrder);
        existing.skills.push(sk);
      } else {
        axisMap.set(key, {
          axisOrder,
          titleAr,
          weightLabel: `${weightPct}%`,
          skills: [sk],
        });
      }
    }

    return Array.from(axisMap.entries())
      .sort((a, b) => {
        if (a[1].axisOrder !== b[1].axisOrder) return a[1].axisOrder - b[1].axisOrder;
        return a[1].titleAr.localeCompare(b[1].titleAr, 'ar');
      })
      .map(([key, group]) => ({
        key,
        titleAr: group.titleAr,
        weightLabel: group.weightLabel,
        skills: [...group.skills].sort(
          (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
        ),
      }));
  }

  const buckets = new Map<string, Skill[]>();
  const extraBySection = new Map<string, Skill[]>();

  for (const sk of filteredSkills) {
    const groupKey = GAT_SLUG_TO_GROUP_KEY.get(sk.slug);
    if (groupKey) {
      const arr = buckets.get(groupKey) ?? [];
      arr.push(sk);
      buckets.set(groupKey, arr);
    } else {
      const secArr = extraBySection.get(sk.section_id) ?? [];
      secArr.push(sk);
      extraBySection.set(sk.section_id, secArr);
    }
  }

  const groups: DashboardParentSkillGroup[] = [];
  for (const def of GAT_PARENT_GROUP_DEFS) {
    const items = buckets.get(def.key);
    if (items && items.length > 0) {
      groups.push({ key: def.key, titleAr: def.titleAr, skills: items });
    }
  }

  const sectionTitleById = new Map(sections.map((s) => [s.id, s.title_ar] as const));
  for (const [secId, items] of extraBySection.entries()) {
    groups.push({
      key: `extra:${secId}`,
      titleAr: sectionTitleById.get(secId) ?? 'مهارات إضافية',
      skills: items,
    });
  }

  return groups;
}

/**
 * Tab 1: "مساري" (The Live Path)
 * - Clean Bright iPad Studio hierarchical path of Parent -> Sub-skills for the active exam.
 * - Distinguishes: Completed (#059669), Active Now (+1.5% عند الإتقان), Upcoming.
 * - Clicking any sub-skill capsule opens the seamless 3-stage journey in place.
 */
function getSkillMasteryBadge(metric?: SkillPerformanceMetric): {
  label: string;
  pct: number;
  variant: 'success' | 'warning' | 'neutral';
  barClass: string;
} | null {
  if (!metric || metric.attempts_count <= 0) return null;
  const pct = Math.round((metric.correct_count / metric.attempts_count) * 100);
  if (pct >= 85 && metric.attempts_count >= 3) {
    return { label: 'متقن', pct, variant: 'success', barClass: 'bg-emerald-500' };
  }
  if (pct >= 60) {
    return { label: 'قيد التقدّم', pct, variant: 'warning', barClass: 'bg-amber-500' };
  }
  return { label: 'تحتاج تركيزاً', pct, variant: 'neutral', barClass: 'bg-slate-400' };
}
export function DashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, hasActiveSubscription } = useAuth();
  const { exams, activeExam, setActiveExam, isLoading: examsLoading } = useActiveExam();

  const examSlugKey = (activeExam?.slug ?? 'default').toLowerCase();
  const dashboardViewKey = `dashboard_view:${examSlugKey}`;
  const dashboardScrollKey = `dashboard_scroll:${examSlugKey}`;

  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [capsuleInitialStage, setCapsuleInitialStage] = useState<'foundation' | 'questions'>('foundation');
  const [stageRequestKey, setStageRequestKey] = useState(0);
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [expandedParentKeys, setExpandedParentKeys] = useState<Set<string>>(() => new Set());
  const [isRedeemOpen, setIsRedeemOpen] = useState(false);
  const prevSkillIdRef = useRef<string | null>(null);

  const navState = (location.state as BackNavState | null) ?? null;
  const skillBackLabel = navState?.returnLabel?.trim() || 'العودة إلى مساري';

  function persistDashboardState() {
    saveNavScroll(dashboardScrollKey);
    saveViewState(dashboardViewKey, {
      selectedSectionId,
      expandedParentKeys: [...expandedParentKeys],
    });
  }

  function openSkillCapsule(skill: Skill, stage: 'foundation' | 'questions') {
    if (!selectedSkill) {
      persistDashboardState();
    }
    setCapsuleInitialStage(stage);
    setStageRequestKey((prev) => prev + 1);
    setSelectedSkill(skill);
    const params = new URLSearchParams(location.search);
    params.set('skill', skill.id);
    params.set('stage', stage);
    navigate(
      { pathname: location.pathname, search: `?${params.toString()}` },
      { state: navState?.returnTo ? navState : { fromInApp: true, returnTo: location.pathname } }
    );
  }

  function handleCapsuleStageChange(
    nextStage: 'foundation' | 'questions' | 'done',
    options?: { pushHistory?: boolean }
  ) {
    if (!selectedSkill) return;
    if (nextStage === 'foundation') {
      const params = new URLSearchParams(location.search);
      const currentStage = params.get('stage');
      if (options?.pushHistory && (currentStage === 'questions' || currentStage === 'done')) {
        saveNavScroll(`capsule_scroll:${examSlugKey}:${selectedSkill.id}:questions`);
        setCapsuleInitialStage('foundation');
        const nextParams = new URLSearchParams(location.search);
        nextParams.set('skill', selectedSkill.id);
        nextParams.set('stage', 'foundation');
        nextParams.set('from', 'questions');
        navigate(
          { pathname: location.pathname, search: `?${nextParams.toString()}` },
          {
            state: {
              fromInApp: true,
              returnTo: `${location.pathname}?skill=${encodeURIComponent(selectedSkill.id)}&stage=questions`,
              returnLabel: 'العودة إلى السؤال',
            },
          }
        );
        return;
      }
      if (currentStage === 'questions' || currentStage === 'done') {
        goBackOneStep(
          navigate,
          location,
          `${location.pathname}?skill=${encodeURIComponent(selectedSkill.id)}&stage=foundation`
        );
        return;
      }
    }
    saveNavScroll(`capsule_scroll:${examSlugKey}:${selectedSkill.id}:${capsuleInitialStage}`);
    setCapsuleInitialStage(nextStage === 'questions' ? 'questions' : 'foundation');
    const params = new URLSearchParams(location.search);
    params.set('skill', selectedSkill.id);
    params.set('stage', nextStage);
    params.delete('from');
    navigate(
      { pathname: location.pathname, search: `?${params.toString()}` },
      { state: location.state }
    );
  }

  function handleExitSkillCapsule() {
    if (navState?.returnTo && navState.returnTo !== location.pathname) {
      goBackOneStep(navigate, location, navState.returnTo);
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.has('skill')) {
      goBackOneStep(navigate, location, location.pathname);
      return;
    }
    setSelectedSkill(null);
  }

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const examTitleAr = activeExam?.title_ar ?? 'اختبار القدرات العامة';

  const sectionsQuery = useQuery({
    queryKey: ['exam-sections', activeExam?.id],
    queryFn: () => examService.getSectionsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 15 * 60_000,
  });

  const skillsQuery = useQuery({
    queryKey: ['exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 15 * 60_000,
  });

  const skillQuestionCountsQuery = useQuery({
    queryKey: ['exam-skill-question-counts', activeExam?.id],
    queryFn: () => examService.getSkillQuestionCounts(activeExam!.id),
    enabled: hasResolvedExamId,
    staleTime: 5 * 60_000,
  });

  const skillQuestionCounts = skillQuestionCountsQuery.data ?? {};

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
    staleTime: 5 * 60_000,
  });

  const overview = analyticsQuery.data;
  const readinessPct =
    overview && overview.total_attempts > 0 ? overview.estimated_score : 0;

  const metricsBySkillId = useMemo(() => {
    const map: Record<string, SkillPerformanceMetric> = {};
    for (const m of overview?.skill_metrics ?? []) {
      map[m.skill_id] = m;
    }
    return map;
  }, [overview?.skill_metrics]);

  const sections = sectionsQuery.data ?? [];
  const skills = skillsQuery.data ?? [];
  const examSlugLower = (activeExam?.slug ?? '').toLowerCase();
  const isGatExam = examSlugLower === 'gat';
  const isStepExam = examSlugLower === 'step';
  const isTahsiliExam = examSlugLower === 'tahsili';
  const isMawhibaExam = examSlugLower === 'mawhiba';

  const filteredSkills = useMemo(
    () =>
      selectedSectionId === 'all'
        ? skills
        : skills.filter((sk) => sk.section_id === selectedSectionId),
    [skills, selectedSectionId]
  );

  const parentGroups = useMemo(
    () => buildDashboardParentGroups(filteredSkills, sections, isStepExam, isTahsiliExam),
    [filteredSkills, sections, isStepExam, isTahsiliExam]
  );

  function toggleParentGroup(groupKey: string) {
    setExpandedParentKeys((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }

  // Sync selectedSkill & stage directly from URL search params so Browser Back and In-App Back are identical
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlSkillId = params.get('skill');
    const urlStage = params.get('stage');
    const urlLabId = params.get('lab');
    // Lab capsule links carry their track (QUANT labs are GAT, the rest
    // Tahsili). Switch the active exam first, otherwise the lab is matched
    // against the wrong track's skills and the capsule never opens.
    const labTrack = findCleanLab(urlLabId)?.section === 'QUANT' ? 'gat' : urlLabId ? 'tahsili' : null;
    const urlTrack = params.get('track')?.toLowerCase();
    const desiredTrack = urlTrack === 'gat' || urlTrack === 'tahsili' ? urlTrack : labTrack;
    if (desiredTrack && examSlugLower && examSlugLower !== desiredTrack) {
      const targetExam = exams.find((e) => e.slug.toLowerCase() === desiredTrack);
      if (targetExam) {
        setActiveExam(targetExam);
        return;
      }
    }
    if (skills.length === 0) return;
    if (!urlSkillId && urlLabId) {
      const matchedLabSkill = matchSkillForLab(urlLabId, skills);
      if (matchedLabSkill) {
        setSelectedSkill((prev) => (prev?.id === matchedLabSkill.id ? prev : matchedLabSkill));
        setCapsuleInitialStage('foundation');
        const nextParams = new URLSearchParams(location.search);
        nextParams.delete('lab'); nextParams.delete('track'); nextParams.set('skill', matchedLabSkill.id); nextParams.set('stage', 'foundation');
        navigate({ pathname: location.pathname, search: `?${nextParams.toString()}` }, { replace: true, state: location.state });
        return;
      }
    }

    if (urlSkillId) {
      const matched = skills.find((sk) => sk.id === urlSkillId);
      if (matched) {
        const resolvedStage: 'foundation' | 'questions' =
          urlStage === 'questions' ? 'questions' : 'foundation';
        setSelectedSkill((prev) => (prev?.id === matched.id ? prev : matched));
        setCapsuleInitialStage(resolvedStage);
        return;
      }
    }

    // Legacy Reverse Bridge state support (openFoundationSkillId without ?skill=)
    const state = location.state as { openFoundationSkillId?: string; returnTo?: string; returnLabel?: string } | null;
    const targetId = state?.openFoundationSkillId;
    if (targetId) {
      const matched = skills.find((sk) => sk.id === targetId);
      if (matched) {
        setSelectedSkill(matched);
        setCapsuleInitialStage('foundation');
        setStageRequestKey((prev) => prev + 1);
        const nextParams = new URLSearchParams(location.search);
        nextParams.set('skill', matched.id);
        nextParams.set('stage', 'foundation');
        navigate(
          { pathname: location.pathname, search: `?${nextParams.toString()}` },
          { replace: true, state }
        );
        return;
      }
    }

    // No skill in URL -> return to dashboard list & restore saved view state + scroll
    if (prevSkillIdRef.current !== null) {
      setSelectedSkill(null);
      const savedView = readViewState<{ selectedSectionId?: string; expandedParentKeys?: string[] }>(dashboardViewKey);
      if (savedView) {
        if (typeof savedView.selectedSectionId === 'string') {
          setSelectedSectionId(savedView.selectedSectionId);
        }
        if (Array.isArray(savedView.expandedParentKeys)) {
          setExpandedParentKeys(new Set(savedView.expandedParentKeys));
        }
      }
      scheduleScrollRestore(readNavScroll(dashboardScrollKey));
    }
  }, [location.pathname, location.search, location.state, navigate, skills, dashboardScrollKey, dashboardViewKey, exams, examSlugLower, setActiveExam]);

  useEffect(() => {
    prevSkillIdRef.current = selectedSkill?.id ?? null;
  }, [selectedSkill]);

  // Auto-open subscription code redemption modal when arriving via ?redeem=1 and clean query param
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('redeem') === '1') {
      setIsRedeemOpen(true);
      params.delete('redeem');
      const remainingSearch = params.toString();
      navigate(
        {
          pathname: location.pathname,
          search: remainingSearch ? `?${remainingSearch}` : '',
        },
        { replace: true }
      );
    }
  }, [location.pathname, location.search, navigate]);

  // Reset selected skill, expanded groups, and section filter only when switching to a DIFFERENT exam
  const prevExamIdRef = useRef<string | undefined>(activeExam?.id);
  useEffect(() => {
    if (prevExamIdRef.current && prevExamIdRef.current !== activeExam?.id) {
      setSelectedSkill(null);
      setCapsuleInitialStage('foundation');
      setSelectedSectionId('all');
      setExpandedParentKeys(new Set());
    }
    prevExamIdRef.current = activeExam?.id;
  }, [activeExam?.id]);

  // Restore saved dashboard filter/expanded groups on mount when no skill is selected
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has('skill')) return;
    const savedView = readViewState<{ selectedSectionId?: string; expandedParentKeys?: string[] }>(dashboardViewKey);
    if (savedView) {
      if (typeof savedView.selectedSectionId === 'string') {
        setSelectedSectionId(savedView.selectedSectionId);
      }
      if (Array.isArray(savedView.expandedParentKeys)) {
        setExpandedParentKeys(new Set(savedView.expandedParentKeys));
      }
    }
  }, [dashboardViewKey, location.search]);

  // Scroll to top only when opening directly into questions stage (foundation mode handles its own worked-example scroll/focus)
  useEffect(() => {
    if (!selectedSkill || capsuleInitialStage !== 'questions') return;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, [selectedSkill, capsuleInitialStage, stageRequestKey]);

  // Determine the first non-completed skill as "Active Now"
  const { activeSkillId, completedIds } = useMemo(() => {
    const done = new Set<string>();
    let firstIncomplete: string | null = null;

    for (const sk of skills) {
      const m = metricsBySkillId[sk.id];
      const accuracyPct =
        m && m.attempts_count > 0 ? Math.round((m.correct_count / m.attempts_count) * 100) : 0;
      const isMastered = Boolean(m && m.attempts_count >= 3 && accuracyPct >= 75);
      if (isMastered) {
        done.add(sk.id);
      } else if (!firstIncomplete) {
        firstIncomplete = sk.id;
      }
    }

    return { activeSkillId: firstIncomplete, completedIds: done };
  }, [skills, metricsBySkillId]);

  const activeSkill = useMemo(
    () => skills.find((sk) => sk.id === activeSkillId) ?? skills[0] ?? null,
    [skills, activeSkillId]
  );

  const dueMistakesCount = overview?.due_mistakes_count ?? 0;

  const watermarkText =
    formatStudentDisplayName(profile?.full_name) || user?.email || null;

  if (isMawhibaExam) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <MawhibaHubSection
          onStartMode={({ levelId, mode, domainId, readAloud }) => {
            const params = new URLSearchParams({
              track: 'mawhiba',
              level: levelId,
              mode,
              readAloud: String(readAloud),
            });
            if (domainId) params.set('domain', domainId);
            navigate(`/practice?${params.toString()}`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-8">
      <main className="mx-auto max-w-3xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {selectedSkill && hasResolvedExamId ? (
          <Suspense
            fallback={
              <Card
                padding="lg"
                className="flex flex-col items-center justify-center gap-3 border-[#E2E8F0] bg-white py-14 text-center"
              >
                <Loader2 className="h-7 w-7 animate-spin text-[var(--brand-primary)]" />
                <p className="text-sm font-semibold text-slate-600">جارٍ تحميل المهارة...</p>
              </Card>
            }
          >
            <SkillCapsuleJourney
              examId={activeExam!.id}
              examSlug={activeExam!.slug}
              examTitleAr={examTitleAr}
              skill={selectedSkill}
              allSkills={skills.filter((sk) => sk.section_id === selectedSkill.section_id)}
              skillQuestionCount={
                skillQuestionCountsQuery.isSuccess
                  ? (skillQuestionCounts[selectedSkill.id] ?? 0)
                  : null
              }
              onSelectSkill={(sk) => openSkillCapsule(sk, 'foundation')}
              initialStage={capsuleInitialStage}
              stageRequestKey={stageRequestKey}
              currentReadinessPct={readinessPct}
              studentName={formatStudentDisplayName(profile?.full_name)}
              watermarkText={watermarkText}
              backLabel={skillBackLabel}
              onStageChange={handleCapsuleStageChange}
              onExit={handleExitSkillCapsule}
            />
          </Suspense>
        ) : (
          <div className="space-y-4">
            {/* Minimalist Track Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-lg font-extrabold text-[#090D16] sm:text-xl">
                {examTitleAr}
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  startIcon={<KeyRound className="h-4 w-4" />}
                  onClick={() => setIsRedeemOpen(true)}
                >
                  {hasActiveSubscription ? 'اشتراكي / تفعيل كود' : 'تفعيل كود'}
                </Button>
              </div>
            </div>

            {/* Single Focused Action Card (Zero-Clutter Student Entry) */}
            <Card
              padding="md"
              className="border-[var(--brand-primary)]/30 bg-gradient-to-b from-[var(--brand-soft)]/45 to-white shadow-xs"
            >
              <div className="flex flex-col justify-between gap-3 text-start sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" size="sm" icon={<Sparkles className="h-3 w-3" />}>
                      مهمتك الحالية
                    </Badge>
                    <Link
                      to="/labs"
                      data-testid="main-nav-labs-link"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                    >
                      المختبرات
                    </Link>
                    {dueMistakesCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => navigate('/mistakes')}
                        className="text-xs font-bold text-amber-800 underline hover:text-amber-900"
                      >
                        لديك {dueMistakesCount} أخطاء جاهزة للمراجعة
                      </button>
                    ) : null}
                  </div>
                  <h2 className="text-base font-extrabold text-[#090D16] sm:text-lg">
                    {activeSkill
                      ? isTahsiliExam
                        ? getTahsiliSkillMeta({
                            slug: activeSkill.slug,
                            titleAr: normalizeTahsiliHeader(activeSkill.title_ar),
                            axisAr: activeSkill.axis_ar,
                          }).topicTitleAr
                        : stripAnswerHintSuffix(activeSkill.title_ar)
                      : 'ابدأ خطتك التدريبية اليومية'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {activeSkill && isTahsiliExam
                      ? getTahsiliSkillMeta({
                          slug: activeSkill.slug,
                          titleAr: normalizeTahsiliHeader(activeSkill.title_ar),
                          axisAr: activeSkill.axis_ar,
                        }).summaryAr
                      : activeSkill &&
                          skillQuestionCountsQuery.isSuccess &&
                          (skillQuestionCounts[activeSkill.id] ?? 0) > 0
                        ? `شرح سريع للمهارة مع ${skillQuestionCounts[activeSkill.id]} أسئلة تطبيقية مباشرة دون تشتيت.`
                        : 'شرح سريع للمهارة مع أسئلة تطبيقية مباشرة دون تشتيت.'}
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  className="shrink-0"
                  startIcon={<Play className="h-4 w-4 fill-current" />}
                  onClick={() => {
                    if (activeSkill) {
                      openSkillCapsule(activeSkill, 'foundation');
                    } else {
                      navigate('/practice');
                    }
                  }}
                >
                  ابدأ الآن
                </Button>
              </div>
            </Card>

            {/* Collapsible Secondary Tools: Study Plan & Guarantee Tracker */}
            <details className="group rounded-2xl border border-[#E2E8F0] bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-extrabold text-slate-700 hover:text-[#090D16] sm:text-sm">
                <span>خطة الدراسة اليومية (اختياري)</span>
                <span className="text-xs font-semibold text-[var(--brand-primary)] group-open:hidden">
                  عرض ▾
                </span>
                <span className="hidden text-xs font-semibold text-slate-500 group-open:inline">
                  إخفاء ▴
                </span>
              </summary>
              <div className="border-t border-[#E2E8F0] p-4">
                <StudyPlanCard key={activeExam?.id ?? 'default'} />
              </div>
            </details>
            {/* Section Filter Bar for Skills Map (hidden for STEP since its 4 weighted sections are the parent cards below) */}
            {!isStepExam && sections.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSectionId('all')}
                  className={[
                    'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                    selectedSectionId === 'all'
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  جميع الأقسام ({`${skills.length} مهارة`})
                </button>
                {sections.map((sec) => {
                  const secCount = skills.filter((s) => s.section_id === sec.id).length;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={[
                        'min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors',
                        selectedSectionId === sec.id
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      {isTahsiliExam && sec.title_ar === 'الأحياء'
                        ? 'الأحياء وعلوم البيئة'
                        : sec.title_ar}{' '}
                      ({`${secCount} مهارة`})
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Hierarchical Vertical Live Path (Parent Skill -> Collapsible Sub-skills) */}
            {examsLoading || skillsQuery.isLoading ? (
              <Card padding="lg" className="flex flex-col items-center justify-center gap-3 border-[#E2E8F0] bg-white py-14 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--brand-primary)]" />
                <p className="text-sm font-semibold text-slate-600">جارٍ تحميل خريطة المهارات...</p>
              </Card>
            ) : parentGroups.length === 0 ? (
              <Card padding="lg" className="border-[#E2E8F0] bg-white text-center text-sm text-slate-600">
                لا توجد مهارات مضافة لهذا القسم حتى الآن.
              </Card>
            ) : (
              <div className="relative space-y-4 ps-6 sm:ps-8">
                {/* Connecting Vertical Spine */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-6 start-[15px] top-6 w-0.5 bg-[#E2E8F0] sm:start-[19px]"
                />

                {parentGroups.map((group, groupIdx) => {
                  const completedInGroup = group.skills.filter((sk) =>
                    completedIds.has(sk.id)
                  ).length;
                  const isGroupCompleted =
                    group.skills.length > 0 && completedInGroup === group.skills.length;
                  const isGroupActive = group.skills.some((sk) => sk.id === activeSkillId);
                  const isExpanded = expandedParentKeys.has(group.key);

                  return (
                    <div key={group.key} className="relative">
                      {/* Path Node Indicator */}
                      <span
                        aria-hidden="true"
                        className={[
                          'absolute -start-6 top-7 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-all sm:-start-8 sm:h-9 sm:w-9',
                          isGroupCompleted
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : isGroupActive
                              ? 'border-[var(--brand-primary)] bg-white text-[var(--brand-primary)] ring-4 ring-[var(--brand-ring)]'
                              : 'border-[#CBD5E1] bg-white text-slate-500',
                        ].join(' ')}
                      >
                        {isGroupCompleted ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <bdi
                            dir="ltr"
                            style={{ unicodeBidi: 'isolate' }}
                            className={`tabular-nums ${isGatExam ? '' : 'font-en'}`.trim()}
                          >
                            {fmtGat(String(groupIdx + 1))}
                          </bdi>
                        )}
                      </span>

                      <div
                        className={[
                          'overflow-hidden rounded-2xl border bg-white transition-all',
                          isGroupCompleted
                            ? 'border-emerald-200 bg-emerald-50/25'
                            : isGroupActive
                              ? 'border-[var(--brand-primary)] shadow-[0_8px_24px_var(--brand-ring)]'
                              : 'border-[#E2E8F0]',
                        ].join(' ')}
                      >
                        {/* Parent Skill Dropdown Trigger */}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleParentGroup(group.key)}
                          className="flex w-full items-center justify-between gap-3 p-4 text-start transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] sm:p-5"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-sm font-extrabold text-[#090D16] sm:text-base">
                                {group.titleAr}
                              </h2>
                              {group.weightLabel ? (
                                <Badge variant="info" size="sm">
                                  <bdi
                                    dir="ltr"
                                    style={{ unicodeBidi: 'isolate' }}
                                    className="font-en tabular-nums"
                                  >
                                    {group.weightLabel}
                                  </bdi>
                                </Badge>
                              ) : null}
                              {isGroupActive ? (
                                <Badge
                                  variant="primary"
                                  size="sm"
                                  icon={<Sparkles className="h-3 w-3" />}
                                >
                                  مسارك الحالي
                                </Badge>
                              ) : isGroupCompleted ? (
                                <Badge variant="success" size="sm">
                                  مكتملة ✓
                                </Badge>
                              ) : null}
                            </div>

                            <p className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-600">
                              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="tabular-nums">
                                {fmtGat(String(group.skills.length))}
                              </bdi>
                              <span>مهارات فرعية</span>
                              <bdi
                                aria-hidden="true"
                                style={{ unicodeBidi: 'isolate' }}
                                className="mx-1 inline-block text-slate-400"
                              >
                                •
                              </bdi>
                              <span>مكتمل</span>
                              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="tabular-nums">
                                {fmtGat(String(completedInGroup))}
                              </bdi>
                              <span>من</span>
                              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="tabular-nums">
                                {fmtGat(String(group.skills.length))}
                              </bdi>
                            </p>
                          </div>

                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
                            <span className="hidden sm:inline">
                              {isExpanded ? 'إخفاء المهارات' : 'عرض المهارات الفرعية'}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                            )}
                          </span>
                        </button>

                        {/* Collapsible Sub-skills List */}
                        {isExpanded ? (
                          <div className="space-y-2 border-t border-slate-100 bg-slate-50/50 p-3 sm:p-4">
                            {group.skills.map((skill) => {
                              const metric = metricsBySkillId[skill.id];
                              const isCompleted = completedIds.has(skill.id);
                              const isActive = skill.id === activeSkillId;
                              const hasVideo = Boolean(skill.video_url?.trim());
                              const mastery = getSkillMasteryBadge(metric);
                              const tahsiliMeta = isTahsiliExam
                                ? getTahsiliSkillMeta({
                                    slug: skill.slug,
                                    titleAr: skill.title_ar,
                                    axisAr: skill.axis_ar,
                                  })
                                : null;

                              const matchedLab = !isStepExam
                                ? resolveSkillLab({
                                    track: examSlugLower,
                                    skillId: skill.id,
                                    skillTitle: skill.title_ar,
                                    skillSlug: skill.slug,
                                    subject: skill.axis_ar,
                                  })
                                : null;

                              return (
                                <div key={skill.id} className="flex items-stretch gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openSkillCapsule(skill, 'questions')}
                                    className={[
                                      'group flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border bg-white p-3.5 text-start transition-all hover:border-[var(--brand-border)] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]',
                                      isCompleted
                                        ? 'border-emerald-200 bg-emerald-50/40'
                                        : isActive
                                          ? 'border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]/30'
                                          : 'border-slate-200',
                                    ].join(' ')}
                                  >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h3 className="text-xs font-extrabold text-[#090D16] sm:text-sm">
                                        {tahsiliMeta
                                          ? tahsiliMeta.topicTitleAr
                                          : stripAnswerHintSuffix(skill.title_ar)}
                                      </h3>

                                      {isActive ? (
                                        <Badge
                                          variant="primary"
                                          size="sm"
                                          icon={<Sparkles className="h-3 w-3" />}
                                        >
                                          {fmtGat('+1.5% عند الإتقان')}
                                        </Badge>
                                      ) : isCompleted ? (
                                        <Badge variant="success" size="sm">
                                          مكتملة ✓
                                        </Badge>
                                      ) : null}
                                      {mastery && !isCompleted ? (
                                        <Badge variant={mastery.variant} size="sm">
                                          {mastery.label}
                                        </Badge>
                                      ) : null}
                                    </div>

                                    {tahsiliMeta ? (
                                      <p className="line-clamp-1 text-[11px] font-medium text-slate-500">
                                        {tahsiliMeta.summaryAr}
                                      </p>
                                    ) : null}

                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 sm:text-xs">
                                      {hasVideo ? (
                                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)]">
                                          <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>فيديو شرح في دقيقة</span>
                                        </span>
                                      ) : null}
                                      {metric && metric.attempts_count > 0 ? (
                                        <span className="inline-flex items-center gap-1">
                                          <span>دقتك:</span>
                                          <bdi
                                            dir="ltr"
                                            style={{ unicodeBidi: 'isolate' }}
                                            className="font-mono font-semibold tabular-nums"
                                          >
                                            {isGatExam
                                              ? fmtGat(
                                                  `${Math.round(
                                                    (metric.correct_count / metric.attempts_count) * 100
                                                  )}%`
                                                )
                                              : `${Math.round(
                                                  (metric.correct_count / metric.attempts_count) * 100
                                                )}%`}
                                          </bdi>
                                          <span>(</span>
                                          <bdi
                                            dir="ltr"
                                            style={{ unicodeBidi: 'isolate' }}
                                            className="font-mono tabular-nums"
                                          >
                                            {isGatExam
                                              ? fmtGat(String(metric.attempts_count))
                                              : metric.attempts_count}
                                          </bdi>
                                          <span>أسئلة)</span>
                                        </span>
                                      ) : skillQuestionCountsQuery.isSuccess ? (
                                        (skillQuestionCounts[skill.id] ?? 0) > 0 ? (
                                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                                            <bdi
                                              dir="ltr"
                                              style={{ unicodeBidi: 'isolate' }}
                                              className="font-mono tabular-nums"
                                            >
                                              {skillQuestionCounts[skill.id]}
                                            </bdi>
                                            <span>سؤال متاح</span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                            تأسيس ومراجعة
                                          </span>
                                        )
                                      ) : (
                                        <span>جاهز للتدريب</span>
                                      )}
                                    </div>
                                  </div>

                                  <span
                                    className={[
                                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                                      isCompleted
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : isActive
                                          ? 'bg-[var(--brand-primary)] text-white'
                                          : 'bg-slate-100 text-slate-600 group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand-primary)]',
                                    ].join(' ')}
                                  >
                                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                                  </span>
                                </button>
                                {matchedLab ? (
                                  <Link
                                    to={`/labs/${matchedLab.id}`}
                                    title={`مختبر: ${matchedLab.titleAr}`}
                                    aria-label={`افتح مختبر ${matchedLab.titleAr}`}
                                    className="inline-flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 text-[10px] font-extrabold text-[#059669] transition hover:border-[#059669] hover:bg-emerald-50"
                                  >
                                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                                    <span>مختبر</span>
                                  </Link>
                                ) : null}
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <SmartHubModal
        isOpen={isRedeemOpen}
        onClose={() => setIsRedeemOpen(false)}
        title="تفعيل كود الاشتراك"
      >
        {isRedeemOpen ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-primary)]" />
                <span>جارٍ التحميل...</span>
              </div>
            }
          >
            <AccessCodeRedemptionCard
              daysRemaining={calculateDaysRemaining(profile?.target_exam_date)}
              examId={activeExam?.id ?? null}
            />
          </Suspense>
        ) : null}
      </SmartHubModal>
    </div>
  );
}
