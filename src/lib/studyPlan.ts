// ============================================================================
// Active-Exam Scoped Student Study Plan & Reminder Helpers
// Strictly student-owned (zero parent-reporting logic)
// ============================================================================

import type { SkillPerformanceMetric } from '../types/domain';

export const QUICK_DIAGNOSTIC_QUESTION_COUNT = 10;

const STORAGE_PREFIX = 'alsafwa_study_plan_v1:';
const MIN_DAILY_MINUTES = 15;
const MAX_DAILY_MINUTES = 120;
const DEFAULT_REMINDER_TIME = '19:00';

export type WebPushPermissionState = NotificationPermission | 'unsupported';

export interface QuickDiagnosticResult {
  totalQuestions: number;
  correctCount: number;
  accuracyPct: number;
  completedAt: string;
}

export interface PriorityWeakSkill {
  skillId: string;
  titleAr: string;
  accuracyPct: number;
  attemptsCount: number;
  weaknessWeight: number;
}

export interface StudentStudyPlan {
  examId: string;
  examSlug: string;
  examTitleAr: string;
  accuracyPct: number;
  dailyMinutes: number;
  dailyHours: number;
  targetDays: number;
  targetExamDate: string | null;
  reminderTime: string;
  priorityWeakSkills: PriorityWeakSkill[];
  inAppReminderEnabled: boolean;
  webPushPermission: WebPushPermissionState;
  emailReminderEnabled: boolean;
  emailAddress: string;
  lastDiagnostic: QuickDiagnosticResult | null;
  updatedAt: string;
}

export interface BuildStudyPlanInput {
  examId: string;
  examSlug: string;
  examTitleAr: string;
  accuracyPct: number;
  targetExamDate?: string | null;
  skillMetrics?: SkillPerformanceMetric[];
  existingPlan?: StudentStudyPlan | null;
  lastDiagnostic?: QuickDiagnosticResult | null;
  defaultEmail?: string | null;
  preserveCustomMinutes?: boolean;
}

export const DAILY_MINUTE_PRESETS = [15, 30, 45, 60, 90] as const;

export function clampDailyMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 30;
  return Math.max(MIN_DAILY_MINUTES, Math.min(MAX_DAILY_MINUTES, Math.round(minutes)));
}

export function normalizeReminderTime(value: string | null | undefined): string {
  if (!value) return DEFAULT_REMINDER_TIME;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? `${match[1]}:${match[2]}` : DEFAULT_REMINDER_TIME;
}

/**
 * Computes target preparation days from the student's exam date,
 * or recommends an appropriate horizon based on diagnostic accuracy.
 */
