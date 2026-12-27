import fs from 'node:fs';
import path from 'node:path';
import {
  LIVE_PHYSICS_FOUNDATION_SLUGS,
  TAHSILI_PHYSICS_FOUNDATION_LESSONS,
  type PhysicsFoundationLessonRecord,
} from '../../src/features/dashboard/tahsiliPhysicsLessons';

export type FoundationLessonDefectCode =
  | 'EMPTY_OR_MISSING'
  | 'GENERIC_TEMPLATE'
  | 'WRONG_TOPIC_EXAMPLE'
  | 'ARABIC_INDIC_NUMERALS'
  | 'REVERSED_RTL_ARROW'
  | 'MISSING_REQUIRED_FIELDS';

export interface LivePhysicsSkillRow {
  id: string;
  slug: string;
  title_ar: string;
  foundation_lesson: Record<string, unknown> | string | null;
}

export interface SkillLessonAuditRow {
  id: string;
  slug: string;
  title_ar: string;
  defects: FoundationLessonDefectCode[];
  needsUpdate: boolean;
  updated: boolean;
}

export interface FoundationLessonAuditReport {
  dryRun: boolean;
  totalPhysicsSkills: number;
  defectiveCount: number;
  updatedCount: number;
  missingFromCatalog: string[];
  perSkill: SkillLessonAuditRow[];
  previewHtmlPath?: string;
}

const GENERIC_TEMPLATE_REGEX = /(اشترى طالب|كتب بسعر|خصم إجمالي|ريالاً للكتاب|مبيعات متجر|المعطيات\s*\\rightarrow\s*القانون)/;
const ARABIC_INDIC_REGEX = /[٠-٩]/;
const REVERSED_RTL_ARROW_REGEX = /([\u0600-\u06FF]\s*\\rightarrow\s*[\u0600-\u06FF]|[\u0600-\u06FF]\s*→\s*[\u0600-\u06FF]|\\text\{[^}]*[\u0600-\u06FF][^}]*\}\s*\\rightarrow)/;

function parseLessonObject(raw: Record<string, unknown> | string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      return parsed && typeof parsed === 'object' ? parsed : { core_rule_ar: trimmed };
    } catch {
      return { core_rule_ar: trimmed };
    }
  }
  return raw;
}

export function auditFoundationLessonRow(row: LivePhysicsSkillRow): FoundationLessonDefectCode[] {
  const defects: FoundationLessonDefectCode[] = [];
  const parsed = parseLessonObject(row.foundation_lesson);

  if (!parsed || Object.keys(parsed).length === 0) {
    return ['EMPTY_OR_MISSING'];
  }

  const requiredStrings = ['core_rule_ar', 'equation_ar', 'problem_ar', 'final_answer_ar', 'common_trap_ar'];
  const steps = Array.isArray(parsed.steps)
    ? parsed.steps.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  const missingField =
    requiredStrings.some((k) => typeof parsed[k] !== 'string' || !String(parsed[k]).trim()) ||
    steps.length < 2;
  if (missingField) {
    defects.push('MISSING_REQUIRED_FIELDS');
  }

  const fullText = Object.values(parsed)
    .flatMap((v) => (Array.isArray(v) ? v : [v]))
    .map((v) => (typeof v === 'string' ? v : ''))
    .join(' ');

  if (GENERIC_TEMPLATE_REGEX.test(fullText)) {
    defects.push('GENERIC_TEMPLATE');
  }

  if (ARABIC_INDIC_REGEX.test(fullText)) {
    defects.push('ARABIC_INDIC_NUMERALS');
  }

  if (REVERSED_RTL_ARROW_REGEX.test(fullText)) {
    defects.push('REVERSED_RTL_ARROW');
  }

  const canonical = TAHSILI_PHYSICS_FOUNDATION_LESSONS[row.slug];
  if (canonical) {
    const exampleHay = `${String(parsed.problem_ar ?? '')} ${String(parsed.worked_example_ar ?? '')} ${steps.join(' ')}`;
    const hasTopicKeyword = canonical.topic_keywords.some((kw) => exampleHay.includes(kw));
    if (!hasTopicKeyword) {
      defects.push('WRONG_TOPIC_EXAMPLE');
    }
  }

  return defects;
}

