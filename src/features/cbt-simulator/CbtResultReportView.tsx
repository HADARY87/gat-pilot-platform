import { useMemo, useState } from 'react';
import {
  Award,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Flag,
  Clock,
  AlertTriangle,
  Lightbulb,
  BarChart3,
} from 'lucide-react';
import { buildMediaUrl } from '../../lib/media';
import { resolveTrackBadgeLabel } from '../../utils/textSanitizer';
import type {
  OptionKey,
  PublicQuestion,
  QuizSession,
  Skill,
  SubmitAnswerResult,
  UUID,
} from '../../types/domain';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader } from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import { GAT_ARABIC_OPTION_LABELS, formatUiText as fmtGat } from '../../lib/arabicNotation';
import {
  VideoExplanationModal,
  WatchVideoButton,
} from '../../components/quiz/VideoExplanationModal';
import { QuickTrickCard } from '../../components/media/SmartSolutionMediaBox';
import {
  WrongAnswersReviewList,
  type ReviewQuestionItem,
} from '../../components/quiz/WrongAnswersReviewList';
import { ARABIC_OPTION_NAMES, SPEED_QUADRANT_META } from '../quiz-engine';
import {
  computeUnifiedEstimatedScore,
  INSUFFICIENT_DATA_LABEL_AR,
} from '../dashboard/predictedScore';
import { ReportQuestionModal } from '../mistakes';

export interface CbtGradedItem {
  question: PublicQuestion;
  selectedOption: OptionKey | null;
  flaggedForReview: boolean;
  timeSpentSec: number;
  result: SubmitAnswerResult | null; // null if left unanswered
}

export interface CbtResultReportViewProps {
  session: QuizSession | null;
  items: CbtGradedItem[];
  skillsById: Record<UUID, Skill>;
  examSlug?: string | null;
  wasAutoSubmitted: boolean;
  onBackToDashboard: () => void;
  onRestartCbt: () => void;
}

type ReviewFilter = 'all' | 'wrong' | 'flagged';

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

