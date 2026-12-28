import { stripAnswerHintSuffix } from '../../lib/answerHint';
import { isMeaningfulDistractorText, stripBackticks } from '../../utils/textSanitizer';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { buildMediaUrl } from '../../lib/media';
import { isEnglishContent } from '../../lib/textDirection';
import { useActiveExam } from '../../context/ActiveExamContext';
import type { OptionKey, PublicQuestion, Skill, UUID } from '../../types/domain';
import { Badge, Card, CardContent, CardHeader } from '../ui';
import { MathText } from '../math/MathText';
import { ResilientMediaImage } from './ResilientMediaImage';
import { InlineDiagramSvg } from './InlineDiagramSvg';
import {
  extractAudioTranscript,
  extractQuestionAudioUrl,
  extractQuestionPassage,
  isListeningSkill,
  ReadingPassageCard,
  SmartListeningPlayer,
} from './QuestionStimulusPanel';
import { VideoExplanationModal, WatchVideoButton } from './VideoExplanationModal';

export interface ReviewQuestionItem {
  question: PublicQuestion;
  selectedOption: OptionKey | null;
  correctOption: OptionKey | null;
  isCorrect: boolean;
  explanationAr?: string | null;
  distractorReason?: string | null;
  timeSpentSec?: number;
}

