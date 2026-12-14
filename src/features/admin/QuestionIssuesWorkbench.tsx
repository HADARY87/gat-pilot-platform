import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  RefreshCw,
  Save,
  Search,
  Wrench,
} from 'lucide-react';
import { examService } from '../../services';
import type { AdminQuestion, Exam, OptionKey, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';

export type QuestionIssueType =
  | 'all'
  | 'missing_explanation'
  | 'missing_trick_or_distractors'
  | 'incomplete_question_or_options'
  | 'invalid_correct_option';

interface QuestionDraft {
  stem_ar: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation_ar: string;
  quick_trick: string;
  is_published: boolean;
}

const ISSUE_LABELS: Record<Exclude<QuestionIssueType, 'all'>, string> = {
  missing_explanation: 'شرح مفقود',
  missing_trick_or_distractors: 'حيلة أو مشتتات ناقصة',
  incomplete_question_or_options: 'نص أو خيارات ناقصة',
  invalid_correct_option: 'إجابة صحيحة غير صالحة',
};

const VALID_OPTIONS: readonly OptionKey[] = ['A', 'B', 'C', 'D'];

function detectQuestionIssues(q: AdminQuestion): Exclude<QuestionIssueType, 'all'>[] {
  const issues: Exclude<QuestionIssueType, 'all'>[] = [];

  if (!q.explanation_ar || !q.explanation_ar.trim()) {
    issues.push('missing_explanation');
  }

  const normalizedCorrect = String(q.correct_option ?? '').trim().toUpperCase();
  const isValidCorrect = VALID_OPTIONS.includes(normalizedCorrect as OptionKey);
  if (!isValidCorrect) {
    issues.push('invalid_correct_option');
  }

  const opts = [q.option_a, q.option_b, q.option_c, q.option_d].map((v) =>
    String(v ?? '').trim()
  );
  const hasEmptyOption = opts.some((v) => !v);
  const hasDuplicateOptions = new Set(opts.map((v) => v.toLowerCase())).size < 4;
  if (!q.stem_ar?.trim() || hasEmptyOption || hasDuplicateOptions) {
    issues.push('incomplete_question_or_options');
  }

  const distractors = q.distractor_explanations ?? {};
  const hasAnyDistractor = VALID_OPTIONS.some((key) => {
    if (key === normalizedCorrect) return false;
    const val = distractors[key];
    return typeof val === 'string' && val.trim().length > 0;
  });

  if (!q.quick_trick?.trim() || !hasAnyDistractor) {
    issues.push('missing_trick_or_distractors');
  }

  return issues;
}

function buildInitialDraft(q: AdminQuestion): QuestionDraft {
  const rawCorrect = String(q.correct_option ?? 'A').trim().toUpperCase();
  const correct_option: OptionKey = VALID_OPTIONS.includes(rawCorrect as OptionKey)
    ? (rawCorrect as OptionKey)
    : 'A';

  return {
    stem_ar: q.stem_ar ?? '',
    option_a: q.option_a ?? '',
    option_b: q.option_b ?? '',
    option_c: q.option_c ?? '',
    option_d: q.option_d ?? '',
    correct_option,
    explanation_ar: q.explanation_ar ?? '',
    quick_trick: q.quick_trick ?? '',
    is_published: Boolean(q.is_published),
  };
}

export interface QuestionIssuesWorkbenchProps {
  exams: Exam[];
  initialExamId?: UUID | null;
  onQuestionsChanged?: () => Promise<void> | void;
}

export function QuestionIssuesWorkbench({
  exams,
  initialExamId,
  onQuestionsChanged,
}: QuestionIssuesWorkbenchProps) {
  const queryClient = useQueryClient();
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId || 'all');
  const [issueFilter, setIssueFilter] = useState<QuestionIssueType>('all');
  const [searchText, setSearchText] = useState('');
  const [visibleCount, setVisibleCount] = useState(30);
  const [editingId, setEditingId] = useState<UUID | null>(null);
  const [drafts, setDrafts] = useState<Record<UUID, QuestionDraft>>({});
  const [savingId, setSavingId] = useState<UUID | null>(null);
  const [unpublishingId, setUnpublishingId] = useState<UUID | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const examIdsKey = useMemo(
    () => (selectedExamId === 'all' ? exams.map((e) => e.id).join(',') : selectedExamId),
    [exams, selectedExamId]
  );

  const questionsQuery = useQuery({
    queryKey: ['workbench-questions', examIdsKey],
    enabled: exams.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const targetIds = selectedExamId === 'all' ? exams.map((e) => e.id) : [selectedExamId];
      const batches = await Promise.all(targetIds.map((id) => examService.listAdminQuestions(id)));
      return batches.flat();
    },
  });

  const examTitleById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const ex of exams) {
      map[ex.id] = ex.title_ar;
    }
    return map;
  }, [exams]);

  const flaggedItems = useMemo(() => {
    const all = questionsQuery.data ?? [];
    return all
      .map((q) => ({ question: q, issues: detectQuestionIssues(q) }))
      .filter((entry) => entry.issues.length > 0);
  }, [questionsQuery.data]);

  const countsByIssue = useMemo(() => {
    const counts: Record<QuestionIssueType, number> = {
      all: flaggedItems.length,
      missing_explanation: 0,
      missing_trick_or_distractors: 0,
      incomplete_question_or_options: 0,
      invalid_correct_option: 0,
    };
    for (const item of flaggedItems) {
      for (const issue of item.issues) {
        counts[issue] += 1;
      }
    }
    return counts;
  }, [flaggedItems]);

  const filteredItems = useMemo(() => {
    const qNorm = searchText.trim().toLowerCase();
    return flaggedItems.filter(({ question, issues }) => {
      if (issueFilter !== 'all' && !issues.includes(issueFilter)) {
        return false;
      }
      if (qNorm) {
        const hay = `${question.id} ${question.stem_ar} ${question.explanation_ar} ${
          question.quick_trick ?? ''
        }`.toLowerCase();
        if (!hay.includes(qNorm)) {
          return false;
        }
      }
      return true;
    });
  }, [flaggedItems, issueFilter, searchText]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  async function refreshAfterMutation() {
    await queryClient.invalidateQueries({ queryKey: ['workbench-questions'] });
    await onQuestionsChanged?.();
  }

  function openEditor(q: AdminQuestion) {
    setEditingId((prev) => (prev === q.id ? null : q.id));
    setDrafts((prev) => (prev[q.id] ? prev : { ...prev, [q.id]: buildInitialDraft(q) }));
  }

  function updateDraftField<K extends keyof QuestionDraft>(
    questionId: UUID,
    field: K,
    value: QuestionDraft[K]
  ) {
    setDrafts((prev) => {
      const base = prev[questionId];
      if (!base) return prev;
      return { ...prev, [questionId]: { ...base, [field]: value } };
    });
  }

  async function handleSaveQuestion(q: AdminQuestion) {
    const draft = drafts[q.id] ?? buildInitialDraft(q);
    if (!draft.stem_ar.trim()) {
      setStatusBanner({ type: 'error', text: 'نص السؤال مطلوب قبل الحفظ.' });
      return;
    }

    setSavingId(q.id);
    setStatusBanner(null);
    try {
      await examService.updateAdminQuestion(q.id, {
        stem_ar: draft.stem_ar.trim(),
        option_a: draft.option_a.trim(),
        option_b: draft.option_b.trim(),
        option_c: draft.option_c.trim(),
        option_d: draft.option_d.trim(),
        correct_option: draft.correct_option,
        explanation_ar: draft.explanation_ar.trim(),
        quick_trick: draft.quick_trick.trim() || null,
        is_published: draft.is_published,
      });

      setStatusBanner({ type: 'success', text: `تم حفظ تعديلات السؤال #${q.id.slice(0, 8)} بنجاح ✓` });
      setEditingId(null);
      await refreshAfterMutation();
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ تعديلات السؤال.',
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleQuickUnpublish(q: AdminQuestion) {
    setUnpublishingId(q.id);
    setStatusBanner(null);
    try {
      await examService.updateAdminQuestion(q.id, { is_published: false });
      setDrafts((prev) =>
        prev[q.id] ? { ...prev, [q.id]: { ...prev[q.id], is_published: false } } : prev
      );
      setStatusBanner({ type: 'success', text: `تم إلغاء نشر السؤال #${q.id.slice(0, 8)} بنجاح.` });
      await refreshAfterMutation();
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر إلغاء نشر السؤال.',
      });
    } finally {
      setUnpublishingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card padding="md" className="space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                مُصلِح أخطاء ونواقص الأسئلة (Question Issues Workbench)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              فحص مباشر لجدول الأسئلة مع التصفية حسب نوع النقص والتعديل المباشر أو إلغاء النشر الفوري.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={questionsQuery.isFetching}
            startIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void questionsQuery.refetch()}
          >
            تحديث القائمة
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {statusBanner ? (
            <div
              role="status"
              className={[
                'flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold sm:text-sm',
                statusBanner.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800',
              ].join(' ')}
            >
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">تصفية الاختبار</label>
              <select
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setVisibleCount(30);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[var(--brand-primary)] focus:outline-none"
              >
                <option value="all">جميع الاختبارات</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title_ar}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">نوع المشكلة</label>
              <select
                value={issueFilter}
                onChange={(e) => {
                  setIssueFilter(e.target.value as QuestionIssueType);
                  setVisibleCount(30);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[var(--brand-primary)] focus:outline-none"
              >
                <option value="all">الكل ({countsByIssue.all})</option>
                <option value="missing_explanation">
                  شرح مفقود ({countsByIssue.missing_explanation})
                </option>
                <option value="missing_trick_or_distractors">
                  حيلة أو مشتتات ناقصة ({countsByIssue.missing_trick_or_distractors})
                </option>
                <option value="incomplete_question_or_options">
                  نص أو خيارات ناقصة ({countsByIssue.incomplete_question_or_options})
                </option>
                <option value="invalid_correct_option">
                  إجابة صحيحة غير صالحة ({countsByIssue.invalid_correct_option})
                </option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">بحث نصي أو بالمعرّف</label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setVisibleCount(30);
                  }}
                  placeholder="ابحث في نص السؤال أو الشرح أو ID..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white ps-9 pe-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {questionsQuery.isLoading ? (
            <p className="py-6 text-center text-xs font-semibold text-slate-500">
              جارٍ فحص الأسئلة في قاعدة البيانات...
            </p>
          ) : questionsQuery.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {questionsQuery.error instanceof Error
                ? questionsQuery.error.message
                : 'تعذّر تحميل الأسئلة.'}
            </div>
          ) : filteredItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 px-4 py-6 text-center text-xs font-bold text-emerald-800">
              لا توجد أسئلة مطابقة لمرشّح المشاكل المحدد.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                النتائج المعروضة: {visibleItems.length} من أصل {filteredItems.length} سؤال
              </p>

              {visibleItems.map(({ question: q, issues }) => {
                const isEditing = editingId === q.id;
                const draft = drafts[q.id] ?? buildInitialDraft(q);

                return (
                  <div
                    key={q.id}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1.5 text-start">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                            #{q.id.slice(0, 8)}
                          </span>
                          <Badge variant={q.is_published ? 'success' : 'warning'} size="sm">
                            {q.is_published ? 'منشور' : 'مسودة'}
                          </Badge>
                          {examTitleById[q.exam_id] ? (
                            <Badge variant="neutral" size="sm">
                              {examTitleById[q.exam_id]}
                            </Badge>
                          ) : null}
                          {issues.map((issue) => (
                            <Badge key={issue} variant="warning" size="sm">
                              {ISSUE_LABELS[issue]}
                            </Badge>
                          ))}
                        </div>
                        <p className="line-clamp-2 text-xs font-bold text-slate-900 sm:text-sm">
                          {q.stem_ar || '— (نص السؤال فارغ) —'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {q.is_published ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            isLoading={unpublishingId === q.id}
                            startIcon={<EyeOff className="h-3.5 w-3.5" />}
                            onClick={() => void handleQuickUnpublish(q)}
                          >
                            إلغاء النشر
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant={isEditing ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => openEditor(q)}
                        >
                          {isEditing ? 'إغلاق المحرر' : 'تعديل مباشر'}
                        </Button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3 border-t border-slate-200 pt-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-slate-700">
                            نص السؤال (stem_ar)
                          </label>
                          <textarea
                            rows={2}
                            value={draft.stem_ar}
                            onChange={(e) => updateDraftField(q.id, 'stem_ar', e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">الخيار A</label>
                            <input
                              type="text"
                              value={draft.option_a}
                              onChange={(e) => updateDraftField(q.id, 'option_a', e.target.value)}
                              className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">الخيار B</label>
                            <input
                              type="text"
                              value={draft.option_b}
                              onChange={(e) => updateDraftField(q.id, 'option_b', e.target.value)}
                              className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">الخيار C</label>
                            <input
                              type="text"
                              value={draft.option_c}
                              onChange={(e) => updateDraftField(q.id, 'option_c', e.target.value)}
                              className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">الخيار D</label>
                            <input
                              type="text"
                              value={draft.option_d}
                              onChange={(e) => updateDraftField(q.id, 'option_d', e.target.value)}
                              className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">
                              الإجابة الصحيحة (correct_option)
                            </label>
                            <select
                              value={draft.correct_option}
                              onChange={(e) =>
                                updateDraftField(
                                  q.id,
                                  'correct_option',
                                  e.target.value as OptionKey
                                )
                              }
                              className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            >
                              {VALID_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-end pb-1">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                              <input
                                type="checkbox"
                                checked={draft.is_published}
                                onChange={(e) =>
                                  updateDraftField(q.id, 'is_published', e.target.checked)
                                }
                                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>منشور للطلاب (is_published)</span>
                            </label>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-slate-700">
                            الشرح التفصيلي (explanation_ar)
                          </label>
                          <textarea
                            rows={3}
                            value={draft.explanation_ar}
                            onChange={(e) =>
                              updateDraftField(q.id, 'explanation_ar', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-slate-700">
                            الحيلة السريعة (quick_trick / quick_trick_ar)
                          </label>
                          <input
                            type="text"
                            value={draft.quick_trick}
                            onChange={(e) => updateDraftField(q.id, 'quick_trick', e.target.value)}
                            className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            isLoading={savingId === q.id}
                            startIcon={<Save className="h-3.5 w-3.5" />}
                            onClick={() => void handleSaveQuestion(q)}
                          >
                            حفظ التعديلات
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {filteredItems.length > visibleItems.length ? (
                <div className="pt-2 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((c) => c + 30)}
                  >
                    عرض المزيد ({filteredItems.length - visibleItems.length} متبقٍ)
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
