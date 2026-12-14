import { useNavigate } from 'react-router-dom';
import { BookOpen, Compass, Target } from 'lucide-react';
import { Badge, Button, Card } from './ui';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh items-center justify-center overflow-x-hidden bg-[#FAF8F5] px-4 py-10 text-[#090D16]">
      <Card padding="lg" className="w-full max-w-md space-y-5 border-[#E2E8F0] bg-white text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <Badge variant="neutral" size="sm">
            <span dir="ltr" className="font-en font-bold">
              404
            </span>
          </Badge>
          <h1 className="text-xl font-extrabold text-[#090D16]">
            الصفحة المطلوبة غير موجودة
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            ربما تغيّر رابط هذه الصفحة أو أُدخل عنوان غير صحيح. يمكنك العودة إلى مسار الشروحات أو
            الأسئلة للمتابعة.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            variant="primary"
            startIcon={<BookOpen className="h-4 w-4" />}
            onClick={() => navigate('/dashboard', { replace: true })}
          >
            مسار الشروحات
          </Button>
          <Button
            variant="outline"
            startIcon={<Target className="h-4 w-4 text-blue-600" />}
            onClick={() => navigate('/practice', { replace: true })}
          >
            مسار الأسئلة
          </Button>
        </div>
      </Card>
    </div>
  );
}
