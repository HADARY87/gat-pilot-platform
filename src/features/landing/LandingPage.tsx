import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  FileText,
  Gauge,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LandingScienceLabShowcase } from './LandingScienceLabShowcase';
import { useAuth } from '../auth';

interface TrackItem {
  id: 'gat' | 'tahsili' | 'step' | 'mawhiba';
  code: string;
  titleAr: string;
  badge: string;
  summary: string;
  cardClass: string;
  badgeClass: string;
  ctaPath: string;
}

const TRACKS: TrackItem[] = [
  {
    id: 'gat',
    code: 'GAT',
    titleAr: 'القدرات العامة',
    badge: 'كمي • لفظي',
    summary: 'فيديو قصير لكل مهارة + استراتيجيات الحل السريع + محاكي قياس من 5 أقسام.',
    cardClass: 'border-slate-200 bg-[#FAF8F5] hover:border-emerald-300',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    ctaPath: '/tracks',
  },
  {
    id: 'tahsili',
    code: 'Tahsili',
    titleAr: 'التحصيلي العلمي',
    badge: '4 مواد علمية',
    summary: 'رياضيات، فيزياء، كيمياء، أحياء وبيئة + مختبرات علمية تفاعلية وفيديو لكل مفهوم.',
    cardClass: 'border-teal-200 bg-teal-50/40 hover:border-teal-400',
    badgeClass: 'bg-teal-100 text-teal-800',
    ctaPath: '/tracks',
  },
  {
    id: 'step',
    code: 'STEP',
    titleAr: 'كفايات الإنجليزية',
    badge: 'قراءة • قواعد • استماع',
    summary: 'واجهة إنجليزية أصلية (LTR) مع مقاطع استماع ونصوص محاكية لاختبار ستيب.',
    cardClass: 'border-sky-200 bg-sky-50/40 hover:border-sky-400',
    badgeClass: 'bg-sky-100 text-sky-800',
    ctaPath: '/tracks',
  },
  {
    id: 'mawhiba',
    code: 'Mawhiba',
    titleAr: 'مقياس موهبة',
    badge: 'قدرات عقلية',
    summary: 'استدلال علمي ومكاني ورياضي ولغوي + ٨ مختبرات تفاعلية + ٥٦٠ سؤالاً متدرجاً.',
    cardClass: 'border-indigo-200 bg-indigo-50/40 hover:border-indigo-400',
    badgeClass: 'bg-indigo-100 text-indigo-800',
    ctaPath: '/practice?track=mawhiba&level=L2&mode=sprint',
  },
];

