import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Gauge, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { reportService } from '../../services';
import { extractFirstName } from '../../services/report.service';
import { useActiveExam } from '../../context/ActiveExamContext';
import { Badge, Card } from '../../components/ui';
import { ParentReportViewCard } from './ParentReportViewCard';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public read-only Parent Report screen (`/report/:share_token`).
 * Privacy-first: requires NO authentication and displays ONLY the student's first name.
 */
export function PublicParentReportPage() {
  const { share_token: shareToken = '' } = useParams<{ share_token: string }>();
  const { activeExam } = useActiveExam();
  const isValidUuid = UUID_REGEX.test(shareToken.trim());

  const reportQuery = useQuery({
    queryKey: ['public-parent-report', shareToken],
    queryFn: () => reportService.getParentReport(shareToken),
    enabled: isValidUuid,
    retry: 1,
  });

  const examTitleAr = activeExam?.title_ar ?? 'الاختبار التدريبي';
  const sanitizedReport = reportQuery.data
    ? {
        ...reportQuery.data,
        student_name: extractFirstName(reportQuery.data.student_name),
      }
    : null;

  const shareUrl = isValidUuid ? reportService.buildParentReportUrl(shareToken) : '';
  const whatsappUrl =
    isValidUuid && sanitizedReport
      ? reportService.buildWhatsAppShareUrl({
          shareToken,
          studentName: sanitizedReport.student_name,
          examTitleAr,
        })
      : '';

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 ps-4 pe-4 py-3.5 sm:ps-6 sm:pe-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="text-start">
              <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                منصة الصفوة التعليمية
              </p>
              <p className="text-xs text-slate-500">تقرير متابعة ولي الأمر (للعرض فقط)</p>
            </div>
          </div>

          <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            رابط آمن للعرض فقط
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-4xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {!isValidUuid ? (
          <Card padding="lg" className="mx-auto max-w-lg text-center space-y-3">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-600" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">رابط التقرير غير صالح</h1>
            <p className="text-sm text-slate-600">
              يرجى التأكد من فتح الرابط الكامل الذي شاركه الطالب معك عبر واتساب.
            </p>
          </Card>
        ) : reportQuery.isLoading ? (
          <Card padding="lg" className="mx-auto max-w-lg py-14 text-center space-y-3">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--brand-primary)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">جارٍ تحميل تقرير أداء الطالب...</p>
          </Card>
        ) : reportQuery.error ? (
          <Card padding="lg" className="mx-auto max-w-lg text-center space-y-3">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-600" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">تعذّر تحميل التقرير</h1>
            <p className="text-sm text-slate-600">
              {reportQuery.error instanceof Error
                ? reportQuery.error.message
                : 'حدث خطأ أثناء الاتصال بالخادم؛ يرجى المحاولة لاحقاً.'}
            </p>
          </Card>
        ) : !sanitizedReport ? (
          <Card padding="lg" className="mx-auto max-w-lg text-center space-y-3">
            <AlertCircle className="mx-auto h-10 w-10 text-amber-600" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">الرابط منتهي أو غير متاح</h1>
            <p className="text-sm text-slate-600">
              ربما قام الطالب بإلغاء الرابط العام أو تحديثه؛ اطلب منه مشاركة الرابط الجديد.
            </p>
          </Card>
        ) : (
          <ParentReportViewCard
            report={sanitizedReport}
            shareUrl={shareUrl}
            whatsappUrl={whatsappUrl}
            isPublicView
            showSubscriptionAndDue={false}
          />
        )}
      </main>
    </div>
  );
}
