import { useEffect, useRef, useState } from 'react';

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TURNSTILE_LOAD_TIMEOUT_MS = 4000;

export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();
export const isTurnstileEnabled = TURNSTILE_SITE_KEY.length > 0;

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: 'light' | 'dark' | 'auto';
  language?: string;
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<TurnstileApi | null> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi | null>((resolve) => {
    let settled = false;
    const finish = (api: TurnstileApi | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(api);
    };

    const timer = window.setTimeout(() => {
      if (window.turnstile) {
        finish(window.turnstile);
        return;
      }
      turnstileScriptPromise = null;
      finish(null);
    }, TURNSTILE_LOAD_TIMEOUT_MS);

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );

    const handleLoad = () => finish(window.turnstile ?? null);
    const handleError = () => {
      turnstileScriptPromise = null;
      finish(null);
    };

    if (existing) {
      if (window.turnstile) {
        finish(window.turnstile);
        return;
      }
      existing.addEventListener('load', handleLoad, { once: true });
      existing.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export interface TurnstileWidgetProps {
  onToken: (token: string | null) => void;
  resetKey: number;
  onUnavailable?: (unavailable: boolean) => void;
}

export function TurnstileWidget({ onToken, resetKey, onUnavailable }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onUnavailableRef = useRef(onUnavailable);
  const [loadFailed, setLoadFailed] = useState(false);

  onTokenRef.current = onToken;
  onUnavailableRef.current = onUnavailable;

  useEffect(() => {
    if (!isTurnstileEnabled) {
      onUnavailableRef.current?.(false);
      return;
    }
    let cancelled = false;

    void loadTurnstileScript().then((api) => {
      if (cancelled) return;
      if (!api || !containerRef.current) {
        setLoadFailed(true);
        onUnavailableRef.current?.(true);
        onTokenRef.current(null);
        return;
      }

      setLoadFailed(false);
      onUnavailableRef.current?.(false);
      containerRef.current.innerHTML = '';
      try {
        const id = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'light',
          language: 'ar',
          callback: (token: string) => {
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            onTokenRef.current(null);
          },
          'error-callback': () => {
            setLoadFailed(true);
            onUnavailableRef.current?.(true);
            onTokenRef.current(null);
          },
        });
        widgetIdRef.current = id;
      } catch {
        setLoadFailed(true);
        onUnavailableRef.current?.(true);
        onTokenRef.current(null);
      }
    });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors if already removed
        }
        widgetIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isTurnstileEnabled || resetKey === 0) return;
    onTokenRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors
      }
    }
  }, [resetKey]);

  if (!isTurnstileEnabled) {
    return null;
  }

  return (
    <div className="space-y-1.5 pt-1">
      <div
        ref={containerRef}
        dir="ltr"
        className="flex min-h-[65px] items-center justify-center overflow-x-auto"
      />
      {loadFailed ? (
        <p className="text-center text-xs font-medium text-amber-800">
          تعذّر الوصول إلى خدمة التحقق الخارجية على هذا الجهاز؛ تم تفعيل المتابعة الآمنة تلقائياً.
        </p>
      ) : null}
    </div>
  );
}
