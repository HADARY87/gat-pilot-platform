import { Gauge, CheckCircle2, Clock, Zap, AlertTriangle } from 'lucide-react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import type {
  QuestionAttempt,
  Skill,
  SpeedQuadrant,
  StudentAnalyticsOverview,
  UUID,
} from '../../types/domain';
import { Badge, Card, CardContent, CardHeader } from '../../components/ui';
import {
  PRELIMINARY_BADGE_LABEL_AR,
  PRELIMINARY_OVERALL_THRESHOLD,
} from '../dashboard/predictedScore';

export interface SpeedAccuracyRadarCardProps {
  examTitleAr: string;
  attempts: QuestionAttempt[];
  skillsById: Record<UUID, Skill>;
  /** Single Source of Truth overview from analyticsService for the active exam */
  overview?: StudentAnalyticsOverview;
}

interface QuadrantCardConfig {
  key: SpeedQuadrant;
  titleAr: string;
  subtitleAr: string;
  cardClass: string;
  badgeClass: string;
  icon: typeof CheckCircle2;
}

const RADAR_QUADRANTS: QuadrantCardConfig[] = [
  {
    key: 'fast_correct',
    titleAr: 'سريع ومتقن',
    subtitleAr: 'إجابات صحيحة ضمن الزمن المستهدف — نقاط قوتك الحقيقية.',
    cardClass: 'border-emerald-200 bg-emerald-50/70',
    badgeClass: 'bg-emerald-600 text-white',
    icon: CheckCircle2,
  },
  {
    key: 'slow_correct',
    titleAr: 'بطيء ومتقن',
    subtitleAr: 'فهم سليم لكنه يحتاج تمارين سرعة لتفادي ضغط الوقت.',
    cardClass: 'border-blue-200 bg-blue-50/70',
    badgeClass: 'bg-blue-600 text-white',
    icon: Clock,
  },
  {
    key: 'rushed_wrong',
    titleAr: 'سريع ومخطئ',
    subtitleAr: 'فخ التسرّع — تمهّل بضع ثوانٍ لقراءة المعطيات بدقة.',
    cardClass: 'border-amber-200 bg-amber-50/70',
    badgeClass: 'bg-amber-500 text-white',
    icon: Zap,
  },
  {
    key: 'slow_wrong',
    titleAr: 'بطيء ومخطئ',
    subtitleAr: 'يحتاج تأسيس ومشاهدة الشرح بالفيديو لتثبيت القاعدة.',
    cardClass: 'border-rose-200 bg-rose-50/70',
    badgeClass: 'bg-[#E11D48] text-white',
    icon: AlertTriangle,
  },
];

export function SpeedAccuracyRadarCard({
  examTitleAr,
  attempts,
  skillsById,
  overview,
}: SpeedAccuracyRadarCardProps) {

  // Filter attempts strictly to the active exam's skills
  const examAttempts = attempts.filter((a) => Boolean(skillsById[a.skill_id]));
  const total = overview ? overview.total_attempts : examAttempts.length;
  const isPreliminary = total > 0 && total < PRELIMINARY_OVERALL_THRESHOLD;

  return (
    <Card padding="md">
      <CardHeader>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Gauge className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              رادار السرعة والدقة — {examTitleAr}
            </h2>
            {isPreliminary ? (
              <Badge variant="warning" size="sm">
                {PRELIMINARY_BADGE_LABEL_AR}
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 sm:text-sm">
            تصنيف أدائك ومهاراتك ضمن المربعات الأربعة بناءً على الدقة وزمن الحل الفعلي.
          </p>
        </div>
        <Badge variant="neutral">{fmtGat(`بناءً على ${total} محاولة`)}</Badge>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {RADAR_QUADRANTS.map((cfg) => {
            const Icon = cfg.icon;
            const matching = examAttempts.filter((a) => a.speed_quadrant === cfg.key);
            const count = overview ? overview.quadrant_counts[cfg.key] : matching.length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;

            // Find top 2 skills in this quadrant
            const skillCounts = new Map<UUID, number>();
            for (const m of matching) {
              skillCounts.set(m.skill_id, (skillCounts.get(m.skill_id) ?? 0) + 1);
            }
            const topSkillNames = Array.from(skillCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 2)
              .map(([id]) => skillsById[id]?.title_ar)
              .filter((t): t is string => Boolean(t));

            return (
              <div
                key={cfg.key}
                className={`rounded-xl border ps-4 pe-4 py-3.5 transition-all ${cfg.cardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${cfg.badgeClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {cfg.titleAr}
                  </span>
                  <span className="font-en text-lg font-extrabold text-slate-900">
                    {fmtGat(String(count))}{' '}
                    <span className="text-xs font-semibold text-slate-600">{fmtGat(`(${pct}%)`)}</span>
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700">{cfg.subtitleAr}</p>

                {topSkillNames.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {topSkillNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-lg border border-white/80 bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
