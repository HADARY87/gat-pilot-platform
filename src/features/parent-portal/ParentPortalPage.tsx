import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ExternalLink, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { practiceService, reportService } from '../../services';
import { useActiveExam } from '../../context/ActiveExamContext';
import { Button, Card } from '../../components/ui';
import { useAuth } from '../auth';
import { ParentReportViewCard } from './ParentReportViewCard';

export function ParentPortalPage() {
  const navigate = useNavigate();
  const { user, profile, subscription, hasActiveSubscription, refreshProfile } = useAuth();
  const { activeExam } = useActiveExam();
  const examTitleAr = activeExam?.title_ar ?? 'الاختبار التدريبي';
  const shareToken = profile?.parent_share_token ?? '';

  const reportQuery = useQuery({
    queryKey: ['parent-portal-report', shareToken],
    queryFn: () => reportService.getParentReport(shareToken),
    enabled: Boolean(shareToken),
  });

  const dueMistakesQuery = useQuery({
    queryKey: ['parent-portal-due-mistakes'],
    queryFn: () => practiceService.getDueMistakesCount(),
  });

  const shareUrl = shareToken ? reportService.buildParentReportUrl(shareToken) : '';
  const whatsappUrl = shareToken
    ? reportService.buildWhatsAppShareUrl({
        shareToken,
        studentName: profile?.full_name || reportQuery.data?.student_name,
        examTitleAr,
        parentPhone: profile?.parent_phone,
      })
    : '';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/dashboard')}
            >
              لوحة الطالب
            </Button>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base">بوابة ولي الأمر</h1>
          </div>

          <div className="flex items-center gap-2">
            {shareToken ? (
              <a
                href={`/report/${shareToken}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-50"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">معاينة الرابط العام</span>
              </a>
            ) : null}

            <Button
              variant="ghost"
              size="sm"
              aria-label="تحديث التقرير"
              onClick={() => {
                void reportQuery.refetch();
                void dueMistakesQuery.refetch();
              }}
              startIcon={
                <RefreshCw
                  className={`h-4 w-4 ${reportQuery.isFetching ? 'animate-spin' : ''}`}
                />
              }
            >
              <span className="hidden sm:inline">تحديث</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {reportQuery.isLoading ? (
          <Card padding="lg" className="py-14 text-center space-y-3">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">جارٍ تجهيز تقرير ولي الأمر...</p>
          </Card>
        ) : reportQuery.error || !reportQuery.data ? (
          <Card padding="lg" className="text-center space-y-3">
            <AlertCircle className="mx-auto h-9 w-9 text-rose-600" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800">
              {reportQuery.error instanceof Error
                ? reportQuery.error.message
                : 'تعذّر تحميل بيانات تقرير ولي الأمر.'}
            </p>
            <Button variant="outline" onClick={() => void reportQuery.refetch()}>
              إعادة المحاولة
            </Button>
          </Card>
        ) : (
          <ParentReportViewCard
            report={reportQuery.data}
            shareUrl={shareUrl}
            whatsappUrl={whatsappUrl}
            userId={user?.id}
            defaultParentPhone={profile?.parent_phone}
            dueMistakesCount={dueMistakesQuery.data ?? 0}
            hasActiveSubscription={hasActiveSubscription}
            subscription={subscription}
            showSubscriptionAndDue
            onShareLinkRevoked={() => {
              void refreshProfile();
            }}
          />
        )}
      </main>
    </div>
  );
}