export function CbtResultReportView({
  session,
  items,
  skillsById,
  examSlug,
  wasAutoSubmitted,
  onBackToDashboard,
  onRestartCbt,
}: CbtResultReportViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [reportingQuestionId, setReportingQuestionId] = useState<UUID | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);

  const isGatExam = (examSlug ?? '').toLowerCase() === 'gat';

  const totalCount = items.length;
  const answeredItems = items.filter((item) => item.result !== null);
  const correctCount = answeredItems.filter((item) => item.result?.is_correct).length;
  const fastCorrectCount = answeredItems.filter(
    (item) => item.result?.speed_quadrant === 'fast_correct'
  ).length;
  const slowCorrectCount = answeredItems.filter(
    (item) => item.result?.speed_quadrant === 'slow_correct'
  ).length;
  const minAnsweredForEstimate = Math.min(5, totalCount);
  const hasSufficientEstimateData =
    totalCount > 0 && answeredItems.length >= minAnsweredForEstimate;

  const scorePct =
    session?.score_pct !== null && session?.score_pct !== undefined
      ? Math.round(session.score_pct)
      : totalCount > 0
        ? Math.round((correctCount / totalCount) * 100)
        : 0;

  // Estimated training score computed from real performance using the unified formula (0–99, no 40-floor)
  const estimatedScore = useMemo(() => {
    if (!hasSufficientEstimateData) return null;
    return computeUnifiedEstimatedScore({
      totalAttempts: totalCount,
      correctAttempts: correctCount,
      fastCorrectCount,
      slowCorrectCount,
    });
  }, [hasSufficientEstimateData, totalCount, correctCount, fastCorrectCount, slowCorrectCount]);

  const avgTimeSec = useMemo(() => {
    if (totalCount === 0) return 0;
    const sum = items.reduce((acc, item) => acc + item.timeSpentSec, 0);
    return Number((sum / totalCount).toFixed(1));
  }, [items, totalCount]);

  // Skill distribution
  const skillStats = useMemo(() => {
    const map = new Map<UUID, { total: number; correct: number; totalTime: number }>();
    for (const item of items) {
      const bucket = map.get(item.question.skill_id) ?? { total: 0, correct: 0, totalTime: 0 };
      bucket.total += 1;
      if (item.result?.is_correct) {
        bucket.correct += 1;
      }
      bucket.totalTime += item.timeSpentSec;
      map.set(item.question.skill_id, bucket);
    }

    return Array.from(map.entries())
      .map(([skillId, s]) => ({
        skillId,
        titleAr: resolveTrackBadgeLabel({ skillTitleAr: skillsById[skillId]?.title_ar, examSlug }),
        total: s.total,
        correct: s.correct,
        accuracyPct: Math.round((s.correct / s.total) * 100),
        avgTimeSec: Number((s.totalTime / s.total).toFixed(1)),
      }))
      .sort((a, b) => a.accuracyPct - b.accuracyPct);
  }, [items, skillsById]);

  const wrongOrUnansweredCount = items.filter((i) => !i.result?.is_correct).length;
  const flaggedCount = items.filter((i) => i.flaggedForReview).length;

  const reviewItems: ReviewQuestionItem[] = useMemo(
    () =>
      items.map((item) => ({
        question: item.question,
        selectedOption: item.selectedOption,
        correctOption: item.result?.correct_option ?? null,
        isCorrect: Boolean(item.result?.is_correct),
        explanationAr: item.result?.explanation_ar ?? null,
        distractorReason: item.result?.selected_distractor_reason ?? null,
        timeSpentSec: item.timeSpentSec,
      })),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === 'wrong') {
      return items.filter((i) => !i.result?.is_correct);
    }
    if (filter === 'flagged') {
      return items.filter((i) => i.flaggedForReview);
    }
    return items;
  }, [filter, items]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Main Result Card */}
      <Card padding="lg" className="border-teal-200 bg-gradient-to-b from-teal-50/50 to-white">
        <CardHeader>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" size="md">
                تم تسليم القسم وتصحيحه
              </Badge>
              {wasAutoSubmitted ? (
                <Badge variant="warning" size="md">
                  تسليم تلقائي عند انتهاء الوقت
                </Badge>
              ) : null}
            </div>
            <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              تقرير محاكي اختبار قياس المحوسب (CBT)
            </h1>
            <p className="text-xs text-slate-600 sm:text-sm">
              تقدير تدريبي مبني على أدائك وسرعتك في هذه المحاكاة.
            </p>
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
            <Award className="h-7 w-7" aria-hidden="true" />
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">النسبة المئوية</p>
            <p className="mt-1 text-xl font-bold text-teal-800 sm:text-2xl">{fmtGat(`${scorePct}%`)}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">التقدير التدريبي</p>
            {estimatedScore !== null ? (
              <p
                dir="ltr"
                className="mt-1 font-en text-xl font-bold text-emerald-700 tabular-nums sm:text-2xl"
              >
                {fmtGat(`${estimatedScore} / 100`)}
              </p>
            ) : (
              <p className="mt-1 text-sm font-extrabold text-amber-700 sm:text-base">
                {INSUFFICIENT_DATA_LABEL_AR}
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">الإجابات الصحيحة</p>
            <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              {fmtGat(`${correctCount}/${totalCount}`)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
            <p className="text-xs text-slate-500">متوسط الزمن</p>
            <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">{fmtGat(`${avgTimeSec} ث`)}</p>
          </div>
        </CardContent>

        <CardFooter className="flex-col items-stretch justify-between gap-2.5 sm:flex-row">
          <Button
            variant="primary"
            startIcon={<ArrowRight className="h-4 w-4" />}
            onClick={onBackToDashboard}
          >
            العودة إلى لوحة الطالب
          </Button>
          <Button
            variant="outline"
            startIcon={<RotateCcw className="h-4 w-4" />}
            onClick={onRestartCbt}
          >
            محاكاة قسم جديد
          </Button>
        </CardFooter>
      </Card>

      {/* Performance by Skill */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              توزيع الأداء حسب المهارات
            </h2>
          </div>
        </CardHeader>

        <CardContent className="grid gap-3 sm:grid-cols-2">
          {skillStats.map((sk) => (
            <div
              key={sk.skillId}
              className="rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">{sk.titleAr}</p>
                <Badge
                  variant={
                    sk.accuracyPct >= 75
                      ? 'success'
                      : sk.accuracyPct >= 50
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {fmtGat(`${sk.accuracyPct}%`)}
                </Badge>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={[
                    'h-full rounded-full',
                    sk.accuracyPct >= 75
                      ? 'bg-emerald-500'
                      : sk.accuracyPct >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500',
                  ].join(' ')}
                  style={{ width: `${Math.max(6, sk.accuracyPct)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                <span>
                  صحيح: <strong>{fmtGat(`${sk.correct}/${sk.total}`)}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {fmtGat(`متوسط ${sk.avgTimeSec} ث`)}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Instant Wrong-Answers Review (A-D Highlights, STEP LTR, Explanations & Video) */}
      <WrongAnswersReviewList
        items={reviewItems}
        skillsById={skillsById}
        examSlug={examSlug}
      />

      {/* Full Question-by-Question Review */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            مراجعة جميع الأسئلة والشرح الكامل
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={[
                'min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition-colors',
                filter === 'all'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              {fmtGat(`الكل (${totalCount})`)}
            </button>
            <button
              type="button"
              onClick={() => setFilter('wrong')}
              className={[
                'min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition-colors',
                filter === 'wrong'
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              {fmtGat(`الخاطئة / غير المجابة (${wrongOrUnansweredCount})`)}
            </button>
            <button
              type="button"
              onClick={() => setFilter('flagged')}
              className={[
                'min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition-colors',
                filter === 'flagged'
                  ? 'bg-amber-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              {fmtGat(`المميّزة للمراجعة (${flaggedCount})`)}
            </button>
          </div>
        </div>

        {filteredItems.map((item) => {
          const originalIndex = items.findIndex((i) => i.question.id === item.question.id);
          const quadrantMeta = item.result ? SPEED_QUADRANT_META[item.result.speed_quadrant] : null;
          let mediaUrl: string | null = null;
          if (item.question.media_rel_path) {
            try {
              mediaUrl = buildMediaUrl(item.question.media_rel_path);
            } catch {
              mediaUrl = null;
            }
          }

          return (
            <Card key={item.question.id} padding="md">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{fmtGat(`سؤال ${originalIndex + 1}`)}</Badge>
                  <Badge variant="primary">
                    {resolveTrackBadgeLabel({
                      skillTitleAr: skillsById[item.question.skill_id]?.title_ar,
                      examSlug,
                      subject: item.question.subject,
                    })}
                  </Badge>
                  {quadrantMeta ? (
                    <Badge variant={quadrantMeta.badgeVariant}>{quadrantMeta.titleAr}</Badge>
                  ) : (
                    <Badge variant="danger">لم يُجب عنه</Badge>
                  )}
                  {item.flaggedForReview ? (
                    <Badge variant="warning" icon={<Flag className="h-3 w-3" />}>
                      مميز للمراجعة
                    </Badge>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setReportingQuestionId(item.question.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-rose-700"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تبليغ</span>
                </button>
              </CardHeader>

              <CardContent className="space-y-4">
                <MathText
                  as="div"
                  className="text-sm font-semibold leading-relaxed text-slate-900 sm:text-base"
                  text={item.question.stem_ar}
                  arabicNotation={isGatExam}
                />

                {mediaUrl ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 text-center">
                    <img
                      src={mediaUrl}
                      alt="شكل توضيحي للسؤال"
                      className="mx-auto max-h-56 w-auto rounded-lg object-contain"
                    />
                  </div>
                ) : null}

                {/* Selected vs Correct */}
                <div className="grid gap-2.5 text-xs sm:grid-cols-2 sm:text-sm">
                  <div
                    className={[
                      'flex items-start gap-2 rounded-xl border ps-3.5 pe-3.5 py-2.5',
                      item.result?.is_correct
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                        : 'border-rose-200 bg-rose-50 text-rose-950',
                    ].join(' ')}
                  >
                    {item.result?.is_correct ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div>
                      <p className="font-bold">إجابتك:</p>
                      {item.selectedOption ? (
                        <div className="mt-0.5">
                          <span className="font-semibold">
                            ({isGatExam
                              ? GAT_ARABIC_OPTION_LABELS[item.selectedOption]
                              : ARABIC_OPTION_NAMES[item.selectedOption]}){' '}
                          </span>
                          <MathText
                            text={getOptionText(item.question, item.selectedOption)}
                            arabicNotation={isGatExam}
                          />
                        </div>
                      ) : (
                        <p className="mt-0.5 text-rose-800">لم تختر إجابة</p>
                      )}
                    </div>
                  </div>

                  {item.result ? (
                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 ps-3.5 pe-3.5 py-2.5 text-emerald-950">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold">الإجابة الصحيحة:</p>
                        <div className="mt-0.5">
                          <span className="font-semibold">
                            ({isGatExam
                              ? GAT_ARABIC_OPTION_LABELS[item.result.correct_option]
                              : ARABIC_OPTION_NAMES[item.result.correct_option]}){' '}
                          </span>
                          <MathText
                            text={getOptionText(item.question, item.result.correct_option)}
                            arabicNotation={isGatExam}
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Distractor Feedback */}
                {item.result &&
                !item.result.is_correct &&
                item.result.selected_distractor_reason.trim().length > 0 ? (
                  <div className="rounded-xl border border-amber-300/80 bg-amber-50 ps-4 pe-4 py-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>لماذا كان خيارك فخاً؟</span>
                    </div>
                    <MathText
                      as="div"
                      className="mt-1 text-xs leading-relaxed text-amber-950 sm:text-sm"
                      text={item.result.selected_distractor_reason}
                      arabicNotation={isGatExam}
                    />
                  </div>
                ) : null}

                {/* Quick Trick Card above Detailed Explanation */}
                {item.result ? (
                  <QuickTrickCard questionId={item.question.id} arabicNotation={isGatExam} />
                ) : null}

                {/* Detailed Explanation */}
                {item.result ? (
                  <div dir="rtl" className="rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-3 text-start">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900 sm:text-sm">
                        <Lightbulb className="h-4 w-4 shrink-0 text-teal-700" />
                        <span>الشرح التفصيلي</span>
                      </div>

                      {item.question.video_url ||
                      skillsById[item.question.skill_id]?.video_url ? (
                        <WatchVideoButton
                          onClick={() =>
                            setActiveVideoUrl(
                              item.question.video_url ||
                                skillsById[item.question.skill_id]?.video_url ||
                                null
                            )
                          }
                        />
                      ) : null}
                    </div>
                    <MathText
                      as="div"
                      className="mt-1.5 text-xs leading-relaxed text-slate-800 sm:text-sm"
                      text={
                        item.result.explanation_ar?.trim() ||
                        'لم يُضف شرح نصي إضافي لهذا السؤال بعد.'
                      }
                      arabicNotation={isGatExam}
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ReportQuestionModal
        questionId={reportingQuestionId}
        isOpen={Boolean(reportingQuestionId)}
        onClose={() => setReportingQuestionId(null)}
      />

      <VideoExplanationModal
        videoUrl={activeVideoUrl}
        isOpen={Boolean(activeVideoUrl)}
        onClose={() => setActiveVideoUrl(null)}
      />
    </div>
  );
}
