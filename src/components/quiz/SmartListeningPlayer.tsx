import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { normalizeAudioMediaUrl } from '../../lib/media';

export interface SmartListeningPlayerProps {
  audioUrl?: string | null;
  listeningScript?: string | null;
  /** True when the question belongs to the STEP Listening section (shows clear notice if both audio & script are missing) */
  isListeningQuestion?: boolean;
  /** Keep listening_script strictly hidden while answering; set true only after submission/review */
  revealScript?: boolean;
  /** Learning mode ("تعلّم"): keeps audio first and lets the student optionally toggle the transcript */
  allowOptionalTranscript?: boolean;
  /** When true, strictly blocks any transcript reveal until evealScript === true */
  strictEvaluationMode?: boolean;
}

type PlaybackSpeed = 0.85 | 0.95 | 1.0;
type PlaybackState = 'stopped' | 'playing' | 'paused';

/**
 * SmartListeningPlayer for STEP Listening Comprehension:
 * - Attempts hosted `audioUrl` first; catches both `<audio>` `onError` and `play()` rejection
 *   to fall back automatically to `window.speechSynthesis`.
 * - In Web Speech API mode: cancels any queued utterance cleanly before starting, selects an
 *   English voice (`en-US` / `en-GB` / `en*`), uses `lang = 'en-US'` & default `rate = 0.95`,
 *   and tracks `playing` / `paused` / `stopped` accurately with Play/Pause/Stop/Replay controls.
 * - Shows a clear user-facing alert when both `audioUrl` and `listeningScript` are missing.
 * - Strictly hides `listeningScript` until `revealScript === true`.
 */
