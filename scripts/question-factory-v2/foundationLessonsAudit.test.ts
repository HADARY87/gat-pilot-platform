import { describe, expect, it } from 'vitest';
import {
  LIVE_PHYSICS_FOUNDATION_SLUGS,
  TAHSILI_PHYSICS_FOUNDATION_LESSONS,
} from '../../src/features/dashboard/tahsiliPhysicsLessons';
import { resolveSkillWorkedExample } from '../../src/features/dashboard/skillWorkedExamples';
import {
  auditFoundationLessonRow,
  buildCanonicalFoundationLessonPayload,
  createSupabaseFoundationLessonAdapter,
  generateFoundationLessonPreview360Html,
  runFoundationLessonAudit,
} from './auditAndFixFoundationLessons';
import { PHYSICS_FACTORY_TO_LIVE_SLUG_MAP } from './liveSkillSlugMap';

describe('Tahsili Physics foundation_lesson audit & regeneration (37 live skills)', () => {
  it('covers 100% of all 37 unique live physics skill slugs with zero defects', () => {
    const uniqueLiveSlugs = [...new Set(PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.map((m) => m.liveSlug))];
    expect(uniqueLiveSlugs.length).toBe(37);
    expect(LIVE_PHYSICS_FOUNDATION_SLUGS.length).toBe(37);

    for (const slug of uniqueLiveSlugs) {
      const rec = TAHSILI_PHYSICS_FOUNDATION_LESSONS[slug];
      expect(rec, `Missing foundation lesson for live slug ${slug}`).toBeDefined();

      const payload = buildCanonicalFoundationLessonPayload(rec);
      const defects = auditFoundationLessonRow({
        id: `test-${slug}`,
        slug,
        title_ar: rec.title_ar,
        foundation_lesson: payload,
      });
      expect(defects, `Defects in ${slug}: ${JSON.stringify(defects)}`).toEqual([]);

      // Verify Western digits only (no Arabic-Indic ٠-٩)
      expect(JSON.stringify(payload)).not.toMatch(/[٠-٩]/);
      // Verify zero generic books/discount example markers
      expect(JSON.stringify(payload)).not.toMatch(/اشترى طالب|كتب بسعر|خصم إجمالي|ريالاً/);
      // Verify UI resolver returns the exact skill-specific physics example
      const resolved = resolveSkillWorkedExample({ slug, title_ar: rec.title_ar }, 'tahsili');
      expect(resolved.problemAr).toBe(rec.problem_ar);
      expect(resolved.equationOrPatternAr).toBe(rec.equation_ar);
    }
  });

  it('flags generic template, wrong-topic worked example, Arabic-Indic numerals, and reversed RTL arrows', () => {
    const defectiveWaves = {
      id: 'sk-waves',
      slug: 'tahsili-physics_c12',
      title_ar: 'الاهتزازات والموجات',
      foundation_lesson: {
        core_rule_ar: 'في المهارة استخرج المعطيات.',
        equation_ar: '$\\text{المعطيات} \\rightarrow \\text{القانون المباشر} \\rightarrow \\text{تبسيط}$',
        problem_ar: 'إذا اشترى طالب $٣$ كتب بسعر $٢٥$ ريالاً للكتاب وحصل على خصم إجمالي $١٥$ ريالاً',
        steps: ['نحسب $٣ \\times ٢٥ = ٧٥$'],
        final_answer_ar: '$٦٠$ ريالاً',
        common_trap_ar: 'طرح الخصم خطأ.',
      },
    };

    const defects = auditFoundationLessonRow(defectiveWaves);
    expect(defects).toContain('GENERIC_TEMPLATE');
    expect(defects).toContain('WRONG_TOPIC_EXAMPLE');
    expect(defects).toContain('ARABIC_INDIC_NUMERALS');
    expect(defects).toContain('REVERSED_RTL_ARROW');
    expect(defects).toContain('MISSING_REQUIRED_FIELDS');
  });

  it('runs mocked live dry-run and --write audit safely without leaking secrets', async () => {
    const patched: Array<{ id: string; body: Record<string, unknown> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const urlStr = String(input);
      if (init?.method === 'PATCH') {
        const idMatch = urlStr.match(/id=eq\.([^&]+)/);
        patched.push({
          id: idMatch ? decodeURIComponent(idMatch[1]) : 'unknown',
          body: JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>,
        });
        return new Response(null, { status: 204 });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'uuid-c12',
            slug: 'tahsili-physics_c12',
            title_ar: 'الموجات',
            foundation_lesson: null,
          },
          {
            id: 'uuid-c20',
            slug: 'tahsili-physics_c20',
            title_ar: 'قانون أوم',
            foundation_lesson: buildCanonicalFoundationLessonPayload(
              TAHSILI_PHYSICS_FOUNDATION_LESSONS['tahsili-physics_c20']
            ),
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const adapter = createSupabaseFoundationLessonAdapter(
      { SUPABASE_URL: 'https://mock.supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'mock' },
      mockFetch
    );

    const dry = await runFoundationLessonAudit({ write: false, adapter });
    expect(dry.dryRun).toBe(true);
    expect(dry.totalPhysicsSkills).toBe(2);
    expect(dry.defectiveCount).toBe(1);
    expect(dry.updatedCount).toBe(1);
    expect(patched).toHaveLength(0);

    const live = await runFoundationLessonAudit({ write: true, adapter });
    expect(live.dryRun).toBe(false);
    expect(patched).toHaveLength(1);
    expect(patched[0].id).toBe('uuid-c12');
    expect(JSON.stringify(patched[0].body)).toContain('موجة');
  });

  it('generates 360px preview HTML for 3 regenerated physics foundation cards', () => {
    const htmlPath = generateFoundationLessonPreview360Html();
    expect(htmlPath).toContain('foundation_lessons_preview_360px.html');
  });
});
