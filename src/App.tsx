import { Routes, Route } from 'react-router-dom';
import { Compass, Gauge, BookOpenCheck, ShieldCheck } from 'lucide-react';

function HomeBootstrapView() {
  const pillars = [
    {
      icon: Compass,
      title: 'تشخيص فوري لنقاط الضعف',
      description: 'اختبار تشخيصي مجاني يكشف الفجوات المفاهيمية في القسمين الكمي واللفظي.',
    },
    {
      icon: Gauge,
      title: 'مصفوفة السرعة والدقة',
      description: 'قياس زمن كل إجابة مقارنة بالزمن المعياري لاكتشاف خطر الإجابات الصحيحة البطيئة.',
    },
    {
      icon: BookOpenCheck,
      title: 'دفتر أخطاء ذكي وتفسير المشتتات',
      description: 'مراجعة متباعدة تلقائية مع شرح فوري لسبب كون كل خيار خاطئ فخاً شائعاً.',
    },
    {
      icon: ShieldCheck,
      title: 'محاكي قياس وتقرير ولي الأمر',
      description: 'بيئة اختبار محوسبة مطابقة لقياس مع رابط متابعة أسبوعي شفاف لولي الأمر.',
    },
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="text-start">
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                منصة القدرات الذكية
              </h1>
              <p className="text-xs text-slate-500">
                تشخيص وتدريب تكيّفي لاختبار القدرات العامة (GAT)
              </p>
            </div>
          </div>

          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200">
            النسخة التجريبية v0.1
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="max-w-2xl text-start">
            <span className="inline-block rounded-lg bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 mb-3">
              مهيّأ للغة العربية (RTL) والمعادلات الرياضية (KaTeX) وتطبيق الجوال (PWA)
            </span>
            <h2 className="text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
              تدرّب بذكاء على اختبار القدرات العامة وفق وقتك ومستواك الفعلي
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              ليست مجرد بنك أسئلة تقليدي؛ بل محرك تشخيصي يقيس سرعتك ودقتك في كل مهارة، ويبني لك خطة تدريب يومية مخصصة حتى يوم اختبارك.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {pillars.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-start transition hover:border-teal-200 hover:bg-white"
              >
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-100/80 text-teal-800">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<HomeBootstrapView />} />
    </Routes>
  );
}
