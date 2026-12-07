import { useState } from 'react';
import { ChevronDown, ChevronUp, Clapperboard, Sparkles } from 'lucide-react';
import type { UUID } from '../../types/domain';
import { useQuestionSolutionQuery } from '../../services/aiMediaService';
import { useAuth } from '../../features/auth';
import { MathText } from '../math/MathText';
import { LiteSkillVideoPlayer } from './LiteSkillVideoPlayer';
import { SmartAudioExplanationPlayer } from './SmartAudioExplanationPlayer';

export interface SmartSolutionMediaBoxProps {
  questionId?: UUID;
  fallbackExplanationAr?: string | null;
  fallbackVideoUrl?: string | null;
  defaultAudioLang?: 'ar-SA' | 'en-US';
}

/**
 * Post-answer smart explanation enrichment block (Practice & Mistake Notebook):
 * - Fetches secure solution payload via `fetchQuestionSolution(questionId)` (cached with React Query).
 * - Renders «💡 تريكّة الحل السريع» (`quick_trick`) when present.
 * - Renders «🔊 استمع للشرح» (`SmartAudioExplanationPlayer`).
 * - Renders collapsible «🎬 شاهد شرح القاعدة» (`LiteSkillVideoPlayer`) with student watermark.
 */
export function SmartSolutionMediaBox({
  questionId,
  fallbackExplanationAr,
  fallbackVideoUrl,
  defaultAudioLang = 'ar-SA',
}: SmartSolutionMediaBoxProps) {
  const { user, profile } = useAuth();
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);

  const solutionQuery = useQuestionSolutionQuery(questionId, Boolean(questionId));
  const solution = solutionQuery.data;

  const quickTrick = solution?.quick_trick?.trim() || null;
  const audioUrl = solution?.audio_url?.trim() || null;
  const audioLang = solution?.audio_lang || defaultAudioLang;
  const explanationForSpeech = [
    quickTrick ? `تريكّة الحل السريع: ${quickTrick}` : '',
    solution?.explanation_ar || fallbackExplanationAr || '',
  ]
    .filter(Boolean)
    .join('. ');

  const effectiveVideoUrl = solution?.video_url?.trim() || fallbackVideoUrl?.trim() || null;
  const watermarkText = user?.email || profile?.parent_phone || profile?.full_name || null;

  return (
    <div className="space-y-3">
      {/* Quick Trick Highlight Box */}
      {quickTrick ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 ps-4 pe-4 py-3 text-start">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>💡 تريكّة الحل السريع</span>
          </div>
          <MathText
            as="div"
            className="mt-1 text-xs font-semibold leading-relaxed text-emerald-950 sm:text-sm"
            text={quickTrick}
          />
        </div>
      ) : null}

      {/* Dual-Layer Cross-Device Audio Explanation */}
      {audioUrl || explanationForSpeech ? (
        <SmartAudioExplanationPlayer
          audioUrl={audioUrl}
          fallbackText={explanationForSpeech}
          audioLang={audioLang}
        />
      ) : null}

      {/* Collapsible Lite YouTube Skill Video */}
      {effectiveVideoUrl ? (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setIsVideoExpanded((prev) => !prev)}
            aria-expanded={isVideoExpanded}
            aria-label="شاهد شرح القاعدة بالفيديو"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs transition-colors hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/50 sm:text-sm"
          >
            <Clapperboard
              className="h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)]"
              aria-hidden="true"
            />
            <span>🎬 شاهد شرح القاعدة</span>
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
                  : 'شرح القاعدة بالفيديو'
              }
              watermarkText={watermarkText}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
