import { NavLink, useLocation } from 'react-router-dom';
import { UNIFIED_NAV_ITEMS } from './AppTopNav';

/**
 * Fixed mobile-only bottom navigation bar (`md:hidden`) with safe-area padding (`pb-safe`).
 * Shares the exact 3 tabs from `UNIFIED_NAV_ITEMS` (مساري، المحاكي، تطويري).
 * Automatically hidden in Zen Mode (`data-zen="true"`).
 */
export function MobileBottomNav() {
  const { pathname } = useLocation();

  return (
    <nav
      data-app-nav="true"
      aria-label="التنقل السريع"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md shadow-[0_-2px_12px_rgba(15,23,42,0.05)] pb-safe md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
        {UNIFIED_NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
          const isActive = match(pathname);
          const activeMobileClass =
            to === '/practice'
              ? 'bg-blue-50 text-blue-700'
              : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]';
          return (
            <NavLink
              key={to}
              to={to}
              className={[
                'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors',
                isActive
                  ? activeMobileClass
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#090D16]',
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
