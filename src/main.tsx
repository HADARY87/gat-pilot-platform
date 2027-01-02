if (typeof window !== 'undefined' && window.location.hostname === 'gat-pilot-platform.em-karem87.workers.dev') {
  const target = 'https://alsafwa-platform.alsafwa-platform.workers.dev' + window.location.pathname + window.location.search + window.location.hash;
  window.location.replace(target);
}
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import 'katex/dist/katex.min.css';
import './index.css';
import './styles/bidi-guard.css';
import { envValidation } from './config/env';
import { Button, Card } from './components/ui';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import App from './App';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'alsafwa_vite_preload_reloaded';
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, '1');
        event.preventDefault();
        window.location.reload();
      }
    } catch {
      // sessionStorage unavailable; avoid reload loops.
    }
  });
}

function EnvConfigErrorScreen({ issues }: { issues: readonly string[] }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 ps-4 pe-4 py-8 text-slate-900">
      <Card padding="lg" className="w-full max-w-lg border-amber-300 bg-white space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="text-start">
            <h1 className="text-lg font-bold text-slate-900">
              يلزم استكمال إعداد متغيرات البيئة (.env.local)
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              تعذّر تشغيل التطبيق بسبب نقص أو عدم صحة أحد متغيرات الاتصال في ملف{' '}
              <code dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                .env.local
              </code>
              :
            </p>
          </div>
        </div>

        <ul className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 ps-4 pe-4 py-3.5 text-xs font-medium text-rose-900 sm:text-sm">
          {issues.map((issue, idx) => (
            <li key={idx} className="leading-relaxed">
              • {issue}
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-slate-200 bg-slate-50 ps-4 pe-4 py-3 text-xs leading-relaxed text-slate-700">
          <p className="font-bold text-slate-900">خطوات الحل السريعة:</p>
          <ol className="mt-1.5 list-decimal space-y-1 ps-5">
            <li>
              افتح ملف{' '}
              <code dir="ltr" className="font-mono font-semibold">
                .env.local
              </code>{' '}
              في جذر المشروع.
            </li>
            <li>
              استبدل قيمة{' '}
              <code dir="ltr" className="font-mono font-semibold">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              بمفتاحك العام الذي يبدأ بـ{' '}
              <code dir="ltr" className="font-mono font-semibold">
                sb_publishable_
              </code>
              .
            </li>
            <li>احفظ الملف ثم أعد تحميل هذه الصفحة (Vite يعيد قراءة .env.local تلقائياً).</li>
          </ol>
        </div>

        <Button
          variant="primary"
          fullWidth
          startIcon={<RefreshCw className="h-4 w-4" />}
          onClick={() => window.location.reload()}
        >
          إعادة المحاولة بعد التحديث
        </Button>
      </Card>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000, // 5 min default cache to minimize Supabase egress
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      {!envValidation.isValid ? (
        <EnvConfigErrorScreen issues={envValidation.issues} />
      ) : (
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      )}
    </AppErrorBoundary>
  </StrictMode>
);
