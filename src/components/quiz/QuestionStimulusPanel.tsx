import { useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, RotateCcw, Volume2 } from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { buildMediaUrl } from '../../lib/media';
import { sanitizeQuestionText } from '../../lib/questionTextSanitizer';
import { isEnglishContent } from '../../lib/textDirection';
import type { PublicQuestion } from '../../types/domain';
import { MathText } from '../math/MathText';
import { Card } from '../ui';

export { SmartListeningPlayer } from './SmartListeningPlayer';
export type { SmartListeningPlayerProps } from './SmartListeningPlayer';

export function isListeningSkill(
  skill?: { slug?: string | null; title_ar?: string | null } | null
): boolean {
  if (!skill) return false;
  const hay = `${skill.slug ?? ''} ${skill.title_ar ?? ''}`.toLowerCase();
  return hay.includes('listen') || hay.includes('استماع') || hay.includes('مسموع');
}

export interface ExtractedAudioResult {
  transcript: string | null;
  cleanedStem: string;
}

const EMBEDDED_TRANSCRIPT_PATTERNS: RegExp[] = [
  // e.g. (Audio script: ...) or [Audio script: ...]
  /\(\s*(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*([\s\S]*?)\)\s*/i,
  /\[\s*(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*([\s\S]*?)\]\s*/i,
  // e.g. Audio Transcript: (Hello, welcome to...) or [Hello...]
  /(?:^|\n|\s)(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*\(([\s\S]*?)\)\s*/i,
  /(?:^|\n|\s)(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*\[([\s\S]*?)\]\s*/i,
  // e.g. Audio Transcript: "..." or '...'
  /(?:^|\n|\s)(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*"([\s\S]*?)"\s*/i,
  // e.g. Audio Transcript: / Dialogue: text followed by a blank line or Question:
  /(?:^|\n)(?:Audio\s+Transcript|Listening\s+Script|Audio\s+Script|Transcript|Dialogue|Conversation)\s*:\s*([\s\S]*?)(?=\n\s*\n|\n\s*(?:Question|Q)\s*:|$)/i,
];

const SPEAKER_TURN_LINE_RE =
  /^\s*(?:Man|Woman|Male|Female|Speaker\s*[A-Z1-9]|Student\s*[1-9]?|Professor|Teacher|Doctor|Clerk|Customer|Receptionist|Interviewer|Guest|Narrator|Boy|Girl|A|B)\s*:\s*\S/i;

function extractSpeakerDialogue(raw: string): { transcript: string | null; stripped: string } {
  const lines = raw.split('\n');
  const dialogueLines: string[] = [];
  const questionLines: string[] = [];

  for (const line of lines) {
    if (SPEAKER_TURN_LINE_RE.test(line)) {
      dialogueLines.push(line.trim());
    } else if (dialogueLines.length > 0 && line.trim() && !/^(?:Question|Q|What|Where|When|Who|Why|How|Which|According)\b/i.test(line.trim()) && questionLines.length === 0) {
      // Continuation line of a dialogue turn before the actual question begins
      dialogueLines.push(line.trim());
    } else {
      questionLines.push(line);
    }
  }

  if (dialogueLines.length === 0) {
    return { transcript: null, stripped: raw };
  }

  const stripped = questionLines
    .join('\n')
    .replace(/^\s*(?:Question|Q)\s*:\s*/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    transcript: dialogueLines.join('\n'),
    stripped,
  };
}

function extractFromText(raw: string): { transcript: string | null; stripped: string } {
  for (const regex of EMBEDDED_TRANSCRIPT_PATTERNS) {
    const match = raw.match(regex);
    if (match && match[1] && match[1].trim().length > 0) {
      const transcript = match[1].trim();
      const stripped = raw
        .replace(match[0], '\n')
        .replace(/^\s*(?:Question|Q)\s*:\s*/i, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return { transcript, stripped };
    }
  }
  return { transcript: null, stripped: raw };
}

/**
 * Extracts listening transcript automatically from:
 * 1. `question.listening_script`
 * 2. Embedded `Audio Transcript: (...)` inside `stem_ar`, `passage_text`, or `context`
 * 3. `passage_text` / `context` when `isListeningContext` is true
 *
 * Also returns `cleanedStem` with the embedded `Audio Transcript: (...)` stripped out
 * so it is NEVER visible to the student before answering.
 */
export function extractAudioTranscript(
  question: PublicQuestion | null | undefined,
  isListeningContext = false
): ExtractedAudioResult {
  if (!question) {
    return { transcript: null, cleanedStem: '' };
  }

  let rawStem = question.stem_ar ?? '';
  const passageCandidate = (question.passage_text ?? question.reading_passage ?? question.context ?? '').trim();

  // Prevent reading passage from rendering twice when stem_ar embeds the same passage
  if (!isListeningContext && passageCandidate.length > 30) {
    const normPassage = passageCandidate.replace(/\s+/g, ' ').trim();
    const normStem = rawStem.replace(/\s+/g, ' ').trim();
    if (normStem.startsWith(normPassage) && normStem.length > normPassage.length + 5) {
      const idx = rawStem.indexOf(passageCandidate.slice(0, 30));
      if (idx !== -1) {
        const after = rawStem.slice(idx + passageCandidate.length).replace(/^\s*(?:Question|Q)\s*:\s*/i, '').trim();
        if (after.length > 5) {
          rawStem = after;
        }
      }
    }
  }

  const fromStem = extractFromText(rawStem);
  const directScript = question.listening_script?.trim() || null;
  const shouldStripDialogue = isListeningContext || Boolean(directScript) || Boolean(question.audio_url?.trim());

  let stemAfterTranscript = fromStem.stripped || rawStem;
  let speakerDialogueTranscript: string | null = null;
  if (shouldStripDialogue) {
    const dialogueExtraction = extractSpeakerDialogue(stemAfterTranscript);
    if (dialogueExtraction.transcript) {
      speakerDialogueTranscript = dialogueExtraction.transcript;
      stemAfterTranscript = dialogueExtraction.stripped;
    }
  }

  if (directScript) {
    // Strip directScript if it was accidentally echoed verbatim inside stem_ar
    if (stemAfterTranscript.includes(directScript)) {
      stemAfterTranscript = stemAfterTranscript
        .replace(directScript, '')
        .replace(/^\s*(?:Question|Q)\s*:\s*/i, '')
        .trim();
    }
    return {
      transcript: sanitizeQuestionText(directScript),
      cleanedStem: sanitizeQuestionText(
        stemAfterTranscript || 'Listen carefully to the audio and choose the best answer.'
      ),
    };
  }

  if (fromStem.transcript || speakerDialogueTranscript) {
    return {
      transcript: sanitizeQuestionText(fromStem.transcript || speakerDialogueTranscript || ''),
      cleanedStem: sanitizeQuestionText(
        stemAfterTranscript || 'Listen carefully to the audio and choose the best answer.'
      ),
    };
  }

  const rawPassage = (question.passage_text ?? question.context ?? '').trim();
  if (rawPassage) {
    const fromPassage = extractFromText(rawPassage);
    if (fromPassage.transcript) {
      return {
        transcript: sanitizeQuestionText(fromPassage.transcript),
        cleanedStem: sanitizeQuestionText(rawStem),
      };
    }
    if (isListeningContext) {
      return {
        transcript: sanitizeQuestionText(rawPassage),
        cleanedStem: sanitizeQuestionText(rawStem),
      };
    }
  }

  return { transcript: null, cleanedStem: sanitizeQuestionText(rawStem) };
}

export function extractQuestionListeningScript(
  question: PublicQuestion | null | undefined,
  isListeningContext = false
): string | null {
  return extractAudioTranscript(question, isListeningContext).transcript;
}

export function extractQuestionPassage(
  question: PublicQuestion | null | undefined,
  isListeningContext = false
): string | null {
  if (!question || isListeningContext) return null;
  // Never expose a reading passage card for listening questions (prevents pre-answer script leaks)
  if (question.listening_script?.trim() || question.audio_url?.trim()) {
    return null;
  }
  const candidate = question.passage_text ?? question.reading_passage ?? question.context ?? null;
  if (typeof candidate !== 'string') return null;
  const extracted = extractFromText(candidate);
  const cleanedCandidate = extracted.transcript ? extracted.stripped : candidate;
  const trimmed = sanitizeQuestionText(cleanedCandidate);
  return trimmed.length > 0 ? trimmed : null;
}

export function extractQuestionAudioUrl(question: PublicQuestion | null | undefined): string | null {
  if (!question?.audio_url) return null;
  const trimmed = question.audio_url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  try {
    return buildMediaUrl(trimmed);
  } catch {
    return null;
  }
}

export interface ReadingPassageCardProps {
  passage: string;
  examSlug?: string | null;
  variant: 'mobile-collapsible' | 'desktop-sticky';
}

export function ReadingPassageCard({ passage, examSlug, variant }: ReadingPassageCardProps) {
  const { activeExam } = useActiveExam();
  const [isExpanded, setIsExpanded] = useState(true);
  const isEnglish = isEnglishContent(passage, examSlug);
  const isGatPassage =
    !isEnglish && (examSlug ?? activeExam?.slug ?? '').toLowerCase() === 'gat';

  if (variant === 'desktop-sticky') {
    return (
      <Card
        padding="md"
        className="hidden lg:block lg:sticky lg:top-24 max-h-[72dvh] overflow-y-auto border-slate-200 bg-white shadow-sm"
      >
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-bold text-[var(--brand-text)]">
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isEnglish ? 'Reading Passage' : 'قطعة القراءة'}</span>
        </div>
        <div
          dir={isEnglish ? 'ltr' : 'rtl'}
          className={[
            'whitespace-pre-line text-sm leading-7 text-slate-800 sm:text-[15px]',
            isEnglish ? 'font-en text-left' : 'text-start',
          ].join(' ')}
        >
          {isEnglish ? passage : <MathText as="div" text={passage} arabicNotation={isGatPassage} />}
        </div>
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden border-slate-200 bg-white shadow-sm lg:hidden">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex min-h-[48px] w-full min-w-0 flex-wrap items-center justify-between gap-2 bg-[var(--brand-soft)]/70 ps-4 pe-4 py-2.5 text-sm font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)]"
      >
        <span className="inline-flex min-w-0 flex-1 items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{isEnglish ? 'Reading Passage (اضغط للطي/التوسيع)' : 'قطعة القراءة'}</span>
        </span>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
      </button>

      {isExpanded ? (
        <div
          dir={isEnglish ? 'ltr' : 'rtl'}
          className={[
            'max-h-64 w-full min-w-0 overflow-x-auto overflow-y-auto whitespace-pre-line border-t border-slate-100 ps-4 pe-4 py-3.5 text-sm leading-7 text-slate-800',
            isEnglish ? 'font-en text-left' : 'text-start',
          ].join(' ')}
        >
          {isEnglish ? passage : <MathText as="div" text={passage} arabicNotation={isGatPassage} />}
        </div>
      ) : null}
    </Card>
  );
}

export interface QuestionAudioPlayerProps {
  audioUrl: string;
}

export function QuestionAudioPlayer({ audioUrl }: QuestionAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function handleReplay() {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play().catch(() => {
      // Autoplay blocked by browser policy; user can press native play button
    });
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/60 ps-4 pe-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--brand-text)] sm:text-sm">
          <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>المقطع الصوتي للاستماع (Listening)</span>
        </span>

        <button
          type="button"
          onClick={handleReplay}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--brand-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إعادة</span>
        </button>
      </div>

      <audio
        ref={audioRef}
        key={audioUrl}
        controls
        preload="metadata"
        src={audioUrl}
        className="h-10 w-full"
      >
        متصفحك لا يدعم تشغيل الصوت.
      </audio>
    </div>
  );
}
