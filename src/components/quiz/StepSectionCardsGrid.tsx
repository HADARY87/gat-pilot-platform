import { useState } from 'react';
import { ChevronDown, ChevronUp, Play, Sparkles } from 'lucide-react';
import type {
  CompositionalSubSkillItem,
  StepBucketKey,
  UnifiedStepSection,
} from '../../lib/stepSections';
import type { Skill, SkillPerformanceMetric, UUID } from '../../types/domain';
import { Button } from '../ui';

export interface StepSectionCardsGridProps {
  unifiedSections: UnifiedStepSection[];
  metricsBySkillId?: Record<string, SkillPerformanceMetric>;
  questionCountsByBucket?: Partial<Record<StepBucketKey, number>>;
  /** Optional selection highlight (used in CBT Simulator setup screen) */
  selectedId?: string;
  fullExamCtaLabel?: string;
  sectionCtaLabel?: string;
  onStartFullExam: () => void;
  onSelectSection: (bucket: UnifiedStepSection) => void;
  onSelectSubSkill: (subSkill: CompositionalSubSkillItem, bucket: UnifiedStepSection) => void;
}

const BUCKET_ACCENT: Record<StepBucketKey, string> = {
  reading: 'bg-blue-50 text-blue-700 border-blue-200',
  grammar: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  listening: 'bg-sky-50 text-sky-700 border-sky-200',
  compositional: 'bg-violet-50 text-violet-700 border-violet-200',
};

/**
 * Refined STEP Visual Layout:
 * 1. Top balanced horizontal Full Weighted Exam Hero Card (`rounded-2xl`).
 * 2. Balanced 2x2 grid (`grid-cols-1 md:grid-cols-2 gap-5`) of equal-height section cards
 *    with strict LTR/RTL isolation (`min-w-0`, `shrink-0` weight badges, `break-words`).
 * 3. Collapsible dropdown inside Compositional Analysis (10%) revealing its 4 sub-skills
 *    (Cohesion, Punctuation, Spelling, Capitalization) on demand.
 */
