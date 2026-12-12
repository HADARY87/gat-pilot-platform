// ============================================================================
// Structured Client Error Reporting (Sentry-Ready, Zero-PII)
// ============================================================================

export interface StructuredErrorContext {
  source: string;
  route?: string;
  componentStack?: string;
}

interface ExternalErrorReporter {
  captureException: (error: Error, context?: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    __ALSAFWA_ERROR_REPORTER__?: ExternalErrorReporter;
  }
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER_RE = /Bearer\s+[A-Za-z0-9._-]+/gi;
const JWT_RE = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
const PHONE_RE = /(?:\+?966|00966|0)?5\d{8}\b/g;

export function scrubPii(input: string): string {
  return input
    .replace(EMAIL_RE, '[redacted-email]')
    .replace(BEARER_RE, 'Bearer [redacted-token]')
    .replace(JWT_RE, '[redacted-jwt]')
    .replace(PHONE_RE, '[redacted-phone]');
}

export function reportClientError(error: unknown, context: StructuredErrorContext): void {
  const errObj = error instanceof Error ? error : new Error(String(error ?? 'Unknown error'));
  const sanitizedMessage = scrubPii(errObj.message || 'Unknown client error');
  const sanitizedStack = errObj.stack ? scrubPii(errObj.stack).slice(0, 1200) : undefined;
  const route =
    context.route ??
    (typeof window !== 'undefined' ? window.location.pathname : undefined);

  const payload = {
    level: 'error',
    source: context.source,
    route,
    message: sanitizedMessage,
    stack: sanitizedStack,
    componentStack: context.componentStack
      ? scrubPii(context.componentStack).slice(0, 800)
      : undefined,
    timestamp: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && window.__ALSAFWA_ERROR_REPORTER__) {
    try {
      const safeError = new Error(sanitizedMessage);
      safeError.name = errObj.name;
      window.__ALSAFWA_ERROR_REPORTER__.captureException(safeError, {
        source: payload.source,
        route: payload.route,
      });
    } catch {
      // Never throw inside error reporting
    }
  }

  console.error('[alsafwa:telemetry]', JSON.stringify(payload));
}
