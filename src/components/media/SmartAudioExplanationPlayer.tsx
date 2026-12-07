import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';

export interface SmartAudioExplanationPlayerProps {
  /** Priority Layer 1: Direct MP3/M4A URL on Cloudflare R2 (100% iOS Safari & Android compatible) */
  audioUrl?: string | null;
  /** Layer 2 Fallback: Plain/LaTeX explanation text spoken via Web Speech API when audioUrl is absent */
  fallbackText?: string | null;
  /** Target language (`ar-SA` for GAT, `en-US` for STEP) */
  audioLang?: string | null;
}

type AudioSpeed = 1 | 1.25 | 1.5;

const SPEED_OPTIONS: readonly AudioSpeed[] = [1, 1.25, 1.5];

/**
 * Cleans LaTeX math symbols & markdown before handing text to Web Speech API
 * so TTS reads cleanly in Arabic or English without spelling backslashes.
 */
export function sanitizeMathForSpeech(raw: string, isEnglish: boolean): string {
  return raw
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, isEnglish ? '$1 over $2' : '$1 على $2')
    .replace(/\\sqrt\{([^}]+)\}/g, isEnglish ? 'square root of $1' : 'الجذر التربيعي لـ $1')
    .replace(/\\times/g, isEnglish ? ' times ' : ' ضرب ')
    .replace(/\\div/g, isEnglish ? ' divided by ' : ' قسمة ')
    .replace(/\\pi/g, isEnglish ? ' pi ' : ' ط ')
    .replace(/\\le/g, isEnglish ? ' less than or equal to ' : ' أصغر من أو يساوي ')
    .replace(/\\ge/g, isEnglish ? ' greater than or equal to ' : ' أكبر من أو يساوي ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}^_~`#*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Dual-Layer Cross-Device Audio Explanation Player:
 * - Layer 1 (Priority): HTML `<audio>` for compressed R2 MP3/M4A with Play/Pause, progress bar & 1x/1.25x/1.5x speed.
 * - Layer 2 (Instant Fallback): Error-safe `window.speechSynthesis` using `audioLang` (`ar-SA` / `en-US`)
 *   after cleaning LaTeX math symbols.
 */
export function SmartAudioExplanationPlayer({
  audioUrl,
  fallbackText,
  audioLang = 'ar-SA',
}: SmartAudioExplanationPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakDelayRef = useRef<number | null>(null);

  const [audioFailed, setAudioFailed] = useState(false);
  const [speed, setSpeed] = useState<AudioSpeed>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const cleanAudioUrl = audioUrl?.trim() || '';
  const useDirectAudio = Boolean(cleanAudioUrl && !audioFailed);
  const targetLang = (audioLang || 'ar-SA').trim();
  const isEnglish = targetLang.toLowerCase().startsWith('en');

  const spokenText = useMemo(
    () => (fallbackText ? sanitizeMathForSpeech(fallbackText, isEnglish) : ''),
    [fallbackText, isEnglish]
  );

  const supportsSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  // Reset cleanly when source changes
  useEffect(() => {
    setAudioFailed(false);
    setIsPlaying(false);
    setProgressPct(0);
    if (speakDelayRef.current !== null) {
      window.clearTimeout(speakDelayRef.current);
      speakDelayRef.current = null;
    }
    if (supportsSpeech) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser quirks
      }
    }
  }, [cleanAudioUrl, spokenText, supportsSpeech]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (speakDelayRef.current !== null) {
        window.clearTimeout(speakDelayRef.current);
      }
      if (supportsSpeech) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [supportsSpeech]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  if (!cleanAudioUrl && !spokenText) {
    return null;
  }

  function stopPlayback() {
    if (useDirectAudio && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (supportsSpeech) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsPlaying(false);
    setProgressPct(0);
  }

  function startSpeech(rate: AudioSpeed) {
    if (!supportsSpeech || !spokenText) return;
    try {
      window.speechSynthesis.cancel();
      if (speakDelayRef.current !== null) {
        window.clearTimeout(speakDelayRef.current);
      }
      speakDelayRef.current = window.setTimeout(() => {
        try {
          const utterance = new SpeechSynthesisUtterance(spokenText);
          utterance.lang = targetLang;
          utterance.rate = rate;

          const voices = window.speechSynthesis.getVoices();
          const langPrefix = isEnglish ? 'en' : 'ar';
          const preferredVoice =
            voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
            voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
          if (preferredVoice) {
            utterance.voice = preferredVoice;
          }

          utterance.onstart = () => {
            setIsPlaying(true);
            setProgressPct(10);
          };
          utterance.onboundary = (ev) => {
            if (typeof ev.charIndex === 'number' && spokenText.length > 0) {
              setProgressPct(Math.min(98, Math.round((ev.charIndex / spokenText.length) * 100)));
            }
          };
          utterance.onend = () => {
            setIsPlaying(false);
            setProgressPct(100);
          };
          utterance.onerror = () => {
            setIsPlaying(false);
          };

          window.speechSynthesis.speak(utterance);
        } catch {
          setIsPlaying(false);
        }
      }, 40);
    } catch {
      setIsPlaying(false);
    }
  }

  function handleTogglePlay() {
    if (useDirectAudio && audioRef.current) {
      if (!audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
        return;
      }
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().then(
        () => setIsPlaying(true),
        () => {
          setAudioFailed(true);
          if (supportsSpeech && spokenText) {
            startSpeech(speed);
          }
        }
      );
      return;
    }

    if (!supportsSpeech || !spokenText) return;

    if (isPlaying) {
      stopPlayback();
    } else {
      startSpeech(speed);
    }
  }

  function handleSpeedSelect(nextSpeed: AudioSpeed) {
    setSpeed(nextSpeed);
    if (!useDirectAudio && isPlaying) {
      startSpeech(nextSpeed);
    }
  }

  if (!useDirectAudio && !supportsSpeech) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        الشرح الصوتي التلقائي غير مدعوم في هذا المتصفح حالياً؛ يمكنك قراءة الشرح النصي أعلاه.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-teal-200/80 bg-teal-50/50 px-3.5 py-3 text-start">
      {useDirectAudio ? (
        <audio
          ref={audioRef}
          src={cleanAudioUrl}
          preload="none"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setProgressPct(100);
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.duration && Number.isFinite(el.duration) && el.duration > 0) {
              setProgressPct(Math.round((el.currentTime / el.duration) * 100));
            }
          }}
          onError={() => {
            setAudioFailed(true);
            setIsPlaying(false);
          }}
          className="hidden"
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'إيقاف الشرح الصوتي' : 'استمع للشرح الصوتي'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary,#059669)] px-3.5 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إيقاف مؤقت</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>🔊 استمع للشرح</span>
              </>
            )}
          </button>

          {isPlaying ? (
            <button
              type="button"
              onClick={stopPlayback}
              aria-label="إيقاف الصوت نهائياً"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>إيقاف</span>
            </button>
          ) : null}
        </div>

        {/* Speed Controls: 1x / 1.25x / 1.5x */}
        <div className="flex items-center gap-1.5">
          <Volume2
            className={`h-4 w-4 shrink-0 text-teal-700 ${isPlaying ? 'animate-pulse' : ''}`}
            aria-hidden="true"
          />
          <div className="inline-flex items-center rounded-lg border border-teal-200 bg-white p-0.5">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                aria-label={`سرعة الصوت ${rate}x`}
                onClick={() => handleSpeedSelect(rate)}
                className={[
                  'min-h-[30px] rounded-md px-2 font-mono text-[11px] font-bold transition-colors',
                  speed === rate
                    ? 'bg-[var(--brand-primary,#059669)] text-white'
                    : 'text-slate-600 hover:bg-slate-100',
                ].join(' ')}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-teal-200/70"
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="تقدم الشرح الصوتي"
      >
        <div
          className="h-full rounded-full bg-[var(--brand-primary,#059669)] transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
