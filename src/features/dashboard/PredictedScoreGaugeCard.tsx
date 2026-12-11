import { Sparkles, TrendingUp, Zap, Compass } from 'lucide-react';
import type { StudentAnalyticsOverview } from '../../types/domain';
import { Badge, Button, Card } from '../../components/ui';
import {
  computePredictedScoreSummary,
  INSUFFICIENT_DATA_LABEL_AR,
  PRELIMINARY_BADGE_LABEL_AR,
} from './predictedScore';

export interface PredictedScoreGaugeCardProps {
  examTitleAr: string;
  overview: StudentAnalyticsOverview | undefined;
  onStartSprint: () => void;
  onStartDiagnostic: () => void;
}

export function PredictedScoreGaugeCard({
  examTitleAr,
  overview,
  onStartSprint,
  onStartDiagnostic,
}: PredictedScoreGaugeCardProps) {
  const summary = computePredictedScoreSummary(overview);

  // SVG Ring Geometry
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = summary.hasData ? Math.min(1, Math.max(0, summary.predictedScore / 100)) : 0;
  const strokeDashoffset = circumference * (1 - progressRatio);

  if (!summary.hasData) {
    return (
      <Card
        padding="md"
        className="border-[var(--brand-border)] bg-gradient-to-l from-[var(--brand-soft)]/70 via-white to-white shadow-sm"
      >
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)]">
              <Sparkles className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1 text-start">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">تقدير التدريب — {examTitleAr}</Badge>
                <Badge variant="warning">{INSUFFICIENT_DATA_LABEL_AR}</Badge>
              </div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                {INSUFFICIENT_DATA_LABEL_AR} لحساب تقديرك التدريبي
              </h2>
              <p className="max-w-lg text-xs leading-relaxed text-slate-600 sm:text-sm">
                {summary.mentorInsight}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button
              variant="primary"
              size="md"
              startIcon={<Zap className="h-4 w-4" />}
              onClick={onStartSprint}
            >
              ابدأ أول سبرنت ⚡
            </Button>
            <Button
              variant="outline"
              size="md"
              startIcon={<Compass className="h-4 w-4" />}
              onClick={onStartDiagnostic}
            >
              التشخيص المجاني
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      padding="md"
      className="border-[var(--brand-border)] bg-gradient-to-l from-[var(--brand-soft)]/60 via-white to-white shadow-sm"
    >
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
        {/* Visual Circular Gauge Ring */}
        <div className="flex items-center gap-5">
          <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="11"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="var(--brand-primary)"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-en text-3xl font-extrabold leading-none text-slate-900">
                {summary.predictedScore}
              </span>
              <span className="mt-1 text-[11px] font-semibold text-slate-500">من 100</span>
            </div>
          </div>

          <div className="space-y-1.5 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">التقدير التدريبي الحي</Badge>
              {summary.isPreliminary ? (
                <Badge variant="warning">{PRELIMINARY_BADGE_LABEL_AR}</Badge>
              ) : null}
              {summary.potentialGainPoints > 0 ? (
                <Badge variant="info" icon={<TrendingUp className="h-3.5 w-3.5" />}>
                  فرصة ارتفاع +{summary.potentialGainPoints} درجة
                </Badge>
              ) : null}
            </div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">{examTitleAr}</h2>
            <p className="max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
              {summary.mentorInsight}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
              <span>
                بناءً على <strong className="text-slate-800">{summary.totalAttempts}</strong> محاولة
              </span>
              <span>•</span>
              <span>
                الدقة: <strong className="text-slate-800">{summary.accuracyPct}%</strong>
              </span>
              <span>•</span>
              <span>
                مؤشر السرعة: <strong className="text-slate-800">{summary.speedIndexPct}%</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
