import { useState } from 'react';
import {
  Award,
  Clock,
  Target,
  TrendingDown,
  Calendar,
  Copy,
  Check,
  MessageCircle,
  BookOpenCheck,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import type { ParentReportSummary, Subscription } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';

export interface ParentReportViewCardProps {
  report: ParentReportSummary;
  shareUrl: string;
  whatsappUrl: string;
  /** Optional extra metrics shown inside the authenticated `/parent` hub */
  dueMistakesCount?: number;
  hasActiveSubscription?: boolean;
  subscription?: Subscription | null;
  showSubscriptionAndDue?: boolean;
}

function formatArabicDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'غير محدد';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(parsed);
}

export function buildPlainTextReportSummary(
  report: ParentReportSummary,
  shareUrl: string
): string {
  const weakestLine =
    report.weakest_skills.length > 0
      ? report.weakest_skills
          .map((s, idx) => `${idx + 1}. ${s.skill_title} (نسبة الخطأ ${s.wrong_pct}%)`)
          .join('\n')
      : 'لا توجد نقاط ضعف مسجّلة بعد.';

  return [
    `تقرير متابعة الأداء في اختبار القدرات العامة — ${report.student_name}`,
    `• التقدير التدريبي (تقدير تدريبي مبني على الأداء الحالي): ${report.estimated_score} / 100`,
    `• نسبة الدقة: ${report.accuracy_pct}% (${report.total_attempts} سؤالاً محلولاً)`,
    `• متوسط زمن السؤال: ${report.avg_time_sec} ثانية`,
    report.target_exam_date ? `• موعد الاختبار المستهدف: ${report.target_exam_date}` : null,
    `• أبرز المهارات التي تحتاج تركيزاً:`,
    weakestLine,
    ``,
    `رابط التقرير المباشر لولي الأمر:`,
    shareUrl,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}

export function ParentReportViewCard({
  report,
  shareUrl,
  whatsappUrl,
  dueMistakesCount,
  hasActiveSubscription,
  subscription,
  showSubscriptionAndDue = false,
}: ParentReportViewCardProps) {
  const [copiedType, setCopiedType] = useState<'link' | 'summary' | null>(null);

  async function handleCopy(text: string, type: 'link' | 'summary') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2500);
    } catch {
      // Fallback ignored silently if clipboard is unavailable
    }
  }

  return (
    <div className="space-y-5">
      {/* Main Score & Student Header */}
      <Card padding="lg" className="border-teal-200 bg-gradient-to-b from-teal-50/50 to-white">
        <CardHeader>
          <div className="space-y-1">
            <Badge variant="primary" size="md">
              تقرير متابعة ولي الأمر — للقراءة فقط
            </Badge>
            <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              ملخص أداء الطالب: {report.student_name}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-600 sm:text-sm">
              <Calendar className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>موعد الاختبار المستهدف: {formatArabicDate(report.target_exam_date)}</span>
            </p>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-teal-200 bg-white px-5 py-3 text-center shadow-sm">
            <div className="flex items-center gap-1 text-xs font-semibold text-teal-800">
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>التقدير التدريبي</span>
            </div>
            <p className="mt-1 text-3xl font-extrabold text-teal-900">
              {report.estimated_score}
              <span className="text-sm font-semibold text-slate-400"> / 100</span>
            </p>
            <span className="mt-0.5 text-[10px] font-medium text-slate-500">
              تقدير تدريبي مبني على الأداء الحالي
            </span>
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Target className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>نسبة الدقة</span>
            </div>
            <p className="mt-1.5 text-xl font-bold text-slate-900">{report.accuracy_pct}%</p>
            <p className="text-[11px] text-slate-500">{report.total_attempts} سؤالاً محلولاً</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>متوسط زمن السؤال</span>
            </div>
            <p className="mt-1.5 text-xl font-bold text-slate-900">{report.avg_time_sec} ث</p>
            <p className="text-[11px] text-slate-500">مقارنة بالزمن المعياري</p>
          </div>

          {showSubscriptionAndDue ? (
            <div className="col-span-2 rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <BookOpenCheck className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>أخطاء مستحقة للمراجعة</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-slate-900">
                {dueMistakesCount ?? 0} سؤال
              </p>
              <p className="text-[11px] text-slate-500">في دفتر الأخطاء الذكي (SRS)</p>
            </div>
          ) : (
            <div className="col-span-2 rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Award className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>إجمالي المحاولات</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-slate-900">{report.total_attempts}</p>
              <p className="text-[11px] text-slate-500">سؤال تدريبي مسجّل</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subscription Status (shown inside authenticated Parent Portal) */}
      {showSubscriptionAndDue ? (
        <Card padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {hasActiveSubscription ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5 text-amber-600" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">
                  حالة الاشتراك: {hasActiveSubscription ? 'نشط (وصول كامل)' : 'باقة مجانية'}
                </p>
                <p className="text-xs text-slate-500">
                  {hasActiveSubscription && subscription
                    ? `ساري حتى ${formatArabicDate(subscription.ends_at)}`
                    : 'الاختبار التشخيصي متاح مجاناً — يمكن التفعيل بكود من لوحة الطالب'}
                </p>
              </div>
            </div>
            <Badge variant={hasActiveSubscription ? 'success' : 'warning'}>
              {hasActiveSubscription ? 'مفعّل' : 'مجاني'}
            </Badge>
          </div>
        </Card>
      ) : null}

      {/* Top 3 Weakest Skills */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              أبرز 3 مهارات تحتاج تركيزاً إضافياً
            </h2>
          </div>
        </CardHeader>

        <CardContent>
          {report.weakest_skills.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              لم يكمل الطالب أسئلة كافية بعد لتحديد نقاط الضعف بدقة.
            </p>
          ) : (
            <div className="space-y-3">
              {report.weakest_skills.map((sk, idx) => (
                <div
                  key={`${sk.skill_title}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{sk.skill_title}</p>
                        <p className="text-xs text-slate-500">عدد المحاولات: {sk.attempts_count}</p>
                      </div>
                    </div>

                    <Badge variant={sk.wrong_pct >= 50 ? 'danger' : 'warning'}>
                      نسبة الخطأ {sk.wrong_pct}%
                    </Badge>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${sk.wrong_pct >= 50 ? 'bg-rose-500' : 'bg-amber-500'}`}
                      style={{ width: `${Math.min(100, Math.max(8, sk.wrong_pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Share & Copy Controls */}
      <Card padding="md">
        <CardHeader>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">مشاركة التقرير مع ولي الأمر</h2>
            <p className="text-xs text-slate-500">
              يعرض الرابط ملخص الأداء فقط للقراءة ولا يتطلب تسجيل دخول ولا يكشف أي بيانات حساب حساسة.
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 ps-5 pe-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>مشاركة التقرير عبر واتساب</span>
            </a>

            <Button
              variant="outline"
              size="md"
              startIcon={
                copiedType === 'summary' ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )
              }
              onClick={() =>
                void handleCopy(buildPlainTextReportSummary(report, shareUrl), 'summary')
              }
            >
              {copiedType === 'summary' ? 'تم نسخ الملخص!' : 'نسخ الملخص النصي'}
            </Button>

            <Button
              variant="outline"
              size="md"
              startIcon={
                copiedType === 'link' ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )
              }
              onClick={() => void handleCopy(shareUrl, 'link')}
            >
              {copiedType === 'link' ? 'تم نسخ الرابط!' : 'نسخ رابط التقرير'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
