import { useEffect, useState } from 'react';

export interface LiteSkillVideoPlayerProps {
  videoUrl: string;
  startSec?: number | null;
  endSec?: number | null;
  title?: string;
  watermarkText?: string | null;
}

/**
 * Detects direct progressive video files (e.g. Cloudflare R2 `.../videos/skills/quant-powers.mp4`),
 * ignoring any query string or hash.
 */
export function isDirectMp4Url(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    return new URL(trimmed).pathname.toLowerCase().endsWith('.mp4');
  } catch {
    return /\.mp4(?:[?#].*)?$/i.test(trimmed);
  }
}

function isUnsupportedExternalVideoHost(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl.trim()).hostname.replace(/^www\./, '').toLowerCase();
    return (
      host === 'youtu.be' ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    );
  } catch {
    return false;
  }
}

const WATERMARK_POSITIONS = [
  'top-3 start-3',
  'top-3 end-3',
  'bottom-10 start-4',
  'bottom-10 end-4',
] as const;

/**
 * Platform Skill Video Player:
 * - Plays platform-hosted videos (`video_url`, e.g. Cloudflare R2 `.mp4`) via native HTML5 `<video>`
 *   inside a square container with `controls playsInline preload="metadata" controlsList="nodownload"`.
 * - Keeps the floating translucent `pointer-events-none` student watermark.
 */
export function LiteSkillVideoPlayer({
  videoUrl,
  startSec = 0,
  endSec = null,
  title = 'شرح القاعدة بالفيديو',
  watermarkText,
}: LiteSkillVideoPlayerProps) {
  const [wmIndex, setWmIndex] = useState(0);

  const cleanVideoUrl = videoUrl.trim();
  const isPlayable = Boolean(cleanVideoUrl) && !isUnsupportedExternalVideoHost(cleanVideoUrl);
  const cleanWatermark = watermarkText?.trim() || '';

  // Gently shift watermark corner every 9 seconds while active
  const watermarkActive = isPlayable && Boolean(cleanWatermark);
  useEffect(() => {
    if (!watermarkActive) return;
    const id = window.setInterval(() => {
      setWmIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [watermarkActive]);

  if (!isPlayable) {
    return null;
  }

  const hasStart = typeof startSec === 'number' && startSec > 0;
  const hasEnd = typeof endSec === 'number' && endSec > 0 && (!hasStart || endSec > (startSec ?? 0));

  const watermarkOverlay = cleanWatermark ? (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 select-none rounded-md bg-slate-950/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-white/45 transition-all duration-700 ${WATERMARK_POSITIONS[wmIndex]}`}
    >
      {cleanWatermark}
    </div>
  ) : null;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-2xl bg-[#F8FAFC] shadow-sm ring-1 ring-slate-200/80">
      <video
        key={cleanVideoUrl}
        src={cleanVideoUrl}
        title={title}
        aria-label={title}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={(e) => {
          if (hasStart) e.currentTarget.currentTime = startSec as number;
        }}
        onTimeUpdate={(e) => {
          if (hasEnd && e.currentTarget.currentTime >= (endSec as number)) {
            e.currentTarget.pause();
          }
        }}
        className="h-full w-full bg-[#F8FAFC] object-contain"
      >
        متصفحك لا يدعم تشغيل الفيديو.
      </video>
      {watermarkOverlay}
    </div>
  );
}
