import { ConceptLabPanel } from '../../components/ConceptLabPanel';
import { useState } from 'react';
import { BookOpen, CheckCircle2, XCircle, AlertTriangle, Lightbulb, Clock } from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { GAT_ARABIC_OPTION_LABELS, formatUiText as fmtGat } from '../../lib/arabicNotation';
import {
  normalizeOptionText,
  resolveDistractorTrapMessage,
} from '../../utils/textSanitizer';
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
import {
  ARABIC_OPTION_NAMES,
  normalizeSpeedQuadrant,
  SPEED_QUADRANT_META,
} from './speedQuadrantMeta';

export interface AnswerFeedbackPanelProps {
  questionId?: UUID;
  selectedOption: OptionKey;
  result: SubmitAnswerResult;
  question?: {
    distractor_explanations?: DistractorExplanations | null;
    distractor_map?: DistractorExplanations | null;
  } | null;
  videoUrl?: string | null;
  examSlug?: string | null;
  onReviewExplanation?: () => void;
  labType?: string | null;
  triggerHint?: string | null;
  coreSolution?: string | null;
}

export function AnswerFeedbackPanel({
  questionId,
  selectedOption,
  result,
  question,
  videoUrl,
  examSlug,
  onReviewExplanation,
  labType,
  triggerHint,
  coreSolution,
}: AnswerFeedbackPanelProps) {
  const { activeExam } = useActiveExam();
  const isGatExam = (examSlug ?? activeExam?.slug ?? '').toLowerCase() === 'gat';
  const selectedOptionDisplay = isGatExam
    ? GAT_ARABIC_OPTION_LABELS[selectedOption]
    : ARABIC_OPTION_NAMES[selectedOption];
  const correctOptionDisplay = isGatExam
    ? GAT_ARABIC_OPTION_LABELS[result.correct_option]
    : ARABIC_OPTION_NAMES[result.correct_option];

  const [isVideoOpen, setIsVideoOpen] = useState(false);

  const safeElapsedSec = Number.isFinite(result.time_spent_sec)
    ? Math.max(0, Math.round(result.time_spent_sec))
    : 0;
  const effectiveQuadrantKey = normalizeSpeedQuadrant({
    isCorrect: result.is_correct,
    elapsedSec: safeElapsedSec,
    targetTimeSec: result.target_time_sec,
    serverQuadrant: result.speed_quadrant,
  });
  const quadrant = SPEED_QUADRANT_META[effectiveQuadrantKey];

  const cleanExplanation = normalizeOptionText(result.explanation_ar);
  const cleanCoreSolution = coreSolution ? normalizeOptionText(coreSolution) : '';
  const cleanTriggerHint = triggerHint ? normalizeOptionText(triggerHint) : '';

  const trapAlert = resolveDistractorTrapMessage({
    candidates: [
      question?.distractor_explanations?.[selectedOption],
      question?.distractor_map?.[selectedOption],
      result.selected_distractor_reason,
    ],
    selectedOptionLabel: selectedOptionDisplay,
    correctOptionLabel: correctOptionDisplay,
    explanationAr: cleanCoreSolution || cleanExplanation,
  });
  const isolatedTrapText = normalizeOptionText(trapAlert.text);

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
                  : `إجابة غير صحيحة — الإجابة الصحيحة هي (${correctOptionDisplay})`}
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
            زمنك في هذا السؤال: <strong className="text-slate-900">{fmtGat(`${safeElapsedSec} ثانية`)}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            الزمن المعياري: <strong className="text-slate-900">{fmtGat(`${result.target_time_sec} ثانية`)}</strong>
          </span>
        </div>

        {/* Mistake Autopsy 1-Tap Bar (only when answer is wrong) */}
        {!result.is_correct && questionId ? (
          <MistakeAutopsyBar questionId={questionId} />
        ) : null}

        {/* Quick Trick Card above Detailed Explanation */}
        <QuickTrickCard
          questionId={questionId}
          explanationAr={cleanExplanation}
          arabicNotation={isGatExam}
        />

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
                {trapAlert.hasSpecificReason
                  ? `تنبيه فخ شائع — لماذا الخيار (${selectedOptionDisplay}) مضلل؟`
                  : 'تنبيه فخ شائع'}
              </span>
            </div>
            <div dir="auto" style={{ unicodeBidi: 'isolate' }}>
              <MathText
                as="div"
                className="mt-1.5 text-xs leading-relaxed text-amber-950 sm:text-sm"
                text={isolatedTrapText}
                arabicNotation={isGatExam}
              />
            </div>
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
          {cleanTriggerHint ? (
            <div
              dir="auto"
              style={{ unicodeBidi: 'isolate' }}
              className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950"
            >
              <strong className="text-emerald-900">المفتاح الذهني: </strong>
              <MathText as="span" text={cleanTriggerHint} arabicNotation={isGatExam} />
            </div>
          ) : null}
          <div dir="auto" style={{ unicodeBidi: 'isolate' }}>
            <MathText
              as="div"
              className="mt-1.5 text-xs leading-relaxed text-slate-800 sm:text-sm"
              text={cleanCoreSolution || cleanExplanation}
              arabicNotation={isGatExam}
            />
          </div>
          <div className="mt-3">
            <SmartSolutionMediaBox
              questionId={questionId}
              fallbackVideoUrl={cleanVideoUrl}
              hideQuickTrick
              explanationAr={cleanExplanation}
              arabicNotation={isGatExam}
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
        {labType ? (
          <ConceptLabPanel
            labType={labType}
            defaultOpen={!result.is_correct}
            isLtr={!isGatExam && labType === 'step-grammar-trap'}
          />
        ) : null}
      </CardContent>

      <VideoExplanationModal
        videoUrl={cleanVideoUrl}
        isOpen={isVideoOpen}
        onClose={() => setIsVideoOpen(false)}
      />
    </Card>
  );
}
