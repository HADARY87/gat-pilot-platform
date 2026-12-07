import type { HTMLAttributes } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

export interface TimerBadgeProps extends HTMLAttributes<HTMLDivElement> {
  seconds: number;
  targetSeconds?: number;
  mode?: 'elapsed' | 'countdown';
  label?: string;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * RTL-safe timer badge for per-question Speed/Accuracy tracking (`elapsed`)
 * and Qiyas CBT Simulator section countdowns (`countdown`).
 * Isolates `MM:SS` in `dir="ltr"` + `tabular-nums` to prevent RTL digit swap.
 */
export function TimerBadge({
  seconds,
  targetSeconds,
  mode = 'elapsed',
  label,
  className = '',
  ...rest
}: TimerBadgeProps) {
  let tone: 'calm' | 'warning' | 'danger' = 'calm';

  if (mode === 'countdown') {
    if (seconds <= 30) {
      tone = 'danger';
    } else if (seconds <= 120) {
      tone = 'warning';
    }
  } else if (targetSeconds && targetSeconds > 0) {
    if (seconds > targetSeconds) {
      tone = 'danger';
    } else if (seconds >= targetSeconds * 0.8) {
      tone = 'warning';
    }
  }

  const toneClasses: Record<typeof tone, string> = {
    calm: 'border-slate-200 bg-slate-100 text-slate-800',
    warning: 'border-amber-300 bg-amber-50 text-amber-900',
    danger: 'border-rose-300 bg-rose-50 text-rose-900',
  };

  const isCriticalCountdown = mode === 'countdown' && seconds <= 30 && seconds > 0;

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={mode === 'countdown' ? 'الوقت المتبقي' : 'الزمن المستغرق'}
      className={[
        'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border ps-2.5 pe-2.5 py-1 text-xs font-bold sm:min-h-[38px] sm:gap-2 sm:ps-3 sm:pe-3 sm:py-1.5 sm:text-sm transition-colors',
        toneClasses[tone],
        isCriticalCountdown ? 'animate-pulse' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {tone === 'danger' ? (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
      ) : (
        <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
      )}

      {label ? <span className="hidden font-medium opacity-85 sm:inline">{label}</span> : null}

      <span
        dir="ltr"
        style={{ unicodeBidi: 'isolate' }}
        className="font-mono text-xs font-bold tabular-nums tracking-tight sm:text-sm"
      >
        {formatClock(seconds)}
      </span>

      {mode === 'elapsed' && targetSeconds ? (
        <span
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="text-[10px] font-medium opacity-70 tabular-nums sm:text-[11px]"
        >
          / {formatClock(targetSeconds)}
        </span>
      ) : null}
    </div>
  );
}
