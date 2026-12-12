import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { stripAnswerHintSuffix } from '../../lib/answerHint';
import {
  BookOpen,
  CheckCircle2,
  MessageCircle,
  Play,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { UUID } from '../../types/domain';
import {
  markDailyLessonComplete,
  useTodayLessonQuery,
} from '../../services/aiMediaService';
import { BRAND_NAME_AR } from '../../config/brand';
import { Badge, Button, Card } from '../ui';

export interface DailyLessonCardProps {
  activeExamId?: UUID;
  examTitleAr: string;
  onStartLesson: (params: {
    lessonId: UUID;
    skillId: UUID | null;
    titleAr: string;
  }) => void;
  onStartQuickPractice: () => void;
}

function buildLessonShareWhatsAppUrl(lessonTitle: string, examTitleAr: string): string {
  const text = [
    `أتممتُ بحمد الله «${lessonTitle}» في ${examTitleAr} ضمن جرعتي اليومية على ${BRAND_NAME_AR} ✅`,
    `خطوة جديدة نحو الدرجة المستهدفة بإذن الله!`,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Calm Academic Cockpit Daily Drip Card ("جرعة اليوم"):
 * - Loads today's published lesson via `fetchTodayLesson(activeExamId)` (cached 10m via React Query).
 * - Displays title, summary, Start CTA, completion status, and WhatsApp achievement share.
 * - Gracefully falls back to an encouraging quick-practice card when no lesson is scheduled today.
 */
export function DailyLessonCard({
  activeExamId,
  examTitleAr,
  onStartLesson,
  onStartQuickPractice,
}: DailyLessonCardProps) {
  const queryClient = useQueryClient();
  const lessonQuery = useTodayLessonQuery(activeExamId);
  const [isMarkingDone, setIsMarkingDone] = useState(false);

  const lesson = lessonQuery.data ?? null;
  const isLoading = lessonQuery.isLoading;

  async function handleQuickMarkComplete(lessonId: UUID) {
    setIsMarkingDone(true);
    try {
      await markDailyLessonComplete(lessonId, 100);
      await queryClient.invalidateQueries({
        queryKey: ['daily-lesson-today', activeExamId],
      });
    } catch {
      // Non-blocking: UI remains usable
    } finally {
      setIsMarkingDone(false);
    }
  }

  if (isLoading) {
    return (
      <div
        className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
        aria-label="جارٍ تحميل جرعة اليوم"
      />
    );
  }

  // Graceful fallback when no daily lesson is scheduled today (or table not yet populated)
  if (!lesson) {
    return (
      <Card
        padding="md"
        className="border-slate-200/90 bg-gradient-to-l from-[var(--brand-soft)]/50 via-white to-white shadow-xs"
      >
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5 text-start">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary,#059669)] ring-1 ring-[var(--brand-border)]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  جرعة اليوم التدريبية — {examTitleAr}
                </h2>
                <Badge variant="primary" size="sm">
                  جاهز للتدريب
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                لا يوجد درس مجدول خاص لهذا اليوم — حافظ على زخمك بجولة سبرنت سريعة لرفع سرعتك
                ودقتك!
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="md"
            className="min-h-[44px] w-full shrink-0 sm:w-auto"
            startIcon={<Zap className="h-4 w-4" />}
            onClick={onStartQuickPractice}
          >
            ابدأ التدريب السريع
          </Button>
        </div>
      </Card>
    );
  }

  const questionsCount = Array.isArray(lesson.question_ids) ? lesson.question_ids.length : 0;
  const isCompleted = Boolean(lesson.is_completed);

  return (
    <Card
      padding="md"
      className={
        isCompleted
          ? 'border-emerald-200 bg-gradient-to-l from-emerald-50/70 via-white to-white shadow-sm'
          : 'border-[var(--brand-border)] bg-gradient-to-l from-[var(--brand-soft)]/60 via-white to-white shadow-sm'
      }
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5 text-start">
          <div
            className={[
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs',
              isCompleted
                ? 'bg-emerald-600 text-white'
                : 'bg-[var(--brand-primary,#059669)] text-white',
            ].join(' ')}
          >
            {isCompleted ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isCompleted ? 'success' : 'primary'} size="sm">
                {isCompleted ? 'أُنجزت جرعة اليوم ✓' : 'جرعة اليوم (Daily Drip)'}
              </Badge>
              {questionsCount > 0 ? (
                <Badge variant="neutral" size="sm">
                  {questionsCount} أسئلة تطبيقية
                </Badge>
              ) : null}
            </div>

            <h2 className="text-base font-extrabold text-slate-900">{stripAnswerHintSuffix(lesson.title_ar)}</h2>
            {lesson.summary_ar ? (
              <p className="max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                {lesson.summary_ar}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button
            variant={isCompleted ? 'outline' : 'primary'}
            size="md"
            className="min-h-[44px] w-full sm:w-auto"
            startIcon={<Play className="h-4 w-4" />}
            onClick={() =>
              onStartLesson({
                lessonId: lesson.id,
                skillId: lesson.skill_id,
                titleAr: lesson.title_ar,
              })
            }
          >
            {isCompleted ? 'مراجعة الجرعة' : 'ابدأ جرعة اليوم'}
          </Button>

          {isCompleted ? (
            <a
              href={buildLessonShareWhatsAppUrl(lesson.title_ar, examTitleAr)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="مشاركة إنجاز جرعة اليوم عبر واتساب"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>شارك إنجازك</span>
            </a>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[44px]"
              isLoading={isMarkingDone}
              onClick={() => void handleQuickMarkComplete(lesson.id)}
            >
              تم الإنجاز ✓
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
