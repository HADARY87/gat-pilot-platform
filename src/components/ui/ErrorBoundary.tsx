import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { reportClientError } from '../../lib/errorReporting';
import { Button } from './Button';
import { Card } from './Card';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Production React Error Boundary with Arabic RTL recovery UI.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'خطأ غير متوقع في واجهة التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportClientError(error, {
      source: 'ErrorBoundary',
      componentStack: info.componentStack ?? undefined,
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 ps-4 pe-4 py-8">
        <Card padding="lg" className="w-full max-w-md text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-slate-900">حدث خطأ غير متوقع</h1>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              نعتذر عن هذا الخلل المؤقت. يمكنك إعادة تحميل الصفحة أو العودة إلى الرئيسية للمتابعة.
            </p>
            {import.meta.env.DEV && this.state.errorMessage ? (
              <p
                dir="ltr"
                className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-left font-mono text-xs text-rose-700"
              >
                {this.state.errorMessage}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              variant="primary"
              fullWidth
              startIcon={<RefreshCw className="h-4 w-4" />}
              onClick={this.handleReload}
            >
              إعادة تحميل الصفحة
            </Button>
            <Button
              variant="outline"
              fullWidth
              startIcon={<Home className="h-4 w-4" />}
              onClick={this.handleGoHome}
            >
              العودة إلى الرئيسية
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
