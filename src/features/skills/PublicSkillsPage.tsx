import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  LayoutDashboard,
  Sparkles,
  Target,
} from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import { APP_BASE_URL, BRAND_NAME_AR } from '../../config/brand';
import { useAuth } from '../auth';

interface PublicSkillSummary {
  slug: string;
  exam: 'GAT' | 'STEP';
  parentKey: string;
  titleAr: string;
  summaryAr: string;
  rulePreview: string;
}

interface ParentSkillGroup {
  key: string;
  exam: 'GAT' | 'STEP';
  titleAr: string;
  subtitleAr: string;
  weightLabel?: string;
}

const PARENT_SKILL_GROUPS: ParentSkillGroup[] = [
  {
    key: 'gat-quant',
    exam: 'GAT',
    titleAr: 'القسم الكمي (القدرات)',
    subtitleAr: 'الأسس والجذور، المتباينات والقيمة المطلقة، والهندسة والقياس.',
  },
  {
    key: 'gat-verbal',
    exam: 'GAT',
    titleAr: 'القسم اللفظي (القدرات)',
    subtitleAr: 'التناظر اللفظي، إكمال الجمل، الخطأ السياقي، واستيعاب المقروء.',
  },
  {
    key: 'step-reading',
    exam: 'STEP',
    titleAr: 'فهم المقروء (Reading Comprehension)',
    subtitleAr: 'استراتيجيات المسح السريع وربط الضمائر بالدليل النصي.',
    weightLabel: '40%',
  },
  {
    key: 'step-grammar',
    exam: 'STEP',
    titleAr: 'القواعد والتراكيب (Grammar & Structure)',
    subtitleAr: 'توافق الفاعل والفعل، الأزمنة التامة، والجمل الشرطية.',
    weightLabel: '30%',
  },
  {
    key: 'step-listening',
    exam: 'STEP',
    titleAr: 'فهم المسموع (Listening Comprehension)',
    subtitleAr: 'التقاط الفكرة العامة والتفاصيل الدقيقة والأرقام والمواعيد.',
    weightLabel: '20%',
  },
  {
    key: 'step-compositional',
    exam: 'STEP',
    titleAr: 'التحليل الكتابي (Compositional Analysis)',
    subtitleAr: 'علامات الترقيم، الحروف الكبيرة، الإملاء، وترابط الجمل.',
    weightLabel: '10%',
  },
];

