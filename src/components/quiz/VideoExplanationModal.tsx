import { ExternalLink, PlayCircle } from 'lucide-react';
import { Button, Modal } from '../ui';

export interface VideoExplanationModalProps {
  videoUrl: string | null;
  title?: string;
  isOpen: boolean;
  onClose: () => void;
}

type ResolvedVideo =
  | { kind: 'iframe'; src: string }
  | { kind: 'video'; src: string };

/**
 * Resolves YouTube, Bunny.net, Cloudflare Stream, Vimeo, or direct HTML5/HLS URLs
 * into a clean embeddable player configuration.
 */
export function resolveVideoPlayerSource(rawUrl: string): ResolvedVideo {
  const trimmed = rawUrl.trim();

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();

    // 1. YouTube (watch?v=, youtu.be/, shorts/, embed/)
    if (host.includes('youtube.com') || host === 'youtu.be' || host.includes('youtube-nocookie.com')) {
      let videoId: string | null = null;
      if (host === 'youtu.be') {
        videoId = url.pathname.replace(/^\/+/, '').split('/')[0] || null;
      } else if (url.pathname.startsWith('/embed/')) {
        videoId = url.pathname.split('/embed/')[1]?.split('/')[0] || null;
      } else if (url.pathname.startsWith('/shorts/')) {
        videoId = url.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      } else {
        videoId = url.searchParams.get('v');
      }

      if (videoId) {
        return {
          kind: 'iframe',
          src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1`,
        };
      }
    }

    // 2. Bunny.net Stream / Cloudflare Stream / Vimeo iframe players
    if (
      host.includes('mediadelivery.net') ||
      host.includes('videodelivery.net') ||
      host.includes('cloudflarestream.com') ||
      host.includes('player.vimeo.com')
    ) {
      return { kind: 'iframe', src: trimmed };
    }
  } catch {
    // Fall through to native video element
  }

  // 3. Direct HTML5 video or HLS stream (.mp4, .webm, .m3u8)
  return { kind: 'video', src: trimmed };
}

export function VideoExplanationModal({
  videoUrl,
  title = 'الشرح بالفيديو',
  isOpen,
  onClose,
}: VideoExplanationModalProps) {
  if (!videoUrl) {
    return null;
  }

  const resolved = resolveVideoPlayerSource(videoUrl);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description="يمكنك مشاهدة الشرح والعودة مباشرة لإكمال جلستك دون فقدان تقدمك."
      size="lg"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>فتح في نافذة خارجية</span>
          </a>
          <Button variant="primary" onClick={onClose}>
            إغلاق والعودة للسؤال
          </Button>
        </div>
      }
    >
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-inner">
        {resolved.kind === 'iframe' ? (
          <iframe
            src={resolved.src}
            title={title}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <video
            src={resolved.src}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full"
          >
            متصفحك لا يدعم تشغيل هذا الفيديو.
          </video>
        )}
      </div>
    </Modal>
  );
}

export interface WatchVideoButtonProps {
  onClick: () => void;
}

export function WatchVideoButton({ onClick }: WatchVideoButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)] px-4 py-2 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-primary)] hover:text-white sm:text-sm"
    >
      <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>شاهد الشرح بالفيديو 🎬</span>
    </button>
  );
}
