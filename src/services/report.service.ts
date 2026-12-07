// ============================================================================
// Parent Report & Question Quality Control Service — Isolated Data Access Layer
// ============================================================================

import { env } from '../config/env';
import { supabase } from '../lib/supabaseClient';
import type {
  CreateQuestionReportInput,
  ParentReportSummary,
  QuestionReport,
  QuestionReportStatus,
  SkillPerformanceMetric,
  StudentAnalyticsOverview,
  UUID,
  WeakSkillSummary,
} from '../types/domain';

export const BRAND_NAME_AR = 'منصة الصفوة التعليمية';
export const OFFICIAL_SUPPORT_EMAIL = 'alsafwa.platform87@gmail.com';

/**
 * Single Source of Truth adapter: aligns a ParentReportSummary strictly with the active exam's
 * StudentAnalyticsOverview so Dashboard, Mistake Notebook, and Parent Portal show identical metrics.
 */
export function buildExamScopedParentReport(params: {
  baseReport: ParentReportSummary | null | undefined;
  overview: StudentAnalyticsOverview | undefined;
  studentName?: string | null;
  targetExamDate?: string | null;
  overrideSkillMetrics?: SkillPerformanceMetric[];
}): ParentReportSummary | null {
  const { baseReport, overview, studentName, targetExamDate, overrideSkillMetrics } = params;

  if (!overview && !baseReport) {
    return null;
  }

  if (!overview) {
    return baseReport ?? null;
  }

  const sourceSkills = overrideSkillMetrics ?? overview.skill_metrics;
  const weakestSkills: WeakSkillSummary[] = sourceSkills
    .filter((s) => s.attempts_count > 0)
    .slice(0, 3)
    .map((s) => ({
      skill_title: s.skill_title_ar,
      attempts_count: s.attempts_count,
      wrong_pct: Math.round(s.wrong_rate * 100),
    }));

  return {
    student_name: baseReport?.student_name || studentName || 'الطالب',
    target_exam_date: baseReport?.target_exam_date ?? targetExamDate ?? null,
    total_attempts: overview.total_attempts,
    accuracy_pct: overview.accuracy_pct,
    avg_time_sec: overview.avg_time_sec,
    estimated_score: overview.estimated_score,
    weakest_skills: weakestSkills,
  };
}

/**
 * Normalizes a Saudi or international phone number for `https://wa.me/<digits>`:
 * - Strips spaces, dashes, parentheses, and leading `+` or `00`.
 * - Converts local Saudi `05XXXXXXXX` (10 digits) or `5XXXXXXXX` (9 digits) -> `9665XXXXXXXX`.
 * - Fixes `96605XXXXXXXX` -> `9665XXXXXXXX`.
 * - Returns `''` when empty or invalid so `https://wa.me/?text=...` opens the contact picker.
 */
export function normalizeSaudiPhoneForWhatsApp(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('96605') && digits.length === 13) {
    digits = `966${digits.slice(4)}`;
  } else if (digits.startsWith('05') && digits.length === 10) {
    digits = `966${digits.slice(1)}`;
  } else if (digits.startsWith('5') && digits.length === 9) {
    digits = `966${digits}`;
  }

  return digits.length >= 10 ? digits : '';
}

/**
 * Privacy helper: extracts ONLY the student's first name for public read-only views.
 */
export function extractFirstName(fullName?: string | null): string {
  const cleaned = (fullName ?? '').trim();
  if (!cleaned) return 'الطالب';
  return cleaned.split(/\s+/)[0] || 'الطالب';
}

export interface StudentDailyReminderSettings {
  isEnabled: boolean;
  pdplConsentAccepted: boolean;
  studentWhatsapp: string;
  studentEmail: string;
  dailySendHourKsa: number;
  lastSentAt: string | null;
}