export function buildCanonicalFoundationLessonPayload(record: PhysicsFoundationLessonRecord): Record<string, unknown> {
  return {
    title_ar: record.title_ar,
    core_rule_ar: record.core_rule_ar,
    equation_ar: record.equation_ar,
    shortcut_ar: record.shortcut_ar,
    problem_ar: record.problem_ar,
    steps: record.steps,
    final_answer_ar: record.final_answer_ar,
    common_trap_ar: record.common_trap_ar,
    rtl_flow: ['المعطيات', 'القانون', 'التبسيط', 'التحقق'],
  };
}

export function generateFoundationLessonPreview360Html(
  outPath = path.resolve(process.cwd(), 'reports/foundation_lessons_preview_360px.html'),
  sampleSlugs: string[] = ['tahsili-physics_c12', 'tahsili-physics_c15', 'tahsili-physics_c20']
): string {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const formatMath = (s: string) =>
    s
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 / $2)')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\quad\s*\|\s*\\quad/g, '  |  ')
      .replace(/\\;/g, ' ')
      .replace(/\$([^$]+)\$/g, '<bdi dir="ltr" style="unicode-bidi:isolate;font-weight:700;color:#065f46">$1</bdi>');

  const cards = sampleSlugs
    .map((slug) => TAHSILI_PHYSICS_FOUNDATION_LESSONS[slug])
    .filter(Boolean)
    .map((lesson) => {
      const stepsHtml = lesson.steps
        .map((st, idx) => `<li style="margin:4px 0"><strong>${idx + 1}.</strong> ${formatMath(st)}</li>`)
        .join('');
      return `
      <article style="width:360px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;box-shadow:0 1px 3px rgba(15,23,42,0.06)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span style="font-size:11px;font-weight:700;color:#047857">شرح ومثال محلول • بطاقة التأسيس</span>
          <code style="font-size:10px;color:#64748b">${lesson.slug}</code>
        </div>
        <h2 style="margin:0;font-size:16px;font-weight:800;color:#090d16">${lesson.title_ar}</h2>

        <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#ffffff">
          <div style="font-size:12px;font-weight:800;color:#090d16;margin-bottom:6px">القاعدة الذهبية</div>
          <div style="font-size:12.5px;line-height:1.65;color:#1e293b">${formatMath(lesson.core_rule_ar)}</div>
        </div>

        <div style="border:1px solid #a7f3d0;border-radius:12px;padding:12px;background:#ecfdf5">
          <div style="font-size:12px;font-weight:800;color:#065f46;margin-bottom:6px">المعادلة / الصيغة المفتاحية</div>
          <div style="font-size:13.5px;font-weight:700;color:#022c22;margin-bottom:6px">${formatMath(lesson.equation_ar)}</div>
          <div style="font-size:11.5px;color:#065f46;border-top:1px solid #a7f3d0;padding-top:6px">${formatMath(lesson.shortcut_ar)}</div>
        </div>

        <div style="border:2px solid #a7f3d0;border-radius:12px;padding:12px;background:#f0fdf4;display:flex;flex-direction:column;gap:8px">
          <div style="font-size:12.5px;font-weight:800;color:#065f46">المثال المحلول والاستدلال خطوة بخطوة</div>
          <div dir="rtl" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#ffffff;border:1px solid #a7f3d0;border-radius:8px;padding:6px 8px;font-size:11px;font-weight:700;color:#065f46">
            <span style="background:#d1fae5;padding:2px 7px;border-radius:6px">المعطيات</span>
            <span aria-hidden="true">←</span>
            <span style="background:#d1fae5;padding:2px 7px;border-radius:6px">القانون</span>
            <span aria-hidden="true">←</span>
            <span style="background:#d1fae5;padding:2px 7px;border-radius:6px">التبسيط</span>
            <span aria-hidden="true">←</span>
            <span style="background:#059669;color:#ffffff;padding:2px 7px;border-radius:6px">التحقق</span>
          </div>
          <div style="background:#ffffff;border:1px solid #d1fae5;border-radius:8px;padding:10px;font-size:12.5px;font-weight:700;color:#090d16;line-height:1.6">${formatMath(lesson.problem_ar)}</div>
          <ol style="margin:0;padding:0;list-style:none;font-size:12px;line-height:1.65;color:#1e293b">${stepsHtml}</ol>
          <div style="background:#dcfce7;border:1px solid #6ee7b7;border-radius:8px;padding:8px 10px;font-size:12.5px;font-weight:800;color:#022c22">الإجابة النهائية: ${formatMath(lesson.final_answer_ar)}</div>
        </div>

        <div style="border:1px solid #6ee7b7;border-radius:12px;padding:10px 12px;background:#ecfdf5">
          <div style="font-size:12px;font-weight:800;color:#065f46;margin-bottom:4px">انتبه لهذا الفخ الشائع</div>
          <div style="font-size:12px;line-height:1.6;color:#022c22">${formatMath(lesson.common_trap_ar)}</div>
        </div>
      </article>`;
    });

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>معاينة بطاقات التأسيس الفيزيائية (عرض 360px)</title>
</head>
<body style="margin:0;padding:20px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif">
  <h1 style="margin:0 0 16px;font-size:18px;color:#0f172a">معاينة 3 بطاقات تأسيس فيزياء مُجدَّدة (عرض 360px — أرقام غربية واتجاه أسهم RTL سليم)</h1>
  <section style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">
    ${cards.join('\n')}
  </section>
