import { Component, type ErrorInfo, type ReactNode } from 'react';
import { WifiOff, RefreshCw, Home, Loader2 } from 'lucide-react';
import { Button, Card } from './ui';

export interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
  recovering: boolean;
}

const CHUNK_ERROR_RE =
  /loading chunk|failed to fetch|load failed|dynamically|importing a module|chunkloaderror|mime|text\/html.*module|404|css chunk/i;
const RECOVERY_KEY = 'alsafwa_chunk_recovery';
const MAX_RECOVERY_ATTEMPTS = 3;
const RECOVERY_WINDOW_MS = 120_000;

function readRecovery(): { attempts: number; firstAt: number } {
  try {
    const raw = sessionStorage.getItem(RECOVERY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { attempts?: number; firstAt?: number };
      if (
        typeof parsed.attempts === 'number' &&
        typeof parsed.firstAt === 'number' &&
        Date.now() - parsed.firstAt < RECOVERY_WINDOW_MS
      ) {
        return { attempts: parsed.attempts, firstAt: parsed.firstAt };
      }
    }
  } catch {}
  return { attempts: 0, firstAt: Date.now() };
}

async function clearServiceWorkerAndCaches(): Promise<void> {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations();
    await Promise.all((regs ?? []).map((r) => r.unregister()));
  } catch {}
  try {
    const keys = (await caches?.keys()) ?? [];
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {}
}

function reloadFresh(): void {
  const url = new URL(window.location.href);
  url.searchParams.set('recover', String(Date.now()));
  window.location.replace(url.toString());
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
    recovering: false,
  };

  private clearRecoveryTimer: number | undefined;

  componentDidMount() {
    // A load that survives 20s is healthy: forget past recovery attempts so
    // a later deploy gets its full budget again.
    this.clearRecoveryTimer = window.setTimeout(() => {
      try { sessionStorage.removeItem(RECOVERY_KEY); } catch {}
    }, 20_000);
  }

  componentWillUnmount() {
    window.clearTimeout(this.clearRecoveryTimer);
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'تعذّر تحميل هذه الصفحة مؤقتاً.',
      recovering: CHUNK_ERROR_RE.test(error.message),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error.message, info.componentStack);
    try { sessionStorage.setItem('alsafwa_last_error', JSON.stringify({message:error.message,path:location.pathname,at:Date.now()})); } catch {}
    if (!CHUNK_ERROR_RE.test(error.message)) return;
    // Stale shell/chunk after a deploy: auto-recover immediately, up to
    // MAX_RECOVERY_ATTEMPTS inside the window. The old code allowed one
    // recovery per 60s, so a still-stale first reload showed the false
    // "offline" card for a full minute before the next reload worked.
    const recovery = readRecovery();
    if (recovery.attempts >= MAX_RECOVERY_ATTEMPTS) {
      this.setState({ recovering: false });
      return;
    }
    try {
      sessionStorage.setItem(
        RECOVERY_KEY,
        JSON.stringify({ attempts: recovery.attempts + 1, firstAt: recovery.firstAt })
      );
    } catch {}
    void (async () => {
      await clearServiceWorkerAndCaches();
      reloadFresh();
    })();
  }

  handleRetry = () => {
    void (async () => {
      try { sessionStorage.removeItem(RECOVERY_KEY); } catch {}
      await clearServiceWorkerAndCaches();
      reloadFresh();
    })();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: null, recovering: false });
    window.location.assign('/dashboard');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.recovering) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#F8FAFC] px-4 text-center text-slate-700">
          <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
          <p className="text-sm font-semibold">جارٍ تحديث المنصة...</p>
        </div>
      );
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
