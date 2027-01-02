import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  getDeepLinkParent,
  goBackOneStep,
  type BackNavState,
} from '../../lib/backNavigation';
import {
  CLEAN_LABS,
  LABS_PROGRESS_STORAGE_KEY,
  findCleanLab,
  markLabCompleted,
  readCompletedLabs,
} from './cleanLabs';
import { MixedText, SurgicalSampleLabView } from './SurgicalSampleLabView';
import { MAWHIBA_LAB_CATALOG, MawhibaMiniLab } from '../mawhiba/MawhibaMiniLab';
import { toEasternArabicDigits } from '../../services/mawhiba.service';

const SECTION_HEADINGS: ReadonlyArray<{
  section: 'PHYS' | 'MATH' | 'CHEM' | 'BIO' | 'QUANT';
  heading: string;
}> = [
  { section: 'PHYS', heading: 'مختبرات الفيزياء' },
  { section: 'MATH', heading: 'مختبرات الرياضيات' },
  { section: 'CHEM', heading: 'مختبرات الكيمياء' },
  { section: 'BIO', heading: 'مختبرات الأحياء' },
  { section: 'QUANT', heading: 'القدرات — الكمي' },
];


const LABS_HUB_SCROLL_KEY = 'alsafwa_labs_hub_scroll_v1';

const normalizeAr = (t: string) =>
  t.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim().toLowerCase();
const matchesTitle = (title: string, q: string) => {
  const query = normalizeAr(q);
  if (!query) return true;
  const hay = normalizeAr(title);
  return query.split(/\s+/).every((w) => hay.includes(w));
};