type TrapOption = 'A' | 'B' | 'C' | 'D';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAuthenticated = Boolean(user);
  const [selectedTrap, setSelectedTrap] = useState<TrapOption | null>(null);

  return (
    <div dir="rtl" className="min-h-dvh overflow-x-hidden bg-[#FAF8F5] text-[#090D16]">
      {/* 1. Glass Dark Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050E0B]/95 px-4 py-3 text-white backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-6xl min-w-0 items-center justify-between gap-2">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-700 text-white shadow-md">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-extrabold sm:text-base">منصة الصفوة</div>
              <div className="hidden text-[10px] font-semibold text-emerald-300/80 sm:block">
                قياس بذكاء لا بتعب
              </div>
            </div>
          </Link>

          <nav
            aria-label="أقسام الصفحة الرئيسية"
            className="hidden shrink-0 items-center gap-5 text-xs font-bold text-slate-300 md:flex"
          >
            <a href="#tracks" className="transition hover:text-white">
              المسارات
            </a>
            <a href="#try-lab" className="text-emerald-300 transition hover:text-emerald-200">
              مختبر الليزر
            </a>
            <a href="#videos" className="transition hover:text-white">
              فيديوهات المهارات
            </a>
            <a href="#pricing" className="transition hover:text-white">
              الاشتراكات
            </a>
            <a href="#digital" className="transition hover:text-white">
              منتجات رقمية
            </a>
            <a href="#faq" className="transition hover:text-white">
              الأسئلة
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5" data-testid="landing-auth-actions">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/tracks')}
                  className="min-h-[38px] rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  المسارات
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="min-h-[38px] rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-[#04130D] shadow-sm transition hover:bg-emerald-400"
                >
                  لوحة التحكم
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="min-h-[38px] rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  دخول
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/diagnostic')}
                  className="min-h-[38px] rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-[#04130D] shadow-sm transition hover:bg-emerald-400"
                >
                  جرّب مجاناً
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* 2. Cinematic Dark Editorial Hero */}
        <section
          className="relative overflow-hidden bg-[#050E0B] px-4 py-12 text-white sm:px-8 sm:py-18"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 20%, rgba(16, 185, 129, 0.20), transparent 42%), radial-gradient(circle at 85% 80%, rgba(13, 148, 136, 0.16), transparent 45%)',
          }}
        >
          <div className="mx-auto grid max-w-5xl min-w-0 grid-cols-1 items-center gap-8 md:grid-cols-12">
            <div className="min-w-0 space-y-5 text-start md:col-span-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>قدرات</span>
                <span className="opacity-35">•</span>
                <span>تحصيلي</span>
                <span className="opacity-35">•</span>
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                  STEP
                </bdi>
                <span className="opacity-35">•</span>
                <span>موهبة</span>
              </div>

              <h1 className="break-words text-3xl font-black leading-[1.2] tracking-tight sm:text-5xl">
                لا تحفظ الأسئلة…
                <span className="mt-1 block bg-gradient-to-l from-emerald-300 via-teal-200 to-emerald-400 bg-clip-text text-transparent">
                  افهم الفكرة بيدك وأتقن قياس
                </span>
              </h1>

              <p className="max-w-xl text-xs leading-relaxed text-slate-300 sm:text-base">
                منصة سعودية من الجيل الجديد: فيديو قصير لكل مهارة، مختبرات علمية حيّة تلمسها بيدك،
                تشريح فوري للفخاخ، وقاعة اختبار تحاكي قياس بالكامل.
              </p>

              <div className="flex flex-col items-stretch gap-2.5 pt-1 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => navigate(isAuthenticated ? '/tracks' : '/diagnostic')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-black text-[#04130D] shadow-[0_10px_30px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
                >
                  <span>
                    {isAuthenticated ? 'ادخل إلى مساراتك الآن' : 'ابدأ اختبارك التشخيصي مجاناً'}
                  </span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#try-lab"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  <Sparkles className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  <span>جرّب مختبر الليزر الآن</span>
                </a>
              </div>
            </div>

            {/* Editorial Student Photo + Live Expected Score Overlay */}
            <div className="min-w-0 md:col-span-5">
              <div className="space-y-3 rounded-3xl border border-white/15 bg-gradient-to-b from-white/10 to-white/[0.03] p-3.5 shadow-2xl backdrop-blur-md">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-[#081F18]">
                  <svg
                    viewBox="0 0 400 300"
                    role="img"
                    aria-label="لوحة متابعة الأداء والتدريب الذكي في منصة الصفوة"
                    className="block h-full w-full"
                  >
                    <defs>
                      <linearGradient id="safwaHeroBg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#064e3b" />
                        <stop offset="55%" stopColor="#062c22" />
                        <stop offset="100%" stopColor="#050e0b" />
                      </linearGradient>
                      <linearGradient id="safwaChartLine" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#2dd4bf" />
                      </linearGradient>
                    </defs>
                    <rect width="400" height="300" fill="url(#safwaHeroBg)" />
                    <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                      <line x1="40" y1="70" x2="360" y2="70" />
                      <line x1="40" y1="120" x2="360" y2="120" />
                      <line x1="40" y1="170" x2="360" y2="170" />
                      <line x1="40" y1="220" x2="360" y2="220" />
                    </g>
                    <g opacity="0.9">
                      <rect x="64" y="168" width="34" height="52" rx="8" fill="#10b981" fillOpacity="0.35" />
                      <rect x="122" y="142" width="34" height="78" rx="8" fill="#10b981" fillOpacity="0.5" />
                      <rect x="180" y="118" width="34" height="102" rx="8" fill="#14b8a6" fillOpacity="0.65" />
                      <rect x="238" y="96" width="34" height="124" rx="8" fill="#34d399" fillOpacity="0.82" />
                      <rect x="296" y="74" width="34" height="146" rx="8" fill="#6ee7b7" fillOpacity="0.95" />
                    </g>
                    <polyline
                      points="81,158 139,132 197,108 255,86 313,62"
                      fill="none"
                      stroke="url(#safwaChartLine)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="313" cy="62" r="7" fill="#ecfdf5" stroke="#10b981" strokeWidth="3" />
                  </svg>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050E0B]/85 via-transparent to-transparent"
                  />
                  <div className="absolute right-3 bottom-3 left-3 flex items-center gap-2.5 rounded-2xl bg-white/95 px-3 py-2 text-slate-900 shadow-xl">
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 font-en text-base font-black tabular-nums text-white"
                    >
                      94
                    </bdi>
                    <div className="min-w-0 text-start leading-tight">
                      <div className="truncate text-xs font-black text-slate-900">
                        درجتك المتوقعة الحية
                      </div>
                      <div className="truncate text-[11px] font-bold text-emerald-700">
                        تتحسن تلقائياً مع كل مهارة تتقنها
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/5 px-1 py-2">
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en font-black tabular-nums text-emerald-300"
                    >
                      +٢٬٥٠٠
                    </bdi>
                    <div className="text-[11px] text-slate-300">سؤال منقّح</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-1 py-2">
                    <div className="font-black text-emerald-300">فيديو</div>
                    <div className="text-[11px] text-slate-300">لكل مهارة</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-1 py-2">
                    <div className="font-black text-amber-300">ضمان</div>
                    <div className="text-[11px] text-slate-300">التحسّن</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. The 3 Tracks */}
        <section id="tracks" className="border-b border-slate-100 bg-white px-4 py-12 sm:px-8">
          <div className="mx-auto max-w-5xl min-w-0 space-y-6">
            <div className="space-y-1.5 text-center">
              <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">مساراتنا التعليمية</h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                كل اختبار في غرفته المستقلة بمهاراته وفيديوهاته ومختبراته
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TRACKS.map((track) => (
                <button
                  key={track.id}
                  data-testid={`landing-track-${track.id}`}
                  type="button"
                  onClick={() => navigate(isAuthenticated ? track.ctaPath : '/login')}
                  className={`flex min-w-0 flex-col justify-between space-y-3 rounded-3xl border p-5 text-start transition ${track.cardClass}`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <bdi
                        dir="ltr"
                        style={{ unicodeBidi: 'isolate' }}
                        className={`rounded-xl px-2.5 py-1 font-en text-xs font-black ${track.badgeClass}`}
                      >
                        {track.code}
                      </bdi>
                      <span className="shrink-0 whitespace-nowrap text-xs font-bold text-slate-600">{track.badge}</span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">{track.titleAr}</h3>
                    <p className="text-xs leading-relaxed text-slate-600">{track.summary}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#059669]">
                    <span>ادخل المسار</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Interactive Centerpiece Science Lab (Laser Optics + Circuit + pH) */}
        <LandingScienceLabShowcase />

        {/* 5. Video Mastery Showcase (2 Featured Videos + Breakdown Timeline) */}
        <section id="videos" className="border-b border-slate-100 bg-white px-4 py-14 sm:px-8">
          <div className="mx-auto max-w-5xl min-w-0 space-y-6">
            <div className="space-y-1.5 text-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مكتبة شروحات الصفوة البصرية</span>
              </span>
              <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                فيديو قصير ومركّز لكل مهارة —{' '}
                <span className="text-[#059669]">بدون محاضرات مملة</span>
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                كل مهارة في القدرات والتحصيلي و
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                  STEP
                </bdi>{' '}
                لها مقطع مصمم هندسياً (
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-en tabular-nums">
                  60–150
                </bdi>{' '}
                ثانية) يلخص فخ قياس، القاعدة، وحيلة الحل السريع.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="min-w-0 space-y-3 rounded-3xl border border-slate-200 bg-[#FAF8F5] p-3.5">
                <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#062419] via-slate-900 to-black p-4 text-center">
                  <span className="absolute top-2.5 right-2.5 rounded-lg bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    فيديو توضيحي (1)
                  </span>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="absolute top-2.5 left-2.5 rounded-lg bg-black/60 px-2 py-0.5 font-en text-[11px] font-bold tabular-nums text-slate-200"
                  >
                    01:30
                  </bdi>
                  <button
                    type="button"
                    onClick={() => navigate('/diagnostic')}
                    aria-label="مشاهدة عينة فيديو المهارات"
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-[#04130D] shadow-xl transition hover:scale-105"
                  >
                    <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                  </button>
                  <span className="mt-2.5 text-xs font-extrabold text-white">
                    عينة حقيقية: حل مسائل الأسس في 10 ثوانٍ
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-extrabold">
                  <div className="rounded-lg bg-rose-50 px-1 py-1 text-rose-700">1. فخ قياس (15ث)</div>
                  <div className="rounded-lg bg-emerald-50 px-1 py-1 text-emerald-700">
                    2. القاعدة (45ث)
                  </div>
                  <div className="rounded-lg bg-amber-50 px-1 py-1 text-amber-800">
                    3. حيلة الحل (30ث)
                  </div>
                </div>
              </div>

              <div className="min-w-0 space-y-3 rounded-3xl border border-slate-200 bg-[#FAF8F5] p-3.5">
                <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#0A2530] via-slate-900 to-black p-4 text-center">
                  <span className="absolute top-2.5 right-2.5 rounded-lg bg-teal-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    فيديو توضيحي (2)
                  </span>
                  <bdi
                    dir="ltr"
                    style={{ unicodeBidi: 'isolate' }}
                    className="absolute top-2.5 left-2.5 rounded-lg bg-black/60 px-2 py-0.5 font-en text-[11px] font-bold tabular-nums text-slate-200"
                  >
                    01:15
                  </bdi>
                  <button
                    type="button"
                    onClick={() => navigate('/diagnostic')}
                    aria-label="جولة داخل قاعة الاختبار الصامتة"
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-400 text-[#04130D] shadow-xl transition hover:scale-105"
                  >
                    <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                  </button>
                  <span className="mt-2.5 text-xs font-extrabold text-white">
                    جولة داخل قاعة الاختبار الصامتة ودفتر الأخطاء
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-extrabold">
                  <div className="rounded-lg bg-slate-100 px-1 py-1 text-slate-700">قاعة قياس</div>
                  <div className="rounded-lg bg-teal-50 px-1 py-1 text-teal-700">توقع الدرجة</div>
                  <div className="rounded-lg bg-emerald-50 px-1 py-1 text-emerald-700">أقفل أخطائي</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Interactive Live Trap-Autopsy Demo */}
        <section className="border-b border-slate-200/70 bg-[#FAF8F5] px-4 py-12 sm:px-8">
          <div className="mx-auto max-w-4xl min-w-0 space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 text-start">
                <span className="text-xs font-extrabold text-amber-700">
                  جرّب ميزة «تشريح الفخاخ» الحصرية
                </span>
                <h2 className="text-base font-black text-slate-900 sm:text-xl">
                  اضغط على أي إجابة لترى كيف نكشف لك سبب الخطأ فوراً
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
                قدرات كمي
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] p-4 text-sm font-extrabold text-slate-900">
              إذا كان سعر سلعة{' '}
              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-en tabular-nums">
                100
              </bdi>{' '}
              ريال، زاد بنسبة{' '}
              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-en tabular-nums">
                20%
              </bdi>{' '}
              ثم انخفض بنسبة{' '}
              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-en tabular-nums">
                20%
              </bdi>
              ، فكم أصبح سعرها النهائي؟
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { key: 'A', label: '100 ريال' },
                  { key: 'B', label: '96 ريال' },
                  { key: 'C', label: '98 ريال' },
                  { key: 'D', label: '104 ريال' },
                ] as const
              ).map((opt) => {
                const picked = selectedTrap === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelectedTrap(opt.key)}
                    className={[
                      'min-h-[44px] rounded-xl border px-3 py-2 text-xs font-extrabold transition',
                      picked
                        ? opt.key === 'B'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : 'border-amber-400 bg-amber-50 text-amber-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {selectedTrap ? (
              <div
                className={[
                  'rounded-2xl border p-4 text-xs font-bold leading-relaxed',
                  selectedTrap === 'B'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : selectedTrap === 'A'
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950',
                ].join(' ')}
              >
                {selectedTrap === 'B'
                  ? 'إجابة صحيحة (96 ريال)! بعد زيادة 20% يصبح السعر 120 ريال، ثم 20% من 120 تساوي 24 ريال، إذن 120 − 24 = 96 ريال.'
                  : selectedTrap === 'A'
                    ? 'وقعت في أشهر فخ في قياس! ظننت أن (+20%) تلغي (-20%) فيعود السعر 100. الحقيقة: التخفيض الثاني يُحسب على السعر الجديد (120) لا الأصلي، فتخسر 24 ريال وتصبح النتيجة 96 ريال.'
                    : 'تشريح الخطأ: في تغيّر النسبة المتتالي نستخدم القاعدة السريعة: 100 × 1.2 × 0.8 = 96 ريال.'}
              </div>
            ) : null}
          </div>
        </section>

        {/* 7. Standalone Subscriptions + Golden Guarantee */}
        <section id="pricing" className="border-b border-slate-100 bg-white px-4 py-14 sm:px-8">
          <div className="mx-auto max-w-5xl min-w-0 space-y-7">
            <div className="space-y-1.5 text-center">
              <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
                باقات واضحة + ضمان التحسّن
              </span>
              <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">نظام الاشتراكات</h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                كل الباقات شاملة الفيديوهات، المختبرات، قاعة الاختبار، ودفتر الأخطاء
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {/* Plan 1 */}
              <div className="flex min-w-0 flex-col justify-between space-y-5 rounded-3xl border border-slate-200 bg-[#FAF8F5] p-5">
                <div className="space-y-2 text-start">
                  <span className="text-xs font-extrabold text-slate-500">للمراجعة المركّزة</span>
                  <h3 className="text-lg font-extrabold text-slate-900">باقة 30 يوماً</h3>
                  <div className="flex items-baseline gap-1 pt-1">
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en text-3xl font-black tabular-nums text-slate-900"
                    >
                      79
                    </bdi>
                    <span className="text-xs font-bold text-slate-500">ر.س</span>
                  </div>
                  <ul className="space-y-2 pt-2 text-xs text-slate-600">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>المسار الكامل وفيديوهات المهارات</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>قاعة الاختبار والمحاكاة</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>
                        دفتر الأخطاء المتباعد (
                        <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                          SRS
                        </bdi>
                        )
                      </span>
                    </li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="min-h-[44px] w-full rounded-2xl border border-slate-300 bg-white py-2.5 text-xs font-extrabold text-slate-900 transition hover:bg-slate-50"
                >
                  عرض تفاصيل الباقة
                </button>
              </div>

              {/* Plan 2 Featured */}
              <div className="relative flex min-w-0 flex-col justify-between space-y-5 rounded-3xl border-2 border-[#059669] bg-white p-5 shadow-xl">
                <span className="absolute -top-3 right-5 rounded-full bg-[#059669] px-3 py-1 text-[11px] font-extrabold text-white">
                  الأكثر طلباً + ضمان ذهبي
                </span>
                <div className="space-y-2 pt-1 text-start">
                  <span className="text-xs font-extrabold text-emerald-700">
                    تغطية شاملة حتى اختبارك
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    موسم كامل + ضمان التحسّن
                  </h3>
                  <div className="flex items-baseline gap-1 pt-1">
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className="font-en text-3xl font-black tabular-nums text-[#059669]"
                    >
                      149
                    </bdi>
                    <span className="text-xs font-bold text-slate-500">ر.س</span>
                  </div>
                  <ul className="space-y-2 pt-2 text-xs font-semibold text-slate-700">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>كل الفيديوهات والمختبرات التفاعلية</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>محاكاة غير محدودة لقاعة قياس</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>متابعة شروط ضمان التحسّن</span>
                    </li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-[#059669] py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
                >
                  <span>اشترك مع الضمان</span>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Plan 3 Code */}
              <div className="flex min-w-0 flex-col justify-between space-y-5 rounded-3xl border border-slate-200 bg-[#FAF8F5] p-5">
                <div className="space-y-2 text-start">
                  <span className="text-xs font-extrabold text-slate-500">تفعيل مباشر</span>
                  <h3 className="text-lg font-extrabold text-slate-900">لديك كود اشتراك؟</h3>
                  <p className="pt-1 text-xs leading-relaxed text-slate-600">
                    فعّل كودك المدرسي أو كود الشريك فوراً ليُفتح المسار الكامل خلال ثوانٍ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100"
                >
                  تفعيل الكود الآن
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold leading-relaxed text-amber-950">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  ضمان التحسّن الموثق: عند استيفاء الشروط وعدم تحسن الدرجة، يحق لك الاسترداد خلال 14
                  يوماً.
                </span>
              </span>
              <Link to="/guarantee" className="shrink-0 font-extrabold text-amber-900 underline">
                اقرأ الشروط
              </Link>
            </div>
          </div>
        </section>

        {/* 8. Digital Products */}
        <section
          id="digital"
          className="border-b border-slate-200/70 bg-[#FAF8F5] px-4 py-12 sm:px-8"
        >
          <div className="mx-auto max-w-5xl min-w-0 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-start">
                <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
                  المنتجات الرقمية والملخصات
                </h2>
                <p className="text-xs text-slate-600 sm:text-sm">
                  ملخصات وخرائط قوانين{' '}
                  <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    PDF
                  </bdi>{' '}
                  جاهزة للطباعة والمراجعة السريعة
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">
                <FileText className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                <span>قريباً للتحميل الفوري</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  title: 'ملخص قوانين القدرات الكمي',
                  desc: 'أهم 45 قاعدة وحيلة حل سريع مرتبة حسب التكرار.',
                  price: '29',
                  badgeClass: 'bg-emerald-100 text-emerald-800',
                },
                {
                  title: 'خرائط التحصيلي الذهنية',
                  desc: 'قوانين الرياضيات والفيزياء والكيمياء والأحياء.',
                  price: '39',
                  badgeClass: 'bg-teal-100 text-teal-800',
                },
                {
                  title: 'دليل قواعد STEP السريع',
                  desc: 'أشهر القواعد والتراكيب في 30 صفحة مركزة.',
                  price: '25',
                  badgeClass: 'bg-sky-100 text-sky-800',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="min-w-0 space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-start"
                >
                  <div className="flex items-center justify-between gap-2">
                    <bdi
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className={`rounded-lg px-2 py-0.5 font-en text-[11px] font-bold ${item.badgeClass}`}
                    >
                      PDF
                    </bdi>
                    <span className="text-sm font-black text-slate-900">
                      <bdi
                        dir="ltr"
                        style={{ unicodeBidi: 'isolate' }}
                        className="font-en tabular-nums"
                      >
                        {item.price}
                      </bdi>{' '}
                      ر.س
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Student Reviews */}
        <section className="border-b border-slate-100 bg-white px-4 py-12 sm:px-8">
          <div className="mx-auto max-w-5xl min-w-0 space-y-6">
            <div className="space-y-1 text-center">
              <h2 className="text-xl font-black text-slate-900 sm:text-2xl">نتائج وآراء طلابنا</h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                قصص تحسّن حقيقية مع نظام المسار الكامل ودفتر الأخطاء
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  score: 'قدرات 94',
                  badgeClass: 'bg-emerald-100 text-emerald-800',
                  quote: '«تشريح الفخاخ والفيديوهات القصيرة غيرت طريقة تفكيري في الكمي تماماً.»',
                  author: 'فيصل الدوسري • الرياض',
                },
                {
                  score: 'تحصيلي 91',
                  badgeClass: 'bg-teal-100 text-teal-800',
                  quote:
                    '«مختبر الليزر والعدسات خلاني أفهم حالات تكون الصور في 30 ثانية بدل ما أحفظها.»',
                  author: 'سارة القحطاني • جدة',
                },
                {
                  score: 'STEP 88',
                  badgeClass: 'bg-sky-100 text-sky-800',
                  quote: '«قاعة الاختبار الصامتة كسرت رهبتي قبل اختبار قياس الحقيقي.»',
                  author: 'عبدالعزيز الحربي • الدمام',
                },
              ].map((rev) => (
                <div
                  key={rev.author}
                  className="min-w-0 space-y-2.5 rounded-2xl border border-slate-200 bg-[#FAF8F5] p-4 text-start"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-amber-500" aria-label="تقييم 5 نجوم">
                      ★★★★★
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${rev.badgeClass}`}
                    >
                      {rev.score}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">{rev.quote}</p>
                  <div className="text-xs font-extrabold text-slate-900">{rev.author}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 10. FAQ */}
        <section id="faq" className="border-b border-slate-200 bg-[#FAF8F5] px-4 py-12 sm:px-8">
          <div className="mx-auto max-w-3xl min-w-0 space-y-4">
            <h2 className="text-center text-xl font-black text-slate-900 sm:text-2xl">
              الأسئلة الشائعة
            </h2>
            <div className="space-y-2.5">
              {[
                {
                  q: 'هل المنصة تعمل بسلاسة تامة على الجوال؟',
                  a: 'نعم، مصممة للجوال أولاً وتدعم التثبيت على الشاشة الرئيسية كتطبيق (PWA) مع عزل كامل للنصوص والمعادلات.',
                },
                {
                  q: 'هل لكل مهارة فيديو شرح فعلاً؟',
                  a: 'نعم، نعمل على توفير مقطع فيديو قصير مركّز (60–150 ثانية) لكل مهارة يكشف الفخ والقاعدة وحيلة الحل السريع.',
                },
                {
                  q: 'كيف يعمل ضمان التحسّن؟',
                  a: 'تتابع شروط الضمان الخمسة تلقائياً من حسابك، وعند استيفائها وعدم تحسن درجتك يحق لك طلب الاسترداد خلال 14 يوماً.',
                },
              ].map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-start text-xs font-extrabold text-slate-900 sm:text-sm">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-emerald-700 transition group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-2.5 text-start text-xs leading-relaxed text-slate-600">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 11. Saudi-Trust Professional Footer */}
      <footer className="bg-white px-4 py-10 text-slate-700 sm:px-8">
        <div className="mx-auto grid max-w-5xl min-w-0 grid-cols-1 gap-7 md:grid-cols-12">
          <div className="min-w-0 space-y-3.5 text-start md:col-span-5">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white">
                <Gauge className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-base font-extrabold text-slate-900">منصة الصفوة التعليمية</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              استعد لاختبارات القدرات والتحصيلي و
              <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                STEP
              </bdi>{' '}
              عبر شروحات فيديو قصيرة، مختبرات علمية تفاعلية، ومحاكاة مطابقة لاختبارات قياس.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-emerald-700">
                مدى{' '}
                <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                  mada
                </bdi>
              </span>
              <bdi
                dir="ltr"
                style={{ unicodeBidi: 'isolate' }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-900"
              >
                Apple Pay
              </bdi>
              <bdi
                dir="ltr"
                style={{ unicodeBidi: 'isolate' }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-blue-800"
              >
                VISA
              </bdi>
              <bdi
                dir="ltr"
                style={{ unicodeBidi: 'isolate' }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-orange-700"
              >
                Mastercard
              </bdi>
              <bdi
                dir="ltr"
                style={{ unicodeBidi: 'isolate' }}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800"
              >
                tabby
              </bdi>
              <span className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-purple-800">
                تمارا
              </span>
            </div>
            <div className="space-y-0.5 rounded-xl border border-slate-200 bg-[#FAF8F5] px-3.5 py-2.5 text-[11px] text-slate-600">
              <div>
                رقم السجل التجاري:{' '}
                <span className="font-bold text-slate-800">(يُضاف فور الإصدار الرسمي)</span>
              </div>
              <div>
                بوابة الدفع الإلكتروني:{' '}
                <span className="font-bold text-emerald-700">جاهزة للتفعيل عند الإطلاق</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 text-start text-xs md:col-span-2">
            <h3 className="text-sm font-extrabold text-slate-900">عن المنصة</h3>
            <ul className="space-y-2 text-slate-600">
              <li>
                <a href="#tracks" className="hover:text-[#059669]">
                  تعرف على الصفوة
                </a>
              </li>
              <li>
                <a href="#try-lab" className="hover:text-[#059669]">
                  مختبر الليزر الحي
                </a>
              </li>
              <li>
                <a href="#videos" className="hover:text-[#059669]">
                  مكتبة الفيديوهات
                </a>
              </li>
              <li>
                <a href="#digital" className="hover:text-[#059669]">
                  المنتجات الرقمية
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2 text-start text-xs md:col-span-3">
            <h3 className="text-sm font-extrabold text-slate-900">روابط مهمة</h3>
            <ul className="space-y-2 text-slate-600">
              <li>
                <Link to="/guarantee" className="hover:text-[#059669]">
                  سياسة الاسترجاع وضمان التحسّن
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#059669]">
                  شروط الاستخدام والخصوصية
                </Link>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#059669]">
                  الأسئلة الشائعة
                </a>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#059669]">
                  الاشتراكات وتفعيل الأكواد
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2 text-start text-xs md:col-span-2">
            <h3 className="text-sm font-extrabold text-slate-900">أقسام المنصة</h3>
            <ul className="space-y-2 text-slate-600">
              <li>
                <Link to="/login" className="hover:text-[#059669]">
                  القدرات العامة
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#059669]">
                  التحصيلي العلمي
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#059669]">
                  اختبار{' '}
                  <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    STEP
                  </bdi>
                </Link>
              </li>
              <li>
                <Link to="/diagnostic" className="hover:text-[#059669]">
                  التشخيص المجاني
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-5xl flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
          <span>© ٢٠٢٧ منصة الصفوة التعليمية · الإصدار ٢.٥ — جميع الحقوق محفوظة</span>
          <div className="flex items-center gap-3">
            <Link to="/practice?track=mawhiba&level=L2&mode=sprint" className="font-bold text-[#4F46E5] hover:underline">
              مسار موهبة
            </Link>
            <span>مصمم بعناية لطلاب المملكة</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
