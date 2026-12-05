import { useEffect, useRef, useState } from 'react';
import { FileText, Play, RotateCcw, Square, Volume2 } from 'lucide-react';

export interface SmartListeningPlayerProps {
  audioUrl?: string | null;
  listeningScript?: string | null;
  /** Keep listening_script strictly hidden while answering; set true only after submission/review */
  revealScript?: boolean;
}

type PlaybackSpeed = 0.85 | 0.95 | 1.0;

/**
 * SmartListeningPlayer for STEP Listening Comprehension:
 * - Plays hosted `audioUrl` via `<audio>` when valid; if `audioUrl` is missing or fails to load,
 *   automatically falls back to the browser's built-in Web Speech API (`en-US` / `en-GB`, default rate 0.95).
 * - Displays clear active-playing indicator, live progress bar, and Play / Stop / Replay controls.
 * - Strictly hides `listeningScript` during active solving (`revealScript = false`),
 *   and reveals the transcript cleanly alongside the explanation once answered (`revealScript = true`).
 */
export function SmartListeningPlayer({
  audioUrl,
  listeningScript,
  revealScript = false,
}: SmartListeningPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const [speed, setSpeed] = useState<PlaybackSpeed>(0.95);
  const [audioFailed, setAudioFailed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const cleanAudioUrl = audioUrl?.trim() || '';
  const cleanScript = listeningScript?.trim() || '';
  const useAudioElement = Boolean(cleanAudioUrl) && !audioFailed;
  const hasScript = Boolean(cleanScript);

  const supportsSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  // Reset error & speech state whenever the question's audio/script changes
  useEffect(() => {
    setAudioFailed(false);
    setIsSpeaking(false);
    setProgressPct(0);
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [cleanAudioUrl, cleanScript]);

  // Load English TTS voices (handles async voice loading in Chrome/Edge/Safari)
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

  // Cleanup speech & timer on unmount
  useEffect(() => {
    return () => {
      if (progressTimerRef.current !== null) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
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

  if (!cleanAudioUrl && !hasScript) {
    return null;
  }

  function clearProgressTimer() {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }

  function stopSpeech() {
    clearProgressTimer();
    if (supportsSpeech) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setProgressPct(0);
  }

  function speakScript(rate: PlaybackSpeed) {
    if (!supportsSpeech || !cleanScript) return;
    clearProgressTimer();
    window.speechSynthesis.cancel();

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
      utterance.lang = preferredVoice.lang;
    }

    // Estimate speaking duration (~145 words/min adjusted by speed) for smooth fallback progress bar
    const wordCount = Math.max(1, cleanScript.split(/\s+/).length);
    const estimatedMs = Math.max(2000, ((wordCount / 2.4) / rate) * 1000);
    const startedAt = Date.now();

    utterance.onstart = () => {
      setIsSpeaking(true);
      setProgressPct(4);
      clearProgressTimer();
      progressTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const pct = Math.min(96, Math.round((elapsed / estimatedMs) * 100));
        setProgressPct((prev) => Math.max(prev, pct));
      }, 200);
    };

    utterance.onboundary = (event) => {
      if (typeof event.charIndex === 'number' && cleanScript.length > 0) {
        const pct = Math.min(98, Math.round((event.charIndex / cleanScript.length) * 100));
        setProgressPct((prev) => Math.max(prev, pct));
      }
    };

    utterance.onend = () => {
      clearProgressTimer();
      setIsSpeaking(false);
      setProgressPct(100);
    };

    utterance.onerror = () => {
      clearProgressTimer();
      setIsSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
  }

  function handleReplay() {
    if (useAudioElement && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().catch(() => {
        if (hasScript) {
          setAudioFailed(true);
          speakScript(speed);
        }
      });
      return;
    }
    speakScript(speed);
  }

  function handleSpeedChange(nextSpeed: PlaybackSpeed) {
    setSpeed(nextSpeed);
    if (!useAudioElement && isSpeaking) {
      speakScript(nextSpeed);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/55 ps-4 pe-4 py-3.5 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--brand-text)] sm:text-sm">
          <Volume2
            className={`h-4 w-4 shrink-0 ${isSpeaking ? 'animate-pulse text-[var(--brand-primary)]' : ''}`}
            aria-hidden="true"
          />
          <span>مشغّل الاستماع الذكي (STEP Listening)</span>
        </span>

        {/* Speed Selector (0.85x / 0.95x / 1.0x) + Replay */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-[var(--brand-border)] bg-white p-0.5">
            {([0.85, 0.95, 1.0] as PlaybackSpeed[]).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedChange(rate)}
                className={[
                  'min-h-[34px] rounded-lg px-2 font-mono text-xs font-bold transition-colors',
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
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--brand-border)] bg-white px-2.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة</span>
          </button>
        </div>
      </div>

      {/* Mode A: Direct Audio File (auto-falls back to TTS on load error) */}
      {useAudioElement ? (
        <audio
          ref={audioRef}
          key={cleanAudioUrl}
          controls
          preload="metadata"
          src={cleanAudioUrl}
          onError={() => setAudioFailed(true)}
          className="h-10 w-full"
        >
          متصفحك لا يدعم تشغيل الصوت.
        </audio>
      ) : hasScript ? (
        /* Mode B: Built-in English Web Speech API Synthesis */
        <div className="space-y-2.5 rounded-xl border border-[var(--brand-border)]/70 bg-white px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              {isSpeaking ? (
                <button
                  type="button"
                  onClick={stopSpeech}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-700 sm:text-sm"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>إيقاف</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!supportsSpeech}
                  onClick={() => speakScript(speed)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 sm:text-sm"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>تشغيل المقطع الصوتي</span>
                </button>
              )}

              <button
                type="button"
                disabled={!supportsSpeech}
                onClick={() => speakScript(speed)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة التشغيل</span>
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              {isSpeaking ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                  <span className="text-emerald-700">جارٍ التشغيل الصوتي...</span>
                </>
              ) : !supportsSpeech ? (
                <span>متصفحك لا يدعم النطق الصوتي المدمج.</span>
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
      ) : (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          تعذّر تحميل الملف الصوتي لهذا السؤال حالياً.
        </p>
      )}

      {/* Transcript: Strictly hidden during solving, revealed with explanation after answering */}
      {revealScript && hasScript ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-text)]">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>نص الاستماع (Listening Script)</span>
          </div>
          <p
            dir="ltr"
            className="whitespace-pre-line font-en text-left text-xs leading-relaxed text-slate-800 sm:text-sm"
          >
            {cleanScript}
          </p>
        </div>
      ) : null}
    </div>
  );
}
