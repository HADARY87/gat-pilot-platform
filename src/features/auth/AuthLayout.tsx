import type { ReactNode } from 'react';
import { Gauge } from 'lucide-react';
import { Card } from '../../components/ui';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col justify-center bg-slate-50 ps-4 pe-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
            <Gauge className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{subtitle}</p>
        </div>

        <Card padding="lg">{children}</Card>

        {footer ? <div className="text-center text-sm text-slate-600">{footer}</div> : null}
      </div>
    </div>
  );
}
