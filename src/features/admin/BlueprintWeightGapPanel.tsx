import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, BarChart3, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';
import { examService, practiceService } from '../../services';
import type { AdminQuestion, Exam, Section, Skill } from '../../types/domain';

interface BlueprintWeightGapPanelProps {
  activeExam: Exam | null;
  questions?: AdminQuestion[];
  isLoadingQuestions?: boolean;
}

interface SectionBlueprintRow {
  section: Section;
  targetWeightPct: number;
  targetCount: number;
  actualCount: number;
  actualPct: number;
  diffCount: number;
  diffPct: number;
  status: 'deficit' | 'surplus' | 'balanced';
}

const KNOWN_SECTION_WEIGHTS: Record<string, number> = {
  'step-compositional': 0.1,
  'step-listening': 0.2,
  'step-grammar': 0.3,
  'step-reading': 0.4,
  verbal: 0.5,
  quant: 0.5,
  'gat-verbal': 0.5,
  'gat-quant': 0.5,
};

function resolveRawSectionWeight(section: Section): number {
  const slugLower = (section.slug ?? '').toLowerCase();
  if (typeof section.weight === 'number' && Number.isFinite(section.weight) && section.weight > 0) {
    return section.weight > 1 ? section.weight / 100 : section.weight;
  }
  if (slugLower in KNOWN_SECTION_WEIGHTS) {
    return KNOWN_SECTION_WEIGHTS[slugLower];
  }
  if (/compositional|تحليل|كتابي/i.test(section.title_ar)) return 0.1;
  if (/listening|مسموع|استماع/i.test(section.title_ar)) return 0.2;
  if (/grammar|قواعد/i.test(section.title_ar)) return 0.3;
  if (/reading|مقروء|استيعاب/i.test(section.title_ar)) return 0.4;
  return 1;
}

