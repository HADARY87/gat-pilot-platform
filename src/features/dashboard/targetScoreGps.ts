// ============================================================================
// Target-Score GPS Engine (Phase 5)
// Adaptive daily route planner per active exam with dual persistence &
// calm, no-blame automatic route recalculation.
// ============================================================================

import type { StudentAnalyticsOverview } from '../../types/domain';
import { calculateDaysRemaining } from './dailyPlanGenerator';
import { computePredictedScoreSummary } from './predictedScore';

export const TARGET_SCORE_PRESETS = [85, 90, 95, 98] as const;
export const DAILY_MINUTES_PRESETS = [15, 30, 45, 60] as const;

export interface TargetScoreGpsSettings {
  targetScore: number;
  examDate: string | null;
  dailyMinutes: number;
}

export interface GpsActivitySnapshot {
  todayAttempts: number;
  yesterdayAttempts: number;
  hasPriorHistory: boolean;
}

export interface GpsRouteStep {
  id: 'mistakes' | 'weak_skill' | 'sprint';
  titleAr: string;
  subtitleAr: string;
  minutes: number;
  route: string;
  completed: boolean;
  ctaLabelAr: string;
}

export interface TargetScoreGpsPlan {
  settings: TargetScoreGpsSettings;
  daysRemaining: number | null;
  predictedScore: number;
  hasScoreData: boolean;
  scoreGap: number;
  todayAttempts: number;
  todayTargetQuestions: number;
  dailyProgressPct: number;
  steps: GpsRouteStep[];
  nextStep: GpsRouteStep;
  recalculated: boolean;
  recalculateMessageAr: string | null;
  recommendedRescueMinutes: number;
}

const STORAGE_PREFIX = 'gat_pilot_gps_v1_';

export function getDefaultExamDate(daysFromNow = 60): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultGpsSettings(fallbackExamDate?: string | null): TargetScoreGpsSettings {
  return {
    targetScore: 90,
    examDate: fallbackExamDate || getDefaultExamDate(60),
    dailyMinutes: 30,
  };
}

export function readLocalGpsSettings(
  examKey: string,
  fallbackExamDate?: string | null
): TargetScoreGpsSettings {
  const defaults = getDefaultGpsSettings(fallbackExamDate);
  if (typeof window === 'undefined') {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${examKey}`);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<TargetScoreGpsSettings>;
    const targetScore =
      typeof parsed.targetScore === 'number' && parsed.targetScore >= 50 && parsed.targetScore <= 100
        ? Math.round(parsed.targetScore)
        : defaults.targetScore;
    const dailyMinutes =
      typeof parsed.dailyMinutes === 'number' && parsed.dailyMinutes >= 10 && parsed.dailyMinutes <= 180
        ? Math.round(parsed.dailyMinutes)
        : defaults.dailyMinutes;
    const examDate =
      typeof parsed.examDate === 'string' && parsed.examDate.trim().length > 0
        ? parsed.examDate.trim()
        : defaults.examDate;

    return { targetScore, examDate, dailyMinutes };
  } catch {
    return defaults;
  }
}

export function saveLocalGpsSettings(examKey: string, settings: TargetScoreGpsSettings): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${examKey}`, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures safely
  }
}

export interface BuildGpsPlanInput {
  settings: TargetScoreGpsSettings;
  overview: StudentAnalyticsOverview | undefined;
  activity: GpsActivitySnapshot;
}

