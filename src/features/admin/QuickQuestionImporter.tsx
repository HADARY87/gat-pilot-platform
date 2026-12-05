import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { examService } from '../../services';
import type { Exam, Section, Skill } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import {
  buildSampleCsvTemplate,
  buildSampleJsonExample,
  parseQuestionsImport,
} from './questionImportParser';

export interface QuickQuestionImporterProps {
  exam: Exam;
  sections: Section[];
  skills: Skill[];
  onImportSuccess: () => Promise<void>;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function QuickQuestionImporter({
  exam,
  sections,
  skills,
  onImportSuccess,
}: QuickQuestionImporterProps) {
  const [rawText, setRawText] = useState('');
  const [publishImmediately, setPublishImmediately] = useState(false); // Default: Draft for safe review
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const defaultSectionSlug = sections[0]?.slug ?? 'quant';
  const defaultSkillSlug = skills[0]?.slug ?? 'algebra-arithmetic';

  const parseResult = useMemo(
    () =>
      parseQuestionsImport({
        rawInput: rawText,
        examId: exam.id,
        sections,
        skills,
        publishImmediately,
      }),
    [rawText, exam.id, sections, skills, publishImmediately]
  );

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    try {
      const content = await file.text();
      setRawText(content);
    } catch {
      setStatusMessage({ type: 'error', text: 'تعذّر قراءة الملف المرفوع.' });
    } finally {
      event.target.value = '';
    }
  }

  async function handleCommitImport() {
    const validPayloads = parseResult.rows
      .filter((r) => r.isValid && r.payload)
      .map((r) => r.payload!);

    if (validPayloads.length === 0) return;

    setStatusMessage(null);
    setIsImporting(true);
    try {
      const inserted = await examService.bulkCreateAdminQuestions(validPayloads);
      setStatusMessage({
        type: 'success',
        text: `تم استيراد ${inserted.length} سؤال بنجاح بحالة «${publishImmediately ? 'منشور' : 'مسودة'}».`,
      });
      setRawText('');
      await onImportSuccess();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ الأسئلة المستوردة.',
      });
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <Card padding="md" className="space-y-5">
      <CardHeader>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              الاستيراد السريع للأسئلة (JSON / CSV)
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            ارفع ملف <code>.csv</code> أو <code>.json</code> أو الصق النص مباشرة لاختبار{' '}
            <strong>{exam.title_ar}</strong> مع فحص ذكي فوري قبل الحفظ.
          </p>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Sample Templates & Upload Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)] px-4 py-2 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-primary)] hover:text-white">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>رفع ملف JSON أو CSV</span>
            <input
              type="file"
              accept=".json,.csv,text/csv,application/json"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>

          <Button
            variant="outline"
            size="sm"
            startIcon={<FileSpreadsheet className="h-4 w-4 text-emerald-600" />}
            onClick={() =>
              triggerDownload(
                `questions-template-${exam.slug}.csv`,
                buildSampleCsvTemplate(defaultSectionSlug, defaultSkillSlug),
                'text/csv;charset=utf-8'
              )
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            قالب CSV جاهز
          </Button>

          <Button
            variant="outline"
            size="sm"
            startIcon={<FileJson className="h-4 w-4 text-blue-600" />}
            onClick={() =>
              triggerDownload(
                `questions-sample-${exam.slug}.json`,
                buildSampleJsonExample(defaultSectionSlug, defaultSkillSlug),
                'application/json;charset=utf-8'
              )
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            مثال JSON
          </Button>

          <Button
            variant="ghost"
            size="sm"
            startIcon={<Sparkles className="h-4 w-4 text-amber-500" />}
            onClick={() =>
              setRawText(buildSampleJsonExample(defaultSectionSlug, defaultSkillSlug))
            }
          >
            تجربة مثال مباشر
          </Button>
        </div>

        {/* Paste Textarea */}
        <div className="space-y-1.5">
          <label htmlFor="quick-import-textarea" className="block text-xs font-bold text-slate-700">
            أو الصق محتوى JSON / CSV مباشرة هنا:
          </label>
          <textarea
            id="quick-import-textarea"
            dir="ltr"
            rows={7}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setStatusMessage(null);
            }}
            placeholder='[{"stem_ar":"...","option_a":"...","option_b":"...","option_c":"...","option_d":"...","correct_option":"A","explanation_ar":"..."}]'
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
          />
        </div>

        {/* Draft vs Published Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 ps-4 pe-4 py-3">
          <span className="text-xs font-bold text-slate-800 sm:text-sm">
            حالة الأسئلة بعد الاستيراد:
          </span>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setPublishImmediately(false)}
              className={[
                'min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors',
                !publishImmediately
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100',
              ].join(' ')}
            >
              مسودة (Draft)
            </button>
            <button
              type="button"
              onClick={() => setPublishImmediately(true)}
              className={[
                'min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors',
                publishImmediately
                  ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100',
              ].join(' ')}
            >
              منشور فوراً (Published)
            </button>
          </div>
        </div>

        {/* Status Feedback */}
        {statusMessage ? (
          <div
            role="status"
            className={[
              'flex items-center gap-2 rounded-xl border ps-4 pe-4 py-3 text-xs font-semibold sm:text-sm',
              statusMessage.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-[#E11D48]',
            ].join(' ')}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        ) : null}

        {parseResult.fatalError ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 ps-4 pe-4 py-3 text-xs font-semibold text-[#E11D48] sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{parseResult.fatalError}</span>
          </div>
        ) : null}

        {/* Smart Validation Preview Table */}
        {parseResult.rows.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" size="md">
                  صالحة للاستيراد: {parseResult.validCount}
                </Badge>
                {parseResult.invalidCount > 0 ? (
                  <Badge variant="danger" size="md">
                    تحتوي أخطاء: {parseResult.invalidCount}
                  </Badge>
                ) : null}
              </div>

              <Button
                variant="primary"
                size="md"
                disabled={parseResult.validCount === 0}
                isLoading={isImporting}
                onClick={() => void handleCommitImport()}
              >
                حفظ {parseResult.validCount} سؤال كـ {publishImmediately ? 'منشور' : 'مسودة'}
              </Button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[560px] text-start text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start font-bold">#</th>
                    <th className="px-3 py-2.5 text-start font-bold">نص السؤال</th>
                    <th className="px-3 py-2.5 text-start font-bold">المهارة</th>
                    <th className="px-3 py-2.5 text-start font-bold">الصحيح</th>
                    <th className="px-3 py-2.5 text-start font-bold">الحالة / الملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parseResult.rows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={row.isValid ? 'bg-white' : 'bg-rose-50/70'}
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-500">
                        {row.rowNumber}
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 font-medium text-slate-900">
                        {row.stemPreview}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{row.skillLabel}</td>
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                        {row.correctOption}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.isValid ? (
                          <Badge variant="success">صالح</Badge>
                        ) : (
                          <span className="font-semibold text-[#E11D48]">
                            {row.errors.join(' • ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