const PUBLIC_SKILLS: PublicSkillSummary[] = [
  {
    slug: 'gat-exponents',
    exam: 'GAT',
    parentKey: 'gat-quant',
    titleAr: 'الأسس والقوى (الضرب والجمع)',
    summaryAr: 'إتقان قوانين الأسس والتمييز الحاسم بين ضرب القوى ذات الأساس الموحّد وجمع الحدود الأسية.',
    rulePreview: 'في الضرب نجمع الأسس، وفي الجمع نُخرج أصغر أس عاملاً مشتركاً.',
  },
  {
    slug: 'gat-inequalities',
    exam: 'GAT',
    parentKey: 'gat-quant',
    titleAr: 'المتباينات والقيمة المطلقة',
    summaryAr: 'فك متباينات القيمة المطلقة المركّبة وحلها بدقة دون عكس إشارة التباين.',
    rulePreview: '|س| ≤ ع تكافئ -ع ≤ س ≤ ع مع عكس الإشارة عند القسمة على سالب فقط.',
  },
  {
    slug: 'gat-analogy',
    exam: 'GAT',
    parentKey: 'gat-verbal',
    titleAr: 'التناظر اللفظي',
    summaryAr: 'تحديد العلاقة الدلالية واتجاهها بدقة بين كلمتي رأس السؤال ومطابقتها بالبديل الصحيح.',
    rulePreview: 'العلاقة + الاتجاه (يمين ← يسار) = التطابق الصحيح.',
  },
  {
    slug: 'step-reading',
    exam: 'STEP',
    parentKey: 'step-reading',
    titleAr: 'استيعاب المقروء (Reading Comprehension)',
    summaryAr: 'استراتيجيات المسح السريع (Skimming & Scanning) وربط الضمائر بالدليل النصي المباشر.',
    rulePreview: 'اقرأ السؤال أولاً ثم حدّد الكلمة المفتاحية داخل الفقرة المستهدفة.',
  },
  {
    slug: 'step-grammar',
    exam: 'STEP',
    parentKey: 'step-grammar',
    titleAr: 'القواعد والتراكيب (Grammar & Structure)',
    summaryAr: 'توافق الفاعل مع الفعل والأزمنة التامة والشرطية وحروف الجر في اختبار ستيب.',
    rulePreview: 'حدّد مؤشر الزمن (since / for / if) ثم افحص مطابقة الفاعل والفعل.',
  },
  {
    slug: 'step-listening',
    exam: 'STEP',
    parentKey: 'step-listening',
    titleAr: 'فهم المسموع (Listening)',
    summaryAr: 'التقاط الفكرة العامة والتفاصيل الدقيقة والأرقام والمواعيد أثناء الاستماع في بيئة الاختبار.',
    rulePreview: 'ركّز على الغرض من المحادثة والكلمات الانتقالية دون ترجمة حرفية.',
  },
  {
    slug: 'step-compositional',
    exam: 'STEP',
    parentKey: 'step-compositional',
    titleAr: 'التحليل الكتابي (Punctuation & Cohesion)',
    summaryAr: 'علامات الترقيم، الحروف الكبيرة، الإملاء، وترابط الجمل وترتيب الفقرة في ستيب.',
    rulePreview: 'افحص أدوات الربط المنطقية وتطابق علامات الترقيم قبل اختيار الصياغة الأصح.',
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
  const { session } = useAuth();
  const [openGroupKeys, setOpenGroupKeys] = useState<Set<string>>(
    () => new Set(['gat-quant', 'step-reading'])
  );

  const activeSkill = slug ? PUBLIC_SKILLS.find((s) => s.slug === slug) ?? null : null;

  function toggleGroup(key: string) {
    setOpenGroupKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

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
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <BookOpen className="h-5 w-5 text-[var(--brand-primary,#059669)]" aria-hidden="true" />
            <span>{BRAND_NAME_AR}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={session ? '/dashboard' : '/login'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{session ? 'لوحة الطالب' : 'تسجيل الدخول'}</span>
            </Link>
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
                <Link to={session ? '/practice' : '/diagnostic'}>
                  <Button variant="primary" startIcon={<Target className="h-4 w-4" />}>
                    {session ? 'ابدأ أسئلة التدريب الآن' : 'ابدأ أسئلة التشخيص المجاني الآن'}
                  </Button>
                </Link>
                {session ? (
                  <Link to="/diagnostic">
                    <Button variant="outline">اختبار تشخيصي سريع</Button>
                  </Link>
                ) : (
                  <Link to="/register">
                    <Button variant="outline">أنشئ حساباً مجانياً للتدريب الكامل</Button>
                  </Link>
                )}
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
                اختر المهارة الرئيسية لفتح قائمة مهاراتها الفرعية واستعراض القاعدة الذهبية لكل مهارة قبل بدء التشخيص المجاني.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {PARENT_SKILL_GROUPS.map((group) => {
                const subSkills = PUBLIC_SKILLS.filter((item) => item.parentKey === group.key);
                const isOpen = openGroupKeys.has(group.key);

                return (
                  <Card
                    key={group.key}
                    padding="md"
                    className="flex flex-col justify-between gap-3 border-slate-200 bg-white text-start"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleGroup(group.key)}
                      className="w-full space-y-2 rounded-xl text-start transition-colors hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={group.exam === 'GAT' ? 'success' : 'info'} size="sm">
                            <span dir="ltr" className="font-en">
                              {group.exam}
                            </span>
                          </Badge>
                          {group.weightLabel ? (
                            <Badge variant="neutral" size="sm">
                              <span dir="ltr" className="font-en">
                                {group.weightLabel}
                              </span>
                            </Badge>
                          ) : null}
                        </div>

                        <span className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700">
                          <span>
                            {isOpen
                              ? 'إخفاء المهارات الفرعية'
                              : `عرض المهارات الفرعية (${subSkills.length})`}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                        </span>
                      </div>

                      <h2 className="text-base font-extrabold text-slate-900">{group.titleAr}</h2>
                      <p className="text-xs leading-relaxed text-slate-600">{group.subtitleAr}</p>
                    </button>

                    {isOpen && subSkills.length > 0 ? (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="space-y-2 border-t border-slate-100 pt-3"
                      >
                        {subSkills.map((item) => (
                          <Link
                            key={item.slug}
                            to={`/skills/${item.slug}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/50"
                          >
                            <span className="min-w-0 truncate">{item.titleAr}</span>
                            <span className="shrink-0 text-[11px] font-semibold text-[var(--brand-primary)]">
                              ابدأ التدريب والملخص
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <ComplianceFooter />
    </div>
  );
}

export default PublicSkillsPage;
