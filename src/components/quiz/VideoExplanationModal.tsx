import { PlayCircle } from 'lucide-react';
import { Button, Modal } from '../ui';

export interface VideoExplanationModalProps {
  videoUrl: string | null;
  title?: string;
  isOpen: boolean;
  onClose: () => void;
}

function isUnsupportedVideoHost(rawUrl: string): boolean {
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

export function VideoExplanationModal({
  videoUrl,
  title = 'الشرح بالفيديو',
  isOpen,
  onClose,
}: VideoExplanationModalProps) {
  const cleanUrl = videoUrl?.trim() || '';
  if (!cleanUrl || isUnsupportedVideoHost(cleanUrl)) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description="يمكنك مشاهدة الشرح والعودة مباشرة لإكمال جلستك دون فقدان تقدمك."
      size="lg"
      footer={
        <div className="flex w-full justify-end">
          <Button variant="primary" onClick={onClose}>
            إغلاق والعودة للسؤال
          </Button>
        </div>
      }
    >
      <div className="mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-2xl bg-[#F8FAFC] shadow-sm ring-1 ring-slate-200/80">
        <video
          src={cleanUrl}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          className="h-full w-full bg-[#F8FAFC] object-contain"
        >
          متصفحك لا يدعم تشغيل هذا الفيديو.
        </video>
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