export function StepSectionCardsGrid({
  unifiedSections,
  metricsBySkillId,
  questionCountsByBucket,
  selectedId,
  fullExamCtaLabel = 'ابدأ الاختبار الشامل',
  sectionCtaLabel = 'ابدأ القسم',
  onStartFullExam,
  onSelectSection,
  onSelectSubSkill,
}: StepSectionCardsGridProps) {
  const [openBuckets, setOpenBuckets] = useState<Set<StepBucketKey>>(() => new Set());

  function toggleBucketDropdown(key: StepBucketKey) {
    setOpenBuckets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const isFullSelected = selectedId === 'all';
  const hasLiveCounts = Boolean(questionCountsByBucket && Object.keys(questionCountsByBucket).length > 0);
  const totalActiveStepQuestions = unifiedSections.reduce(
    (sum, bucket) => sum + (questionCountsByBucket?.[bucket.key] ?? bucket.targetBankCount),
    0
  );
  const countSourceLabel = hasLiveCounts
    ? 'المصدر: عداد البنك النشط المباشر'
    : 'المصدر: سجل البنك المرجعي (مؤهل للمحاكاة الموزونة / منشور)';

  return (
    <div className="space-y-5">
      {/* 1. Top Horizontal Full Weighted STEP Exam Card */}
      <div
        className={[
          'rounded-2xl border p-5 transition-all',
          isFullSelected
            ? 'border-[var(--brand-primary)] bg-gradient-to-l from-blue-50/90 via-white to-white ring-1 ring-[var(--brand-primary)] shadow-sm'
            : 'border-blue-200/80 bg-gradient-to-l from-blue-50/70 via-white to-white shadow-xs',
        ].join(' ')}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-xs">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                اختبار STEP الشامل الموزون
              </h2>
              <span className="inline-flex items-center rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-blue-800 tabular-nums">
                {totalActiveStepQuestions} سؤالاً مؤهلاً للمحاكاة الموزونة • {countSourceLabel}
              </span>
            </div>
            <p className="text-xs font-semibold leading-relaxed text-slate-600 sm:text-sm">
              40% قراءة • 30% قواعد • 20% استماع • 10% تحليل كتابي
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            className="min-h-[46px] shrink-0 whitespace-nowrap px-5"
            startIcon={<Play className="h-4 w-4 shrink-0" />}
            onClick={onStartFullExam}
          >
            {fullExamCtaLabel}
          </Button>
        </div>
      </div>

      {/* 2. Balanced 2x2 Grid of the 4 Official STEP Sections */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {unifiedSections.map((bucket) => {
          const isSelected = selectedId === `step-bucket:${bucket.key}`;
          const isCompositional = bucket.key === 'compositional';
          const subItemsCount = isCompositional ? bucket.subSkills.length : bucket.skills.length;
          const hasDropdown = subItemsCount > 0;
          const isBucketOpen = openBuckets.has(bucket.key);

          const bucketMetrics = metricsBySkillId
            ? bucket.skillIds
                .map((id: UUID) => metricsBySkillId[id])
                .filter((m): m is SkillPerformanceMetric => Boolean(m && m.attempts_count > 0))
            : [];
          const totalAttempts = bucketMetrics.reduce((sum, m) => sum + m.attempts_count, 0);
          const avgMasteryPct =
            bucketMetrics.length > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(
                      (bucketMetrics.reduce((sum, m) => sum + (1 - m.wrong_rate), 0) /
                        bucketMetrics.length) *
                        100
                    )
                  )
                )
              : 0;

          return (
            <div
              key={bucket.key}
              className={[
                'flex h-full flex-col justify-between gap-4 rounded-2xl border bg-white p-5 transition-all',
                isSelected
                  ? 'border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)] shadow-sm'
                  : 'border-slate-200/90 shadow-xs hover:border-[var(--brand-border)] hover:shadow-sm',
              ].join(' ')}
            >
              {/* Top: Title (LTR English + RTL Arabic) & Fixed Weight Badge */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3
                      dir="ltr"
                      className="break-words text-left font-en text-sm font-extrabold leading-snug text-slate-900 sm:text-base"
                    >
                      {bucket.titleEn}
                    </h3>
                    <p
                      dir="rtl"
                      className="break-words text-start text-xs font-bold leading-relaxed text-[var(--brand-text)] sm:text-sm"
                    >
                      {bucket.titleAr}
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center justify-center rounded-xl border px-3 py-1.5 font-mono text-xs font-extrabold ${BUCKET_ACCENT[bucket.key]}`}
                  >
                    {bucket.weightPct}%
                  </span>
                </div>

                <p
                  dir="rtl"
                  className="break-words text-start text-xs leading-relaxed text-slate-600"
                >
                  {bucket.subtitleAr}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                    {questionCountsByBucket?.[bucket.key] ?? bucket.targetBankCount} سؤال منشور (
                    {hasLiveCounts ? 'بيانات مباشرة' : 'سجل مرجعي'})
                  </span>
                  {totalAttempts > 0 ? (
                    <span className="rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-[var(--brand-text)]">
                      إتقان {avgMasteryPct}% ({totalAttempts} محاولة)
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="space-y-2.5 pt-1">
                {metricsBySkillId ? (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                      style={{
                        width: `${totalAttempts > 0 ? Math.max(8, avgMasteryPct) : 0}%`,
                      }}
                    />
                  </div>
                ) : null}

                <div className="flex min-w-0 flex-wrap items-stretch gap-2">
                  <Button
                    variant={isSelected ? 'primary' : 'outline'}
                    size="md"
                    className="min-h-[44px] min-w-[140px] flex-1 whitespace-nowrap"
                    startIcon={<Play className="h-4 w-4 shrink-0" />}
                    onClick={() => onSelectSection(bucket)}
                  >
                    {sectionCtaLabel}
                  </Button>

                  {hasDropdown ? (
                    <button
                      type="button"
                      aria-expanded={isBucketOpen}
                      onClick={() => toggleBucketDropdown(bucket.key)}
                      className="inline-flex min-h-[44px] min-w-[150px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 sm:flex-initial"
                    >
                      <span>
                        {isBucketOpen
                          ? 'إخفاء المهارات الفرعية'
                          : `عرض المهارات الفرعية (${subItemsCount})`}
                      </span>
                      {isBucketOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ) : null}
                </div>

                {/* Collapsible Dropdown for STEP Section Sub-Skills */}
                {hasDropdown && isBucketOpen ? (
                  <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-bold text-slate-800">
                      المهارات الفرعية ضمن {bucket.titleAr}:
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {isCompositional
                        ? bucket.subSkills.map((sub) => {
                            const subKey = `step-sub:${sub.key}`;
                            const isSubSelected = selectedId === subKey;
                            return (
                              <button
                                key={sub.key}
                                type="button"
                                onClick={() => onSelectSubSkill(sub, bucket)}
                                className={[
                                  'flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition-colors',
                                  isSubSelected
                                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]'
                                    : 'border-slate-200 bg-white text-slate-800 hover:border-violet-300 hover:bg-violet-50/60',
                                ].join(' ')}
                              >
                                <span className="min-w-0 truncate text-xs font-bold text-slate-900">
                                  {sub.titleAr}
                                </span>
                                <span
                                  dir="ltr"
                                  className="shrink-0 font-en text-[11px] font-semibold text-slate-500"
                                >
                                  {sub.titleEn}
                                </span>
                              </button>
                            );
                          })
                        : bucket.skills.map((sk: Skill) => {
                            const skMetric = metricsBySkillId?.[sk.id];
                            const skAcc =
                              skMetric && skMetric.attempts_count > 0
                                ? Math.round((skMetric.correct_count / skMetric.attempts_count) * 100)
                                : null;
                            return (
                              <button
                                key={sk.id}
                                type="button"
                                onClick={() => {
                                  if (selectedId === undefined) {
                                    onSelectSubSkill(
                                      {
                                        key: sk.id as CompositionalSubSkillItem['key'],
                                        titleAr: sk.title_ar,
                                        titleEn: '',
                                        skillIds: [sk.id],
                                      },
                                      bucket
                                    );
                                  } else {
                                    onSelectSection(bucket);
                                  }
                                }}
                                className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-start transition-colors hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/50"
                              >
                                <span className="min-w-0 truncate text-xs font-bold text-slate-900">
                                  {sk.title_ar}
                                </span>
                                {skAcc !== null ? (
                                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                    {skAcc}%
                                  </span>
                                ) : (
                                  <Play className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
