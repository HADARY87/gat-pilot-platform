import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, Sparkles, Target } from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import { APP_BASE_URL, BRAND_NAME_AR } from '../../config/brand';

interface PublicSkillSummary {
  slug: string;
  exam: 'GAT' | 'STEP';
  titleAr: string;
  summaryAr: string;
  rulePreview: string;
}

const PUBLIC_SKILLS: PublicSkillSummary[] = [
  {
    slug: 'gat-exponents',
    exam: 'GAT',
    titleAr: 'الأسس والقوى (الضرب والجمع)',
    summaryAr: 'إتقان قوانين الأسس والتمييز الحاسم بين ضرب القوى ذات الأساس الموحّد وجمع الحدود الأسية.',
    rulePreview: 'في الضرب نجمع الأسس، وفي الجمع نُخرج أصغر أس عاملاً مشتركاً.',
  },
  {
    slug: 'gat-inequalities',
    exam: 'GAT',
    titleAr: 'المتباينات والقيمة المطلقة',
    summaryAr: 'فك متباينات القيمة المطلقة المركّبة وحلها بدقة دون عكس إشارة التباين.',
    rulePreview: '|u| ≤ c تكافئ -c ≤ u ≤ c مع عكس الإشارة عند القسمة على سالب فقط.',
  },
  {
    slug: 'gat-analogy',
    exam: 'GAT',
    titleAr: 'التناظر اللفظي',
    summaryAr: 'تحديد العلاقة الدلالية واتجاهها بدقة بين كلمتي رأس السؤال ومطابقتها بالبديل الصحيح.',
    rulePreview: 'العلاقة + الاتجاه (يمين ← يسار) = التطابق الصحيح.',
  },
  {
    slug: 'step-reading',
    exam: 'STEP',
    titleAr: 'استيعاب المقروء (Reading Comprehension)',
    summaryAr: 'استراتيجيات المسح السريع (Skimming & Scanning) وربط الضمائر بالدليل النصي المباشر.',
    rulePreview: 'اقرأ السؤال أولاً ثم حدّد الكلمة المفتاحية داخل الفقرة المستهدفة.',
  },
  {
    slug: 'step-grammar',
    exam: 'STEP',
    titleAr: 'القواعد والتراكيب (Grammar & Structure)',
    summaryAr: 'توافق الفاعل مع الفعل والأزمنة التامة والشرطية وحروف الجر في اختبار ستيب.',
    rulePreview: 'حدّد مؤشر الزمن (since / for / if) ثم افحص مطابقة الفاعل والفعل.',
  },
  {
    slug: 'step-listening',
    exam: 'STEP',
    titleAr: 'فهم المسموع (Listening)',
    summaryAr: 'التقاط الفكرة العامة والتفاصيل الدقيقة والأرقام والمواعيد أثناء الاستماع في بيئة الاختبار.',
    rulePreview: 'ركّز على الغرض من المحادثة والكلمات الانتقالية دون ترجمة حرفية.',
  },
];

function updateMetaTag(selector: string, attrName: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function PublicSkillsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const activeSkill = slug ? PUBLIC_SKILLS.find((s) => s.slug === slug) ?? null : null;

  useEffect(() => {
    const pageTitle = activeSkill
      ? `${activeSkill.titleAr} (${activeSkill.exam}) | ${BRAND_NAME_AR}`
      : `دليل مهارات القدرات (GAT) وستيب (STEP) | ${BRAND_NAME_AR}`;
    const pageDesc = activeSkill
      ? activeSkill.summaryAr
      : 'تعرّف على أهم مهارات اختبار القدرات العامة (GAT) واختبار ستيب (STEP) مع القواعد الذهبية والتدريب التكيّفي المجاني.';
    const canonicalHref = `${APP_BASE_URL || window.location.origin}${activeSkill ? `/skills/${activeSkill.slug}` : '/skills'}`;

    document.title = pageTitle;
    updateMetaTag('meta[name="description"]', 'name', 'description', pageDesc);
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', pageTitle);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', pageDesc);
    updateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalHref);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;
  }, [activeSkill]);

  return (
    <div dir="rtl" className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <BookOpen className="h-5 w-5 text-[var(--brand-primary,#059669)]" aria-hidden="true" />
            <span>{BRAND_NAME_AR}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/diagnostic"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary,#059669)] px-3.5 text-xs font-bold text-white"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>التشخيص المجاني</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {activeSkill ? (
          <div className="space-y-4">
            <Link
              to="/skills"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>جميع المهارات التعريفية</span>
            </Link>

            <Card padding="lg" className="space-y-4 border-slate-200 bg-white">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary" size="sm">
                  <span dir="ltr" className="font-en">
                    {activeSkill.exam}
                  </span>
                </Badge>
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {activeSkill.titleAr}
                </h1>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{activeSkill.summaryAr}</p>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-semibold text-emerald-950">
                <span className="font-extrabold">القاعدة الذهبية: </span>
                {activeSkill.rulePreview}
              </div>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <Link to="/diagnostic">
                  <Button variant="primary" startIcon={<Target className="h-4 w-4" />}>
                    اختبر مستواك مجاناً الآن
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="outline">أنشئ حساباً مجانياً للتدريب الكامل</Button>
                </Link>
              </div>
            </Card>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2 text-start">
              <Badge variant="primary" size="md" icon={<Sparkles className="h-3.5 w-3.5" />}>
                دليل المهارات الأساسي — GAT & STEP
              </Badge>
              <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                مهارات القدرات العامة وستيب
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
                استعرض أهم المهارات المختبرة في القدرات العامة (GAT) وستيب (STEP)، وابدأ بالتشخيص
                المجاني لاكتشاف نقاط قوتك وأولوياتك فوراً.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PUBLIC_SKILLS.map((item) => (
                <Card key={item.slug} padding="md" className="flex flex-col justify-between gap-4 border-slate-200 bg-white">
                  <div className="space-y-2 text-start">
                    <Badge variant="neutral" size="sm">
                      <span dir="ltr" className="font-en">
                        {item.exam}
                      </span>
                    </Badge>
                    <h2 className="text-base font-extrabold text-slate-900">{item.titleAr}</h2>
                    <p className="text-xs leading-relaxed text-slate-600">{item.summaryAr}</p>
                  </div>
                  <Link
                    to={`/skills/${item.slug}`}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100"
                  >
                    عرض ملخص المهارة
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      <ComplianceFooter />
    </div>
  );
}

export default PublicSkillsPage;
