import { useEffect, useMemo, useState } from 'react';
import { Play, Video } from 'lucide-react';

export interface LiteSkillVideoPlayerProps {
  videoUrl: string;
  startSec?: number | null;
  endSec?: number | null;
  title?: string;
  watermarkText?: string | null;
}

/**
 * Extracts a 11-char YouTube video ID from watch, share, shorts, or embed URLs.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && id.length >= 6 ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam) return vParam;

      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
      ) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }
  return null;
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

function buildYouTubeEmbedUrl(videoId: string, startSec?: number | null, endSec?: number | null): string {
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });

  if (typeof startSec === 'number' && startSec > 0) {
    params.set('start', String(Math.floor(startSec)));
  }
  if (typeof endSec === 'number' && endSec > 0 && (!startSec || endSec > startSec)) {
    params.set('end', String(Math.floor(endSec)));
  }

  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
}

const WATERMARK_POSITIONS = [
  'top-3 start-3',
  'top-3 end-3',
  'bottom-10 start-4',
  'bottom-10 end-4',
] as const;

/**
 * Skill Video Player (auto-detects source type from `videoUrl`):
 * - Direct `.mp4` (Cloudflare R2 from video-factory): native HTML5 `<video>` inside a square
 *   container with `controls playsInline preload="metadata" controlsList="nodownload"`
 *   for clean iOS Safari / Android Chrome / Desktop playback.
 * - YouTube: Lite Facade — only a lightweight `hqdefault.jpg` thumbnail until the student
 *   clicks Play (saves ~1.1MB of YouTube player scripts), with `startSec` / `endSec` segments.
 * - Both modes keep the floating translucent `pointer-events-none` student watermark.
 */
export function LiteSkillVideoPlayer({
  videoUrl,
  startSec = 0,
  endSec = null,
  title = 'شرح القاعدة بالفيديو',
  watermarkText,
}: LiteSkillVideoPlayerProps) {
  const [isActivated, setIsActivated] = useState(false);
  const [wmIndex, setWmIndex] = useState(0);

  const ytId = useMemo(() => extractYouTubeVideoId(videoUrl), [videoUrl]);
  const isMp4 = useMemo(() => !ytId && isDirectMp4Url(videoUrl), [ytId, videoUrl]);
  const cleanWatermark = watermarkText?.trim() || '';

  useEffect(() => {
    setIsActivated(false);
  }, [videoUrl, startSec, endSec]);

  // Gently shift watermark corner every 9 seconds while active (MP4 player is always active)
  const watermarkActive = (isActivated || isMp4) && Boolean(cleanWatermark);
  useEffect(() => {
    if (!watermarkActive) return;
    const id = window.setInterval(() => {
      setWmIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [watermarkActive]);

  if (!videoUrl.trim()) {
    return null;
  }

  const watermarkOverlay = cleanWatermark ? (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 select-none rounded-md bg-slate-950/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-white/45 transition-all duration-700 ${WATERMARK_POSITIONS[wmIndex]}`}
    >
      {cleanWatermark}
    </div>
  ) : null;

  // ── Direct MP4 (Cloudflare R2) → native HTML5 player in a square frame ──
  if (isMp4) {
    const hasStart = typeof startSec === 'number' && startSec > 0;
    const hasEnd = typeof endSec === 'number' && endSec > 0 && (!hasStart || endSec > (startSec ?? 0));

    return (
      <div className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-2xl bg-[#F8FAFC] shadow-sm ring-1 ring-slate-200/80">
        <video
          key={videoUrl}
          src={videoUrl}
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

  const embedUrl = ytId ? buildYouTubeEmbedUrl(ytId, startSec, endSec) : null;
  const thumbnailUrl = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-xs">
      {isActivated ? (
        embedUrl ? (
          <iframe
            src={embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <video
            src={videoUrl}
            controls
            autoPlay
            playsInline
            className="h-full w-full object-contain"
          >
            متصفحك لا يدعم تشغيل الفيديو.
          </video>
        )
      ) : (
        <button
          type="button"
          onClick={() => setIsActivated(true)}
          aria-label={`تشغيل فيديو: ${title}`}
          className="group relative flex h-full w-full items-center justify-center overflow-hidden text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
        >
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={title}
              loading="lazy"
              className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-800 text-slate-300">
              <Video className="h-10 w-10" aria-hidden="true" />
              <span className="text-xs font-bold">{title}</span>
            </div>
          )}

          {/* Dark subtle gradient for play button contrast */}
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent"
            aria-hidden="true"
          />

          {/* Centered Play Button */}
          <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-primary,#059669)] text-white shadow-lg ring-4 ring-white/25 transition-transform duration-200 group-hover:scale-110">
            <Play className="h-6 w-6 fill-current ms-0.5" aria-hidden="true" />
          </span>

          {/* Bottom Caption */}
          <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2 text-start">
            <span className="truncate rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-xs">
              {title}
            </span>
            {typeof startSec === 'number' && startSec > 0 ? (
              <span
                dir="ltr"
                className="shrink-0 rounded-lg bg-slate-950/70 px-2 py-1 font-mono text-[11px] font-semibold text-emerald-300"
              >
                {Math.floor(startSec / 60)}:{String(Math.floor(startSec % 60)).padStart(2, '0')}
              </span>
            ) : null}
          </div>
        </button>
      )}

      {/* Subtle Floating Anti-Leak Watermark Overlay */}
      {watermarkOverlay}
    </div>
  );
}
