import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'alsafwa_pwa_install_dismissed_v1';

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari) {
      setIsIosSafari(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !isIosSafari)) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  }

  return (
    <aside
      dir="rtl"
      aria-label="تثبيت تطبيق الصفوة"
      className="fixed bottom-20 start-3 end-3 z-30 mx-auto max-w-md rounded-2xl border border-emerald-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-md md:bottom-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 text-start">
          <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
            ثبّت تطبيق الصفوة على جهازك
          </p>
          {deferredPrompt ? (
            <p className="text-xs leading-relaxed text-slate-600">
              وصول أسرع لتدريباتك اليومية بدون متصفح.
            </p>
          ) : (
            <p className="flex flex-wrap items-center gap-1 text-xs leading-relaxed text-slate-600">
              <span>اضغط على أيقونة المشاركة</span>
              <Share className="inline h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
              <span>ثم اختر «إضافة إلى الشاشة الرئيسية».</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق إشعار التثبيت"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {deferredPrompt ? (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary,#059669)] px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تثبيت التطبيق الآن</span>
          </button>
        </div>
      ) : null}
    </aside>
  );
}
