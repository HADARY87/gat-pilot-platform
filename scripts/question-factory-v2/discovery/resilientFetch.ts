import type { FetchFn, HttpResponseLike, SleepFn } from '../connectors/youtubeConnector';

export const DEFAULT_FACTORY_USER_AGENT =
  'AlSafwaQuestionFactory/2.0 (Educational Refinery Dry-Run; +https://alsafwa-platform.alsafwa-platform.workers.dev)';

export type ResilientFetchFn = (url: string, init?: RequestInit) => Promise<HttpResponseLike>;

export interface SafeFetchOptions {
  fetchFn?: FetchFn | ResilientFetchFn;
  sleepFn?: SleepFn;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
  userAgent?: string;
}

export interface SafeFetchSuccess {
  ok: true;
  response: HttpResponseLike;
  attempts: number;
  host: string;
}

export interface SafeFetchFailure {
  ok: false;
  host: string;
  errorCause: string;
  status?: number;
  attempts: number;
}

export type SafeFetchResult = SafeFetchSuccess | SafeFetchFailure;

export function extractHostSafe(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return 'invalid-url';
  }
}

export function formatErrorCause(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = (err as Error & { cause?: unknown }).cause;
  if (cause instanceof Error) {
    return `${err.message} (cause: ${cause.message})`;
  }
  if (cause && typeof cause === 'object' && 'code' in cause) {
    return `${err.message} (code: ${String((cause as { code?: unknown }).code)})`;
  }
  if (cause) {
    return `${err.message} (cause: ${String(cause)})`;
  }
  return err.message;
}

function isTransientHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export async function safeFetch(
  url: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const host = extractHostSafe(url);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRetries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 150;
  const userAgent = options.userAgent ?? DEFAULT_FACTORY_USER_AGENT;
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastCause = 'unknown fetch error';
  let lastStatus: number | undefined;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const init: RequestInit = {
        headers: {
          'User-Agent': userAgent,
          'Accept-Language': 'ar,en;q=0.9',
          Accept: 'text/html,application/xml,application/json;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
        signal: controller.signal,
      };
      const res: HttpResponseLike = options.fetchFn
        ? await (options.fetchFn as ResilientFetchFn)(url, init)
        : await globalThis.fetch(url, init);

      clearTimeout(timer);

      if (res.ok) {
        return { ok: true, response: res, attempts: attempt, host };
      }

      lastStatus = res.status;
      lastCause = `HTTP ${res.status}`;
      if (!isTransientHttpStatus(res.status) || attempt > maxRetries) {
        return { ok: false, host, errorCause: lastCause, status: res.status, attempts: attempt };
      }
    } catch (err: unknown) {
      clearTimeout(timer);
      lastCause = formatErrorCause(err);
      if (attempt > maxRetries) {
        return { ok: false, host, errorCause: lastCause, status: lastStatus, attempts: attempt };
      }
    }

    if (retryDelayMs > 0) {
      await sleepFn(retryDelayMs);
    }
  }

  return { ok: false, host, errorCause: lastCause, status: lastStatus, attempts: maxRetries + 1 };
}
