import { useState } from 'react';
import { ChevronDown, ChevronUp, Clapperboard, Sparkles } from 'lucide-react';
import type { UUID } from '../../types/domain';
import { useQuestionSolutionQuery } from '../../services/aiMediaService';
import { useAuth } from '../../features/auth';
import { MathText } from '../math/MathText';
import { formatStudentDisplayName } from '../../lib/privacy';
import { stripBackticks } from '../../utils/textSanitizer';
import { LiteSkillVideoPlayer } from './LiteSkillVideoPlayer';

export interface QuickTrickCardProps {
  questionId?: UUID;
  explanationAr?: string | null;
  className?: string;
  arabicNotation?: boolean;
}

function normalizeForOverlapCheck(input: string | null | undefined): string {
  return String(input ?? '')
    .replace(/[\s.,،؛:!؟?\-–—()[\]{}'"`«»•·]+/g, '')
    .toLowerCase();
}

export function isDuplicateQuickTrick(
  quickTrick: string | null | undefined,
  explanationAr: string | null | undefined
): boolean {
  const normTrick = normalizeForOverlapCheck(quickTrick);
  const normExp = normalizeForOverlapCheck(explanationAr);
  if (!normTrick || !normExp) return false;
  if (normExp.includes(normTrick)) return true;
  if (normTrick.length >= normExp.length * 0.85 && normTrick.includes(normExp)) {
    return true;
  }
  return false;
}

/**
 * Distinct RTL card displaying «مفتاح الحل السريع» (`quick_trick`) with KaTeX support,
 * intended to appear directly above «الشرح التفصيلي» (`explanation_ar`).
 */
export function QuickTrickCard({
  questionId,
  explanationAr,
  className = '',
  arabicNotation,
}: QuickTrickCardProps) {
  const solutionQuery = useQuestionSolutionQuery(questionId, Boolean(questionId));
  const quickTrick = stripBackticks(solutionQuery.data?.quick_trick).trim() || null;

  if (!quickTrick || isDuplicateQuickTrick(quickTrick, explanationAr)) {
    return null;
  }

  return (
    <div
      dir="rtl"
      className={`rounded-xl border border-amber-200/90 bg-gradient-to-l from-amber-50/90 via-amber-50/60 to-emerald-50/60 ps-4 pe-4 py-3 text-start shadow-2xs ${className}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950 sm:text-sm">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>مفتاح الحل السريع</span>
      </div>
      <div dir="rtl" style={{ unicodeBidi: 'isolate' }} className="mt-1.5">
        <MathText
          as="div"
          className="text-xs font-semibold leading-7 text-[#090D16] sm:text-sm"
          text={quickTrick}
          arabicNotation={arabicNotation}
        />
      </div>
    </div>
  );
}

export interface SmartSolutionMediaBoxProps {
  questionId?: UUID;
  fallbackVideoUrl?: string | null;
  hideQuickTrick?: boolean;
  explanationAr?: string | null;
  arabicNotation?: boolean;
}

/**
 * Post-answer smart explanation enrichment block (Practice & Mistake Notebook):
 * - Fetches secure solution payload via `fetchQuestionSolution(questionId)` (cached with React Query).
 * - Optionally renders «مفتاح الحل السريع» (`quick_trick`) when not already shown above explanation.
 * - Renders collapsible «شاهد شرح المهارة في دقيقة» (`LiteSkillVideoPlayer`) with student watermark.
 */
export function SmartSolutionMediaBox({
  questionId,
  fallbackVideoUrl,
  hideQuickTrick = false,
  explanationAr,
  arabicNotation,
}: SmartSolutionMediaBoxProps) {
  const { user, profile } = useAuth();
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);

  const solutionQuery = useQuestionSolutionQuery(questionId, Boolean(questionId));
  const solution = solutionQuery.data;

  const rawQuickTrick = !hideQuickTrick ? stripBackticks(solution?.quick_trick).trim() || null : null;
  const quickTrick =
    rawQuickTrick && !isDuplicateQuickTrick(rawQuickTrick, explanationAr)
      ? rawQuickTrick
      : null;
  const rawVideoUrl = solution?.video_url?.trim() || fallbackVideoUrl?.trim() || null;
  const effectiveVideoUrl =
    rawVideoUrl && !/(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i.test(rawVideoUrl)
      ? rawVideoUrl
      : null;
  const watermarkText =
    formatStudentDisplayName(profile?.full_name) || user?.email || null;

  if (!quickTrick && !effectiveVideoUrl) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* Quick Trick Highlight Box */}
      {quickTrick ? (
        <div
          dir="rtl"
          className="rounded-xl border border-amber-200/90 bg-gradient-to-l from-amber-50/90 via-amber-50/60 to-emerald-50/60 ps-4 pe-4 py-3 text-start"
        >
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950 sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>مفتاح الحل السريع</span>
          </div>
          <div dir="rtl" style={{ unicodeBidi: 'isolate' }} className="mt-1.5">
            <MathText
              as="div"
              className="text-xs font-semibold leading-7 text-[#090D16] sm:text-sm"
              text={quickTrick}
              arabicNotation={arabicNotation}
            />
          </div>
        </div>
      ) : null}

      {/* Collapsible Platform-Hosted Skill Video (video_url) */}
      {effectiveVideoUrl ? (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setIsVideoExpanded((prev) => !prev)}
            aria-expanded={isVideoExpanded}
            aria-label="شاهد شرح المهارة في دقيقة"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs transition-colors hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/50 sm:text-sm"
          >
            <Clapperboard
              className="h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)]"
              aria-hidden="true"
            />
            <span>شاهد شرح المهارة في دقيقة</span>
            {isVideoExpanded ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            )}
          </button>

          {isVideoExpanded ? (
            <LiteSkillVideoPlayer
              videoUrl={effectiveVideoUrl}
              startSec={solution?.video_start_sec ?? 0}
              endSec={solution?.video_end_sec ?? null}
              title={
                solution?.skill_title_ar
                  ? `شرح مهارة: ${solution.skill_title_ar}`
                  : 'شاهد شرح المهارة في دقيقة'
              }
              watermarkText={watermarkText}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
