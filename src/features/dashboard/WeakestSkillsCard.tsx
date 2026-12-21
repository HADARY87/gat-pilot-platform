import { TrendingDown, Clock, CheckCircle2, Compass } from 'lucide-react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import type { SkillPerformanceMetric } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { useActiveExam } from '../../context/ActiveExamContext';
import {
  PRELIMINARY_BADGE_LABEL_AR,
  PRELIMINARY_OVERALL_THRESHOLD,
  PRELIMINARY_SKILL_THRESHOLD,
} from './predictedScore';

export interface WeakestSkillsCardProps {
  skills: SkillPerformanceMetric[];
  totalAttempts: number;
  onStartDiagnostic: () => void;
}

function getSkillStatusBadge(skill: SkillPerformanceMetric) {
  if (skill.attempts_count === 0) {
    return { label: 'لم تُقَس بعد', variant: 'neutral' as const };
  }
  if (skill.weakness_weight >= 0.45) {
    return { label: 'أولوية قصوى', variant: 'danger' as const };
  }
  if (skill.slow_correct_rate >= 0.35 || skill.weakness_weight >= 0.25) {
    return { label: 'تحتاج تسريعاً ودقة', variant: 'warning' as const };
  }
  return { label: 'مستوى جيد', variant: 'success' as const };
}

export function WeakestSkillsCard({
  skills,
  totalAttempts,
  onStartDiagnostic,
}: WeakestSkillsCardProps) {
  const { activeExam } = useActiveExam();
  const isStepExam = (activeExam?.slug ?? '').toLowerCase() === 'step';
  const isOverallPreliminary =
    totalAttempts > 0 && totalAttempts < PRELIMINARY_OVERALL_THRESHOLD;

  return (
    <Card padding="md">
      <CardHeader>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <TrendingDown className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              ترتيب المهارات الأضعف (السرعة × الدقة)
            </h2>
            {totalAttempts > 0 ? (
              <Badge variant="neutral" size="sm">
                {fmtGat(`بناءً على ${totalAttempts} محاولة`)}
              </Badge>
            ) : null}
            {isOverallPreliminary ? (
              <Badge variant="warning" size="sm">
                {PRELIMINARY_BADGE_LABEL_AR}
              </Badge>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-slate-500 sm:text-sm">
            {fmtGat('تُرتّب المهارات تلقائياً حسب وزن الضعف (70% نسبة الخطأ + 30% الإجابات الصحيحة البطيئة).')}
          </p>
        </div>
      </CardHeader>

      <CardContent>
        {totalAttempts === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
            <Compass className="h-9 w-9 text-teal-700" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-slate-900 sm:text-base">
              لم تبدأ قياس مستواك بعد
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
              {isStepExam
                ? 'خُض الاختبار التشخيصي المجاني (24 سؤالاً) لنكشف بدقة أضعف مهاراتك في أقسام ستيب (الاستماع، القراءة، القواعد، والتحليل الكتابي) ونبني لك خطة يومية مخصصة.'
                : fmtGat('خُض الاختبار التشخيصي المجاني (24 سؤالاً) لنكشف بدقة أضعف مهاراتك في القسمين الكمي واللفظي ونبني لك خطة يومية مخصصة.')}
            </p>
            <div className="mt-4 w-full max-w-xs">
              <Button variant="primary" fullWidth onClick={onStartDiagnostic}>
                ابدأ الاختبار التشخيصي المجاني
              </Button>
            </div>
          </div>
        ) : skills.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد مهارات مسجّلة لهذا الاختبار حالياً.</p>
        ) : (
          <div className="space-y-3">
            {skills.map((skill, index) => {
              const badge = getSkillStatusBadge(skill);
              const wrongPct = Math.round(skill.wrong_rate * 100);
              const slowPct = Math.round(skill.slow_correct_rate * 100);
              const weaknessPct = Math.min(100, Math.round(skill.weakness_weight * 100));

              return (
                <div
                  key={skill.skill_id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 ps-4 pe-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-700 border border-slate-200">
                        {fmtGat(String(index + 1))}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{skill.skill_title_ar}</h3>
                        <p className="text-xs text-slate-500">
                          {skill.attempts_count > 0
                            ? fmtGat(`إتقان ${Math.round((skill.correct_count / skill.attempts_count) * 100)}% • ${skill.attempts_count} محاولة • خطأ ${wrongPct}% • بطء ${slowPct}%`)
                            : 'لم تُحل أسئلة في هذه المهارة بعد'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {skill.attempts_count > 0 &&
                      skill.attempts_count < PRELIMINARY_SKILL_THRESHOLD ? (
                        <Badge variant="warning" size="sm">
                          تقدير مبدئي
                        </Badge>
                      ) : null}
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                  </div>

                  {skill.attempts_count > 0 ? (
                    <div className="mt-3 space-y-2">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={[
                            'h-full rounded-full transition-all',
                            weaknessPct >= 45
                              ? 'bg-rose-500'
                              : weaknessPct >= 25
                                ? 'bg-amber-500'
                                : 'bg-emerald-500',
                          ].join(' ')}
                          style={{ width: `${Math.max(8, weaknessPct)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          متوسط الزمن:{' '}
                          <strong className="text-slate-800">{fmtGat(`${skill.avg_time_sec} ث`)}</strong>{' '}
                          {fmtGat(`(المعياري ${skill.target_time_sec} ث)`)}
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          إجابات صحيحة:{' '}
                          <strong className="text-slate-800">
                            {fmtGat(`${skill.correct_count}/${skill.attempts_count}`)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
