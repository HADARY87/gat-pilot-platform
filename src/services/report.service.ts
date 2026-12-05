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
  UUID,
  WeakSkillSummary,
} from '../types/domain';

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
   * Builds a 1-click WhatsApp share deep link (`https://wa.me/...`) for the Parent Report.
   */
  buildWhatsAppShareUrl(params: {
    shareToken: UUID;
    studentName?: string;
    parentPhone?: string | null;
  }): string {
    const reportUrl = this.buildParentReportUrl(params.shareToken);
    const displayName = params.studentName?.trim() || 'الطالب';
    const message = `تقرير متابعة الأداء والتقدير التدريبي لاختبار القدرات (${displayName}):\n${reportUrl}`;

    const digitsOnly = params.parentPhone ? params.parentPhone.replace(/\D/g, '') : '';
    const phoneSegment = digitsOnly.length >= 9 ? digitsOnly : '';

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
  // Phase 6: Automated Daily Parent Report (9:00 AM KSA — Last 24h)
  // --------------------------------------------------------------------------

  async getParentReportSubscription(userId?: UUID): Promise<{
    parentName: string;
    parentWhatsapp: string;
    parentEmail: string;
    isLockedByParent: boolean;
    dailySendHourKsa: number;
    lastSentAt: string | null;
  } | null> {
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
          'parent_name, parent_whatsapp, parent_email, is_locked_by_parent, daily_send_hour_ksa, last_sent_at'
        )
        .eq('user_id', targetUserId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        parentName: String(data.parent_name ?? ''),
        parentWhatsapp: String(data.parent_whatsapp ?? ''),
        parentEmail: String(data.parent_email ?? ''),
        isLockedByParent: Boolean(data.is_locked_by_parent ?? true),
        dailySendHourKsa: Number(data.daily_send_hour_ksa ?? 9),
        lastSentAt: data.last_sent_at ? String(data.last_sent_at) : null,
      };
    } catch {
      return null;
    }
  },

  async saveParentReportSubscription(
    input: {
      parentName: string;
      parentWhatsapp: string;
      parentEmail: string;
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

      await supabase.from('parent_report_subscriptions').upsert(
        {
          user_id: targetUserId,
          parent_name: input.parentName.trim(),
          parent_whatsapp: input.parentWhatsapp.trim() || null,
          parent_email: input.parentEmail.trim() || null,
          is_locked_by_parent: true,
          daily_send_hour_ksa: 9,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch {
      // Safe no-op if migration hasn't been applied yet; localStorage fallback stays active
    }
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
        .from('attempts')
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
    const lines =
      params.questionsSolved === 0
        ? [
            `ملخص آخر 24 ساعة — ${params.examTitleAr} (${params.studentName}):`,
            `• لم يُسجَّل نشاط تدريبي خلال آخر 24 ساعة.`,
            `• تذكير لطيف: جلسة إنقاذ 5 دقائق اليوم تحافظ على الحماس والاستمرارية.`,
            `• التقدير التدريبي الحالي: ${params.predictedScore} / 100`,
            params.shareUrl ? `رابط المتابعة المباشر: ${params.shareUrl}` : null,
          ]
        : [
            `ملخص إنجاز آخر 24 ساعة — ${params.examTitleAr} (${params.studentName}):`,
            `• الأسئلة المحلولة: ${params.questionsSolved} سؤالاً`,
            `• نسبة الدقة: ${params.accuracyPct}%`,
            `• وقت التدريب: ${params.studyMinutes} دقيقة`,
            `• الدرجة المتوقعة: ${params.predictedScore} / 100`,
            params.shareUrl ? `رابط المتابعة المباشر: ${params.shareUrl}` : null,
          ];

    const message = lines.filter((l): l is string => l !== null).join('\n');
    const digitsOnly = params.parentPhone ? params.parentPhone.replace(/\D/g, '') : '';
    const phoneSegment = digitsOnly.length >= 9 ? digitsOnly : '';

    return `https://wa.me/${phoneSegment}?text=${encodeURIComponent(message)}`;
  },
};