export interface WrongAnswersReviewListProps {
  items: ReviewQuestionItem[];
  skillsById?: Record<UUID, Skill>;
  examSlug?: string | null;
  defaultFilter?: 'wrong' | 'all';
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const GAT_OPTION_LABELS: Record<OptionKey, string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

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

export function WrongAnswersReviewList({
  items,
  skillsById = {},
  examSlug,
  defaultFilter,
}: WrongAnswersReviewListProps) {
  const { activeExam } = useActiveExam();
  const isGatExam = (examSlug ?? activeExam?.slug ?? '').toLowerCase() === 'gat';

  const wrongItems = useMemo(() => items.filter((item) => !item.isCorrect), [items]);
  const [filter, setFilter] = useState<'wrong' | 'all'>(() =>
    defaultFilter ?? (wrongItems.length > 0 ? 'wrong' : 'all')
  );
  const [activeVideo, setActiveVideo] = useState<{ url: string; title: string } | null>(null);

  const displayedItems = filter === 'wrong' ? wrongItems : items;

  if (items.length === 0) {
    return null;
  }

  return (
    <>
      <Card padding="md" className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                مراجعة الأسئلة التي أخطأت فيها
              </h2>
              <Badge variant={wrongItems.length > 0 ? 'danger' : 'success'} size="md">
                {wrongItems.length > 0
                  ? fmtGat(`${wrongItems.length} ${wrongItems.length === 1 ? 'خطأ' : 'أخطاء'}`)
                  : 'بدون أخطاء 🎉'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 sm:text-sm">
              راجع إجابتك مقابل الإجابة الصحيحة والشرح المختصر لتثبيت الفكرة فوراً.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('wrong')}
              className={[
                'min-h-[44px] rounded-xl px-3.5 text-xs font-bold transition-colors sm:text-sm',
                filter === 'wrong'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              {fmtGat(`الأخطاء فقط (${wrongItems.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={[
                'min-h-[44px] rounded-xl px-3.5 text-xs font-bold transition-colors sm:text-sm',
                filter === 'all'
                  ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              {fmtGat(`جميع الأسئلة (${items.length})`)}
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {displayedItems.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-8 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[#059669]" aria-hidden="true" />
              <p className="text-sm font-extrabold text-emerald-950">
                {fmtGat('أداء رائع! أجبت على جميع الأسئلة بشكل صحيح 100%')}
              </p>
              <p className="text-xs text-emerald-800">
                يمكنك الضغط على تبويب «جميع الأسئلة» لاستعراض الشروحات متى شئت.
              </p>
            </div>
          ) : (
            displayedItems.map((item) => {
              const originalIndex = items.findIndex((x) => x.question.id === item.question.id);
              const skill = skillsById[item.question.skill_id];
              const isEnglish = isEnglishContent(item.question.stem_ar, examSlug);
              const isListening = isListeningSkill(skill);
              const { transcript: listeningScript, cleanedStem } = extractAudioTranscript(
                item.question,
                isListening
              );
              const passage = extractQuestionPassage(
                item.question,
                isListening || Boolean(listeningScript)
              );
              const audioUrl = extractQuestionAudioUrl(item.question);
              const videoUrl = item.question.video_url || skill?.video_url || null;

              return (
                <div
                  key={`${item.question.id}-${originalIndex}`}
                  className={[
                    'rounded-2xl border p-4 sm:p-5 space-y-4 text-start',
                    item.isCorrect
                      ? 'border-emerald-200/80 bg-emerald-50/20'
                      : 'border-rose-200/90 bg-white',
                  ].join(' ')}
                >
                  {/* Card Top Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-extrabold text-slate-700">
                        {fmtGat(`س${originalIndex + 1}`)}
                      </span>
                      {skill?.title_ar ? (
                        <Badge variant="neutral" size="sm">
                          {stripAnswerHintSuffix(skill.title_ar)}
                        </Badge>
                      ) : null}
                    </div>

                    {item.isCorrect ? (
                      <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                        إجابة صحيحة
                      </Badge>
                    ) : item.selectedOption ? (
                      <Badge variant="danger" size="sm" icon={<XCircle className="h-3.5 w-3.5" />}>
                        إجابة خاطئة
                      </Badge>
                    ) : (
                      <Badge variant="warning" size="sm" icon={<AlertCircle className="h-3.5 w-3.5" />}>
                        لم يُجب عليه
                      </Badge>
                    )}
                  </div>

                  {/* Reading Passage if present (STEP) */}
                  {passage ? (
                    <ReadingPassageCard
                      passage={passage}
                      examSlug={examSlug}
                      variant="mobile-collapsible"
                    />
                  ) : null}

                  {/* Listening Player + Revealed Script in Post-Answer Review */}
                  {audioUrl || listeningScript || isListening ? (
                    <SmartListeningPlayer
                      audioUrl={audioUrl}
                      listeningScript={listeningScript}
                      isListeningQuestion={isListening}
                      revealScript
                    />
                  ) : null}

                  {/* Question Stem */}
                  <div
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    className={isEnglish ? 'font-en text-left leading-relaxed' : 'text-start'}
                  >
                    <MathText
                      as="div"
                      className="text-sm font-bold leading-loose text-slate-900 sm:text-base"
                      text={stripBackticks(cleanedStem)}
                      arabicNotation={isGatExam && !isEnglish}
                    />
                  </div>

                  {item.question.diagram_svg ? (
                    <InlineDiagramSvg
                      svg={item.question.diagram_svg}
                      alt="شكل هندسي أو توضيحي للسؤال"
                    />
                  ) : null}

                  {item.question.media_rel_path ? (
                    <ResilientMediaImage
                      src={buildMediaUrl(item.question.media_rel_path) ?? ''}
                      alt="شكل هندسي أو توضيحي للسؤال"
                      className="mx-auto max-h-60 rounded-xl border border-[#E2E8F0] bg-white object-contain"
                    />
                  ) : null}

                  {/* 4 Options with Student Choice vs Correct Answer Highlights */}
                  <div className="space-y-2">
                    {OPTION_KEYS.map((key) => {
                      const isCorrectOpt = item.correctOption === key;
                      const isStudentWrongOpt = !item.isCorrect && item.selectedOption === key;
                      const isStudentCorrectOpt = item.isCorrect && item.selectedOption === key;

                      let rowClass = 'border-slate-200 bg-slate-50/60 text-slate-700';
                      let letterClass = 'border-slate-300 bg-white text-slate-700';

                      if (isCorrectOpt || isStudentCorrectOpt) {
                        rowClass = 'border-[#059669] bg-emerald-50/90 text-emerald-950 font-semibold';
                        letterClass = 'border-[#059669] bg-[#059669] text-white';
                      } else if (isStudentWrongOpt) {
                        rowClass = 'border-[#E11D48] bg-rose-50/90 text-rose-950 font-semibold';
                        letterClass = 'border-[#E11D48] bg-[#E11D48] text-white';
                      }

                      return (
                        <div
                          key={key}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${rowClass}`}
                        >
                          <div
                            dir={isEnglish ? 'ltr' : 'rtl'}
                            className={`flex min-w-0 flex-1 items-center gap-2.5 ${
                              isEnglish ? 'font-en text-left' : 'text-start'
                            }`}
                          >
                            <span
                              dir={isGatExam && !isEnglish ? 'rtl' : 'ltr'}
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                isGatExam && !isEnglish ? '' : 'font-en '
                              }text-xs font-extrabold ${letterClass}`}
                            >
                              {isGatExam && !isEnglish ? GAT_OPTION_LABELS[key] : key}
                            </span>
                            <MathText
                              as="span"
                              className="min-w-0 flex-1 leading-relaxed"
                              text={stripBackticks(getOptionText(item.question, key))}
                              arabicNotation={isGatExam && !isEnglish}
                            />
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isStudentWrongOpt ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                إجابتك
                              </span>
                            ) : null}
                            {isCorrectOpt ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                الإجابة الصحيحة
                              </span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation Box + Optional Video Explanation Button (never blank) */}
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5 text-slate-900">
                    {item.explanationAr && item.explanationAr.trim().length > 0 ? (
                      <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-800 sm:text-sm">
                        <Lightbulb
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-slate-900">الشرح المختصر:</p>
                          <MathText
                            as="div"
                            className="mt-1 text-slate-800"
                            text={stripBackticks(item.explanationAr)}
                            arabicNotation={isGatExam && !isEnglish}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
                        <Lightbulb
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                          aria-hidden="true"
                        />
                        <p className="font-medium text-slate-700">
                          {item.correctOption
                            ? `الإجابة الصحيحة هي (${item.correctOption}) — لم يُضف شرح نصي لهذا السؤال بعد.`
                            : 'لم يُضف شرح نصي لهذا السؤال بعد.'}
                        </p>
                      </div>
                    )}

                    {!item.isCorrect && isMeaningfulDistractorText(item.distractorReason) ? (
                      <p className="rounded-lg border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-xs text-rose-900">
                        <strong>لماذا كان اختيارك غير صحيح:</strong> {stripBackticks(item.distractorReason)}
                      </p>
                    ) : null}

                    {videoUrl ? (
                      <div className="pt-1">
                        <WatchVideoButton
                          onClick={() =>
                            setActiveVideo({
                              url: videoUrl,
                              title: skill?.title_ar
                                ? `شرح فيديو: ${stripAnswerHintSuffix(skill.title_ar)}`
                                : 'الشرح بالفيديو',
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <VideoExplanationModal
        videoUrl={activeVideo?.url ?? null}
        title={activeVideo?.title}
        isOpen={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
      />
    </>
  );
}
