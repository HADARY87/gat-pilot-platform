import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  PlusCircle,
  KeyRound,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Pencil,
} from 'lucide-react';
import { examService, subscriptionService } from '../../services';
import type {
  AdminQuestion,
  DifficultyLevel,
  DistractorExplanations,
  OptionKey,
  QuestionType,
  UUID,
} from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { MathText } from '../../components/math/MathText';

type AdminTab = 'questions' | 'codes';

function generateRandomPilotCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `GAT-${part(4)}-${part(4)}`;
}

export function AdminPanelPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AdminTab>('questions');

  // Exam & Catalog
  const examsQuery = useQuery({
    queryKey: ['admin-exams'],
    queryFn: () => examService.getActiveExams(),
  });
  const activeExam = examsQuery.data?.[0] ?? null;

  const catalogQuery = useQuery({
    queryKey: ['admin-catalog', activeExam?.slug],
    queryFn: () => examService.getExamCatalog(activeExam!.slug),
    enabled: Boolean(activeExam?.slug),
  });

  const questionsQuery = useQuery({
    queryKey: ['admin-questions', activeExam?.id],
    queryFn: () => examService.listAdminQuestions(activeExam!.id),
    enabled: Boolean(activeExam?.id),
  });

  const plansQuery = useQuery({
    queryKey: ['admin-plans', activeExam?.id],
    queryFn: () => subscriptionService.getActivePlans(activeExam?.id),
    enabled: Boolean(activeExam?.id),
  });

  const accessCodesQuery = useQuery({
    queryKey: ['admin-access-codes'],
    queryFn: () => subscriptionService.listAccessCodes(),
    enabled: activeTab === 'codes',
  });

  // Question Form State
  const [editingQuestionId, setEditingQuestionId] = useState<UUID | null>(null);
  const [skillId, setSkillId] = useState<string>('');
  const [questionType, setQuestionType] = useState<QuestionType>('mcq');
  const [stemAr, setStemAr] = useState('');
  const [mediaRelPath, setMediaRelPath] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctOption, setCorrectOption] = useState<OptionKey>('A');
  const [targetTimeSec, setTargetTimeSec] = useState(45);
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>(2);
  const [explanationAr, setExplanationAr] = useState('');
  const [distractorA, setDistractorA] = useState('');
  const [distractorB, setDistractorB] = useState('');
  const [distractorC, setDistractorC] = useState('');
  const [distractorD, setDistractorD] = useState('');
  const [qStatus, setQStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);

  // Access Code Form State
  const [codeValue, setCodeValue] = useState(() => generateRandomPilotCode());
  const [planId, setPlanId] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [codeStatus, setCodeStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isSavingCode, setIsSavingCode] = useState(false);

  const skills = catalogQuery.data?.skills ?? [];
  const selectedSkill = useMemo(
    () => skills.find((s) => s.id === skillId) ?? skills[0] ?? null,
    [skills, skillId]
  );

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setStemAr('');
    setMediaRelPath('');
    setOptionA('');
    setOptionB('');
    setOptionC('');
    setOptionD('');
    setCorrectOption('A');
    setTargetTimeSec(45);
    setDifficultyLevel(2);
    setExplanationAr('');
    setDistractorA('');
    setDistractorB('');
    setDistractorC('');
    setDistractorD('');
  }

  function loadQuestionForEdit(q: AdminQuestion) {
    setEditingQuestionId(q.id);
    setSkillId(q.skill_id);
    setQuestionType(q.question_type);
    setStemAr(q.stem_ar);
    setMediaRelPath(q.media_rel_path ?? '');
    setOptionA(q.option_a);
    setOptionB(q.option_b);
    setOptionC(q.option_c);
    setOptionD(q.option_d);
    setCorrectOption(q.correct_option);
    setTargetTimeSec(q.target_time_sec);
    setDifficultyLevel(q.difficulty_level);
    setExplanationAr(q.explanation_ar);
    setDistractorA(q.distractor_explanations.A ?? '');
    setDistractorB(q.distractor_explanations.B ?? '');
    setDistractorC(q.distractor_explanations.C ?? '');
    setDistractorD(q.distractor_explanations.D ?? '');
    setQStatus(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeExam || !selectedSkill) return;

    setQStatus(null);
    setIsSavingQuestion(true);
    try {
      const distractors: DistractorExplanations = {};
      if (distractorA.trim()) distractors.A = distractorA.trim();
      if (distractorB.trim()) distractors.B = distractorB.trim();
      if (distractorC.trim()) distractors.C = distractorC.trim();
      if (distractorD.trim()) distractors.D = distractorD.trim();

      const payload = {
        exam_id: activeExam.id,
        section_id: selectedSkill.section_id,
        skill_id: selectedSkill.id,
        question_type: questionType,
        stem_ar: stemAr.trim(),
        media_rel_path: mediaRelPath.trim() || null,
        option_a: optionA.trim(),
        option_b: optionB.trim(),
        option_c: optionC.trim(),
        option_d: optionD.trim(),
        correct_option: correctOption,
        target_time_sec: targetTimeSec,
        difficulty_level: difficultyLevel,
        explanation_ar: explanationAr.trim(),
        distractor_explanations: distractors,
        is_diagnostic_eligible: true,
        is_published: true,
      };

      if (editingQuestionId) {
        await examService.updateAdminQuestion(editingQuestionId, payload);
        setQStatus({ type: 'success', text: 'تم تحديث السؤال بنجاح.' });
      } else {
        await examService.createAdminQuestion(payload);
        setQStatus({ type: 'success', text: 'تمت إضافة السؤال ونشره بنجاح.' });
      }

      resetQuestionForm();
      await queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
    } catch (err) {
      setQStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ السؤال.',
      });
    } finally {
      setIsSavingQuestion(false);
    }
  }

  async function handleCreateAccessCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetPlanId = planId || plansQuery.data?.[0]?.id;
    if (!targetPlanId) return;

    setCodeStatus(null);
    setIsSavingCode(true);
    try {
      const created = await subscriptionService.createAccessCode({
        code: codeValue.trim().toUpperCase(),
        plan_id: targetPlanId,
        max_uses: Math.max(1, maxUses),
      });
      setCodeStatus({
        type: 'success',
        text: `تم إنشاء كود التفعيل (${created.code}) بنجاح.`,
      });
      setCodeValue(generateRandomPilotCode());
      await queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
    } catch (err) {
      setCodeStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر إنشاء رمز التفعيل.',
      });
    } finally {
      setIsSavingCode(false);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/dashboard')}
            >
              لوحة الطالب
            </Button>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base">لوحة إدارة المنصة</h1>
            <Badge variant="primary">مشرف</Badge>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={[
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'questions'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <BookOpen className="h-4 w-4" />
              <span>الأسئلة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('codes')}
              className={[
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'codes'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <KeyRound className="h-4 w-4" />
              <span>أكواد التفعيل</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {activeTab === 'questions' ? (
          <>
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <PlusCircle className="h-5 w-5 text-teal-700" />
                  <h2 className="text-base font-bold text-slate-900">
                    {editingQuestionId ? 'تعديل سؤال موجود' : 'إضافة سؤال جديد (مع KaTeX والمشتتات)'}
                  </h2>
                </div>
                {editingQuestionId ? (
                  <Button variant="ghost" size="sm" onClick={resetQuestionForm}>
                    إلغاء التعديل
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSaveQuestion} className="space-y-4">
                  {qStatus ? (
                    <div
                      className={[
                        'flex items-center gap-2 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-semibold sm:text-sm',
                        qStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900',
                      ].join(' ')}
                    >
                      {qStatus.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{qStatus.text}</span>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">المهارة</label>
                      <select
                        value={selectedSkill?.id ?? ''}
                        onChange={(e) => setSkillId(e.target.value)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        {skills.map((sk) => (
                          <option key={sk.id} value={sk.id}>
                            {sk.title_ar}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">نوع السؤال</label>
                      <select
                        value={questionType}
                        onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="mcq">اختيار من متعدد (MCQ)</option>
                        <option value="comparison">مقارنة (Comparison)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الإجابة الصحيحة</label>
                      <select
                        value={correctOption}
                        onChange={(e) => setCorrectOption(e.target.value as OptionKey)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="A">أ (A)</option>
                        <option value="B">ب (B)</option>
                        <option value="C">ج (C)</option>
                        <option value="D">د (D)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      نص السؤال (يدعم $...$ و $$...$$ عبر KaTeX)
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={stemAr}
                      onChange={(e) => setStemAr(e.target.value)}
                      placeholder="مثال: إذا كان $\frac{2x + 4}{2} = 7$ فأوجد قيمة $x$؟"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                    />
                    {stemAr.trim() ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm">
                        <span className="mb-1 block text-[11px] font-bold text-teal-700">
                          معاينة KaTeX:
                        </span>
                        <MathText text={stemAr} />
                      </div>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        مسار الصورة النسبي على R2 (اختياري)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={mediaRelPath}
                        onChange={(e) => setMediaRelPath(e.target.value)}
                        placeholder="gat/quant/geo-001.webp"
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الزمن المعياري (ثانية)</label>
                      <input
                        type="number"
                        min={10}
                        max={240}
                        value={targetTimeSec}
                        onChange={(e) => setTargetTimeSec(Number(e.target.value) || 45)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الصعوبة (1–5)</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={difficultyLevel}
                        onChange={(e) =>
                          setDifficultyLevel(
                            Math.min(5, Math.max(1, Number(e.target.value) || 2)) as DifficultyLevel
                          )
                        }
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      value={optionA}
                      onChange={(e) => setOptionA(e.target.value)}
                      placeholder="الخيار أ"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionB}
                      onChange={(e) => setOptionB(e.target.value)}
                      placeholder="الخيار ب"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionC}
                      onChange={(e) => setOptionC(e.target.value)}
                      placeholder="الخيار ج"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionD}
                      onChange={(e) => setOptionD(e.target.value)}
                      placeholder="الخيار د"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">الشرح الكامل للسؤال</label>
                    <textarea
                      required
                      rows={2}
                      value={explanationAr}
                      onChange={(e) => setExplanationAr(e.target.value)}
                      placeholder="اشرح خطوات الحل الأسرع..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-bold text-slate-700">
                      تفسير المشتتات (لماذا كل خيار خاطئ فخ؟ — JSONB)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={distractorA}
                        onChange={(e) => setDistractorA(e.target.value)}
                        placeholder="فخ الخيار أ (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorB}
                        onChange={(e) => setDistractorB(e.target.value)}
                        placeholder="فخ الخيار ب (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorC}
                        onChange={(e) => setDistractorC(e.target.value)}
                        placeholder="فخ الخيار ج (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorD}
                        onChange={(e) => setDistractorD(e.target.value)}
                        placeholder="فخ الخيار د (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                    </div>
                  </div>

                  <Button type="submit" variant="primary" fullWidth isLoading={isSavingQuestion}>
                    {editingQuestionId ? 'حفظ التعديلات' : 'حفظ ونشر السؤال'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Questions List */}
            <Card padding="md">
              <CardHeader>
                <h2 className="text-base font-bold text-slate-900">
                  الأسئلة المسجّلة ({questionsQuery.data?.length ?? 0})
                </h2>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(questionsQuery.data ?? []).map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <MathText as="div" className="truncate text-sm font-medium" text={q.stem_ar} />
                      <p className="mt-1 text-xs text-slate-500">
                        الصحيح: {q.correct_option} • الزمن: {q.target_time_sec}ث • الصعوبة:{' '}
                        {q.difficulty_level}/5
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      startIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => loadQuestionForEdit(q)}
                    >
                      تعديل
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-teal-700" />
                  <h2 className="text-base font-bold text-slate-900">توليد كود تفعيل تجريبي</h2>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateAccessCode} className="space-y-4">
                  {codeStatus ? (
                    <div
                      className={[
                        'flex items-center gap-2 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-semibold sm:text-sm',
                        codeStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900',
                      ].join(' ')}
                    >
                      <span>{codeStatus.text}</span>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">رمز التفعيل</label>
                      <div className="flex gap-1.5">
                        <input
                          required
                          dir="ltr"
                          value={codeValue}
                          onChange={(e) => setCodeValue(e.target.value.toUpperCase())}
                          className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm uppercase"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCodeValue(generateRandomPilotCode())}
                          aria-label="توليد كود عشوائي"
                        >
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الباقة</label>
                      <select
                        value={planId || plansQuery.data?.[0]?.id || ''}
                        onChange={(e) => setPlanId(e.target.value)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        {(plansQuery.data ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title_ar} ({p.duration_days} يوم)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الحد الأقصى للاستخدام</label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={maxUses}
                        onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>

                  <Button type="submit" variant="primary" fullWidth isLoading={isSavingCode}>
                    إنشاء وحفظ كود التفعيل
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card padding="md">
              <CardHeader>
                <h2 className="text-base font-bold text-slate-900">
                  الأكواد المُنشأة ({accessCodesQuery.data?.length ?? 0})
                </h2>
              </CardHeader>
              <CardContent className="space-y-2">
                {(accessCodesQuery.data ?? []).map((ac) => (
                  <div
                    key={ac.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-2.5 text-sm"
                  >
                    <span dir="ltr" className="font-mono font-bold text-slate-900">
                      {ac.code}
                    </span>
                    <Badge variant={ac.used_count >= ac.max_uses ? 'neutral' : 'success'}>
                      الاستخدام: {ac.used_count} / {ac.max_uses}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
