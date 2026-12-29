import { Link } from 'react-router-dom';
import { Mail, ShieldCheck } from 'lucide-react';
import { OFFICIAL_SUPPORT_EMAIL } from '../../config/brand';

export interface ComplianceFooterProps {
  className?: string;
}

/**
 * Lightweight, daytime-first legal compliance footer displayed on main screens,
 * login/register screens, and pricing/legal pages.
 */
export function ComplianceFooter({ className = '' }: ComplianceFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer
      data-app-nav="true"
      className={`border-t border-slate-200/80 bg-white/90 text-slate-600 ${className}`}
    >
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-5 text-center sm:px-6">
        <p className="inline-flex max-w-2xl items-start justify-center gap-1.5 text-xs leading-relaxed text-slate-600 sm:items-center">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)] sm:mt-0"
            aria-hidden="true"
          />
          <span>
            منصة الصفوة التعليمية هي منصة تدريب مستقلة غير تابعة لهيئة تقويم التعليم والتدريب أو أي
            جهة حكومية.
          </span>
        </p>

        <nav
          aria-label="روابط الثقة والامتثال"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-bold text-slate-700"
        >
          <Link
            to="/pricing"
            className="transition-colors hover:text-[var(--brand-primary,#059669)] hover:underline"
          >
            الباقات والأسعار
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            •
          </span>
          <Link
            to="/privacy"
            className="transition-colors hover:text-[var(--brand-primary,#059669)] hover:underline"
          >
            سياسة الخصوصية
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            •
          </span>
          <Link
            to="/guarantee"
            className="transition-colors hover:text-[var(--brand-primary,#059669)] hover:underline"
          >
            شروط الضمان والاسترداد
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            •
          </span>
          <a
            href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`}
            aria-label="التواصل عبر البريد الرسمي للمنصة"
            className="inline-flex items-center gap-1 transition-colors hover:text-[var(--brand-primary,#059669)] hover:underline"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span dir="ltr" className="font-mono text-[11px] font-semibold">
              {OFFICIAL_SUPPORT_EMAIL}
            </span>
          </a>
        </nav>

        <p className="text-[11px] text-slate-400">
          © {year} منصة الصفوة التعليمية — جميع الحقوق محفوظة · <span dir="ltr" data-testid="build-version" className="font-mono text-[10px] text-slate-400">{typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'v2026.12.29'}</span>
        </p>
      </div>
    </footer>
  );
}
