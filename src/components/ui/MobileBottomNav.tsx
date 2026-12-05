import { NavLink, useLocation } from 'react-router-dom';
import { Home, Sparkles, Clock, BookOpenCheck } from 'lucide-react';

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'الرئيسية',
    icon: Home,
    match: (path: string) => path === '/dashboard',
  },
  {
    to: '/practice/daily-plan',
    label: 'التدريب',
    icon: Sparkles,
    match: (path: string) =>
      path.startsWith('/practice/daily-plan') || path.startsWith('/practice/diagnostic'),
  },
  {
    to: '/cbt',
    label: 'المحاكي',
    icon: Clock,
    match: (path: string) => path === '/cbt' || path.startsWith('/practice/cbt'),
  },
  {
    to: '/mistakes',
    label: 'أخطائي',
    icon: BookOpenCheck,
    match: (path: string) => path.startsWith('/mistakes'),
  },
];

/**
 * Fixed mobile-only bottom navigation bar (`md:hidden`) with safe-area padding (`pb-safe`).
 */
export function MobileBottomNav() {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="التنقل السريع"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md shadow-[0_-2px_12px_rgba(15,23,42,0.06)] pb-safe md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
          const isActive = match(pathname);
          return (
            <NavLink
              key={to}
              to={to}
              className={[
                'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors',
                isActive
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
              ].join(' ')}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="leading-none">{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