export function computeTargetDays(
  targetExamDate?: string | null,
  accuracyPct?: number
): number {
  if (targetExamDate) {
    const parsed = new Date(`${targetExamDate}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((parsed.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
      if (diffDays > 0) {
        return Math.max(7, Math.min(180, diffDays));
      }
    }
  }

  const acc = Number.isFinite(accuracyPct) ? Number(accuracyPct) : 65;
  if (acc < 50) return 60;
  if (acc < 70) return 45;
  if (acc < 85) return 30;
  return 21;
}

/**
 * Recommends daily study minutes (15..120, rounded to nearest 5 min)
 * based on diagnostic accuracy and remaining target days.
 */
export function computeRecommendedDailyMinutes(
  accuracyPct: number,
  targetDays: number
): number {
  const safeAcc = Math.max(0, Math.min(100, Number.isFinite(accuracyPct) ? accuracyPct : 65));
  const safeDays = Math.max(7, Number.isFinite(targetDays) ? targetDays : 30);

  let baseMinutes: number;
  if (safeAcc < 45) {
    baseMinutes = 75;
  } else if (safeAcc < 65) {
    baseMinutes = 60;
  } else if (safeAcc < 80) {
    baseMinutes = 45;
  } else if (safeAcc < 90) {
    baseMinutes = 30;
  } else {
    baseMinutes = 20;
  }

  const urgencyBonus = safeDays <= 14 ? 20 : safeDays <= 30 ? 10 : 0;
  const rounded = Math.round((baseMinutes + urgencyBonus) / 5) * 5;
  return clampDailyMinutes(rounded);
}

/**
 * Formats daily study minutes into concise Arabic (minutes and hours).
 */
export function formatDailyStudyDurationAr(dailyMinutes: number): string {
  const mins = clampDailyMinutes(dailyMinutes);
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;

  if (hours === 0) {
    return `${mins} دقيقة / يوم`;
  }

  const hourLabel = hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`;
  if (rem === 0) {
    return `${hourLabel} / يوم`;
  }
  return `${hourLabel} و${rem} دقيقة / يوم`;
}

/**
 * Extracts top priority weak skills from the active exam's analytics metrics.
 */
export function extractPriorityWeakSkills(
  skillMetrics: SkillPerformanceMetric[] = [],
  maxCount = 3
): PriorityWeakSkill[] {
  const attempted = skillMetrics.filter((m) => m.attempts_count > 0);
  const source = attempted.length > 0 ? attempted : skillMetrics;

  return [...source]
    .sort((a, b) => {
      if (b.weakness_weight !== a.weakness_weight) {
        return b.weakness_weight - a.weakness_weight;
      }
      const accA = a.attempts_count > 0 ? a.correct_count / a.attempts_count : 1;
      const accB = b.attempts_count > 0 ? b.correct_count / b.attempts_count : 1;
      return accA - accB;
    })
    .slice(0, maxCount)
    .map((m) => {
      const accuracyPct =
        m.attempts_count > 0 ? Math.round((m.correct_count / m.attempts_count) * 100) : 0;
      return {
        skillId: m.skill_id,
        titleAr: m.skill_title_ar,
        accuracyPct,
        attemptsCount: m.attempts_count,
        weaknessWeight: m.weakness_weight,
      };
    });
}

/**
 * Computes a QuickDiagnosticResult for a 10-question diagnostic check.
 */
export function createQuickDiagnosticResult(
  correctCount: number,
  totalQuestions = QUICK_DIAGNOSTIC_QUESTION_COUNT
): QuickDiagnosticResult {
  const safeTotal = Math.max(1, Math.round(totalQuestions));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(correctCount)));
  const accuracyPct = Math.round((safeCorrect / safeTotal) * 100);
  return {
    totalQuestions: safeTotal,
    correctCount: safeCorrect,
    accuracyPct,
    completedAt: new Date().toISOString(),
  };
}

/**
 * Safely checks Web Push / Browser Notification support without throwing on unsupported platforms.
 */
export function getWebPushPermissionState(): WebPushPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Requests browser Notification permission with safe fallback when unsupported.
 */
export async function requestWebPushPermission(): Promise<WebPushPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch {
    return 'unsupported';
  }
}

/**
 * Builds or updates a StudentStudyPlan strictly scoped to the active exam.
 */
export function buildStudyPlanFromDiagnostic(input: BuildStudyPlanInput): StudentStudyPlan {
  const safeAccuracy = Math.max(0, Math.min(100, Math.round(input.accuracyPct)));
  const targetExamDate = input.targetExamDate ?? input.existingPlan?.targetExamDate ?? null;
  const targetDays = computeTargetDays(targetExamDate, safeAccuracy);
  const recommendedMinutes = computeRecommendedDailyMinutes(safeAccuracy, targetDays);
  const dailyMinutes =
    input.preserveCustomMinutes && input.existingPlan
      ? clampDailyMinutes(input.existingPlan.dailyMinutes)
      : recommendedMinutes;

  const priorityWeakSkills =
    input.skillMetrics && input.skillMetrics.length > 0
      ? extractPriorityWeakSkills(input.skillMetrics)
      : input.existingPlan?.priorityWeakSkills ?? [];

  return {
    examId: input.examId,
    examSlug: input.examSlug,
    examTitleAr: input.examTitleAr,
    accuracyPct: safeAccuracy,
    dailyMinutes,
    dailyHours: Number((dailyMinutes / 60).toFixed(2)),
    targetDays,
    targetExamDate,
    reminderTime: normalizeReminderTime(input.existingPlan?.reminderTime),
    priorityWeakSkills,
    inAppReminderEnabled: input.existingPlan?.inAppReminderEnabled ?? true,
    webPushPermission: getWebPushPermissionState(),
    emailReminderEnabled: input.existingPlan?.emailReminderEnabled ?? false,
    emailAddress: input.existingPlan?.emailAddress ?? input.defaultEmail ?? '',
    lastDiagnostic: input.lastDiagnostic ?? input.existingPlan?.lastDiagnostic ?? null,
    updatedAt: new Date().toISOString(),
  };
}

