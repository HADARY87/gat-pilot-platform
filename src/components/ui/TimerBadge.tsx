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
      className={[
        'inline-flex min-h-[38px] items-center gap-2 rounded-xl border ps-3 pe-3 py-1.5 text-xs font-bold sm:text-sm transition-colors',
        toneClasses[tone],
        isCriticalCountdown ? 'animate-pulse' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {tone === 'danger' ? (
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}

      {label ? <span className="font-medium opacity-85">{label}</span> : null}

      <span
        dir="ltr"
        style={{ unicodeBidi: 'isolate' }}
        className="font-mono text-sm font-bold tabular-nums tracking-tight"
      >
        {formatClock(seconds)}
      </span>

      {mode === 'elapsed' && targetSeconds ? (
        <span
          dir="ltr"
          style={{ unicodeBidi: 'isolate' }}
          className="text-[11px] font-medium opacity-70 tabular-nums"
        >
          / {formatClock(targetSeconds)}
        </span>
      ) : null}
    </div>
  );
}