export function buildTargetScoreGpsPlan({
  settings,
  overview,
  activity,
}: BuildGpsPlanInput): TargetScoreGpsPlan {
  const daysRemaining = calculateDaysRemaining(settings.examDate);
  const predictedSummary = computePredictedScoreSummary(overview);

  const predictedScore = predictedSummary.hasData ? predictedSummary.predictedScore : 0;
  const scoreGap = predictedSummary.hasData
    ? Math.max(0, settings.targetScore - predictedScore)
    : 0;

  // Calm Auto-Recalculate trigger: student has history, missed yesterday, and hasn't started today yet
  const recalculated = Boolean(
    activity.hasPriorHistory &&
      activity.yesterdayAttempts === 0 &&
      activity.todayAttempts === 0 &&
      (daysRemaining === null || daysRemaining > 0)
  );

  // Target questions for today scaled cleanly to dailyMinutes (~0.5 q/min, gentle +15% if recalculated & close)
  const baseQuestions = Math.max(5, Math.round(settings.dailyMinutes * 0.5));
  const paceMultiplier =
    recalculated && daysRemaining !== null && daysRemaining <= 21 ? 1.15 : 1;
  const todayTargetQuestions = Math.min(40, Math.max(5, Math.round(baseQuestions * paceMultiplier)));

  const dailyProgressPct = Math.min(
    100,
    Math.round((activity.todayAttempts / todayTargetQuestions) * 100)
  );

  // Split dailyMinutes across 3 actionable steps
  const mistakeMinutes = Math.max(4, Math.round(settings.dailyMinutes * 0.3));
  const sprintMinutes = settings.dailyMinutes <= 15 ? 3 : 5;
  const weakSkillMinutes = Math.max(6, settings.dailyMinutes - mistakeMinutes - sprintMinutes);

  const dueMistakesCount = overview?.due_mistakes_count ?? 0;

  // Pick top weakest skill (preferring attempted skills first)
  const skills = overview?.skill_metrics ?? [];
  const attemptedWeak = skills.find((s) => s.attempts_count > 0);
  const topWeakSkill = attemptedWeak ?? skills[0];
  const topWeakSkillName = topWeakSkill?.skill_title_ar ?? 'أضعف مهارة لديك';

  const mistakesStep: GpsRouteStep = {
    id: 'mistakes',
    titleAr: 'مراجعة الأخطاء المستحقة',
    subtitleAr:
      dueMistakesCount > 0
        ? `${dueMistakesCount} سؤال في خزنة الأخطاء جاهز لتثبيته`
        : 'خزنة أخطائك نظيفة — استمر في التقدّم',
    minutes: mistakeMinutes,
    route: '/mistakes',
    completed: dueMistakesCount === 0 && activity.todayAttempts > 0,
    ctaLabelAr: dueMistakesCount > 0 ? 'راجع الآن' : 'تصفّح الخزنة',
  };

  const weakSkillStep: GpsRouteStep = {
    id: 'weak_skill',
    titleAr: `تدريب مركّز: ${topWeakSkillName}`,
    subtitleAr: `ارفع دقتك وسرعتك في أهم مهارة مؤثرة على درجتك`,
    minutes: weakSkillMinutes,
    route: '/practice/daily-plan',
    completed: activity.todayAttempts >= Math.ceil(todayTargetQuestions * 0.7),
    ctaLabelAr: 'ابدأ التدريب',
  };

  const sprintStep: GpsRouteStep = {
    id: 'sprint',
    titleAr: 'سبرنت السرعة (5 أسئلة)',
    subtitleAr: 'اختم يومك بجولة سريعة ترفع لياقة الحل تحت الضغط',
    minutes: sprintMinutes,
    route: '/practice/sprint',
    completed: activity.todayAttempts >= 5 && dailyProgressPct >= 100,
    ctaLabelAr: 'انطلق للسبرنت',
  };

  const steps: GpsRouteStep[] = [mistakesStep, weakSkillStep, sprintStep];
  const nextStep = steps.find((step) => !step.completed) ?? steps[0];

  const recalculateMessageAr = recalculated
    ? 'يوم مزدحم؟ أعدنا حساب مسارك تلقائياً ليناسب الأيام المتبقية بهدوء — ابدأ بجلسة إنقاذ 5 دقائق لتحافظ على حماسك!'
    : null;

  return {
    settings,
    daysRemaining,
    predictedScore,
    hasScoreData: predictedSummary.hasData,
    scoreGap,
    todayAttempts: activity.todayAttempts,
    todayTargetQuestions,
    dailyProgressPct,
    steps,
    nextStep,
    recalculated,
    recalculateMessageAr,
    recommendedRescueMinutes: 5,
  };
}