export function SmartListeningPlayer({
  audioUrl,
  listeningScript,
  isListeningQuestion = false,
  revealScript = false,
  allowOptionalTranscript = false,
  strictEvaluationMode = false,
}: SmartListeningPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const speakDelayRef = useRef<number | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const [speed, setSpeed] = useState<PlaybackSpeed>(0.95);
  const [audioFailed, setAudioFailed] = useState(false);
  const [audioRetryCount, setAudioRetryCount] = useState(0);
  const [playbackState, setPlaybackState] = useState<PlaybackState>('stopped');
  const [progressPct, setProgressPct] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [learningTranscriptOpen, setLearningTranscriptOpen] = useState(false);
  const [fallbackTranscriptOpen, setFallbackTranscriptOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  function handleOpenInChrome() {
    if (typeof window === 'undefined') return;
    const isAndroid = /android/i.test(window.navigator.userAgent);
    if (isAndroid) {
      const stripped = window.location.href.replace(/^https?:\/\//i, '');
      window.location.href = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
    } else {
      window.open(window.location.href, '_blank', 'noopener,noreferrer');
    }
  }

  function handleCopyLink() {
    if (typeof window === 'undefined') return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(window.location.href).then(() => {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      });
    }
  }

  const cleanAudioUrl = normalizeAudioMediaUrl(audioUrl) || '';
  const effectiveAudioUrl =
    cleanAudioUrl && audioRetryCount > 0
      ? `${cleanAudioUrl}${cleanAudioUrl.includes('?') ? '&' : '?'}retry=${audioRetryCount}`
      : cleanAudioUrl;
  const cleanScript = listeningScript?.trim() || '';
  const hasAudioUrl = Boolean(cleanAudioUrl);
  const useAudioElement = hasAudioUrl && !audioFailed;
  const hasScript = Boolean(cleanScript);

  const supportsSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  function clearTimers() {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (speakDelayRef.current !== null) {
      window.clearTimeout(speakDelayRef.current);
      speakDelayRef.current = null;
    }
  }

  // Reset state cleanly whenever the question changes
  useEffect(() => {
    setAudioFailed(false);
    setSpeechError(null);
    setPlaybackState('stopped');
    setProgressPct(0);
    setLearningTranscriptOpen(false);
    setFallbackTranscriptOpen(false);
    clearTimers();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [cleanAudioUrl, cleanScript]);

  // Load English TTS voices (handles async loading in Chrome / Edge / Safari)
  useEffect(() => {
    if (!supportsSpeech) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [supportsSpeech]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  if (!hasAudioUrl && !hasScript && !isListeningQuestion) {
    return null;
  }

  function stopSpeech() {
    clearTimers();
    if (supportsSpeech) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setPlaybackState('stopped');
    setProgressPct(0);
  }

  function speakScript(rate: PlaybackSpeed) {
    if (!supportsSpeech || !cleanScript) return;
    clearTimers();
    setSpeechError(null);

    // Cancel any active/pending utterance before speaking; call speak() synchronously
    // inside the user tap handler so iOS Safari and Android Chrome preserve user activation.
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(cleanScript);
    utterance.lang = 'en-US';
    utterance.rate = rate;

    const voiceList = voices.length > 0 ? voices : window.speechSynthesis.getVoices();
    const preferredVoice =
      voiceList.find((v) => v.lang.toLowerCase() === 'en-us') ??
      voiceList.find((v) => v.lang.toLowerCase() === 'en-gb') ??
      voiceList.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
      voiceList.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ??
      voiceList.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang || 'en-US';
    }

    const wordCount = Math.max(1, cleanScript.split(/\s+/).length);
    const estimatedMs = Math.max(2000, ((wordCount / 2.4) / rate) * 1000);
    const startedAt = Date.now();

    utterance.onstart = () => {
      setSpeechError(null);
      setPlaybackState('playing');
      setProgressPct(5);
      if (progressTimerRef.current !== null) {
        window.clearInterval(progressTimerRef.current);
      }
      progressTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const pct = Math.min(96, Math.round((elapsed / estimatedMs) * 100));
        setProgressPct((prev) => Math.max(prev, pct));
      }, 200);
    };

    utterance.onpause = () => {
      setPlaybackState('paused');
    };

    utterance.onresume = () => {
      setPlaybackState('playing');
    };

    utterance.onboundary = (event) => {
      if (typeof event.charIndex === 'number' && cleanScript.length > 0) {
        const pct = Math.min(98, Math.round((event.charIndex / cleanScript.length) * 100));
        setProgressPct((prev) => Math.max(prev, pct));
      }
    };

    utterance.onend = () => {
      clearTimers();
      utteranceRef.current = null;
      setPlaybackState('stopped');
      setProgressPct(100);
    };

    utterance.onerror = (event) => {
      clearTimers();
      utteranceRef.current = null;
      setPlaybackState('stopped');
      const errCode = (event as SpeechSynthesisErrorEvent | undefined)?.error;
      if (errCode !== 'interrupted' && errCode !== 'canceled') {
        setSpeechError(
          'تعذّر تشغيل النطق الصوتي على هذا الجهاز أو المتصفح؛ تأكد من رفع الصوت وإلغاء الوضع الصامت أو جرّب متصفح Chrome / Safari.'
        );
      }
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }

  function handlePlayPauseClick() {
    if (useAudioElement && audioRef.current) {
      if (!audioRef.current.paused) {
        audioRef.current.pause();
        setPlaybackState('paused');
        return;
      }
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().then(
        () => setPlaybackState('playing'),
        () => {
          // play() rejected or broken audio source -> fall back cleanly to Web Speech API
          setAudioFailed(true);
          if (hasScript) {
            speakScript(speed);
          }
        }
      );
      return;
    }

    if (!supportsSpeech || !hasScript) return;

    if (playbackState === 'playing') {
      if (typeof window.speechSynthesis.pause === 'function') {
        window.speechSynthesis.pause();
        setPlaybackState('paused');
      } else {
        stopSpeech();
      }
    } else if (playbackState === 'paused') {
      if (
        typeof window.speechSynthesis.resume === 'function' &&
        (window.speechSynthesis.paused || window.speechSynthesis.speaking)
      ) {
        window.speechSynthesis.resume();
        setPlaybackState('playing');
      } else {
        // iOS/Android fallback if paused utterance was dropped by the OS
        speakScript(speed);
      }
    } else {
      speakScript(speed);
    }
  }

  function handleAudioPlayPause() {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.playbackRate = speed;
      void el.play().then(
        () => setPlaybackState('playing'),
        () => {
          setAudioFailed(true);
          if (hasScript) {
            speakScript(speed);
          }
        }
      );
    } else {
      el.pause();
      setPlaybackState('paused');
    }
  }

  function handleAudioSeek(deltaSec: number) {
    const el = audioRef.current;
    if (!el) return;
    const duration = Number.isFinite(el.duration) ? el.duration : el.currentTime + Math.max(0, deltaSec);
    el.currentTime = Math.max(0, Math.min(duration, el.currentTime + deltaSec));
  }

  function handleReplay() {
    if (useAudioElement && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().then(
        () => setPlaybackState('playing'),
        () => {
          setAudioFailed(true);
          if (hasScript) {
            speakScript(speed);
          }
        }
      );
      return;
    }
    speakScript(speed);
  }

  function handleSpeedChange(nextSpeed: PlaybackSpeed) {
    setSpeed(nextSpeed);
    if (!useAudioElement && playbackState === 'playing') {
      speakScript(nextSpeed);
    }
  }

  const isPlaying = playbackState === 'playing';
  const isPaused = playbackState === 'paused';

  return (
    <div className="min-w-0 max-w-full overflow-hidden space-y-3 rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/55 ps-4 pe-4 py-3.5 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--brand-text)] sm:text-sm">
          <Volume2
            className={`h-4 w-4 shrink-0 ${isPlaying ? 'animate-pulse text-[var(--brand-primary)]' : ''}`}
            aria-hidden="true"
          />
          <span>مشغّل الاستماع الذكي (STEP Listening)</span>
        </span>

        {hasAudioUrl || hasScript ? (
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center rounded-xl border border-[var(--brand-border)] bg-white p-0.5">
              {([0.85, 0.95, 1.0] as PlaybackSpeed[]).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  aria-label={`سرعة التشغيل ${rate === 1 ? '1.0x' : `${rate}x`}`}
                  onClick={() => handleSpeedChange(rate)}
                  className={[
                    'min-h-[40px] rounded-lg px-2.5 font-mono text-xs font-bold transition-colors',
                    speed === rate
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'text-slate-600 hover:bg-slate-100',
                  ].join(' ')}
                >
                  {rate === 1 ? '1.0x' : `${rate}x`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="إعادة تشغيل المقطع الصوتي"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--brand-border)] bg-white px-3 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Mode A: Direct Audio File (auto-falls back to TTS on load error or play() rejection) */}
      {useAudioElement ? (
        <div className="space-y-2.5 rounded-xl border border-[var(--brand-border)]/70 bg-white p-3">
          <audio
            ref={audioRef}
            key={`${cleanAudioUrl}-${audioRetryCount}`}
            controls
            playsInline
            preload="metadata"
            src={effectiveAudioUrl}
            onPlay={() => setPlaybackState('playing')}
            onPause={() => setPlaybackState('paused')}
            onEnded={() => setPlaybackState('stopped')}
            onError={() => {
              setAudioFailed(true);
              setPlaybackState('stopped');
            }}
            className="h-10 w-full"
          >
            متصفحك لا يدعم تشغيل الصوت.
          </audio>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAudioPlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل المقطع الصوتي'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>إيقاف مؤقت</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>تشغيل</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleAudioSeek(-5)}
              aria-label="رجوع 5 ثوانٍ"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
              <span>-5 ث</span>
            </button>
            <button
              type="button"
              onClick={() => handleAudioSeek(5)}
              aria-label="تقديم 5 ثوانٍ"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+5 ث</span>
            </button>
          </div>
        </div>
      ) : hasScript ? (
        /* Mode B: Built-in English Web Speech API Synthesis */
        <div className="space-y-2.5 rounded-xl border border-[var(--brand-border)]/70 bg-white px-3.5 py-3">
          {!hasAudioUrl && supportsSpeech && !speechError ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-950">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                تنبيه: الملف الصوتي المسجّل غير متوفر حالياً لهذا السؤال؛ يمكنك الاستماع عبر القارئ
                الصوتي المدمج أو مراجعة النص بعد الإجابة.
              </span>
            </div>
          ) : null}
          {!supportsSpeech || Boolean(speechError) ? (
            <div
              role="alert"
              className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-950"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  المتصفح الداخلي للتطبيق يعطّل النطق الصوتي المدمج. يمكنك قراءة النص الآن للحل أو فتح الصفحة في Chrome للاستماع.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFallbackTranscriptOpen((prev) => !prev)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{fallbackTranscriptOpen ? 'إخفاء نص الاستماع' : 'عرض نص الاستماع للحل الآن'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenInChrome}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>فتح في Chrome</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{copiedLink ? 'تم نسخ الرابط' : 'نسخ الرابط'}</span>
                </button>
              </div>
            </div>
          ) : null}
          {speechError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{speechError}</span>
            </div>
          ) : null}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!supportsSpeech}
                aria-label={isPlaying ? 'إيقاف مؤقت للصوت' : isPaused ? 'استئناف تشغيل الصوت' : 'تشغيل المقطع الصوتي'}
                onClick={handlePlayPauseClick}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 sm:flex-initial sm:text-sm"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>إيقاف مؤقت</span>
                  </>
                ) : isPaused ? (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>استئناف التشغيل</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>تشغيل المقطع الصوتي</span>
                  </>
                )}
              </button>

              {isPlaying || isPaused ? (
                <button
                  type="button"
                  aria-label="إيقاف المقطع الصوتي"
                  onClick={stopSpeech}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>إيقاف</span>
                </button>
              ) : null}

              <button
                type="button"
                disabled={!supportsSpeech}
                aria-label="إعادة تشغيل المقطع الصوتي"
                onClick={handleReplay}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة</span>
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              {isPlaying ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                  <span className="text-emerald-700">جارٍ التشغيل الصوتي...</span>
                </>
              ) : isPaused ? (
                <span className="text-amber-700">متوقف مؤقتاً</span>
              ) : !supportsSpeech ? (
                <span className="text-rose-700">متصفحك لا يدعم النطق الصوتي المدمج.</span>
              ) : (
                <span>النص مخفي أثناء الحل ويظهر بعد الإجابة.</span>
              )}
            </span>
          </div>

          {/* Live Speech Progress Bar */}
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="تقدم تشغيل المقطع الصوتي"
          >
            <div
              className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : hasAudioUrl && audioFailed ? (
        /* Graceful fallback when hosted audio fails to load and no fallback script is available */
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-semibold text-amber-950 sm:flex-row sm:items-center sm:text-sm"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>تعذّر تحميل الملف الصوتي حالياً. يمكنك إعادة المحاولة أو متابعة التدريب.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAudioFailed(false);
              setAudioRetryCount((prev) => prev + 1);
            }}
            aria-label="إعادة محاولة تحميل الصوت"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        /* Clear user alert when both audio_url and listening_script are empty */
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-semibold text-amber-950 sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>لا يتوفر مقطع صوتي أو نص مسموع لهذا السؤال حالياً.</span>
        </div>
      )}

      {/* Optional transcript toggle ONLY in learning mode ("تعلّم") — never in evaluation ("قياس الاستماع") */}
      {!strictEvaluationMode && !revealScript && allowOptionalTranscript && hasScript ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setLearningTranscriptOpen((prev) => !prev)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>
              {learningTranscriptOpen
                ? 'إخفاء نص الاستماع (وضع التعلّم)'
                : 'إظهار نص الاستماع اختيارياً (وضع التعلّم)'}
            </span>
          </button>
        </div>
      ) : null}

      {/* Transcript: Strictly hidden during evaluation/practice, revealed after answering or optionally in learning mode */}
      {(revealScript || fallbackTranscriptOpen || (!strictEvaluationMode && allowOptionalTranscript && learningTranscriptOpen)) && hasScript ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-text)]">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>نص الاستماع (Listening Script)</span>
          </div>
          <p
            dir="ltr"
            className="whitespace-pre-line break-words font-en text-left text-xs leading-relaxed text-slate-800 sm:text-sm"
          >
            {cleanScript}
          </p>
        </div>
      ) : null}
    </div>
  );
}
