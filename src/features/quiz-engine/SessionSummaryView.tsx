import { Award, Clock, RotateCcw, ArrowRight, TrendingDown } from 'lucide-react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { stripAnswerHintSuffix } from '../../lib/answerHint';
import type {
  OptionKey,
  PublicQuestion,
  QuizMode,
  QuizSession,
  Skill,
  SpeedQuadrant,
  SubmitAnswerResult,
  UUID,
} from '../../types/domain';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader } from '../../components/ui';
import {
  WrongAnswersReviewList,
  type ReviewQuestionItem,
} from '../../components/quiz/WrongAnswersReviewList';
import {
  normalizeSpeedQuadrant,
  ORDERED_QUADRANTS,
  SPEED_QUADRANT_META,
} from './speedQuadrantMeta';

export interface SessionAttemptRecord {
  questionId: UUID;
  skillId: UUID;
  question?: PublicQuestion;
  selectedOption?: OptionKey;
  result: SubmitAnswerResult;
}

export interface SessionSummaryViewProps {
  mode: QuizMode;
  session: QuizSession | null;
  attempts: SessionAttemptRecord[];
  skillsById: Record<UUID, Skill>;
  examSlug?: string | null;
  onBackToDashboard: () => void;
  onRestartSession: () => void;
}

