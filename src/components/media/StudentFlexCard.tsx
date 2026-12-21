import { useState } from 'react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { Award, Check, Download, Share2, Sparkles, X } from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { formatStudentDisplayName } from '../../lib/privacy';
import { Button } from '../ui';

export interface StudentFlexCardProps {
  isOpen: boolean;
  onClose: () => void;
  achievementTitleAr: string;
  examTitleAr: string;
  accuracyPct: number;
  avgSpeedSec?: number | null;
  readinessPct?: number | null;
  studentName?: string | null;
}

/**
 * Generates a vertical Story-sized (1080x1920) PNG via HTML5 Canvas
 * so the student can save or share their achievement on their own terms.
 */
async function renderFlexCardPng(params: {
  achievementTitleAr: string;
  examTitleAr: string;
  accuracyPct: number;
  avgSpeedSec?: number | null;
  readinessPct?: number | null;
  studentName?: string | null;
  arabicNotation?: boolean;
}): Promise<Blob | null> {
  const fmt = (value: string) =>
    value;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Bright iPad Studio paper background
  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, '#FAF8F5');
  grad.addColorStop(1, '#EFF6FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle dot grid
  ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
  for (let x = 48; x < 1080; x += 48) {
    for (let y = 48; y < 1920; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main white card
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  ctx.beginPath();
  ctx.roundRect(96, 220, 888, 1420, 56);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top emerald pill
  ctx.fillStyle = '#ECFDF5';
  ctx.beginPath();
  ctx.roundRect(330, 310, 420, 74, 37);
  ctx.fill();
  ctx.fillStyle = '#059669';
  ctx.font = '700 32px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('منصة الصفوة التعليمية', 540, 358);

  // Achievement title
  ctx.fillStyle = '#090D16';
  ctx.font = '800 54px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(fmt(params.achievementTitleAr).slice(0, 34), 540, 530);

  ctx.fillStyle = '#475569';
  ctx.font = '600 34px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(params.examTitleAr, 540, 600);

  // Hero metric circle
  ctx.fillStyle = '#ECFDF5';
  ctx.beginPath();
  ctx.arc(540, 880, 185, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.fillStyle = '#059669';
  ctx.font = params.arabicNotation
    ? '800 104px "IBM Plex Sans Arabic", sans-serif'
    : '800 108px Inter, sans-serif';
  ctx.fillText(fmt(`${Math.round(params.accuracyPct)}%`), 540, 905);
  ctx.fillStyle = '#065F46';
  ctx.font = '700 30px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('دقة الإنجاز', 540, 970);

  // Secondary stats row
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(170, 1150, 740, 180, 32);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.font = params.arabicNotation
    ? '800 42px "IBM Plex Sans Arabic", sans-serif'
    : '800 44px Inter, sans-serif';
  const speedText =
    typeof params.avgSpeedSec === 'number' && params.avgSpeedSec > 0
      ? params.arabicNotation
        ? fmt(`${Math.round(params.avgSpeedSec)} ث`)
        : `${Math.round(params.avgSpeedSec)}s`
      : 'سريع ✓';
  const readyText =
    typeof params.readinessPct === 'number' ? fmt(`${Math.round(params.readinessPct)}%`) : 'مستمر';

  ctx.fillText(speedText, 355, 1235);
  ctx.fillText(readyText, 725, 1235);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 28px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('متوسط السرعة', 355, 1290);
  ctx.fillText('جاهزيتك الآن', 725, 1290);

  const safeStudentName = formatStudentDisplayName(params.studentName, true);
  if (safeStudentName) {
    ctx.fillStyle = '#334155';
    ctx.font = '700 36px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`إنجاز: ${safeStudentName}`, 540, 1465);
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 26px Inter, sans-serif';
  ctx.fillText('alsafwa-platform.workers.dev', 540, 1565);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/**
 * Optional Student Flex Card (Story-format 9:16 achievement card).
 * 100% student-initiated: share via Web Share API or save directly as PNG.
 */
export function StudentFlexCard({
  isOpen,
  onClose,
  achievementTitleAr,
  examTitleAr,
  accuracyPct,
  avgSpeedSec = null,
  readinessPct = null,
  studentName = null,
}: StudentFlexCardProps) {
  const { activeExam } = useActiveExam();
  const isGat = (activeExam?.slug ?? '').toLowerCase() === 'gat';
  const [isExporting, setIsExporting] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleShareOrDownload(mode: 'share' | 'download') {
    setIsExporting(true);
    setSavedNotice(null);
    try {
      const blob = await renderFlexCardPng({
        achievementTitleAr,
        examTitleAr,
        accuracyPct,
        avgSpeedSec,
        readinessPct,
        studentName,
        arabicNotation: isGat,
      });
      if (!blob) return;

      const file = new File([blob], 'alsafwa-achievement.png', { type: 'image/png' });

      if (
        mode === 'share' &&
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: 'إنجازي في منصة الصفوة',
          text: `${achievementTitleAr} — دقة ${Math.round(accuracyPct)}%`,
          files: [file],
        });
        setSavedNotice('تمت المشاركة بنجاح');
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'alsafwa-achievement.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSavedNotice('تم حفظ البطاقة كصورة PNG');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="بطاقة الفخر الشخصية"
    >
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#090D16]">
            <Award className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <span>بطاقة الفخر الشخصية</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Vertical Story Card Preview (9:16 inspired) */}
        <div className="mx-auto flex aspect-[9/14] w-full max-w-[270px] flex-col items-center justify-between rounded-2xl border border-slate-200 bg-gradient-to-b from-[#FAF8F5] to-[#EFF6FF] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>منصة الصفوة التعليمية</span>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-extrabold leading-snug text-[#090D16]">
              {fmtGat(achievementTitleAr)}
            </h3>
            <p className="text-xs font-medium text-slate-600">{examTitleAr}</p>
          </div>

          <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 border-emerald-600 bg-emerald-50">
            <span dir="ltr" className="font-en text-3xl font-extrabold text-emerald-700">
              {fmtGat(`${Math.round(accuracyPct)}%`)}
            </span>
            <span className="text-[11px] font-bold text-emerald-800">الدقة</span>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 rounded-xl border border-slate-200/80 bg-white/90 p-2.5">
            <div>
              <p dir={isGat ? 'rtl' : 'ltr'} className="font-en text-sm font-extrabold text-[#090D16]">
                {typeof avgSpeedSec === 'number' && avgSpeedSec > 0
                  ? isGat
                    ? fmtGat(`${Math.round(avgSpeedSec)} ث`)
                    : `${Math.round(avgSpeedSec)}s`
                  : 'سريع'}
              </p>
              <p className="text-[10px] font-medium text-slate-500">متوسط الحل</p>
            </div>
            <div>
              <p dir="ltr" className="font-en text-sm font-extrabold text-[#090D16]">
                {typeof readinessPct === 'number' ? fmtGat(`${Math.round(readinessPct)}%`) : 'نشط'}
              </p>
              <p className="text-[10px] font-medium text-slate-500">جاهزيتك</p>
            </div>
          </div>

          {studentName ? (
            <p className="text-xs font-bold text-slate-700">إنجاز: {studentName}</p>
          ) : null}
        </div>

        {savedNotice ? (
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            size="sm"
            isLoading={isExporting}
            startIcon={<Share2 className="h-4 w-4" />}
            onClick={() => void handleShareOrDownload('share')}
          >
            مشاركة إنجازي
          </Button>
          <Button
            variant="outline"
            size="sm"
            isLoading={isExporting}
            startIcon={<Download className="h-4 w-4" />}
            onClick={() => void handleShareOrDownload('download')}
          >
            حفظ كصورة
          </Button>
        </div>
      </div>
    </div>
  );
}
