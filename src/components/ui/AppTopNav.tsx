import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BellRing,
  BookOpen,
  BookOpenCheck,
  Clock,
  Gauge,
  Home,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { ExamSwitcher } from '../ExamSwitcher';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../../features/auth';
import { ThemeToggle } from './ThemeToggle';

export const UNIFIED_NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'الرئيسية',
    icon: Home,
    match: (path: string) => path === '/' || path === '/dashboard',
  },
  {
    to: '/practice',
    label: 'التدريب',
    icon: BookOpen,
    match: (path: string) =>
      path === '/practice' ||
      path.startsWith('/practice/daily-plan') ||
      path.startsWith('/practice/diagnostic'),
  },
  {
    to: '/practice/cbt',
    label: 'المحاكي',
    icon: Clock,
    match: (path: string) =>
      path === '/cbt' ||
      path.startsWith('/practice/cbt') ||
      path.startsWith('/practice/sprint'),
  },
  {
    to: '/mistakes',
    label: 'أخطائي',
    icon: BookOpenCheck,
    match: (path: string) => path.startsWith('/mistakes'),
  },
] as const;

/**
 * Unified Sticky Top Navigation Bar (Daytime-First 2.0):
 * - Desktop/Tablet (`md:`+): Brand on start, 4 primary tabs centered, ExamSwitcher + Parent + Theme + Logout on end.
 * - Mobile (`< md`): Clean minimal top bar (Brand + ExamSwitcher + Theme + Logout) with NO duplicate 4-tab links
 *   since MobileBottomNav renders the exact 4 tabs at the bottom.
 * - Automatically hidden in Zen Mode (`data-zen="true"`).
 */
export function AppTopNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { activeExam, setActiveExam } = useActiveExam();
  const { signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header
      data-app-nav="true"
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 ps-3 pe-3 py-2.5 sm:ps-6 sm:pe-6">
        {/* Start: Brand Emblem */}
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-1.5 text-start transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-xs transition-colors">
            <Gauge className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="hidden text-sm font-extrabold text-slate-900 lg:inline">
            منصة الصفوة التعليمية
          </span>
        </button>

        {/* Center: Unified 4 Tabs (Desktop & Tablet only — hidden on mobile) */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-1 md:flex"
        >
          {UNIFIED_NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
            const isActive = match(pathname);
            return (
              <NavLink
                key={to}
                to={to}
                className={[
                  'inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all lg:px-4 lg:text-sm',
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* End: ExamSwitcher + Parent shortcut + ThemeToggle + Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ExamSwitcher
            selectedExamId={activeExam?.id}
            selectedExamSlug={activeExam?.slug}
            onSelectExam={setActiveExam}
          />

          <button
            type="button"
            onClick={() => navigate('/pricing')}
            aria-label="الباقات والأسعار"
            title="الباقات والأسعار"
            className={[
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors sm:px-3',
              pathname.startsWith('/pricing')
                ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            ].join(' ')}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="hidden sm:inline">الباقات</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/parent')}
            aria-label="بوابة ولي الأمر"
            title="متابعة ولي الأمر"
            className={[
              'hidden min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors md:inline-flex',
              pathname.startsWith('/parent')
                ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            ].join(' ')}
          >
            <BellRing className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="hidden lg:inline">ولي الأمر</span>
          </button>

          <ThemeToggle />

          <button
            type="button"
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