export function SessionSummaryView({
  mode,
  session,
  attempts,
  skillsById,
  examSlug,
  onBackToDashboard,
  onRestartSession,
}: SessionSummaryViewProps) {

  const totalCount = attempts.length;
  const correctCount = attempts.filter((a) => a.result.is_correct).length;
  const scorePct =
    session?.score_pct !== null && session?.score_pct !== undefined
      ? Math.round(session.score_pct)
      : totalCount > 0
        ? Math.round((correctCount / totalCount) * 100)
        : 0;

  const avgTimeSec =
    totalCount > 0
      ? Number(
          (
            attempts.reduce((sum, a) => sum + a.result.time_spent_sec, 0) / totalCount
          ).toFixed(1)
        )
      : 0;

  const quadrantCounts: Record<SpeedQuadrant, number> = {
    fast_correct: 0,
    slow_correct: 0,
    rushed_wrong: 0,
    slow_wrong: 0,
  };

  for (const item of attempts) {
    const effectiveQuadrant = normalizeSpeedQuadrant({
      isCorrect: item.result.is_correct,
      elapsedSec: item.result.time_spent_sec,
      targetTimeSec: item.result.target_time_sec,
      serverQuadrant: item.result.speed_quadrant,
    });
    quadrantCounts[effectiveQuadrant] += 1;
  }

  // Compute weakest skills from this session's attempts
  const skillBuckets = new Map<
    UUID,
    { total: number; wrong: number; slowCorrect: number; totalTime: number }
  >();

  for (const item of attempts) {
    const existing = skillBuckets.get(item.skillId) ?? {
      total: 0,
      wrong: 0,
      slowCorrect: 0,
      totalTime: 0,
    };
    existing.total += 1;
    if (!item.result.is_correct) {
      existing.wrong += 1;
    }
    const itemQuadrant = normalizeSpeedQuadrant({
      isCorrect: item.result.is_correct,
      elapsedSec: item.result.time_spent_sec,
      targetTimeSec: item.result.target_time_sec,
      serverQuadrant: item.result.speed_quadrant,
    });
    if (itemQuadrant === 'slow_correct') {
      existing.slowCorrect += 1;
    }
    existing.totalTime += item.result.time_spent_sec;
    skillBuckets.set(item.skillId, existing);
  }

  const rankedSkills = Array.from(skillBuckets.entries())
    .map(([skillId, stats]) => {
      const wrongRate = stats.wrong / stats.total;
      const slowRate = stats.slowCorrect / stats.total;
      const weaknessWeight = wrongRate * 0.7 + slowRate * 0.3;
      return {
        skillId,
        titleAr: skillsById[skillId]?.title_ar ?? 'مهارة عامة',
        total: stats.total,
        wrongPct: Math.round(wrongRate * 100),
        slowPct: Math.round(slowRate * 100),
        avgTimeSec: Number((stats.totalTime / stats.total).toFixed(1)),
        weaknessWeight,
      };
    })
    .sort((a, b) => b.weaknessWeight - a.weaknessWeight);

  const sessionTitle =
    mode === 'diagnostic' ? 'ملخص الاختبار التشخيصي' : 'ملخص جلسة التدريب اليومي';

  const reviewItems: ReviewQuestionItem[] = attempts
    .filter((a): a is SessionAttemptRecord & { question: PublicQuestion } => Boolean(a.question))
    .map((a) => ({
      question: a.question,
      selectedOption: a.selectedOption ?? null,
      correctOption: a.result.correct_option,
      isCorrect: a.result.is_correct,
      explanationAr: a.result.explanation_ar,
      distractorReason: a.result.selected_distractor_reason,
      timeSpentSec: a.result.time_spent_sec,
    }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Main Score Banner */}
      <Card padding="lg" className="border-teal-200 bg-gradient-to-b from-teal-50/50 to-white">
        <CardHeader>
          <div className="space-y-1">
            <Badge variant="success" size="md">
              اكتملت الجلسة بنجاح
            </Badge>
            <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">{sessionTitle}</h1>
            <p className="text-xs text-slate-600 sm:text-sm">
              تم حفظ نتائجك وتحديث دفتر الأخطاء وخطة التدريب التلقائية تلقائياً.
            </p>
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
            <Award className="h-7 w-7" aria-hidden="true" />
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">نسبة الدقة</p>
            <p className="mt-1 text-xl font-bold text-teal-800 sm:text-2xl">{fmtGat(`${scorePct}%`)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">الإجابات الصحيحة</p>
            <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              {fmtGat(`${correctCount}/${totalCount}`)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">متوسط الزمن</p>
            <p className="mt-1 inline-flex items-center justify-center gap-1 text-xl font-bold text-slate-900 sm:text-2xl">
              <span>{fmtGat(String(avgTimeSec))}</span>
              <span className="text-xs font-medium text-slate-500">ث</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4-Quadrant Speed vs. Accuracy Matrix */}
      <Card padding="md">
        <CardHeader>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              {fmtGat('مصفوفة السرعة مقابل الدقة (4 أرباع)')}
            </h2>
            <p className="text-xs text-slate-500">
              توزيع إجاباتك حسب الدقة وسرعة الحل مقارنة بالزمن المعياري لكل سؤال.
            </p>
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ORDERED_QUADRANTS.map((qKey) => {
            const meta = SPEED_QUADRANT_META[qKey];
            const count = quadrantCounts[qKey];
            const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;

            return (
              <div
                key={qKey}
                className={`rounded-xl border ps-4 pe-4 py-3.5 ${meta.cardBorderClass} ${meta.cardBgClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={meta.badgeVariant}>{meta.titleAr}</Badge>
                  <span className="text-lg font-bold text-slate-900">
                    {fmtGat(String(count))}{' '}
                    <span className="text-xs font-medium text-slate-600">{fmtGat(`(${pct}%)`)}</span>
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{meta.shortDescAr}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Instant Wrong-Answers Review */}
      {reviewItems.length > 0 ? (
        <WrongAnswersReviewList
          items={reviewItems}
          skillsById={skillsById}
          examSlug={examSlug}
        />
      ) : null}

      {/* Weakest Skills in This Session */}
      {rankedSkills.length > 0 ? (
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                ترتيب المهارات الأضعف في هذه الجلسة
              </h2>
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {rankedSkills.map((skill, idx) => (
              <div
                key={skill.skillId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700">
                    {fmtGat(String(idx + 1))}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{stripAnswerHintSuffix(skill.titleAr)}</p>
                    <p className="text-xs text-slate-500">
                      {fmtGat(`${skill.total} أسئلة • نسبة الخطأ ${skill.wrongPct}% • البطء ${skill.slowPct}%`)}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {fmtGat(`متوسط ${skill.avgTimeSec} ث`)}
                </span>
              </div>
            ))}
          </CardContent>

          <CardFooter className="flex-col items-stretch justify-between gap-2.5 sm:flex-row">
            <Button
              variant="primary"
              size="md"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={onBackToDashboard}
            >
              العودة إلى لوحة الطالب
            </Button>
            <Button
              variant="outline"
              size="md"
              startIcon={<RotateCcw className="h-4 w-4" />}
              onClick={onRestartSession}
            >
              بدء جلسة جديدة
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="primary"
            fullWidth
            startIcon={<ArrowRight className="h-4 w-4" />}
            onClick={onBackToDashboard}
          >
            العودة إلى لوحة الطالب
          </Button>
        </div>
      )}
    </div>
  );
}
