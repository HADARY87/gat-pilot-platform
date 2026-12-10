import { useState } from 'react';
import { BookOpen, CheckCircle2, XCircle, AlertTriangle, Lightbulb, Clock } from 'lucide-react';
import type {
  DistractorExplanations,
  OptionKey,
  SubmitAnswerResult,
  UUID,
} from '../../types/domain';
import { Badge, Button, Card, CardContent } from '../../components/ui';
import { MathText } from '../../components/math/MathText';
import {
  VideoExplanationModal,
  WatchVideoButton,
} from '../../components/quiz/VideoExplanationModal';
import { QuickTrickCard, SmartSolutionMediaBox } from '../../components/media/SmartSolutionMediaBox';
import { MistakeAutopsyBar } from '../mistakes/MistakeAutopsyBar';
import { ARABIC_OPTION_NAMES, SPEED_QUADRANT_META } from './speedQuadrantMeta';

export interface AnswerFeedbackPanelProps {
  questionId?: UUID;
  selectedOption: OptionKey;
  result: SubmitAnswerResult;
  question?: { distractor_explanations?: DistractorExplanations | null } | null;
  videoUrl?: string | null;
  onReviewExplanation?: () => void;
}

export function AnswerFeedbackPanel({
  questionId,
  selectedOption,
  result,
  question,
  videoUrl,
  onReviewExplanation,
}: AnswerFeedbackPanelProps) {
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const quadrant = SPEED_QUADRANT_META[result.speed_quadrant];
  const specificDistractorText =
    question?.distractor_explanations?.[selectedOption]?.trim() ||
    result.selected_distractor_reason?.trim() ||
    '';
  const cleanVideoUrl = videoUrl?.trim() ? videoUrl.trim() : null;

  return (
    <Card
      padding="md"
      className={`${quadrant.cardBorderClass} ${quadrant.cardBgClass} transition-all`}
    >
      <CardContent className="space-y-4">
        {/* Status & Speed Quadrant Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {result.is_correct ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" aria-hidden="true" />
            )}

            <div>
              <p className="text-base font-bold text-slate-900">
                {result.is_correct
                  ? 'أحسنت! إجابة صحيحة'
                  : `إجابة غير صحيحة — الإجابة الصحيحة هي (${ARABIC_OPTION_NAMES[result.correct_option]})`}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                {quadrant.shortDescAr}
              </p>
            </div>
          </div>

          <Badge variant={quadrant.badgeVariant} size="md">
            {quadrant.titleAr}
          </Badge>
        </div>

        {/* Time Benchmark Comparison */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-white/80 bg-white/80 ps-3 pe-3 py-2.5 text-xs text-slate-700 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <Clock className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <span>
            زمنك في هذا السؤال: <strong className="text-slate-900">{result.time_spent_sec} ثانية</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            الزمن المعياري: <strong className="text-slate-900">{result.target_time_sec} ثانية</strong>
          </span>
        </div>

        {/* Mistake Autopsy 1-Tap Bar (only when answer is wrong) */}
        {!result.is_correct && questionId ? (
          <MistakeAutopsyBar questionId={questionId} />
        ) : null}

        {/* Quick Trick Card above Detailed Explanation */}
        <QuickTrickCard questionId={questionId} explanationAr={result.explanation_ar} />

        {/* Common Trap Alert («فخ شائع») — rendered ONLY when the answer is incorrect */}
        {!result.is_correct ? (
          <div
            dir="rtl"
            role="note"
            className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-start text-amber-950"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 sm:text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                {specificDistractorText
                  ? `تنبيه فخ شائع — لماذا الخيار (${selectedOption}) مضلل؟`
                  : 'تنبيه فخ شائع'}
              </span>
            </div>
            <MathText
              as="div"
              className="mt-1.5 text-xs leading-relaxed text-amber-950 sm:text-sm"
              text={
                specificDistractorText ||
                `فخ شائع يقع فيه كثير من الطلاب عند التسرّع في الخيار (${selectedOption}) — راجع مفتاح الحل أدناه لتتجنبه في الاختبار.`
              }
            />
          </div>
        ) : null}

        {/* Detailed Explanation */}
        <div dir="rtl" className="rounded-xl border border-slate-200/80 bg-white ps-4 pe-4 py-3.5 text-start">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-900 sm:text-sm">
              <Lightbulb className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>الشرح التفصيلي</span>
            </div>

            {cleanVideoUrl ? (
              <WatchVideoButton onClick={() => setIsVideoOpen(true)} />
            ) : null}
          </div>
          <MathText
            as="div"
            className="mt-1.5 text-xs leading-relaxed text-slate-800 sm:text-sm"
            text={result.explanation_ar}
          />
          <div className="mt-3">
            <SmartSolutionMediaBox
              questionId={questionId}
              fallbackVideoUrl={cleanVideoUrl}
              hideQuickTrick
              explanationAr={result.explanation_ar}
            />
          </div>

          {onReviewExplanation ? (
            <div className="mt-3 pt-2 border-t border-slate-100 flex justify-start">
              <Button
                type="button"
                variant="outline"
                size="sm"
                startIcon={<BookOpen className="h-3.5 w-3.5" />}
                onClick={onReviewExplanation}
              >
                راجع الشرح الكامل
              </Button>
            </div>
          ) : null}
        </div>
      </CardContent>

      <VideoExplanationModal
        videoUrl={cleanVideoUrl}
        isOpen={isVideoOpen}
        onClose={() => setIsVideoOpen(false)}
      />
    </Card>
  );
}
