import { Component, type ErrorInfo, type ReactNode } from 'react';
import { WifiOff, RefreshCw, Home } from 'lucide-react';
import { Button, Card } from './ui';

export interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Bright Daytime-First Root Error Boundary (Phase 6).
 * Prevents white screens on unexpected runtime errors or chunk-load network drops,
 * offering a calm Arabic recovery UI with a 1-tap retry button.
 */
export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'تعذّر تحميل هذه الصفحة مؤقتاً.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error.message, info.componentStack);
    try { sessionStorage.setItem('alsafwa_last_error', JSON.stringify({message:error.message,path:location.pathname,at:Date.now()})); } catch {}
    const chunkError = /loading chunk|failed to fetch dynamically|importing a module script failed|chunkloaderror/i.test(error.message);
    try {
      if (chunkError && !sessionStorage.getItem('alsafwa_chunk_recovered')) {
        sessionStorage.setItem('alsafwa_chunk_recovered','1');
        void (async()=>{ try{ const regs=await navigator.serviceWorker?.getRegistrations(); await Promise.all((regs??[]).map(r=>r.update())); }catch{} location.reload(); })();
      }
    } catch {}
  }

  handleRetry = () => {
    void (async () => {
      try { sessionStorage.removeItem('alsafwa_chunk_recovered'); } catch {}
      try { const regs = await navigator.serviceWorker?.getRegistrations(); await Promise.all((regs ?? []).map((r) => r.unregister())); } catch {}
      try { const keys = await caches?.keys(); await Promise.all((keys ?? []).map((k) => caches.delete(k))); } catch {}
      window.location.reload();
    })();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.assign('/dashboard');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center overflow-x-hidden bg-[#F8FAFC] ps-4 pe-4 py-10 text-slate-900">
        <Card
          padding="lg"
          className="w-full max-w-md border-slate-200 bg-white text-center shadow-sm space-y-5"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <WifiOff className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-extrabold text-slate-900">
              حدث انقطاع مؤقت أو خطأ غير متوقع
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              لا تقلق، تقدمك محفوظ بالكامل. تحقق من اتصالك بالإنترنت ثم اضغط على «إعادة المحاولة»
              للمتابعة فوراً.
            </p>
            {import.meta.env.DEV && this.state.errorMessage ? (
              <p
                dir="ltr"
                className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-left font-mono text-xs text-rose-700"
              >
                {this.state.errorMessage}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <Button
              variant="primary"
              fullWidth
              className="min-h-[46px]"
              startIcon={<RefreshCw className="h-4 w-4" />}
              onClick={this.handleRetry}
            >
              إعادة المحاولة
            </Button>
            <Button
              variant="outline"
              fullWidth
              className="min-h-[44px]"
              startIcon={<Home className="h-4 w-4" />}
              onClick={this.handleGoHome}
            >
              العودة إلى لوحة الطالب
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
