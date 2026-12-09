import { useMemo, useState, type ChangeEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  CopyX,
  Layers,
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
  const [overrideSectionId, setOverrideSectionId] = useState<string>('auto');
  const [batchLabel, setBatchLabel] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fingerprintsQuery = useQuery({
    queryKey: ['admin-existing-fingerprints', exam.id],
    queryFn: () => examService.getExistingQuestionFingerprints(exam.id),
    staleTime: 30_000,
  });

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
        overrideSectionId: overrideSectionId === 'auto' ? null : overrideSectionId,
        defaultBatchLabel: batchLabel,
        existingFingerprints: fingerprintsQuery.data,
      }),
    [
      rawText,
      exam.id,
      sections,
      skills,
      publishImmediately,
      overrideSectionId,
      batchLabel,
      fingerprintsQuery.data,
    ]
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
    if (fingerprintsQuery.isLoading) {
      setStatusMessage({
        type: 'error',
        text: 'يرجى الانتظار لحظة حتى يكتمل فحص بصمات الأسئلة (content_hash) في البنك القائم.',
      });
      return;
    }

    const validSkillIds = new Set(skills.map((s) => s.id));
    const existingHashes = fingerprintsQuery.data?.contentHashes;
    const seenBatchHashes = new Set<string>();
    const newPayloads: NonNullable<(typeof parseResult.rows)[number]['payload']>[] = [];
    let skippedDupes = 0;

    for (const row of parseResult.rows) {
      if (!row.isValid || row.isDuplicate || !row.payload) continue;
      const p = row.payload;
      const hashKey = `${p.section_id}::${p.content_hash}`;
      if (!p.content_hash || seenBatchHashes.has(hashKey) || existingHashes?.has(hashKey)) {
        skippedDupes += 1;
        continue;
      }
      if (!p.skill_id || !validSkillIds.has(p.skill_id)) {
        setStatusMessage({
          type: 'error',
          text: `الصف ${row.rowNumber}: تعذّر ربط السؤال بمهارة صالحة (skill_id).`,
        });
        return;
      }
      if (publishImmediately && (!p.explanation_ar || p.explanation_ar.trim().length < 10)) {
        setStatusMessage({
          type: 'error',
          text: `الصف ${row.rowNumber}: لا يمكن النشر المباشر (is_published) قبل توفر شرح واضح ومكتمل (explanation_ar).`,
        });
        return;
      }
      seenBatchHashes.add(hashKey);
      newPayloads.push(p);
    }

    if (newPayloads.length === 0) return;

    setStatusMessage(null);
    setIsImporting(true);
    try {
      const inserted = await examService.bulkCreateAdminQuestions(newPayloads);
      setStatusMessage({
        type: 'success',
        text: `تم استيراد ${inserted.length} سؤال جديد بنجاح (وتخطي ${parseResult.duplicateCount + skippedDupes} مكرر) بحالة «${publishImmediately ? 'منشور' : 'مسودة'}».`,
      });
      setRawText('');
      await Promise.all([onImportSuccess(), fingerprintsQuery.refetch()]);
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

        {/* Section Routing & Batch Label Controls (Supports Single-Section or Unified 2000-Question STEP Bank) */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="import-section-target"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
              توجيه القسم (يدعم الملف الموحّد أو قسم واحد)
            </label>
            <select
              id="import-section-target"
              value={overrideSectionId}
              onChange={(e) => setOverrideSectionId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            >
              <option value="auto">
                توزيع تلقائي حسب section_slug (للملف الموحّد STEP 2000)
              </option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  توجيه الكل إلى: {sec.title_ar} ({sec.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="import-batch-label"
              className="block text-xs font-bold text-slate-700"
            >
              اسم الدفعة (Batch Label — اختياري)
            </label>
            <input
              id="import-batch-label"
              type="text"
              dir="ltr"
              value={batchLabel}
              onChange={(e) => setBatchLabel(e.target.value)}
              placeholder="STEP-2000-Batch1-Reading"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-left font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
          </div>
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

        {/* Staging & Deduplication Gate (Default ON: Draft Staging + Dedup) */}
        <div className="space-y-3 rounded-xl border border-amber-200/90 bg-amber-50/70 ps-4 pe-4 py-3.5 text-start">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={!publishImmediately}
              onChange={(e) => setPublishImmediately(!e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
            />
            <div className="space-y-0.5">
              <span className="block text-xs font-extrabold text-amber-950 sm:text-sm">
                إدخال كمسودة بانتظار التجهيز (<code>is_published = false</code>) مع فحص التكرار قبل الحفظ
              </span>
              <span className="block text-[11px] leading-relaxed text-amber-900/90">
                موصى به: يمنع ظهور أي سؤال جديد للطلاب قبل إكمال شرحه وتريكّته وربطه بمهارته عبر تبويب «مصنع المحتوى والشروحات الذكية».
              </span>
            </div>
          </label>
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

        {/* Smart Validation & Auto-Dedup Comparison Report */}
        {parseResult.rows.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" size="md">
                  جديدة ستُضاف: {parseResult.newCount}
                </Badge>
                <Badge variant="warning" size="md" icon={<CopyX className="h-3.5 w-3.5" />}>
                  مكررة ستُتخطى: {parseResult.duplicateCount}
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
                className="min-h-[44px]"
                disabled={parseResult.newCount === 0 || fingerprintsQuery.isLoading}
                isLoading={isImporting}
                onClick={() => void handleCommitImport()}
              >
                {fingerprintsQuery.isLoading
                  ? 'جارٍ فحص بصمات البنك...'
                  : `حفظ ${parseResult.newCount} سؤال جديد كـ ${publishImmediately ? 'منشور' : 'مسودة'}`}
              </Button>
            </div>

            {/* Per-Section Distribution Breakdown */}
            {Object.keys(parseResult.sectionCounts).length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-600">توزيع الأسئلة الجديدة على الأقسام:</span>
                {Object.entries(parseResult.sectionCounts).map(([secName, count]) => (
                  <Badge key={secName} variant="info" size="sm">
                    {secName}: {count}
                  </Badge>
                ))}
              </div>
            ) : null}

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[600px] text-start text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start font-bold">#</th>
                    <th className="px-3 py-2.5 text-start font-bold">نص السؤال</th>
                    <th className="px-3 py-2.5 text-start font-bold">القسم</th>
                    <th className="px-3 py-2.5 text-start font-bold">المهارة</th>
                    <th className="px-3 py-2.5 text-start font-bold">الصحيح</th>
                    <th className="px-3 py-2.5 text-start font-bold">الحالة / الملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parseResult.rows.slice(0, 100).map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        !row.isValid
                          ? 'bg-rose-50/70'
                          : row.isDuplicate
                            ? 'bg-amber-50/50'
                            : 'bg-white'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-500">
                        {row.rowNumber}
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 font-medium text-slate-900">
                        {row.stemPreview}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{row.sectionLabel}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.skillLabel}</td>
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                        {row.correctOption}
                      </td>
                      <td className="px-3 py-2.5">
                        {!row.isValid ? (
                          <span className="font-semibold text-[#E11D48]">
                            {row.errors.join(' • ')}
                          </span>
                        ) : row.isDuplicate ? (
                          <Badge variant="warning">مكرر (سيُتخطى)</Badge>
                        ) : (
                          <Badge variant="success">جديد وصالح</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parseResult.rows.length > 100 ? (
                <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center text-xs text-slate-500">
                  يتم عرض أول 100 صف للمعاينة السريعة (الإجمالي: {parseResult.rows.length} صف — سيتم
                  استيراد جميع الأسئلة الجديدة البالغ عددها {parseResult.newCount} على دفعات آمنة).
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
