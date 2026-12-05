import { useEffect, useRef, useState } from 'react';
import { FileText, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';

export interface SmartListeningPlayerProps {
  audioUrl?: string | null;
  listeningScript?: string | null;
  /** Keep listening_script strictly hidden while answering; set true only after submission/review */
  revealScript?: boolean;
}

type PlaybackSpeed = 0.85 | 1.0;

/**
 * SmartListeningPlayer for STEP Listening Comprehension:
 * - Plays hosted `audioUrl` if provided, OR synthesizes clear English speech via Web Speech API
 *   using `listeningScript` with selectable 0.85x / 1.0x speed.
 * - Strictly hides `listeningScript` during active solving (`revealScript = false`),
 *   and reveals the transcript cleanly alongside the explanation once answered (`revealScript = true`).
 */
export function SmartListeningPlayer({
  audioUrl,
  listeningScript,
  revealScript = false,
}: SmartListeningPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const hasAudioFile = Boolean(audioUrl && audioUrl.trim().length > 0);
  const hasScript = Boolean(listeningScript && listeningScript.trim().length > 0);
  const supportsSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  // Stop speech synthesis cleanly on unmount or when switching questions
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [audioUrl, listeningScript]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  if (!hasAudioFile && !hasScript) {
    return null;
  }

  function speakScript(rate: PlaybackSpeed) {
    if (!supportsSpeech || !listeningScript) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(listeningScript);
    utterance.lang = 'en-US';
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  function handleToggleSpeech() {
    if (!supportsSpeech) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      speakScript(speed);
    }
  }

  function handleReplayAudio() {
    if (hasAudioFile && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().catch(() => {});
      return;
    }
    speakScript(speed);
  }

  function handleSpeedChange(nextSpeed: PlaybackSpeed) {
    setSpeed(nextSpeed);
    if (!hasAudioFile && isSpeaking) {
      speakScript(nextSpeed);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/55 ps-4 pe-4 py-3.5 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--brand-text)] sm:text-sm">
          <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>مشغّل الاستماع الذكي (STEP Listening)</span>
        </span>

        {/* Speed Selector (0.85x / 1.0x) + Replay */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-[var(--brand-border)] bg-white p-0.5">
            {([0.85, 1.0] as PlaybackSpeed[]).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedChange(rate)}
                className={[
                  'min-h-[34px] rounded-lg px-2.5 font-mono text-xs font-bold transition-colors',
                  speed === rate
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-slate-600 hover:bg-slate-100',
                ].join(' ')}
              >
                {rate === 1 ? '1.0x' : '0.85x'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReplayAudio}
            aria-label="إعادة تشغيل المقطع الصوتي"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--brand-border)] bg-white px-2.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة</span>
          </button>
        </div>
      </div>

      {/* Mode A: Direct Audio File */}
      {hasAudioFile && audioUrl ? (
        <audio
          ref={audioRef}
          key={audioUrl}
          controls
          preload="metadata"
          src={audioUrl}
          className="h-10 w-full"
        >
          متصفحك لا يدعم تشغيل الصوت.
        </audio>
      ) : (
        /* Mode B: Built-in English Web Speech API Synthesis */
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--brand-border)]/70 bg-white px-3.5 py-2.5">
          <button
            type="button"
            disabled={!supportsSpeech}
            onClick={handleToggleSpeech}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 sm:text-sm"
          >
            {isSpeaking ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>إيقاف الصوت</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>استمع للمقطع الصوتي</span>
              </>
            )}
          </button>

          <span className="text-xs font-medium text-slate-500">
            {!supportsSpeech
              ? 'متصفحك لا يدعم النطق الصوتي المدمج.'
              : isSpeaking
                ? 'جارٍ التشغيل بصوت إنجليزي واضح...'
                : 'النص مخفي أثناء الحل ويظهر تلقائياً مع الشرح بعد الإجابة.'}
          </span>
        </div>
      )}

      {/* Transcript: Strictly hidden during solving, revealed after answering */}
      {revealScript && hasScript && listeningScript ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-text)]">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>نص الاستماع (Listening Script)</span>
          </div>
          <p
            dir="ltr"
            className="whitespace-pre-line font-en text-left text-xs leading-relaxed text-slate-800 sm:text-sm"
          >
            {listeningScript}
          </p>
        </div>
      ) : null}
    </div>
  );
}
