import type { ReactNode } from 'react';
import { Gauge, Sparkles } from 'lucide-react';
import { Card } from '../../components/ui';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col justify-between overflow-x-hidden bg-gradient-to-b from-white via-[#F8FAFC] to-emerald-50/40 ps-4 pe-4 py-8 sm:py-12">
      <div className="mx-auto my-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#059669] text-white shadow-md shadow-emerald-600/20">
            <Gauge className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="mt-2.5 text-sm font-extrabold text-emerald-800">منصة الصفوة التعليمية</p>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              القدرات العامة GAT
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              كفايات الإنجليزية STEP
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{subtitle}</p>
        </div>

        <Card padding="lg" className="border-slate-200/90 bg-white shadow-sm">
          {children}
        </Card>

        {footer ? <div className="text-center text-sm text-slate-600">{footer}</div> : null}
      </div>

      <footer className="mt-8 flex items-center justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/90 px-3.5 py-1 text-xs font-bold text-emerald-700 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          الإصدار المشرق 2.0
        </span>
      </footer>
    </div>
  );
}