export function BlueprintWeightGapPanel({
  activeExam,
  questions,
  isLoadingQuestions = false,
}: BlueprintWeightGapPanelProps) {
  const hasRealExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const examId = hasRealExamId ? activeExam!.id : null;

  const sectionsQuery = useQuery({
    queryKey: ['admin-blueprint-sections', examId],
    queryFn: () => examService.getSectionsByExam(examId!),
    enabled: Boolean(examId),
    staleTime: 60_000,
  });

  const fallbackQuestionsQuery = useQuery({
    queryKey: ['admin-questions', examId],
    queryFn: () => examService.listAdminQuestions(examId!),
    enabled: Boolean(examId) && questions === undefined,
    staleTime: 30_000,
  });
  const resolvedQuestions = questions ?? fallbackQuestionsQuery.data ?? [];
  const sections = sectionsQuery.data ?? [];

  const skillsQuery = useQuery({
    queryKey: ['admin-blueprint-skills', examId],
    queryFn: () =>
      (practiceService as unknown as {
        getSkillsBySectionIds?: (ids: string[]) => Promise<Skill[]>;
      }).getSkillsBySectionIds
        ? (practiceService as unknown as {
            getSkillsBySectionIds: (ids: string[]) => Promise<Skill[]>;
          }).getSkillsBySectionIds(sections.map((s) => s.id))
        : Promise.resolve([] as Skill[]),
    enabled: Boolean(examId) && sections.length > 0,
    staleTime: 60_000,
  });

  const { rows, totalPublished, totalDeficitCount } = useMemo(() => {
    const published = resolvedQuestions.filter((q) => q.is_published === true);
    const totalPub = published.length;

    if (sections.length === 0) {
      return { rows: [] as SectionBlueprintRow[], totalPublished: totalPub, totalDeficitCount: 0 };
    }

    const countBySection = new Map<string, number>();
    for (const q of published) {
      countBySection.set(q.section_id, (countBySection.get(q.section_id) ?? 0) + 1);
    }

    const rawWeights = sections.map((sec) => resolveRawSectionWeight(sec));
    const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) || sections.length;

    let deficitSum = 0;
    const computedRows: SectionBlueprintRow[] = sections.map((sec, idx) => {
      const targetWeightPct = (rawWeights[idx] / weightSum) * 100;
      const targetCount = Math.round((targetWeightPct / 100) * totalPub);
      const actualCount = countBySection.get(sec.id) ?? 0;
      const actualPct = totalPub > 0 ? (actualCount / totalPub) * 100 : 0;
      const diffCount = actualCount - targetCount;
      const diffPct = actualPct - targetWeightPct;
      const status: SectionBlueprintRow['status'] =
        diffCount < 0 ? 'deficit' : diffCount > 0 ? 'surplus' : 'balanced';

      if (diffCount < 0) {
        deficitSum += Math.abs(diffCount);
      }

      return {
        section: sec,
        targetWeightPct,
        targetCount,
        actualCount,
        actualPct,
        diffCount,
        diffPct,
        status,
      };
    });

    return {
      rows: computedRows,
      totalPublished: totalPub,
      totalDeficitCount: deficitSum,
    };
  }, [resolvedQuestions, sections]);

  const skillWeightRows = useMemo(() => {
    const published = resolvedQuestions.filter((q) => q.is_published === true);
    const allSkills: Skill[] = skillsQuery.data ?? [];
    if (allSkills.length === 0 || published.length === 0) {
      return [] as Array<{
        skill: Skill;
        sectionTitle: string;
        count: number;
        sharePct: number;
      }>;
    }

    const sectionTitleById = new Map<string, string>();
    for (const sec of sections) {
      sectionTitleById.set(sec.id, sec.title_ar);
    }

    const countBySkill = new Map<string, number>();
    for (const q of published) {
      if (q.skill_id) {
        countBySkill.set(q.skill_id, (countBySkill.get(q.skill_id) ?? 0) + 1);
      }
    }

    return allSkills
      .map((skill) => {
        const count = countBySkill.get(skill.id) ?? 0;
        const sharePct = totalPublished > 0 ? (count / totalPublished) * 100 : 0;
        return {
          skill,
          sectionTitle: sectionTitleById.get(skill.section_id) ?? 'قسم عام',
          count,
          sharePct,
        };
      })
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [resolvedQuestions, sections, skillsQuery.data, totalPublished]);

  const isLoading =
    Boolean(examId) &&
    (sectionsQuery.isLoading || isLoadingQuestions || (questions === undefined && fallbackQuestionsQuery.isLoading));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
          <h4 className="font-bold text-slate-900 text-sm sm:text-base">
            مؤشر تغطية الأوزان والعجز (Blueprint Weight Gap)
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {activeExam?.title_ar && (
            <span className="rounded-full bg-indigo-50 px-3 py-1 font-bold text-indigo-800">
              {activeExam.title_ar}
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
            المنشور الفعلي: {totalPublished} سؤال
          </span>
          {totalDeficitCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-800">
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إجمالي العجز: {totalDeficitCount} سؤال</span>
            </span>
          ) : rows.length > 0 && totalPublished > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>الأوزان متوازنة</span>
            </span>
          ) : null}
        </div>
      </div>

      {!examId ? (
        <p className="text-xs text-slate-600">
          اختر اختباراً محدداً من الأعلى (مثل قدرات GAT أو مدرب STEP) لعرض مؤشر تغطية الأوزان والعجز.
        </p>
      ) : isLoading ? (
        <p className="text-xs text-slate-600">جارٍ احتساب تغطية الأوزان للأقسام...</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-slate-600">لا توجد أقسام مسجلة لهذا الاختبار بعد.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2 px-3 font-bold">القسم</th>
                <th className="py-2 px-3 font-bold">الوزن المستهدف (%)</th>
                <th className="py-2 px-3 font-bold">العدد المستهدف</th>
                <th className="py-2 px-3 font-bold">المنشور الفعلي</th>
                <th className="py-2 px-3 font-bold">النسبة الفعلية (%)</th>
                <th className="py-2 px-3 font-bold">النقص / الفائض</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const isDeficit = row.status === 'deficit';
                const isSurplus = row.status === 'surplus';
                return (
                  <tr
                    key={row.section.id}
                    className={isDeficit ? 'bg-rose-50/50' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        {isDeficit && (
                          <AlertCircle
                            className="h-3.5 w-3.5 text-rose-600 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{row.section.title_ar}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 tabular-nums">
                      {row.targetWeightPct.toFixed(0)}%
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 tabular-nums">
                      {row.targetCount}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 tabular-nums">
                      {row.actualCount}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            isDeficit
                              ? 'font-bold text-rose-700'
                              : isSurplus
                                ? 'font-bold text-emerald-700'
                                : 'font-semibold text-slate-700'
                          }
                        >
                          {row.actualPct.toFixed(1)}%
                        </span>
                        <div className="hidden sm:block h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={
                              isDeficit
                                ? 'h-full bg-rose-500'
                                : 'h-full bg-emerald-500'
                            }
                            style={{ width: `${Math.min(100, Math.max(0, row.actualPct))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {isDeficit ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                          <TrendingDown className="h-3 w-3" aria-hidden="true" />
                          <span>
                            نقص {Math.abs(row.diffCount)} ({row.diffPct.toFixed(1)}%)
                          </span>
                        </span>
                      ) : isSurplus ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 font-bold text-sky-800">
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          <span>
                            فائض +{row.diffCount} (+{row.diffPct.toFixed(1)}%)
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>متوازن (0)</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
                        </tbody>
          </table>
        </div>
      )}

      {skillWeightRows.length > 0 && (
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="text-xs font-extrabold text-slate-800 sm:text-sm">
              أوزان ونسب المهارات الفعلية ({skillWeightRows.length} مهارة نشطة)
            </h5>
            <span className="text-[11px] font-semibold text-slate-500">
              نسبة كل مهارة من إجمالي الأسئلة المنشورة ({totalPublished})
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-100">
            <table className="w-full text-right text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 px-3 font-bold">المهارة</th>
                  <th className="py-1.5 px-3 font-bold">القسم</th>
                  <th className="py-1.5 px-3 font-bold">الأسئلة المنشورة</th>
                  <th className="py-1.5 px-3 font-bold">وزن المهارة (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {skillWeightRows.map((item) => (
                  <tr key={item.skill.id} className="hover:bg-slate-50/70">
                    <td className="py-1.5 px-3 font-semibold text-slate-900">
                      {item.skill.title_ar}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">{item.sectionTitle}</td>
                    <td className="py-1.5 px-3 font-bold text-slate-800 tabular-nums">
                      {item.count}
                    </td>
                    <td className="py-1.5 px-3 font-bold text-indigo-700 tabular-nums">
                      {item.sharePct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}