function getStorageKey(examKey: string): string {
  return `${STORAGE_PREFIX}${examKey.toLowerCase().trim()}`;
}

export function loadStudyPlan(examKey: string): StudentStudyPlan | null {
  if (typeof window === 'undefined' || !examKey) return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(examKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentStudyPlan>;
    if (!parsed || typeof parsed.examSlug !== 'string') return null;
    const dailyMinutes = clampDailyMinutes(Number(parsed.dailyMinutes ?? 30));
    return {
      examId: String(parsed.examId ?? ''),
      examSlug: parsed.examSlug,
      examTitleAr: String(parsed.examTitleAr ?? ''),
      accuracyPct: Math.max(0, Math.min(100, Number(parsed.accuracyPct ?? 0))),
      dailyMinutes,
      dailyHours: Number((dailyMinutes / 60).toFixed(2)),
      targetDays: Math.max(7, Number(parsed.targetDays ?? 30)),
      targetExamDate: parsed.targetExamDate ?? null,
      reminderTime: normalizeReminderTime(parsed.reminderTime),
      priorityWeakSkills: Array.isArray(parsed.priorityWeakSkills)
        ? parsed.priorityWeakSkills
        : [],
      inAppReminderEnabled: Boolean(parsed.inAppReminderEnabled ?? true),
      webPushPermission: getWebPushPermissionState(),
      emailReminderEnabled: Boolean(parsed.emailReminderEnabled ?? false),
      emailAddress: typeof parsed.emailAddress === 'string' ? parsed.emailAddress : '',
      lastDiagnostic: parsed.lastDiagnostic ?? null,
      updatedAt: String(parsed.updatedAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function saveStudyPlan(plan: StudentStudyPlan): void {
  if (typeof window === 'undefined') return;
  const key = plan.examSlug || plan.examId;
  if (!key) return;
  try {
    const sanitized: StudentStudyPlan = {
      ...plan,
      dailyMinutes: clampDailyMinutes(plan.dailyMinutes),
      dailyHours: Number((clampDailyMinutes(plan.dailyMinutes) / 60).toFixed(2)),
      reminderTime: normalizeReminderTime(plan.reminderTime),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getStorageKey(key), JSON.stringify(sanitized));
  } catch {
    // Graceful no-op in private browsing or restricted storage environments
  }
}

function formatGoogleCalendarLocalDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}${month}${day}T${hours}${minutes}00`;
}

/**
 * Generates a one-click Google Calendar template URL for the student's daily study block.
 */
export function buildGoogleCalendarStudyUrl(plan: StudentStudyPlan): string {
  const normalizedTime = normalizeReminderTime(plan.reminderTime);
  const [hourStr, minuteStr] = normalizedTime.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);

  const start = new Date();
  start.setSeconds(0, 0);
  start.setHours(hour, minute, 0, 0);
  if (start.getTime() <= Date.now()) {
    start.setDate(start.getDate() + 1);
  }

  const end = new Date(start.getTime() + clampDailyMinutes(plan.dailyMinutes) * 60 * 1000);

  const weakList =
    plan.priorityWeakSkills.length > 0
      ? plan.priorityWeakSkills.map((s) => `• ${s.titleAr}`).join('\n')
      : '• تدريب يومي متوازن على مهارات الاختبار';

  const title = `جلسة تدريب يومية — ${plan.examTitleAr}`;
  const details = [
    `خطتك اليومية في منصة الصفوة (${formatDailyStudyDurationAr(plan.dailyMinutes)}).`,
    `المدة المستهدفة: ${plan.targetDays} يوماً.`,
    'مهارات الأولوية:',
    weakList,
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    details,
    dates: `${formatGoogleCalendarLocalDateTime(start)}/${formatGoogleCalendarLocalDateTime(end)}`,
    recur: 'RRULE:FREQ=DAILY',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Computes whole calendar days remaining from today (local midnight) until `targetExamDate` (`YYYY-MM-DD`).
 */
export function calculateDaysRemaining(targetExamDate: string | null | undefined): number | null {
  if (!targetExamDate) {
    return null;
  }

  const target = new Date(`${targetExamDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - todayStart.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}