export const reportService = {
  /**
   * Fetches read-only Parent Report summary via `get_parent_report` SECURITY DEFINER RPC.
   * Works without login using the student's unguessable `parent_share_token` UUID.
   */
  async getParentReport(shareToken: UUID): Promise<ParentReportSummary | null> {
    const cleanToken = shareToken.trim();
    if (!cleanToken) {
      return null;
    }

    const { data, error } = await supabase.rpc('get_parent_report', {
      p_share_token: cleanToken,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      return null;
    }

    const raw = data as Record<string, unknown>;
    const rawSkills = Array.isArray(raw.weakest_skills) ? raw.weakest_skills : [];

    const weakestSkills: WeakSkillSummary[] = rawSkills.map((item) => {
      const entry = item as Record<string, unknown>;
      return {
        skill_title: String(entry.skill_title ?? ''),
        attempts_count: Number(entry.attempts_count ?? 0),
        wrong_pct: Number(entry.wrong_pct ?? 0),
      };
    });

    return {
      student_name: String(raw.student_name ?? 'طالب'),
      target_exam_date:
        raw.target_exam_date !== null && raw.target_exam_date !== undefined
          ? String(raw.target_exam_date)
          : null,
      total_attempts: Number(raw.total_attempts ?? 0),
      accuracy_pct: Number(raw.accuracy_pct ?? 0),
      avg_time_sec: Number(raw.avg_time_sec ?? 0),
      estimated_score: Number(raw.estimated_score ?? 50),
      weakest_skills: weakestSkills,
    };
  },

  /**
   * Builds the full shareable URL for the read-only Parent Report screen.
   */
  buildParentReportUrl(shareToken: UUID): string {
    return `${env.appBaseUrl}/report/${encodeURIComponent(shareToken.trim())}`;
  },

  /**
   * Builds a 1-click WhatsApp share deep link (`https://wa.me/...`) dynamically
   * from the user-entered phone number (normalized to 9665XXXXXXXX) and active exam title.
   */
  buildWhatsAppShareUrl(params: {
    shareToken: UUID;
    studentName?: string;
    examTitleAr?: string;
    parentPhone?: string | null;
  }): string {
    const reportUrl = this.buildParentReportUrl(params.shareToken);
    const displayName = extractFirstName(params.studentName);
    const examLabel = params.examTitleAr?.trim() || 'الاختبار التدريبي';
    const message = `${BRAND_NAME_AR}\nتقرير متابعة الأداء والتقدير التدريبي — ${examLabel} (${displayName}):\n${reportUrl}`;

    const phoneSegment = normalizeSaudiPhoneForWhatsApp(params.parentPhone);
    return `https://wa.me/${phoneSegment}?text=${encodeURIComponent(message)}`;
  },

  /**
   * Submits a student error report ("تبليغ عن خطأ في السؤال") into `public.question_reports`.
   */
  async submitQuestionReport({
    questionId,
    reason,
    notes = null,
  }: CreateQuestionReportInput): Promise<QuestionReport> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error(authError?.message ?? 'يرجى تسجيل الدخول لإرسال البلاغ.');
    }

    const { data, error } = await supabase
      .from('question_reports')
      .insert({
        question_id: questionId,
        user_id: user.id,
        reason,
        notes: notes?.trim() ? notes.trim() : null,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إرسال البلاغ.');
    }

    return data as QuestionReport;
  },

  // --------------------------------------------------------------------------
  // Admin-Only Report Moderation (Protected by RLS `is_admin`)
  // --------------------------------------------------------------------------

  async listQuestionReports(): Promise<QuestionReport[]> {
    const { data, error } = await supabase
      .from('question_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as QuestionReport[];
  },

  async updateQuestionReportStatus(
    reportId: UUID,
    status: QuestionReportStatus
  ): Promise<QuestionReport> {
    const { data, error } = await supabase
      .from('question_reports')
      .update({ status })
      .eq('id', reportId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر تحديث حالة البلاغ.');
    }

    return data as QuestionReport;
  },

  // --------------------------------------------------------------------------
  // Opt-In PDPL Student Daily Reminder (9:00 AM KSA) & Share Link Privacy
  // --------------------------------------------------------------------------

  async getStudentDailyReminder(userId?: UUID): Promise<StudentDailyReminderSettings | null> {
    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        targetUserId = user?.id;
      }
      if (!targetUserId) return null;

      const { data, error } = await supabase
        .from('parent_report_subscriptions')
        .select(
          'is_enabled, pdpl_consent_accepted, parent_whatsapp, parent_email, daily_send_hour_ksa, last_sent_at'
        )
        .eq('user_id', targetUserId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        isEnabled: Boolean(data.is_enabled),
        pdplConsentAccepted: Boolean(data.pdpl_consent_accepted),
        studentWhatsapp: String(data.parent_whatsapp ?? ''),
        studentEmail: String(data.parent_email ?? ''),
        dailySendHourKsa: Number(data.daily_send_hour_ksa ?? 9),
        lastSentAt: data.last_sent_at ? String(data.last_sent_at) : null,
      };
    } catch {
      return null;
    }
  },

  async saveStudentDailyReminder(
    input: {
      isEnabled: boolean;
      pdplConsentAccepted: boolean;
      studentWhatsapp: string;
      studentEmail: string;
    },
    userId?: UUID
  ): Promise<void> {
    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        targetUserId = user?.id;
      }
      if (!targetUserId) return;

      const normalizedPhone = normalizeSaudiPhoneForWhatsApp(input.studentWhatsapp);
      await supabase.from('parent_report_subscriptions').upsert(
        {
          user_id: targetUserId,
          parent_name: 'تذكير الطالب اليومي',
          parent_whatsapp: normalizedPhone || input.studentWhatsapp.trim() || null,
          parent_email: input.studentEmail.trim() || null,
          is_enabled: input.isEnabled && input.pdplConsentAccepted,
          is_locked_by_parent: false,
          pdpl_consent_accepted: input.pdplConsentAccepted,
          pdpl_consent_at: input.pdplConsentAccepted ? new Date().toISOString() : null,
          daily_send_hour_ksa: 9,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch {
      // Safe no-op if migration hasn't been applied yet; localStorage fallback stays active
    }
  },

  /**
   * Invalidates the current public read-only share link by regenerating `parent_share_token`
   * and setting a fresh 30-day expiration date.
   */
  async revokeAndRegenerateShareLink(userId?: UUID): Promise<{
    newToken: UUID;
    expiresAt: string;
  }> {
    const newExpiryIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Primary secure RPC
    try {
      const { data, error } = await supabase.rpc('revoke_parent_share_token');
      if (!error && data) {
        const raw = data as Record<string, unknown>;
        if (raw.parent_share_token) {
          return {
            newToken: String(raw.parent_share_token),
            expiresAt: raw.parent_share_expires_at
              ? String(raw.parent_share_expires_at)
              : newExpiryIso,
          };
        }
      }
    } catch {
      // Fall through to direct profile update
    }

    // 2. Fallback: direct authenticated profile update (allowed by "Users update own profile" RLS)
    let targetUserId = userId;
    if (!targetUserId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      targetUserId = user?.id;
    }
    if (!targetUserId) {
      throw new Error('يرجى تسجيل الدخول لإلغاء الرابط العام.');
    }

    const generatedToken =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        parent_share_token: generatedToken,
      })
      .eq('id', targetUserId);

    if (updateErr) {
      throw new Error(updateErr.message || 'تعذّر إلغاء وتحديث الرابط العام.');
    }

    return {
      newToken: generatedToken,
      expiresAt: newExpiryIso,
    };
  },

  async getLast24hActivitySummary(userId?: UUID): Promise<{
    questionsSolved: number;
    accuracyPct: number;
    studyMinutes: number;
  }> {
    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        targetUserId = user?.id;
      }
      if (!targetUserId) {
        return { questionsSolved: 0, accuracyPct: 0, studyMinutes: 0 };
      }

      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('question_attempts')
        .select('is_correct, time_spent_sec')
        .eq('user_id', targetUserId)
        .gte('created_at', sinceIso);

      if (error || !data) {
        return { questionsSolved: 0, accuracyPct: 0, studyMinutes: 0 };
      }

      const questionsSolved = data.length;
      const correctCount = data.filter((row) => Boolean(row.is_correct)).length;
      const accuracyPct =
        questionsSolved > 0 ? Math.round((correctCount / questionsSolved) * 100) : 0;
      const totalSec = data.reduce((sum, row) => sum + Number(row.time_spent_sec ?? 45), 0);
      const studyMinutes = Math.max(0, Math.round(totalSec / 60));

      return { questionsSolved, accuracyPct, studyMinutes };
    } catch {
      return { questionsSolved: 0, accuracyPct: 0, studyMinutes: 0 };
    }
  },

  buildLast24hWhatsAppShareUrl(params: {
    studentName: string;
    examTitleAr: string;
    questionsSolved: number;
    accuracyPct: number;
    studyMinutes: number;
    predictedScore: number;
    shareUrl: string;
    parentPhone?: string | null;
  }): string {
    const firstName = extractFirstName(params.studentName);
    const examLabel = params.examTitleAr?.trim() || 'الاختبار التدريبي';
    const lines =
      params.questionsSolved === 0
        ? [
            `${BRAND_NAME_AR}`,
            `ملخص آخر 24 ساعة — ${examLabel} (${firstName}):`,
            `• لم يُسجَّل نشاط تدريبي خلال آخر 24 ساعة.`,
            `• تذكير لطيف: جلسة إنقاذ 5 دقائق اليوم تحافظ على الحماس والاستمرارية.`,
            `• التقدير التدريبي الحالي: ${params.predictedScore} / 100`,
            params.shareUrl ? `رابط المتابعة (للعرض فقط): ${params.shareUrl}` : null,
          ]
        : [
            `${BRAND_NAME_AR}`,
            `ملخص إنجاز آخر 24 ساعة — ${examLabel} (${firstName}):`,
            `• الأسئلة المحلولة: ${params.questionsSolved} سؤالاً`,
            `• نسبة الدقة: ${params.accuracyPct}%`,
            `• وقت التدريب: ${params.studyMinutes} دقيقة`,
            `• الدرجة المتوقعة: ${params.predictedScore} / 100`,
            params.shareUrl ? `رابط المتابعة (للعرض فقط): ${params.shareUrl}` : null,
          ];

    const message = lines.filter((l): l is string => l !== null).join('\n');
    const phoneSegment = normalizeSaudiPhoneForWhatsApp(params.parentPhone);

    return `https://wa.me/${phoneSegment}?text=${encodeURIComponent(message)}`;
  },
};