export const LabsHubPage: React.FC = () => {
  const { labId } = useParams<{ labId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [completedIds, setCompletedIds] = useState<string[]>(() => readCompletedLabs());
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [doneFilter, setDoneFilter] = useState<string>('ALL');
  const [selectedMawhibaSlug, setSelectedMawhibaSlug] = useState<string>(MAWHIBA_LAB_CATALOG[0].slug);

  useEffect(() => {
    const reread = () => setCompletedIds(readCompletedLabs());
    reread();
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key === LABS_PROGRESS_STORAGE_KEY) reread(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', reread);
    window.addEventListener('alsafwa-labs-completed', reread);
    document.addEventListener('visibilitychange', reread);
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('focus', reread); window.removeEventListener('alsafwa-labs-completed', reread); document.removeEventListener('visibilitychange', reread); };
  }, [location.pathname]);

  const navState = (location.state as BackNavState | null) ?? null;
  const backLabel = navState?.returnLabel?.trim() || 'العودة إلى الشاشة السابقة';

  const activeLab = useMemo(() => findCleanLab(labId), [labId]);

  // Restore the labs-list scroll position only when returning from a lab
  // (card click saved it); a fresh visit to /labs starts at the top.
  const prevLabIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const cameFromLab = Boolean(prevLabIdRef.current) && !labId;
    prevLabIdRef.current = labId;
    if (!cameFromLab) return;
    try {
      const saved = Number(window.sessionStorage.getItem(LABS_HUB_SCROLL_KEY));
      if (Number.isFinite(saved) && saved > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved));
      }
    } catch {
      // sessionStorage unavailable; list simply starts at the top.
    }
  }, [labId]);

  function saveHubScroll() {
    try {
      window.sessionStorage.setItem(LABS_HUB_SCROLL_KEY, String(window.scrollY));
    } catch {
      // Ignore storage errors; navigation still proceeds.
    }
  }

  function handleMarkCompleted(id: string) {
    setCompletedIds(markLabCompleted(id));
  }

  function handleBackToPrevious() {
    goBackOneStep(navigate, location, getDeepLinkParent(location.pathname));
  }

  // Inside a lab, back always returns to the labs list — never to whatever
  // screen (dashboard/capsule) happened to precede it in history.
  function handleBackToLabsList() {
    navigate('/labs');
  }

  return (
    <div dir="rtl" className="text-slate-900">
      <main className="mx-auto max-w-5xl px-3 pb-24 pt-3 sm:px-5 sm:pb-8 sm:pt-6">
        {activeLab ? (
          <SurgicalSampleLabView
            key={activeLab.id}
            lab={activeLab}
            completed={completedIds.includes(activeLab.id)}
            onComplete={handleMarkCompleted}
            onBack={handleBackToLabsList}
          />
        ) : !labId || labId.trim().toLowerCase() === 'labs' ? (
          <section className="space-y-5">
            <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                    مختبرات الصفوة التفاعلية ({toEasternArabicDigits(CLEAN_LABS.length)} مختبرًا)
                  </h1>
                  <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                    توقّع أولًا، ثم حرّك المشهد وراقب الظاهرة، ثم تحقق وانتقل بسؤال جديد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBackToPrevious}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  <span>{backLabel}</span>
                </button>
              </div>
            </header>

            <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3">
              <input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="ابحث عن مختبر…" className="min-h-[40px] flex-1 rounded-xl border border-slate-300 px-3 text-sm" />
              <select value={sectionFilter} onChange={(e)=>setSectionFilter(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2 text-sm"><option value="ALL">كل المواد</option>{SECTION_HEADINGS.map(s=>(<option key={s.section} value={s.section}>{s.heading}</option>))}<option value="MAWHIBA">مختبرات موهبة التفاعلية</option></select>
              <select value={doneFilter} onChange={(e)=>setDoneFilter(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2 text-sm"><option value="ALL">الكل</option><option value="DONE">المكتملة</option><option value="TODO">غير المكتملة</option></select>
            </div>
            {(sectionFilter === 'ALL' || sectionFilter === 'MAWHIBA') && doneFilter !== 'DONE' ? (
              <div
                data-testid="mawhiba-labs-hub-section"
                className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/35 p-4 overflow-x-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-[#4F46E5] sm:text-base">
                    مختبرات موهبة التفاعلية ({toEasternArabicDigits(MAWHIBA_LAB_CATALOG.length)})
                  </h2>
                  <Link
                    to="/practice?track=mawhiba&level=L2&mode=sprint"
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-indigo-200 bg-white px-3 text-xs font-bold text-[#4F46E5] hover:bg-indigo-50"
                  >
                    تدرّب في مسار موهبة
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {MAWHIBA_LAB_CATALOG.filter((l) => matchesTitle(`${l.title} ${l.description}`, query)).map((lab) => {
                    const active = selectedMawhibaSlug === lab.slug;
                    return (
                      <button
                        key={lab.slug}
                        type="button"
                        data-testid={`mawhiba-hub-lab-${lab.slug}`}
                        onClick={() => setSelectedMawhibaSlug(lab.slug)}
                        className={`flex min-w-0 flex-col items-start gap-1 rounded-xl border p-3 text-start transition ${
                          active
                            ? 'border-[#4F46E5] bg-indigo-50 shadow-xs'
                            : 'border-indigo-100 bg-white hover:border-indigo-300'
                        }`}
                      >
                        <span className="text-xs font-extrabold text-[#4F46E5]">{lab.title}</span>
                        <span className="text-[11px] font-medium leading-snug text-slate-600">{lab.description}</span>
                      </button>
                    );
                  })}
                </div>
                <MawhibaMiniLab subSkill={selectedMawhibaSlug} />
              </div>
            ) : null}
            <div className="space-y-5" data-testid="surgical-samples-section">{CLEAN_LABS.filter((item)=>(sectionFilter==='ALL'||item.section===sectionFilter)&&(doneFilter==='ALL'||(doneFilter==='DONE')===completedIds.includes(item.id))&&matchesTitle(item.titleAr,query)).length===0?(<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center"><p className="text-sm font-extrabold text-slate-700">لا مختبرات مطابقة لبحثك أو الفلتر الحالي</p><button type="button" onClick={()=>{setQuery('');setSectionFilter('ALL');setDoneFilter('ALL');}} className="mt-3 min-h-[40px] rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white">إظهار كل المختبرات</button></div>):null}
              {SECTION_HEADINGS.map(({ section, heading }) => {
                const items = CLEAN_LABS.filter((item) => item.section === section && (sectionFilter==='ALL'||sectionFilter===section) && (doneFilter==='ALL'||(doneFilter==='DONE')===completedIds.includes(item.id)) && matchesTitle(item.titleAr, query));
                if (items.length === 0) return null;
                return (
                  <div key={section} className="space-y-2.5">
                    <h2 className="text-sm font-extrabold text-emerald-800 sm:text-base">
                      {heading} ({toEasternArabicDigits(items.length)})
                    </h2>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((sample) => {
                        const isDone = completedIds.includes(sample.id);
                        return (
                          <Link
                            key={sample.id}
                            to={`/labs/${encodeURIComponent(sample.id)}`}
                            state={{ returnLabel: 'العودة إلى مركز المختبرات' }}
                            data-testid={`surgical-sample-${sample.id}`}
                            onClick={saveHubScroll}
                            className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-start shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50 ${
                              isDone ? 'border-emerald-400 bg-emerald-50/40' : 'border-emerald-200 bg-white'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-emerald-700"><MixedText text={sample.titleAr} /></span>
                              {isDone ? (
                                <span
                                  data-testid={`surgical-badge-done-${sample.id}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800"
                                >
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  مكتمل
                                </span>
                              ) : null}
                            </div>
                            <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                              <MixedText text={sample.predictionPrompt} />
                            </span>
                            <p className="text-[11px] font-medium text-slate-600"><MixedText text={sample.scene} /></p>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
            <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
              المختبر غير متاح لهذه المهارة
            </h1>
            <p className="mt-1.5 text-xs font-medium text-slate-500 sm:text-sm">
              ارجع إلى مسارك وافتح المختبر مباشرة من داخل المهارة المخصصة.
            </p>
            <button
              type="button"
              onClick={handleBackToPrevious}
              className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-extrabold text-white transition active:scale-[0.98] hover:bg-emerald-700 sm:text-sm"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
