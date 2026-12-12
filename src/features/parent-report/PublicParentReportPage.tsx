import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { parentReportService, type ParentReportPayload } from '../../services/parent-report.service';

export const PublicParentReportPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<ParentReportPayload | null>(null);

  useEffect(() => {
    let active = true;
    async function loadReport() {
      const cleanToken = (token || '').trim();
      if (!cleanToken) {
        if (active) {
          setErrorMsg('رابط التقرير غير مكتمل.');
          setLoading(false);
        }
        return;
      }

      try {
        const payload = await parentReportService.getPublicReport(cleanToken);
        if (!active) return;

        if (!payload) {
          setErrorMsg('هذا الرابط غير صالح أو انتهت صلاحيته أو تم إلغاؤه.');
          setLoading(false);
          return;
        }

        if (payload.expired) {
          setErrorMsg('انتهت صلاحية رابط التقرير؛ يرجى طلب رابط جديد من لوحة الطالب.');
          setLoading(false);
          return;
        }

        setReport(payload);
        setLoading(false);
      } catch {
        if (active) {
          setErrorMsg('تعذّر تحميل التقرير حالياً؛ يرجى المحاولة لاحقاً.');
          setLoading(false);
        }
      }
    }

    loadReport();
    return () => {
      active = false;
    };
  }, [token]);

  const rawName = (report?.student_first_name || report?.student_name || 'الطالب').trim();
  const firstName = rawName.split(/\s+/)[0] || 'الطالب';

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2 text-teal-700">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-bold">تقرير متابعة ولي الأمر — منصة الصفوة</span>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-teal-700"
          >
            <span>الرئيسية</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-600">جارٍ التحقق من رابط التقرير...</p>
        ) : errorMsg ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="mb-2 flex items-center gap-2 font-bold">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تعذّر عرض التقرير</span>
            </div>
            <p>{errorMsg}</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">ملخص أداء {firstName}</h1>
              <p className="mt-1 text-xs text-slate-500">
                فترة المتابعة: آخر {report?.period_hours ?? 24} ساعة (يُعرض الاسم الأول فقط حفاظاً على الخصوصية)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">الأسئلة المحلولة</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">
                  {report?.questions_solved ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">نسبة الدقة</div>
                <div className="mt-1 text-lg font-extrabold text-teal-700">
                  {report?.accuracy_pct ?? 0}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">وقت التدريب</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">
                  {report?.study_minutes ?? 0} د
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">التقدير التدريبي</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">
                  {report?.predicted_score ?? 0}%
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicParentReportPage;