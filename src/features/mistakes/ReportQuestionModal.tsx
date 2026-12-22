import { useEffect, useState, type FormEvent } from 'react';
import { Flag, CheckCircle2, AlertCircle, Award, Gift } from 'lucide-react';
import { practiceService } from '../../services';
import { translateDbErrorToArabic } from '../../lib/dbErrors';
import type { QuestionReportReason, UUID } from '../../types/domain';
import { Button, Modal } from '../../components/ui';

export interface ReportQuestionModalProps {
  questionId: UUID | null;
  isOpen: boolean;
  onClose: () => void;
}

const REPORT_REASONS: { value: QuestionReportReason; label: string }[] = [
  { value: 'wrong_answer', label: 'خطأ في الإجابة الصحيحة' },
  { value: 'math_or_diagram', label: 'خطأ في المعادلة أو الرسم' },
  { value: 'typo', label: 'خطأ إملائي' },
  { value: 'unclear_explanation', label: 'الشرح غير واضح' },
];

export function ReportQuestionModal({ questionId, isOpen, onClose }: ReportQuestionModalProps) {
  const [reason, setReason] = useState<QuestionReportReason | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason(null);
      setNotes('');
      setErrorMessage(null);
      setIsSubmitted(false);
    }
  }, [isOpen, questionId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!questionId || isSubmitting) return;

    if (!reason) {
      setErrorMessage('يرجى اختيار سبب البلاغ أولاً.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await practiceService.submitQuestionReport({
        questionId,
        reason,
        notes: notes.trim() || null,
      });

      setIsSubmitted(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(
        translateDbErrorToArabic(
          msg,
          'تعذّر إرسال البلاغ حالياً؛ يرجى التحقق من الاتصال والمحاولة مرة أخرى.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="برنامج صياد الأخطاء — نكافئك لأنك تكتشف أخطاءنا"
      description="نلتزم بالتدقيق المستمر لجميع الأسئلة؛ وكل بلاغ صحيح يتم التحقق منه يمنحك أياماً مجانية إضافية على حسابك."
      size="sm"
    >
      {isSubmitted ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900">
              شكراً يا صياد الأخطاء! تم استلام بلاغك بنجاح
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              سيقوم فريق المراجعة الأكاديمية بفحص هذا السؤال قريباً؛ وعند تأكيد الخطأ أو تصحيح المفتاح يتم تنقيح أثر السؤال على تقرير الطالب تلقائياً دون طلب أي بيانات شخصية إضافية، كما تُضاف{' '}
              <strong>أيام مجانية مكافأةً لك</strong> على اشتراكك في منصة الصفوة التعليمية.
            </p>
          </div>
          <Button variant="primary" fullWidth onClick={onClose}>
            إغلاق والعودة
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-start text-xs leading-relaxed text-emerald-950">
            <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <p className="inline-flex items-center gap-1 font-extrabold text-emerald-900">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                مكافأة صياد الأخطاء
              </p>
              <p className="mt-0.5">
                كل بلاغ صحيح يتم التحقق منه يمنحك <strong>أياماً مجانية إضافية</strong> على حسابك
                تقديراً لمساهمتك في رفع جودة الأسئلة للجميع.
              </p>
            </div>
          </div>
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-slate-800">اختر سبب البلاغ:</legend>
            <div className="space-y-2">
              {REPORT_REASONS.map((opt) => {
                const isSelected = reason === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={[
                      'flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border ps-3.5 pe-3.5 py-2.5 text-sm font-medium transition-colors',
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="question-report-reason"
                      value={opt.value}
                      checked={isSelected}
                      onChange={() => setReason(opt.value)}
                      className="h-4 w-4 accent-teal-700"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="report-notes" className="block text-sm font-semibold text-slate-800">
              تفاصيل إضافية <span className="text-xs font-normal text-slate-500">(اختياري)</span>
            </label>
            <textarea
              id="report-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="اكتب توضيحاً مختصراً للخطأ إن وُجد..."
              className="w-full rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!reason}
              isLoading={isSubmitting}
              startIcon={<Flag className="h-4 w-4" />}
            >
              إرسال البلاغ
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
