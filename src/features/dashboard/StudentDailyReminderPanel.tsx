import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  BookOpenCheck,
  CheckCircle2,
  Flame,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { reportService } from '../../services';
import type { UUID } from '../../types/domain';
import { Badge, Button, Card } from '../../components/ui';

export interface StudentDailyReminderPanelProps {
  userId?: UUID;
  examTitleAr: string;
  dueMistakesCount: number;
  commitmentDaysCount: number;
  todayTargetQuestions: number;
}

const STORAGE_KEY = 'alsafwa_student_daily_reminder_v1';

interface LocalReminderState {
  isEnabled: boolean;
  pdplConsentAccepted: boolean;
  studentWhatsapp: string;
  studentEmail: string;
}

function readLocalReminder(): LocalReminderState {
  if (typeof window === 'undefined') {
    return {
      isEnabled: false,
      pdplConsentAccepted: false,
      studentWhatsapp: '',
      studentEmail: '',
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        isEnabled: false,
        pdplConsentAccepted: false,
        studentWhatsapp: '',
        studentEmail: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalReminderState>;
    return {
      isEnabled: Boolean(parsed.isEnabled),
      pdplConsentAccepted: Boolean(parsed.pdplConsentAccepted),
      studentWhatsapp: parsed.studentWhatsapp ?? '',
      studentEmail: parsed.studentEmail ?? '',
    };
  } catch {
    return {
      isEnabled: false,
      pdplConsentAccepted: false,
      studentWhatsapp: '',
      studentEmail: '',
    };
  }
}

/**
 * Opt-in PDPL-Compliant Student Daily Reminder (9:00 AM KSA).
 * Strictly for the student — shows today's plan, due SRS mistakes, and streak.
 * Can be enabled or disabled freely at any time with explicit PDPL consent.
 */
export function StudentDailyReminderPanel({
  userId,
  examTitleAr,
  dueMistakesCount,
  commitmentDaysCount,
  todayTargetQuestions,
}: StudentDailyReminderPanelProps) {
  const [state, setState] = useState<LocalReminderState>(() => readLocalReminder());
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const dbQuery = useQuery({
    queryKey: ['student-daily-reminder', userId],
    queryFn: () => reportService.getStudentDailyReminder(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (dbQuery.data) {
      const merged: LocalReminderState = {
        isEnabled: dbQuery.data.isEnabled,
        pdplConsentAccepted: dbQuery.data.pdplConsentAccepted,
        studentWhatsapp: dbQuery.data.studentWhatsapp,
        studentEmail: dbQuery.data.studentEmail,
      };
      setState(merged);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
    }
  }, [dbQuery.data]);

  async function persistSettings(next: LocalReminderState, notice: string) {
    setIsSaving(true);
    setState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    await reportService.saveStudentDailyReminder(next, userId);
    setIsSaving(false);
    setSavedNotice(notice);
    window.setTimeout(() => setSavedNotice(null), 3000);
  }

  function handleToggleReminder() {
    if (!state.isEnabled && !state.pdplConsentAccepted) {
      return;
    }
    const nextEnabled = !state.isEnabled;
    void persistSettings(
      { ...state, isEnabled: nextEnabled },
      nextEnabled ? 'تم تفعيل تذكيرك اليومي بنجاح ✓' : 'تم إيقاف التذكير اليومي بنجاح.'
    );
  }

  function handleSaveForm(event: React.FormEvent) {
    event.preventDefault();
    if (!state.pdplConsentAccepted) return;
    void persistSettings(
      { ...state, isEnabled: true },
      'تم حفظ إعدادات تذكير الطالب اليومي (9:00 صباحاً) ✓'
    );
  }

  return (
    <div className="space-y-4 text-start">
      {/* Today's Reminder Preview */}
      <Card padding="md" className="border-[var(--brand-border)] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">
              معاينة ملخص تذكيرك اليومي ({examTitleAr})
            </h3>
          </div>
          <Badge variant={state.isEnabled ? 'success' : 'neutral'} size="sm">
            {state.isEnabled ? 'مفعّل — 9:00 صباحاً' : 'متوقف حالياً'}
          </Badge>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="text-[11px] text-slate-500">خطة اليوم</p>
            <p className="mt-0.5 text-base font-extrabold text-slate-900">
              {todayTargetQuestions} سؤال
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <BookOpenCheck className="h-3 w-3 text-amber-600" aria-hidden="true" />
              أخطاء مستحقة
            </p>
            <p className="mt-0.5 text-base font-extrabold text-amber-700">{dueMistakesCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Flame className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              أيام الالتزام
            </p>
            <p className="mt-0.5 text-base font-extrabold text-emerald-700">
              {commitmentDaysCount} يوم
            </p>
          </div>
        </div>
      </Card>

      {/* Enable / Disable Toggle + PDPL Consent Form */}
      <form onSubmit={handleSaveForm} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {state.isEnabled ? (
              <Bell className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            ) : (
              <BellOff className="h-5 w-5 text-slate-400" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-extrabold text-slate-900">
                تذكير الطالب اليومي (9:00 صباحاً بتوقيت السعودية)
              </p>
              <p className="text-xs text-slate-500">
                اختياري بالكامل — يمكنك تفعيله أو إيقافه في أي لحظة.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={state.isEnabled}
            disabled={isSaving || (!state.isEnabled && !state.pdplConsentAccepted)}
            onClick={handleToggleReminder}
            className={[
              'inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors disabled:opacity-50',
              state.isEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100',
            ].join(' ')}
          >
            <span>{state.isEnabled ? 'مفعّل (اضغط للإيقاف)' : 'متوقف (اضغط للتفعيل)'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="student-reminder-whatsapp"
              className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700"
            >
              <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              رقم جوالك للواتساب (اختياري)
            </label>
            <input
              id="student-reminder-whatsapp"
              type="tel"
              dir="ltr"
              placeholder="05XXXXXXXX أو 9665XXXXXXXX"
              value={state.studentWhatsapp}
              onChange={(e) => setState((prev) => ({ ...prev, studentWhatsapp: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-left font-en text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
          </div>

          <div>
            <label
              htmlFor="student-reminder-email"
              className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700"
            >
              <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              بريدك الإلكتروني (اختياري)
            </label>
            <input
              id="student-reminder-email"
              type="email"
              dir="ltr"
              placeholder="student@example.com"
              value={state.studentEmail}
              onChange={(e) => setState((prev) => ({ ...prev, studentEmail: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-left font-en text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
          </div>
        </div>

        {/* Explicit PDPL-Compliant Consent Checkbox */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 text-xs leading-relaxed text-slate-800">
          <input
            type="checkbox"
            checked={state.pdplConsentAccepted}
            onChange={(e) => {
              const checked = e.target.checked;
              setState((prev) => ({
                ...prev,
                pdplConsentAccepted: checked,
                isEnabled: checked ? prev.isEnabled : false,
              }));
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[var(--brand-primary)]"
          />
          <span>
            <strong className="inline-flex items-center gap-1 text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              موافقة الخصوصية (PDPL):
            </strong>{' '}
            أوافق صراحةً على استلام تذكير الطالب اليومي الساعة 9:00 صباحاً بتوقيت السعودية من{' '}
            <strong>منصة الصفوة التعليمية</strong> بخطتي الدراسية والأخطاء المستحقة، وأعلم أنني
            أستطيع إلغاء التفعيل في أي وقت.
          </span>
        </label>

        {savedNotice ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
            className="min-h-[44px]"
            isLoading={isSaving}
            disabled={!state.pdplConsentAccepted}
          >
            حفظ وتفعيل التذكير اليومي
          </Button>

          {state.isEnabled ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              className="min-h-[44px]"
              disabled={isSaving}
              onClick={handleToggleReminder}
            >
              إيقاف التذكير
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