</body>
</html>`;

  fs.writeFileSync(outPath, html, 'utf8');
  return outPath;
}

export interface LiveFoundationLessonAdapter {
  fetchPhysicsSkills: () => Promise<LivePhysicsSkillRow[]>;
  updateSkillFoundationLesson: (id: string, payload: Record<string, unknown>) => Promise<void>;
}

export function createSupabaseFoundationLessonAdapter(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch
): LiveFoundationLessonAdapter {
  const url = (env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment (session-only, never stored in repo).');
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };

  return {
    async fetchPhysicsSkills() {
      const inList = LIVE_PHYSICS_FOUNDATION_SLUGS.map((s) => `"${s}"`).join(',');
      const res = await fetchImpl(
        `${url}/rest/v1/skills?select=id,slug,title_ar,foundation_lesson&slug=in.(${encodeURIComponent(
          inList
        )})&limit=200`,
        { headers }
      );
      if (!res.ok) {
        throw new Error(`Failed to fetch physics skills: HTTP ${res.status} ${await res.text()}`);
      }
      return (await res.json()) as LivePhysicsSkillRow[];
    },

    async updateSkillFoundationLesson(id, payload) {
      const res = await fetchImpl(`${url}/rest/v1/skills?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ foundation_lesson: payload }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update foundation_lesson for skill ${id}: HTTP ${res.status} ${await res.text()}`);
      }
    },
  };
}

export async function runFoundationLessonAudit(options: {
  write: boolean;
  previewHtml?: boolean;
  env?: Record<string, string | undefined>;
  adapter?: LiveFoundationLessonAdapter;
}): Promise<FoundationLessonAuditReport> {
  const adapter = options.adapter ?? createSupabaseFoundationLessonAdapter(options.env ?? process.env);
  const skills = await adapter.fetchPhysicsSkills();

  const perSkill: SkillLessonAuditRow[] = [];
  const missingFromCatalog: string[] = [];
  let defectiveCount = 0;
  let updatedCount = 0;

  for (const sk of skills) {
    const defects = auditFoundationLessonRow(sk);
    const canonical = TAHSILI_PHYSICS_FOUNDATION_LESSONS[sk.slug];
    if (!canonical) {
      missingFromCatalog.push(sk.slug);
    }
    const needsUpdate = defects.length > 0 && Boolean(canonical);
    if (defects.length > 0) defectiveCount += 1;

    let updated = false;
    if (needsUpdate && canonical) {
      if (options.write) {
        await adapter.updateSkillFoundationLesson(sk.id, buildCanonicalFoundationLessonPayload(canonical));
      }
      updated = true;
      updatedCount += 1;
    }

    perSkill.push({
      id: sk.id,
      slug: sk.slug,
      title_ar: sk.title_ar,
      defects,
      needsUpdate,
      updated,
    });
  }

  const previewHtmlPath = options.previewHtml ? generateFoundationLessonPreview360Html() : undefined;

  return {
    dryRun: !options.write,
    totalPhysicsSkills: skills.length,
    defectiveCount,
    updatedCount,
    missingFromCatalog,
    perSkill,
    previewHtmlPath,
  };
}
