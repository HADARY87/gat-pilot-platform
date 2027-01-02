import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Eye,
  EyeOff,
  FileWarning,
  RefreshCw,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { aiMediaService } from '../../services';
import {
  isTodoAudioUrl,
  sanitizeMixedRtlEnglishText,
  type FactorySetKind,
} from '../../services/aiMediaService';
import type { Exam, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';

export interface AiContentStudioTabProps {
  exam: Exam;
}

/**
 * Returns default local datetime-local string for 16:00 (4:00 PM KSA) today.
 */
function getDefaultKsa4PmLocalInput(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T16:00`;
}

export function AiContentStudioTab({ exam }: AiContentStudioTabProps) {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 1. Live Completeness Stats
  const statsQuery = useQuery({
    queryKey: ['exam-completeness-stats', exam.id],
    queryFn: () => aiMediaService.getCompletenessStats(exam.id),
    staleTime: 60_000,
  });

  // 2. Questions needing quick_trick or audio_url
  const incompleteQuery = useQuery({
    queryKey: ['admin-studio-incomplete', exam.id],
    queryFn: () => aiMediaService.listQuestionsNeedingMedia(exam.id, 25),
    staleTime: 30_000,
  });

  // 3. Skills for Video Binder
  const skillsQuery = useQuery({
    queryKey: ['admin-studio-skills-video', exam.id],
    queryFn: () => aiMediaService.listSkillsForVideoBinder(exam.id),
    staleTime: 60_000,
  });

  // 4. Daily Lessons List
  const lessonsQuery = useQuery({
    queryKey: ['admin-studio-daily-lessons', exam.id],
    queryFn: () => aiMediaService.listDailyLessonsAdmin(exam.id),
    staleTime: 30_000,
  });

  // 5. Missing Replacement Slots (Weighted Backfill)
  const missingSlotsQuery = useQuery({
    queryKey: ['admin-missing-slots', exam.id],
    queryFn: () => aiMediaService.fetchMissingReplacementSlots(exam.id),
    staleTime: 30_000,
  });

  // 6. Staged factory drafts awaiting human review/approval
  const stagedDraftsQuery = useQuery({
    queryKey: ['admin-staged-factory-drafts', exam.id],
    queryFn: () => aiMediaService.listStagedFactoryDrafts(exam.id),
    staleTime: 30_000,
  });
  const [approvingKey, setApprovingKey] = useState<string | null>(null);

  // STEP set generation (shared script/passage, staged as drafts)
  const [setKind, setSetKind] = useState<FactorySetKind>('listening_dialogue');
  const [setSkillId, setSetSkillId] = useState<string>('');
  const [isGeneratingSet, setIsGeneratingSet] = useState(false);

  // Inline edit drafts for incomplete questions
  const [qDrafts, setQDrafts] = useState<
    Record<UUID, { quick_trick: string; audio_url: string }>
  >({});
  const [savingQuestionId, setSavingQuestionId] = useState<UUID | null>(null);
  const [isAutoPublishing, setIsAutoPublishing] = useState(false);

  // Controlled batch fill-missing-slots state
  const cancelFillRef = useRef(false);
  const [isFillingSlots, setIsFillingSlots] = useState(false);
  const [fillProgress, setFillProgress] = useState<{
    currentSlot: number;
    totalSlots: number;
    generated: number;
    totalMissing: number;
    skipped: number;
    failed: number;
  } | null>(null);
  const [fillSectionId, setFillSectionId] = useState<string>('');
  const [firstFailureReason, setFirstFailureReason] = useState<string | null>(null);
  const [lastFailureReason, setLastFailureReason] = useState<string | null>(null);

  // Inline edit drafts for skill videos
  const [skillDrafts, setSkillDrafts] = useState<
    Record<UUID, { video_url: string; video_start_sec: string; video_end_sec: string }>
  >({});
  const [savingSkillId, setSavingSkillId] = useState<UUID | null>(null);

  // Daily Drip Scheduler Form
  const [selectedSkillId, setSelectedSkillId] = useState<string>('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [scheduledLocal, setScheduledLocal] = useState<string>(() => getDefaultKsa4PmLocalInput());
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<UUID[]>([]);
  const [isCreatingLesson, setIsCreatingLesson] = useState(false);

  const skillQuestionsQuery = useQuery({
    queryKey: ['admin-studio-skill-questions', exam.id, selectedSkillId],
    queryFn: () => aiMediaService.listSkillQuestionSummaries(exam.id, selectedSkillId),
    enabled: Boolean(selectedSkillId),
    staleTime: 60_000,
  });

  // Auto-select first 3 questions whenever skill changes and questions load
  useEffect(() => {
    const rows = skillQuestionsQuery.data ?? [];
    if (rows.length > 0) {
      setSelectedQuestionIds(rows.slice(0, 3).map((r) => r.id));
    } else {
      setSelectedQuestionIds([]);
    }
  }, [skillQuestionsQuery.data, selectedSkillId]);

  async function refreshStudioData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['exam-completeness-stats', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-studio-incomplete', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-studio-skills-video', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-studio-daily-lessons', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-missing-slots', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-staged-factory-drafts', exam.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-questions', exam.id] }),
    ]);
  }

  async function handleSaveQuestionMedia(questionId: UUID, currentQuick: string | null, currentAudio: string | null) {
    const draft = qDrafts[questionId] ?? {
      quick_trick: currentQuick ?? '',
      audio_url: currentAudio ?? '',
    };

    setSavingQuestionId(questionId);
    setBanner(null);
    try {
      await aiMediaService.updateQuestionAiMedia(questionId, {
        quick_trick: sanitizeMixedRtlEnglishText(draft.quick_trick),
        audio_url: draft.audio_url,
        audio_lang: exam.slug === 'step' ? 'en-US' : 'ar-SA',
      });
      setBanner({ type: 'success', text: 'تم حفظ التريكّة والملف الصوتي للسؤال بنجاح ✓' });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ بيانات السؤال.',
      });
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function handleAutoPublishReady() {
    setIsAutoPublishing(true);
    setBanner(null);
    try {
      const count = await aiMediaService.autoPublishReadyQuestions(exam.id);
      setBanner({
        type: 'success',
        text:
          count > 0
            ? `تم النشر التلقائي لـ ${count} سؤال مكتمل (شرح + تريكّة + مهارة) بنجاح ✓`
            : 'لا توجد أسئلة مسودة مكتملة 100% حالياً جاهزة للنشر التلقائي.',
      });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر تنفيذ النشر التلقائي.',
      });
    } finally {
      setIsAutoPublishing(false);
    }
  }


  // Section filter for the fill-missing-slots card: only sections present in
  // the missing slots of the current exam; STEP defaults to listening.
  const fillSectionOptions = (() => {
    const bySection = new Map<string, { section_id: string; missing: number; slices: number; label: string }>();
    const skillRows = skillsQuery.data ?? [];
    for (const slot of missingSlotsQuery.data ?? []) {
      if (slot.exam_id !== exam.id) continue;
      const entry = bySection.get(slot.section_id) ?? { section_id: slot.section_id, missing: 0, slices: 0, label: '' };
      entry.missing += slot.missing_count;
      entry.slices += 1;
      if (!entry.label) {
        const skill = skillRows.find((s) => s.section_id === slot.section_id);
        const hay = `${skill?.slug ?? ''} ${skill?.title_ar ?? ''}`.toLowerCase();
        entry.label = hay.includes('listening') || hay.includes('استماع')
          ? 'الاستماع (Listening)'
          : hay.includes('reading') || hay.includes('قراءة')
            ? 'القراءة (Reading)'
            : hay.includes('grammar') || hay.includes('قواعد')
              ? 'القواعد (Grammar)'
              : hay.includes('composition') || hay.includes('writing') || hay.includes('تحليل') || hay.includes('كتابة')
                ? 'التحليل الكتابي (Compositional)'
                : skill?.title_ar
                  ? `قسم ${skill.title_ar}`
                  : `قسم ${slot.section_id.slice(0, 8)}`;
      }
      bySection.set(slot.section_id, entry);
    }
    return [...bySection.values()].sort((a, b) => b.missing - a.missing);
  })();
  const defaultFillSectionId =
    exam.slug === 'step'
      ? fillSectionOptions.find((o) => o.label.includes('Listening'))?.section_id ??
        fillSectionOptions.find((o) => o.section_id === 'bfdfa9d3-8813-400b-8af4-fa155e80ea0e')?.section_id ??
        'all'
      : 'all';
  const effectiveFillSectionId =
    fillSectionId === 'all' || fillSectionOptions.some((o) => o.section_id === fillSectionId)
      ? fillSectionId || defaultFillSectionId
      : defaultFillSectionId;
  const filteredMissingSlots = (missingSlotsQuery.data ?? []).filter(
    (slot) =>
      slot.exam_id === exam.id &&
      (effectiveFillSectionId === 'all' || slot.section_id === effectiveFillSectionId)
  );
  const filteredMissingCount = filteredMissingSlots.reduce((sum, s) => sum + s.missing_count, 0);

  async function handleFillMissingSlotsByWeight() {
    if (isFillingSlots) return;
    const slots = filteredMissingSlots;
    const totalMissing = slots.reduce((sum, slot) => sum + slot.missing_count, 0);
    if (slots.length === 0 || totalMissing === 0) {
      setBanner({
        type: 'success',
        text: 'لا توجد فتحات ناقصة حالياً للقسم المختار في هذا الاختبار.',
      });
      return;
    }

    cancelFillRef.current = false;
    setIsFillingSlots(true);
    setBanner(null);
    setFirstFailureReason(null);
    setLastFailureReason(null);

    let generated = 0;
    let skipped = 0;
    let failed = 0;
    let firstErr: string | null = null;
    const BATCH_LIMIT_PER_RUN = 15;
    let processedInRun = 0;

    const recordFailure = (
      slotInfo: { skill_id: UUID; difficulty_level: number; question_type: string },
      rawReason: string
    ) => {
      const cleanReason = rawReason.trim() || 'فشل غير محدد أثناء التوليد أو الحفظ';
      const formatted = `[skill:${slotInfo.skill_id} | diff:${slotInfo.difficulty_level} | type:${slotInfo.question_type}] ${cleanReason}`;
      if (!firstErr) {
        firstErr = formatted;
        setFirstFailureReason(formatted);
      }
      setLastFailureReason(formatted);
    };

    setFillProgress({
      currentSlot: 1,
      totalSlots: slots.length,
      generated: 0,
      totalMissing,
      skipped: 0,
      failed: 0,
    });

    try {
      // Dedupe fingerprints fetched once per run, updated in-place per insert.
      const fingerprints = await aiMediaService
        .fetchQuestionFingerprints(exam.id)
        .catch(() => undefined);
      for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
        const slot = slots[slotIndex];
        for (let i = 0; i < slot.missing_count; i += 1) {
          if (cancelFillRef.current || processedInRun >= BATCH_LIMIT_PER_RUN) {
            break;
          }

          setFillProgress({
            currentSlot: slotIndex + 1,
            totalSlots: slots.length,
            generated,
            totalMissing,
            skipped,
            failed,
          });

          try {
            const outcome = await aiMediaService.generateAndSaveReplacementForSlot(slot, {
              fingerprints,
            });
            processedInRun += 1;

            if (outcome.status === 'inserted') {
              generated += 1;
            } else if (outcome.status === 'skipped') {
              skipped += 1;
            } else {
              failed += 1;
              recordFailure(slot, outcome.reason ?? 'فشل غير محدد');
            }
          } catch (slotErr) {
            processedInRun += 1;
            failed += 1;
            recordFailure(slot, slotErr instanceof Error ? slotErr.message : String(slotErr));
          }

          setFillProgress({
            currentSlot: slotIndex + 1,
            totalSlots: slots.length,
            generated,
            totalMissing,
            skipped,
            failed,
          });

          // Small controlled pause to avoid rate-limit spikes
          await new Promise((resolve) => window.setTimeout(resolve, 180));
        }
        if (cancelFillRef.current || processedInRun >= BATCH_LIMIT_PER_RUN) {
          break;
        }
      }

      await refreshStudioData();
      const wasCancelled = cancelFillRef.current;
      const reachedBatchCap = !wasCancelled && processedInRun >= BATCH_LIMIT_PER_RUN && processedInRun < totalMissing;
      setBanner({
        type: failed > 0 && generated === 0 ? 'error' : 'success',
        text: wasCancelled
          ? `تم إيقاف التعويض يدوياً — تم توليد ${generated} سؤالاً كمسودات بانتظار المراجعة، وتخطي ${skipped}، وفشل ${failed}.`
          : reachedBatchCap
            ? `اكتملت الدفعة الآمنة (${processedInRun} محاولة): تم توليد ${generated} سؤالاً كمسودات بانتظار المراجعة، تخطي ${skipped}، فشل ${failed}. اضغط مجدداً لإكمال البقية.`
            : `اكتمل تعويض الفتحات: تم توليد ${generated} سؤالاً كمسودات بانتظار المراجعة (لم يُنشر شيء)، تخطي ${skipped}، فشل ${failed}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!firstErr) {
        setFirstFailureReason(msg);
      }
      setLastFailureReason(msg);
      setBanner({
        type: 'error',
        text: msg || 'تعذّر إكمال تعويض الفتحات الناقصة.',
      });
    } finally {
      setIsFillingSlots(false);
    }
  }

  async function handleGenerateQuestionSet() {
    if (isGeneratingSet) return;
    const skill = (skillsQuery.data ?? []).find((sk) => sk.id === setSkillId);
    if (!skill?.section_id) {
      setBanner({ type: 'error', text: 'اختر مهارة أولاً لتوليد مجموعة أسئلة.' });
      return;
    }
    setIsGeneratingSet(true);
    setBanner(null);
    try {
      const fingerprints = await aiMediaService
        .fetchQuestionFingerprints(exam.id)
        .catch(() => undefined);
      const result = await aiMediaService.generateAndSaveQuestionSet(
        {
          exam_id: exam.id,
          section_id: skill.section_id,
          skill_id: skill.id,
          difficulty_level: 2,
          set_kind: setKind,
        },
        { fingerprints }
      );
      setBanner({
        type: result.status === 'inserted' ? 'success' : 'error',
        text:
          result.status === 'inserted'
            ? `تم توليد مجموعة ${result.batch_label ?? ''} (${result.inserted} أسئلة) كمسودات بانتظار المراجعة — لم يُنشر شيء.`
            : `لم تُحفظ المجموعة (${result.status}): ${result.reason ?? 'سبب غير محدد'}`,
      });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر توليد المجموعة.',
      });
    } finally {
      setIsGeneratingSet(false);
    }
  }

  async function handleApproveDrafts(key: string, ids: UUID[]) {
    if (approvingKey) return;
    setApprovingKey(key);
    setBanner(null);
    try {
      const result = await aiMediaService.approveStagedDrafts(exam.id, ids);
      const refusedText =
        result.refused.length > 0
          ? ` ورُفض ${result.refused.length}: ${result.refused.map((r) => r.reason).join('؛ ')}`
          : '';
      setBanner({
        type: result.refused.length > 0 && result.approved.length === 0 ? 'error' : 'success',
        text: `تم اعتماد ونشر ${result.approved.length} سؤالاً.${refusedText}`,
      });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر اعتماد المسودات.',
      });
    } finally {
      setApprovingKey(null);
    }
  }

  async function handleSaveSkillVideo(
    skillId: UUID,
    fallback: { video_url: string | null; video_start_sec: number | null; video_end_sec: number | null }
  ) {
    const draft = skillDrafts[skillId] ?? {
      video_url: fallback.video_url ?? '',
      video_start_sec: String(fallback.video_start_sec ?? 0),
      video_end_sec: fallback.video_end_sec ? String(fallback.video_end_sec) : '',
    };

    setSavingSkillId(skillId);
    setBanner(null);
    try {
      await aiMediaService.updateSkillVideoMetadata(skillId, {
        video_url: draft.video_url.trim() || null,
        video_start_sec: Number(draft.video_start_sec) || 0,
        video_end_sec: draft.video_end_sec.trim() ? Number(draft.video_end_sec) : null,
      });
      setBanner({
        type: 'success',
        text: 'تم ربط فيديو المهارة وتحديث is_video_ready بنجاح — جميع أسئلة المهارة سترثه تلقائياً ✓',
      });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ فيديو المهارة.',
      });
    } finally {
      setSavingSkillId(null);
    }
  }

  async function handleCreateLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lessonTitle.trim()) {
      setBanner({ type: 'error', text: 'يرجى إدخال عنوان للجرعة اليومية.' });
      return;
    }

    setIsCreatingLesson(true);
    setBanner(null);
    try {
      // Interpret scheduledLocal as KSA (+03:00)
      const scheduledIso = scheduledLocal
        ? new Date(`${scheduledLocal}:00+03:00`).toISOString()
        : new Date().toISOString();

      await aiMediaService.createDailyLesson({
        exam_id: exam.id,
        skill_id: selectedSkillId || null,
        title_ar: lessonTitle.trim(),
        summary_ar: lessonSummary.trim() || null,
        question_ids: selectedQuestionIds,
        scheduled_at: scheduledIso,
        is_published: true,
      });

      setLessonTitle('');
      setLessonSummary('');
      setBanner({ type: 'success', text: 'تمت جدولة الجرعة اليومية بنجاح ✓' });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر جدولة الجرعة اليومية.',
      });
    } finally {
      setIsCreatingLesson(false);
    }
  }

  async function handleToggleLesson(lessonId: UUID, nextPublished: boolean) {
    try {
      await aiMediaService.toggleDailyLessonPublish(lessonId, nextPublished);
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر تحديث حالة الدرس.',
      });
    }
  }

  async function handleDeleteLesson(lessonId: UUID) {
    if (
      typeof window !== 'undefined' &&
      !window.confirm('هل أنت متأكد من حذف هذا الدرس المجدول؟')
    ) {
      return;
    }
    try {
      await aiMediaService.deleteDailyLesson(lessonId);
      setBanner({ type: 'success', text: 'تم حذف الدرس المجدول.' });
      await refreshStudioData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حذف الدرس.',
      });
    }
  }

  const stats = statsQuery.data;
  const incompleteQuestions = incompleteQuery.data ?? [];
  const missingSlots = missingSlotsQuery.data ?? [];
  const totalMissingSlotsCount = missingSlots.reduce((sum, s) => sum + s.missing_count, 0);
  const skills = skillsQuery.data ?? [];
  const lessons = lessonsQuery.data ?? [];
  const stagedGroups = stagedDraftsQuery.data ?? [];
  const stagedDraftCount = stagedGroups.reduce((sum, g) => sum + g.drafts.length, 0);

  return (
    <div className="space-y-6">
      {/* =====================================================================
          PINNED TOP CARD: Weighted Missing Replacement Slots Backfill
         ===================================================================== */}
      <Card padding="md" className="border-emerald-200 bg-emerald-50/40 space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                تعويض الفتحات الناقصة تلقائياً حسب الأوزان (Fill Missing Slots by Weight)
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              فحص وتوليد الأسئلة البديلة للفتحات الناقصة بدقة وفق {exam.title_ar} ومعايير الجودة وبوابة النشر.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {missingSlotsQuery.isLoading ? (
              <Badge size="sm">
                جارٍ فحص الفتحات الناقصة...
              </Badge>
            ) : missingSlotsQuery.isError ? (
              <Badge variant="warning" size="sm">
                تعذّر فحص الفتحات
              </Badge>
            ) : (
              <Badge variant={totalMissingSlotsCount > 0 ? 'warning' : 'success'} size="sm">
                نقص القسم المختار: {filteredMissingCount} سؤال ({filteredMissingSlots.length} شريحة) من إجمالي {totalMissingSlotsCount}
              </Badge>
            )}


            <label className="flex min-h-[40px] items-center gap-2 text-xs font-bold text-slate-700">
              القسم:
              <select
                aria-label="قسم تعويض الفتحات الناقصة"
                className="min-h-[40px] rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-slate-800"
                value={effectiveFillSectionId}
                disabled={isFillingSlots || missingSlotsQuery.isLoading}
                onChange={(e) => setFillSectionId(e.target.value)}
              >
                <option value="all">كل الأقسام ({totalMissingSlotsCount})</option>
                {fillSectionOptions.map((o) => (
                  <option key={o.section_id} value={o.section_id}>
                    {o.label} ({o.missing})
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              size="sm"
              className="min-h-[40px]"
              isLoading={missingSlotsQuery.isFetching && !isFillingSlots}
              disabled={isFillingSlots}
              startIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void missingSlotsQuery.refetch()}
            >
              إعادة الفحص
            </Button>

            {isFillingSlots ? (
              <Button
                variant="outline"
                size="sm"
                className="min-h-[40px] border-rose-300 text-rose-700 hover:bg-rose-50"
                onClick={() => {
                  cancelFillRef.current = true;
                }}
              >
                إيقاف / إلغاء
              </Button>
            ) : null}

            <Button
              variant="primary"
              size="sm"
              className="min-h-[40px]"
              isLoading={isFillingSlots}
              disabled={filteredMissingCount === 0 || isFillingSlots || missingSlotsQuery.isLoading}
              startIcon={<Sparkles className="h-4 w-4" />}
              onClick={() => void handleFillMissingSlotsByWeight()}
            >
              بدء تعويض الفتحات الناقصة تلقائياً
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {missingSlotsQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              <span>
                {missingSlotsQuery.error instanceof Error
                  ? missingSlotsQuery.error.message
                  : 'تعذّر جلب الفتحات الناقصة من الخادم.'}
              </span>
            </div>
          ) : null}

          {fillProgress ? (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-3 text-xs font-bold text-emerald-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  الشريحة الحالية: {fillProgress.currentSlot} / {fillProgress.totalSlots}
                </span>
                <span>
                  المولّد: {fillProgress.generated} / {fillProgress.totalMissing} | متخطّى:{' '}
                  {fillProgress.skipped} | فشل: {fillProgress.failed}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{
                    width: `${
                      fillProgress.totalMissing > 0
                        ? Math.min(
                            100,
                            Math.round(
                              ((fillProgress.generated + fillProgress.skipped + fillProgress.failed) /
                                fillProgress.totalMissing) *
                                100
                            )
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ) : null}
          {firstFailureReason || lastFailureReason ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold">تشخيص أسباب الفشل أثناء التعويض:</span>
                <button
                  type="button"
                  onClick={() => {
                    setFirstFailureReason(null);
                    setLastFailureReason(null);
                  }}
                  className="font-bold text-rose-700 hover:underline"
                >
                  مسح التشخيص
                </button>
              </div>
              {firstFailureReason ? (
                <p className="break-all font-mono text-[11px] leading-relaxed" dir="ltr">
                  <strong className="font-sans" dir="rtl">أول سبب فشل: </strong>
                  {firstFailureReason}
                </p>
              ) : null}
              {lastFailureReason && lastFailureReason !== firstFailureReason ? (
                <p className="break-all font-mono text-[11px] leading-relaxed" dir="ltr">
                  <strong className="font-sans" dir="rtl">آخر سبب فشل: </strong>
                  {lastFailureReason}
                </p>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {banner ? (
        <div
          role="status"
          className={[
            'flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold sm:text-sm',
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800',
          ].join(' ')}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* =====================================================================
          STAGED FACTORY DRAFTS: review + approve (nothing publishes itself)
         ===================================================================== */}
      <Card padding="md" className="border-amber-200 bg-amber-50/40 space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <FileWarning className="h-5 w-5 text-amber-700" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                مسودات المصنع بانتظار المراجعة والاعتماد (Staged Drafts)
              </h2>
              <Badge variant={stagedDraftCount > 0 ? 'warning' : 'success'} size="sm">
                {stagedDraftCount} مسودة في {stagedGroups.length} مجموعة
              </Badge>
            </div>
            <p className="text-xs text-slate-600">
              كل ما يولّده المصنع يُحفظ مسودة غير منشورة. راجع النص والأسئلة ثم اعتمد؛
              مجموعات الاستماع لا تُنشر قبل ربط صوت حقيقي بدل رابط TODO.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="min-h-[40px]"
            isLoading={stagedDraftsQuery.isFetching}
            startIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void stagedDraftsQuery.refetch()}
          >
            تحديث المسودات
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {exam.slug === 'step' ? (
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-amber-200 bg-white px-3.5 py-3">
              <div className="space-y-1 text-start">
                <label htmlFor="factory-set-kind" className="block text-xs font-bold text-slate-700">
                  نوع المجموعة
                </label>
                <select
                  id="factory-set-kind"
                  value={setKind}
                  onChange={(e) => setSetKind(e.target.value as FactorySetKind)}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
                >
                  <option value="listening_dialogue">استماع: حوار 40–60ث (3–4 أسئلة)</option>
                  <option value="listening_lecture">استماع: محاضرة 60–120ث (4–5 أسئلة)</option>
                  <option value="listening_announcement">استماع: إعلان 30–50ث (2–3 أسئلة)</option>
                  <option value="reading_set">قراءة: قطعة 180–320 كلمة (4–5 أسئلة)</option>
                </select>
              </div>
              <div className="min-w-[200px] flex-1 space-y-1 text-start">
                <label htmlFor="factory-set-skill" className="block text-xs font-bold text-slate-700">
                  المهارة
                </label>
                <select
                  id="factory-set-skill"
                  value={setSkillId}
                  onChange={(e) => setSetSkillId(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
                >
                  <option value="">-- اختر مهارة --</option>
                  {skills.map((sk) => (
                    <option key={sk.id} value={sk.id}>
                      {sk.title_ar}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                variant="primary"
                size="sm"
                className="min-h-[40px]"
                isLoading={isGeneratingSet}
                disabled={!setSkillId || isGeneratingSet}
                startIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => void handleGenerateQuestionSet()}
              >
                توليد مجموعة كمسودة
              </Button>
            </div>
          ) : null}

          {stagedDraftsQuery.isError ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              {stagedDraftsQuery.error instanceof Error
                ? stagedDraftsQuery.error.message
                : 'تعذّر جلب المسودات.'}
            </p>
          ) : stagedGroups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-amber-200 bg-white/60 px-4 py-5 text-center text-xs font-bold text-slate-600">
              لا توجد مسودات بانتظار المراجعة حالياً.
            </p>
          ) : (
            stagedGroups.map((group) => {
              const stimulus = group.listening_script ?? group.passage_text;
              const todoAudio = isTodoAudioUrl(group.audio_url);
              return (
                <div key={group.key} className="space-y-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900" dir="ltr">
                        {group.batch_label ?? (group.drafts.length > 1 ? 'مجموعة مشتركة النص' : 'سؤال مفرد')}
                      </span>
                      <Badge variant="warning" size="sm">
                        {group.drafts.length} مسودة
                      </Badge>
                      {group.listening_script ? (
                        <Badge variant={todoAudio ? 'warning' : 'success'} size="sm">
                          {todoAudio ? 'الصوت: TODO — النشر ممنوع' : 'الصوت مربوط'}
                        </Badge>
                      ) : null}
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      className="min-h-[38px]"
                      isLoading={approvingKey === group.key}
                      disabled={Boolean(approvingKey)}
                      startIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() =>
                        void handleApproveDrafts(group.key, group.drafts.map((d) => d.id))
                      }
                    >
                      اعتماد ونشر المجموعة
                    </Button>
                  </div>

                  {stimulus ? (
                    <details className="rounded-lg bg-slate-50 px-3 py-2">
                      <summary className="cursor-pointer text-xs font-bold text-slate-700">
                        {group.listening_script ? 'نص الاستماع (listening_script)' : 'قطعة القراءة (passage_text)'}
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-800" dir="auto">
                        {stimulus}
                      </p>
                      {group.audio_url ? (
                        <p className="mt-2 break-all font-mono text-[11px] text-slate-500" dir="ltr">
                          {group.audio_url}
                        </p>
                      ) : null}
                    </details>
                  ) : null}

                  <ul className="divide-y divide-slate-100">
                    {group.drafts.map((draft) => (
                      <li key={draft.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                        <div className="min-w-[220px] flex-1 space-y-1 text-start">
                          <p className="text-xs font-semibold text-slate-900" dir="auto">
                            {draft.stem_ar}
                          </p>
                          <p className="text-[11px] text-slate-500" dir="auto">
                            A: {draft.option_a} | B: {draft.option_b} | C: {draft.option_c} | D:{' '}
                            {draft.option_d} — الصحيحة: {draft.correct_option}
                          </p>
                          {draft.explanation_ar ? (
                            <p className="text-[11px] text-slate-500">{draft.explanation_ar}</p>
                          ) : null}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-[36px]"
                          isLoading={approvingKey === draft.id}
                          disabled={Boolean(approvingKey)}
                          onClick={() => void handleApproveDrafts(draft.id, [draft.id])}
                        >
                          اعتماد هذا السؤال
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* =====================================================================
          CARD 1: Automated Onboarding & Publish Gate
         ===================================================================== */}
      <Card padding="md" className="space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--brand-primary,#059669)]" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                1. مؤشر الاكتمال وبوابة النشر الذكي — {exam.title_ar}
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              متابعة فورية لجاهزية الشروحات والتريكّات والصوتيات، مع بوابة نشر تلقائي للأسئلة المكتملة 100% فقط.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            className="min-h-[42px]"
            isLoading={isAutoPublishing}
            startIcon={<Rocket className="h-4 w-4" />}
            onClick={() => void handleAutoPublishReady()}
          >
            نشر تلقائي للمكتمل 100%
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* 4 Instant KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-start">
              <p className="text-[11px] font-bold text-emerald-900">اكتمال الشروحات والتريكّات</p>
              <p className="mt-1 font-en text-2xl font-extrabold text-emerald-700">
                {stats?.explanation_pct ?? 0}%
              </p>
              <p className="text-[11px] text-slate-600">
                {stats?.complete_explanations ?? 0} / {stats?.total_questions ?? 0} سؤال
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-start">
              <p className="flex items-center gap-1 text-[11px] font-bold text-blue-900">
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                اكتمال الصوتيات (R2)
              </p>
              <p className="mt-1 font-en text-2xl font-extrabold text-blue-700">
                {stats?.audio_pct ?? 0}%
              </p>
              <p className="text-[11px] text-slate-600">
                {stats?.with_audio ?? 0} / {stats?.total_questions ?? 0} سؤال
              </p>
            </div>

            <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3 text-start">
              <p className="flex items-center gap-1 text-[11px] font-bold text-purple-900">
                <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                فيديوهات المهارات
              </p>
              <p className="mt-1 font-en text-2xl font-extrabold text-purple-700">
                {stats?.video_pct ?? 0}%
              </p>
              <p className="text-[11px] text-slate-600">
                {stats?.skills_with_video ?? 0} / {stats?.skills_total ?? 0} مهارة
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-start">
              <p className="flex items-center gap-1 text-[11px] font-bold text-amber-900">
                <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                مسودات بانتظار التجهيز
              </p>
              <p className="mt-1 font-en text-2xl font-extrabold text-amber-700">
                {stats?.draft_questions ?? 0}
              </p>
              <p className="text-[11px] text-slate-600">is_published = false</p>
            </div>
          </div>

          {/* Mini Editable Table for Incomplete Questions */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold text-slate-700 sm:text-sm">
              أسئلة ينقصها «تريكّة الحل السريع» أو «رابط الصوت» (أول {incompleteQuestions.length} سؤال):
            </h3>

            {incompleteQuestions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-5 text-center text-xs font-bold text-emerald-800">
                رائع! جميع أسئلة هذا الاختبار تحتوي على تريكّة الحل السريع والملف الصوتي.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[720px] text-start text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start font-bold">السؤال</th>
                      <th className="px-3 py-2.5 text-start font-bold">تريكّة الحل السريع (quick_trick)</th>
                      <th className="px-3 py-2.5 text-start font-bold">رابط الصوت R2 (audio_url)</th>
                      <th className="px-3 py-2.5 text-start font-bold">حفظ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {incompleteQuestions.map((q) => {
                      const draft = qDrafts[q.id] ?? {
                        quick_trick: q.quick_trick ?? '',
                        audio_url: q.audio_url ?? '',
                      };
                      return (
                        <tr key={q.id} className="align-top">
                          <td className="max-w-[210px] px-3 py-2.5">
                            <p className="line-clamp-2 font-semibold text-slate-900">{q.stem_ar}</p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <Badge variant={q.is_published ? 'success' : 'warning'} size="sm">
                                {q.is_published ? 'منشور' : 'مسودة'}
                              </Badge>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="text"
                              value={draft.quick_trick}
                              onChange={(e) =>
                                setQDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: { ...draft, quick_trick: e.target.value },
                                }))
                              }
                              placeholder="خلاصة الحل في سطر واحد..."
                              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="url"
                              dir="ltr"
                              value={draft.audio_url}
                              onChange={(e) =>
                                setQDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: { ...draft, audio_url: e.target.value },
                                }))
                              }
                              placeholder="https://.../audio.mp3"
                              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={savingQuestionId === q.id}
                              startIcon={<Save className="h-3.5 w-3.5" />}
                              onClick={() =>
                                void handleSaveQuestionMedia(q.id, q.quick_trick, q.audio_url)
                              }
                            >
                              حفظ
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* =====================================================================
          CARD 2: Skill Video Binder (Platform-Hosted Videos)
         ===================================================================== */}
      <Card padding="md" className="space-y-4">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-5 w-5 text-purple-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                2. مدير فيديوهات المهارات (Skill Video Binder)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              ربط مسار فيديو مرفوع للمنصة عبر <code>video_url</code> يفعّل <code>is_video_ready = true</code> وتورّثه جميع الأسئلة المرتبطة بهذه المهارة تلقائياً.
            </p>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[700px] text-start text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start font-bold">المهارة</th>
                  <th className="px-3 py-2.5 text-start font-bold">مسار فيديو المهارة المرفوع (video_url)</th>
                  <th className="px-3 py-2.5 text-start font-bold">البداية (ث)</th>
                  <th className="px-3 py-2.5 text-start font-bold">النهاية (ث)</th>
                  <th className="px-3 py-2.5 text-start font-bold">حفظ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {skills.map((sk) => {
                  const draft = skillDrafts[sk.id] ?? {
                    video_url: sk.video_url ?? '',
                    video_start_sec: String(sk.video_start_sec ?? 0),
                    video_end_sec: sk.video_end_sec ? String(sk.video_end_sec) : '',
                  };
                  return (
                    <tr key={sk.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{sk.title_ar}</p>
                        <Badge variant={sk.is_video_ready ? 'success' : 'neutral'} size="sm">
                          {sk.is_video_ready ? 'جاهز ✓' : 'بدون فيديو'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.video_url}
                          onChange={(e) =>
                            setSkillDrafts((prev) => ({
                              ...prev,
                              [sk.id]: { ...draft, video_url: e.target.value },
                            }))
                          }
                          placeholder="https://.../videos/skills/skill-name.mp4"
                          className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </td>
                      <td className="w-24 px-3 py-2.5">
                        <input
                          type="number"
                          min={0}
                          dir="ltr"
                          value={draft.video_start_sec}
                          onChange={(e) =>
                            setSkillDrafts((prev) => ({
                              ...prev,
                              [sk.id]: { ...draft, video_start_sec: e.target.value },
                            }))
                          }
                          className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900"
                        />
                      </td>
                      <td className="w-24 px-3 py-2.5">
                        <input
                          type="number"
                          min={0}
                          dir="ltr"
                          value={draft.video_end_sec}
                          onChange={(e) =>
                            setSkillDrafts((prev) => ({
                              ...prev,
                              [sk.id]: { ...draft, video_end_sec: e.target.value },
                            }))
                          }
                          placeholder="اختياري"
                          className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={savingSkillId === sk.id}
                          startIcon={<Save className="h-3.5 w-3.5" />}
                          onClick={() => void handleSaveSkillVideo(sk.id, sk)}
                        >
                          حفظ
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* =====================================================================
          CARD 3: Daily Drip Lesson Scheduler
         ===================================================================== */}
      <Card padding="md" className="space-y-5">
        <CardHeader>
          <div className="space-y-1 text-start">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                3. مُجدوِل الجرعة اليومية (Daily Drip Lesson Scheduler)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              جدولة جرعة يومية جديدة تظهر للطلاب في لوحة الطالب تلقائياً في الموعد المحدد (الافتراضي 4:00 عصراً بتوقيت السعودية).
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleCreateLesson} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 text-start">
                <label htmlFor="drip-skill" className="block text-xs font-bold text-slate-700">
                  المهارة المرتبطة
                </label>
                <select
                  id="drip-skill"
                  value={selectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900"
                >
                  <option value="">-- اختر مهارة لجلب 3 أسئلة تلقائياً --</option>
                  {skills.map((sk) => (
                    <option key={sk.id} value={sk.id}>
                      {sk.title_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 text-start">
                <label htmlFor="drip-schedule" className="block text-xs font-bold text-slate-700">
                  موعد النشر (توقيت السعودية)
                </label>
                <input
                  id="drip-schedule"
                  type="datetime-local"
                  dir="ltr"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 text-start">
                <label htmlFor="drip-title" className="block text-xs font-bold text-slate-700">
                  عنوان الجرعة اليومية
                </label>
                <input
                  id="drip-title"
                  type="text"
                  required
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="مثال: أسرار النسب المئوية السريعة في 3 دقائق"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1 text-start">
                <label htmlFor="drip-summary" className="block text-xs font-bold text-slate-700">
                  ملخص قصير (اختياري)
                </label>
                <input
                  id="drip-summary"
                  type="text"
                  value={lessonSummary}
                  onChange={(e) => setLessonSummary(e.target.value)}
                  placeholder="فكرة سريعة + 3 أسئلة تطبيقية لرفع سرعتك"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>
            </div>

            {/* Auto-picked 3 skill questions with swap capability */}
            {selectedSkillId && (skillQuestionsQuery.data?.length ?? 0) > 0 ? (
              <div className="space-y-2 text-start">
                <p className="text-xs font-bold text-slate-700">
                  الأسئلة المرتبطة بالجرعة (محدد: {selectedQuestionIds.length} أسئلة):
                </p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5">
                  {(skillQuestionsQuery.data ?? []).map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedQuestionIds((prev) =>
                              checked ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                            )
                          }
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span className="line-clamp-1 flex-1 text-slate-800">{q.stem_ar}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isCreatingLesson}
                startIcon={<CalendarClock className="h-4 w-4" />}
              >
                جدولة الجرعة اليومية
              </Button>
            </div>
          </form>

          {/* Upcoming / Scheduled Lessons Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold text-slate-700 sm:text-sm">
              الدروس اليومية المجدولة ({lessons.length}):
            </h3>

            {lessons.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                لا توجد جرعات يومية مجدولة لهذا الاختبار بعد.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[620px] text-start text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start font-bold">العنوان</th>
                      <th className="px-3 py-2.5 text-start font-bold">موعد النشر</th>
                      <th className="px-3 py-2.5 text-start font-bold">الأسئلة</th>
                      <th className="px-3 py-2.5 text-start font-bold">الحالة</th>
                      <th className="px-3 py-2.5 text-start font-bold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lessons.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-slate-900">{l.title_ar}</p>
                          {l.summary_ar ? (
                            <p className="line-clamp-1 text-[11px] text-slate-500">{l.summary_ar}</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700" dir="ltr">
                          {new Date(l.scheduled_at).toLocaleString('ar-SA')}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">
                          {l.question_ids?.length ?? 0}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant={l.is_published ? 'success' : 'neutral'} size="sm">
                            {l.is_published ? 'مفعّل' : 'موقوف'}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={l.is_published ? 'إلغاء النشر' : 'تفعيل النشر'}
                              onClick={() => void handleToggleLesson(l.id, !l.is_published)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              {l.is_published ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>إيقاف</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>تفعيل</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label="حذف الجرعة المجدولة"
                              onClick={() => void handleDeleteLesson(l.id)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
