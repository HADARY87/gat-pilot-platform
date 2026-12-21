import { Radar, Sparkles } from 'lucide-react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import type { StudentMistake } from '../../types/domain';
import { Badge, Card, CardContent, CardHeader } from '../../components/ui';
import { buildTrapRadarSummary, MISTAKE_REASON_OPTIONS } from './mistakeAutopsy';

export interface TrapRadarCardProps {
  mistakes: StudentMistake[];
}

export function TrapRadarCard({ mistakes }: TrapRadarCardProps) {
  const summary = buildTrapRadarSummary(mistakes);

  return (
    <Card padding="md" className="border-amber-200/90 bg-gradient-to-l from-amber-50/60 via-white to-white">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Radar className="h-5 w-5 text-amber-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">رادار الفخاخ (تحليل أسباب أخطائك)</h2>
        </div>
        {summary.topReason ? (
          <Badge variant="warning" size="md">
            الأكثر تكراراً: {summary.topReason.labelAr}
          </Badge>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {summary.totalTagged === 0 || !summary.topReason ? (
          <p className="rounded-xl border border-dashed border-amber-200 bg-white/80 px-4 py-4 text-xs leading-relaxed text-slate-600 sm:text-sm">
            عندما تخطئ في أي سؤال أثناء التدريب أو المراجعة، اضغط على سبب الخطأ (تسرّعت / نسيت
            القانون / لم أفهم الصيغة / انتهى الوقت) ليحلل رادار الفخاخ نمطك ويعطيك نصيحة مخصصة.
          </p>
        ) : (
          <>
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-white ps-4 pe-4 py-3.5 shadow-sm">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
              <div className="space-y-1 text-start">
                <p className="text-xs font-bold text-amber-900 sm:text-sm">نصيحة المرشد لك:</p>
                <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {summary.topReason.mentorAdviceAr}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {MISTAKE_REASON_OPTIONS.map((opt) => {
                const count = summary.counts[opt.key];
                const pct =
                  summary.totalTagged > 0 ? Math.round((count / summary.totalTagged) * 100) : 0;
                return (
                  <div
                    key={opt.key}
                    className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-2.5 text-center"
                  >
                    <p className="text-xs font-semibold text-slate-600">{opt.labelAr}</p>
                    <p className="mt-1 text-base font-extrabold text-slate-900">
                      {fmtGat(String(count))}{' '}
                      <span className="text-[11px] font-medium text-slate-500">{fmtGat(`(${pct}%)`)}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
