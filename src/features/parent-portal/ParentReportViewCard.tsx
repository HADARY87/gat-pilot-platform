import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  Phone,
  Link2Off,
  CalendarClock,
} from 'lucide-react';
import { reportService } from '../../services';
import {
  BRAND_NAME_AR,
  extractFirstName,
  normalizeSaudiPhoneForWhatsApp,
} from '../../services/report.service';
import { useActiveExam } from '../../context/ActiveExamContext';
import type { ParentReportSummary, Subscription, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import {
  PRELIMINARY_BADGE_LABEL_AR,
  PRELIMINARY_OVERALL_THRESHOLD,
  PRELIMINARY_SKILL_THRESHOLD,
} from '../dashboard/predictedScore';

export interface ParentReportViewCardProps {
  report: ParentReportSummary;
  shareUrl: string;
  whatsappUrl: string;
  userId?: UUID;
  defaultParentPhone?: string | null;
  dueMistakesCount?: number;
  hasActiveSubscription?: boolean;
  subscription?: Subscription | null;
  showSubscriptionAndDue?: boolean;
  /** True on public unauthenticated `/report/:share_token` (shows first name only) */
  isPublicView?: boolean;
  /** Called after revoking/regenerating the public share link so parent refreshes profile token */
  onShareLinkRevoked?: (newToken: UUID, newExpiresAt: string) => void;
}

const LINK_EXPIRY_STORAGE_KEY = 'alsafwa_share_link_expiry_v1';

function getStoredLinkExpiry(): string {
  const defaultExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  if (typeof window === 'undefined') return defaultExpiry;
  try {
    const saved = window.localStorage.getItem(LINK_EXPIRY_STORAGE_KEY);
    if (saved) return saved;
    window.localStorage.setItem(LINK_EXPIRY_STORAGE_KEY, defaultExpiry);
    return defaultExpiry;
  } catch {
    return defaultExpiry;
  }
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
  shareUrl: string,
  examTitleAr = 'الاختبار التدريبي'
): string {
  const firstName = extractFirstName(report.student_name);
  const weakestLine =
    report.weakest_skills.length > 0
      ? report.weakest_skills
          .map((s, idx) => `${idx + 1}. ${s.skill_title} (نسبة الخطأ ${s.wrong_pct}%)`)
          .join('\n')
      : 'لا توجد نقاط ضعف مسجّلة بعد.';

  return [
    `${BRAND_NAME_AR}`,
    `تقرير متابعة (للعرض فقط) — ${examTitleAr} (${firstName})`,
    `• التقدير التدريبي (تقدير تدريبي مبني على الأداء الحالي): ${report.estimated_score} / 100`,
    `• نسبة الدقة: ${report.accuracy_pct}% (${report.total_attempts} سؤالاً محلولاً)`,
    `• متوسط زمن السؤال: ${report.avg_time_sec} ثانية`,
    report.target_exam_date ? `• موعد الاختبار المستهدف: ${report.target_exam_date}` : null,
    `• أبرز المهارات التي تحتاج تركيزاً:`,
    weakestLine,
    ``,
    `رابط التقرير المباشر (للعرض فقط):`,
    shareUrl,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}

export function ParentReportViewCard({
  report,
  shareUrl,
  userId,
  defaultParentPhone,
  dueMistakesCount,
  hasActiveSubscription,
  subscription,
  showSubscriptionAndDue = false,
  isPublicView = false,
  onShareLinkRevoked,
}: ParentReportViewCardProps) {
  const { activeExam } = useActiveExam();
  const examTitleAr = activeExam?.title_ar ?? 'الاختبار التدريبي';
  const displayedStudentName = isPublicView
    ? extractFirstName(report.student_name)
    : report.student_name;

  const [copiedType, setCopiedType] = useState<'link' | 'summary' | null>(null);
  const [recipientPhone, setRecipientPhone] = useState<string>(defaultParentPhone ?? '');
  const [linkExpiresAt, setLinkExpiresAt] = useState<string>(() => getStoredLinkExpiry());
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeMessage, setRevokeMessage] = useState<string | null>(null);

  const last24hQuery = useQuery({
    queryKey: ['parent-report-last24h', userId],
    queryFn: () => reportService.getLast24hActivitySummary(userId),
    enabled: Boolean(showSubscriptionAndDue && userId),
    staleTime: 30_000,
  });

  const last24h = last24hQuery.data ?? {
    questionsSolved: 0,
    accuracyPct: 0,
    studyMinutes: 0,
  };

  // Dynamic WhatsApp links: normalize user-entered Saudi number -> 9665XXXXXXXX, or empty -> contact picker
  const dynamicShareWhatsappUrl = reportService.buildWhatsAppShareUrl({
    shareToken: shareUrl.split('/report/')[1] || '',
    studentName: displayedStudentName,
    examTitleAr,
    parentPhone: recipientPhone,
  });

  const dynamic24hWhatsappUrl = reportService.buildLast24hWhatsAppShareUrl({
    studentName: displayedStudentName,
    examTitleAr,
    questionsSolved: last24h.questionsSolved,
    accuracyPct: last24h.accuracyPct,
    studyMinutes: last24h.studyMinutes,
    predictedScore: report.estimated_score,
    shareUrl,
    parentPhone: recipientPhone,
  });

  const normalizedPreview = normalizeSaudiPhoneForWhatsApp(recipientPhone);

  async function handleCopy(text: string, type: 'link' | 'summary') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2500);
    } catch {
      // Fallback ignored silently if clipboard is unavailable
    }
  }

  async function handleRevokePublicLink() {
    setIsRevoking(true);
    setRevokeMessage(null);
    try {
      const { newToken, expiresAt } = await reportService.revokeAndRegenerateShareLink(userId);
      setLinkExpiresAt(expiresAt);
      try {
        window.localStorage.setItem(LINK_EXPIRY_STORAGE_KEY, expiresAt);
      } catch {
        // ignore storage errors
      }
      onShareLinkRevoked?.(newToken, expiresAt);
      setRevokeMessage('تم إلغاء الرابط العام السابق وإصدار رابط جديد صالح لمدة 30 يوماً ✓');
      window.setTimeout(() => setRevokeMessage(null), 5000);
    } catch (err) {
      setRevokeMessage(
        err instanceof Error ? err.message : 'تعذّر إلغاء الرابط العام؛ حاول مرة أخرى.'
      );
    } finally {
      setIsRevoking(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Main Score & Student Header */}
      <Card padding="lg" className="border-[var(--brand-border)] bg-white shadow-sm">
        <CardHeader>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="md">
                تقرير متابعة (للعرض فقط) — {examTitleAr}
              </Badge>
            </div>
            <h1 className="pt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              ملخص أداء الطالب: {displayedStudentName}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-600 sm:text-sm">
              <Calendar className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>موعد الاختبار المستهدف: {formatArabicDate(report.target_exam_date)}</span>
            </p>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/50 px-5 py-3 text-center shadow-xs">
            <div className="flex items-center gap-1 text-xs font-semibold text-[var(--brand-text)]">
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>التقدير التدريبي</span>
            </div>
            <p className="mt-1 text-3xl font-extrabold text-slate-900">
              {report.estimated_score}
              <span className="text-sm font-semibold text-slate-400"> / 100</span>
            </p>
            <span className="mt-0.5 text-[10px] font-medium text-slate-500">
              بناءً على {report.total_attempts} محاولة
            </span>
            {report.total_attempts > 0 &&
            report.total_attempts < PRELIMINARY_OVERALL_THRESHOLD ? (
              <Badge variant="warning" size="sm" className="mt-1.5">
                {PRELIMINARY_BADGE_LABEL_AR}
              </Badge>
            ) : null}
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
              <Clock className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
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
                <Award className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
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
            <TrendingDown className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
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

                    <div className="flex flex-wrap items-center gap-1.5">
                      {sk.attempts_count > 0 &&
                      sk.attempts_count < PRELIMINARY_SKILL_THRESHOLD ? (
                        <Badge variant="warning" size="sm">
                          تقدير مبدئي
                        </Badge>
                      ) : null}
                      <Badge variant={sk.wrong_pct >= 50 ? 'danger' : 'warning'}>
                        نسبة الخطأ {sk.wrong_pct}% (من {sk.attempts_count} محاولة)
                      </Badge>
                    </div>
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

      {/* Public Link Privacy, 30-Day Expiration, Revoke & Dynamic WhatsApp Share */}
      {showSubscriptionAndDue ? (
        <Card padding="md" className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <div className="space-y-1 text-start">
              <h2 className="text-base font-bold text-slate-900">
                مشاركة التقرير والتحكم في خصوصية الرابط العام
              </h2>
              <p className="text-xs leading-relaxed text-slate-500">
                يعرض الرابط العام <strong>الاسم الأول فقط</strong> وملخص الأداء لـ{' '}
                <strong>{examTitleAr}</strong> دون كشف أي بيانات حساب، ويمكنك إلغاؤه في أي وقت.
              </p>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Expiration & Revoke Control */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-start">
                <CalendarClock
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">
                    صلاحية الرابط العام: ينتهي في {formatArabicDate(linkExpiresAt)}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    المدة الافتراضية 30 يوماً — عند الإلغاء يتوقف الرابط القديم فوراً ويصدر رابط جديد.
                  </p>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="min-h-[44px] shrink-0 border-rose-200 text-rose-700 hover:bg-rose-50"
                isLoading={isRevoking}
                startIcon={<Link2Off className="h-4 w-4" />}
                onClick={() => void handleRevokePublicLink()}
              >
                إلغاء / تعطيل الرابط العام
              </Button>
            </div>

            {revokeMessage ? (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                {revokeMessage}
              </p>
            ) : null}

            {/* Optional Dynamic WhatsApp Phone Number (auto-normalized to 9665XXXXXXXX) */}
            <div className="space-y-1.5 text-start">
              <label
                htmlFor="share-whatsapp-phone"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                رقم واتساب ولي الأمر (اختياري — اتركه فارغاً لاختيار جهة الاتصال من واتساب مباشرة)
              </label>
              <input
                id="share-whatsapp-phone"
                type="tel"
                dir="ltr"
                placeholder="05XXXXXXXX أو 9665XXXXXXXX"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-left font-en text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
              />
              {normalizedPreview ? (
                <p className="text-[11px] font-medium text-emerald-700">
                  سيتم الإرسال للرقم الدولي: <span dir="ltr" className="font-mono">+{normalizedPreview}</span>
                </p>
              ) : null}
            </div>

            {/* Dynamic WhatsApp & Copy Buttons */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href={dynamicShareWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 ps-4 pe-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
              >
                <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>مشاركة تقرير {examTitleAr} عبر واتساب</span>
              </a>

              <a
                href={dynamic24hWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 sm:text-sm"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>مشاركة ملخص آخر 24 ساعة</span>
              </a>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                variant="outline"
                size="md"
                className="min-h-[44px] flex-1"
                startIcon={
                  copiedType === 'summary' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )
                }
                onClick={() =>
                  void handleCopy(
                    buildPlainTextReportSummary(report, shareUrl, examTitleAr),
                    'summary'
                  )
                }
              >
                {copiedType === 'summary' ? 'تم نسخ الملخص!' : 'نسخ الملخص النصي'}
              </Button>

              <Button
                variant="outline"
                size="md"
                className="min-h-[44px] flex-1"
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
      ) : null}
    </div>
  );
}
