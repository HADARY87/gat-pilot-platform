/**
 * Verified mapping from Question Factory v2 canonical skill slugs (`phys_10_01`..`phys_12_16`
 * + specialized sub-topic slugs) to live Supabase `public.skills.slug` values for Tahsili Physics.
 */
export interface LiveSkillMappingEntry {
  factorySlug: string;
  liveSlug: string;
  titleAr: string;
  titleKeywordsAr: ReadonlyArray<string>;
}

export const PHYSICS_FACTORY_TO_LIVE_SLUG_MAP: ReadonlyArray<LiveSkillMappingEntry> = [
  // Grade 10
  { factorySlug: 'phys_10_01', liveSlug: 'tahsili-physics_c36', titleAr: 'القياس والوحدات وتحليل الأبعاد', titleKeywordsAr: ['القياس', 'الوحدات', 'الأبعاد'] },
  { factorySlug: 'phys_10_02', liveSlug: 'tahsili-phys_10_04', titleAr: 'الحركة في خط مستقيم ومنحنيات الموقع والسرعة', titleKeywordsAr: ['الحركة', 'الموقع', 'السرعة'] },
  { factorySlug: 'phys_10_03', liveSlug: 'tahsili-phys_10_04', titleAr: 'التسارع ومعادلات الحركة والسقوط الحر', titleKeywordsAr: ['التسارع', 'معادلات الحركة', 'السقوط الحر'] },
  { factorySlug: 'phys_10_04', liveSlug: 'tahsili-physics_c05', titleAr: 'قوانين نيوتن للحركة والوزن', titleKeywordsAr: ['نيوتن', 'القوى', 'الوزن'] },
  { factorySlug: 'phys_10_05', liveSlug: 'tahsili-physics_c06', titleAr: 'القوى في بعدين والاحتكاك والسطح المائل', titleKeywordsAr: ['الاحتكاك', 'القوى في بعدين', 'سطح مائل'] },
  { factorySlug: 'phys_10_06', liveSlug: 'tahsili-physics_c37', titleAr: 'المقذوفات والحركة في بعدين', titleKeywordsAr: ['المقذوف', 'الحركة في بعدين'] },

  // Grade 11
  { factorySlug: 'phys_11_01', liveSlug: 'tahsili-physics_c07', titleAr: 'الحركة الدائرية وقانون الجذب الكوني', titleKeywordsAr: ['الجذب الكوني', 'الحركة الدائرية', 'الجاذبية'] },
  { factorySlug: 'phys_11_02', liveSlug: 'tahsili-physics_c38', titleAr: 'الديناميكا الدورانية والعزم والاتزان', titleKeywordsAr: ['الدورانية', 'العزم', 'الاتزان'] },
  { factorySlug: 'phys_11_03', liveSlug: 'tahsili-physics_c08', titleAr: 'الزخم وحفظ الزخم', titleKeywordsAr: ['الزخم', 'حفظ الزخم'] },
  { factorySlug: 'phys_11_04', liveSlug: 'tahsili-phys_11_03', titleAr: 'الشغل والقدرة والآلات البسيطة', titleKeywordsAr: ['الشغل', 'القدرة', 'الآلات'] },
  { factorySlug: 'phys_11_05', liveSlug: 'tahsili-physics_c10', titleAr: 'الطاقة الميكانيكية (الحركية والوضع وحفظ الطاقة)', titleKeywordsAr: ['الطاقة', 'الحركية', 'الوضع', 'الميكانيكية'] },
  { factorySlug: 'phys_11_06', liveSlug: 'tahsili-physics_c11', titleAr: 'الحرارة والديناميكا الحرارية', titleKeywordsAr: ['الحرارة', 'الديناميكا الحرارية'] },
  { factorySlug: 'phys_11_07', liveSlug: 'tahsili-physics_c25', titleAr: 'الموائع الساكنة والضغط وباسكال وأرخميدس', titleKeywordsAr: ['الموائع الساكنة', 'الضغط', 'باسكال', 'أرخميدس'] },
  { factorySlug: 'phys_11_08', liveSlug: 'tahsili-physics_c12', titleAr: 'الاهتزازات والبندول والموجات', titleKeywordsAr: ['الاهتزازات', 'البندول', 'الموجات'] },
  { factorySlug: 'phys_11_09', liveSlug: 'tahsili-physics_c12', titleAr: 'خصائص الموجات وتداخلها', titleKeywordsAr: ['الموجات', 'خصائص الموجات'] },
  { factorySlug: 'phys_11_10', liveSlug: 'tahsili-physics_c13', titleAr: 'الصوت وتأثير دوبلر والرنين في الأعمدة الهوائية', titleKeywordsAr: ['الصوت', 'دوبلر', 'الرنين'] },

  // Grade 12
  { factorySlug: 'phys_12_01', liveSlug: 'tahsili-physics_c14', titleAr: 'أساسيات الضوء والاستقطاب والمرايا', titleKeywordsAr: ['الضوء', 'الاستقطاب', 'المرايا'] },
  { factorySlug: 'phys_12_02', liveSlug: 'tahsili-physics_c14', titleAr: 'الانعكاس والمرايا المستوية والكروية', titleKeywordsAr: ['الانعكاس', 'المرايا'] },
  { factorySlug: 'phys_12_03', liveSlug: 'tahsili-physics_c15', titleAr: 'الانكسار وقانون سنل والانعكاس الكلي', titleKeywordsAr: ['الانكسار', 'سنل', 'العدسات'] },
  { factorySlug: 'phys_12_04', liveSlug: 'tahsili-physics_c15', titleAr: 'العدسات المحدبة والمقعرة وعيوب الإبصار', titleKeywordsAr: ['العدسات', 'الإبصار'] },
  { factorySlug: 'phys_12_05', liveSlug: 'tahsili-physics_c16', titleAr: 'التداخل والحيود وتجربة شقي يونج', titleKeywordsAr: ['التداخل', 'الحيود', 'يونج'] },
  { factorySlug: 'phys_12_06', liveSlug: 'tahsili-physics_c17', titleAr: 'الكهرباء الساكنة وقانون كولوم', titleKeywordsAr: ['الكهرباء الساكنة', 'كولوم'] },
  { factorySlug: 'phys_12_07', liveSlug: 'tahsili-physics_c18', titleAr: 'المجال الكهربائي والجهد الكهربائي', titleKeywordsAr: ['المجال الكهربائي', 'الجهد'] },
  { factorySlug: 'phys_12_08', liveSlug: 'tahsili-physics_c20', titleAr: 'التيار الكهربائي والمقاومة وقانون أوم', titleKeywordsAr: ['التيار', 'المقاومة', 'أوم'] },
  { factorySlug: 'phys_12_09', liveSlug: 'tahsili-physics_c21', titleAr: 'الدوائر الكهربائية التوالي والتوازي وكيرشوف', titleKeywordsAr: ['الدوائر', 'التوالي', 'التوازي', 'كيرشوف'] },
  { factorySlug: 'phys_12_10', liveSlug: 'tahsili-physics_c22', titleAr: 'المجالات المغناطيسية والقوة المغناطيسية', titleKeywordsAr: ['المغناطيسية', 'المجال المغناطيسي'] },
  { factorySlug: 'phys_12_11', liveSlug: 'tahsili-physics_c23', titleAr: 'الحث الكهرومغناطيسي وقانون لنز', titleKeywordsAr: ['الحث', 'لنز'] },
  { factorySlug: 'phys_12_12', liveSlug: 'tahsili-physics_c24', titleAr: 'المحولات الكهربائية والتيار المتردد', titleKeywordsAr: ['المحولات', 'التيار المتردد'] },
  { factorySlug: 'phys_12_13', liveSlug: 'tahsili-physics_c33', titleAr: 'التأثير الكهروضوئي وتأثير كومبتون', titleKeywordsAr: ['الكهروضوئي', 'كومبتون'] },
  { factorySlug: 'phys_12_14', liveSlug: 'tahsili-physics_c28', titleAr: 'الذرة ونموذج بور والأطياف الذرية', titleKeywordsAr: ['الذرة', 'بور', 'الأطياف'] },
  { factorySlug: 'phys_12_15', liveSlug: 'tahsili-physics_c29', titleAr: 'إلكترونيات الحالة الصلبة وأشباه الموصلات', titleKeywordsAr: ['إلكترونيات', 'أشباه الموصلات', 'الدايود'] },
  { factorySlug: 'phys_12_16', liveSlug: 'tahsili-physics_c30', titleAr: 'النشاط الإشعاعي والاضمحلال وعمر النصف', titleKeywordsAr: ['الإشعاعي', 'الاضمحلال', 'عمر النصف'] },

  // Specialized live physics topic aliases (complete coverage of all 37 live slugs)
  { factorySlug: 'phys_impulse_collisions', liveSlug: 'tahsili-physics_c09', titleAr: 'الدفع والتصادمات', titleKeywordsAr: ['الدفع', 'التصادمات'] },
  { factorySlug: 'phys_capacitors', liveSlug: 'tahsili-physics_c19', titleAr: 'المكثفات الكهربائية', titleKeywordsAr: ['المكثفات'] },
  { factorySlug: 'phys_bernoulli', liveSlug: 'tahsili-physics_c26', titleAr: 'الموائع المتحركة ومبدأ برنولي', titleKeywordsAr: ['برنولي', 'الموائع المتحركة'] },
  { factorySlug: 'phys_relativity', liveSlug: 'tahsili-physics_c27', titleAr: 'النسبية الخاصة', titleKeywordsAr: ['النسبية'] },
  { factorySlug: 'phys_nuclear_reactions', liveSlug: 'tahsili-physics_c31', titleAr: 'التفاعلات النووية والانشطار والاندماج', titleKeywordsAr: ['التفاعلات النووية', 'الانشطار', 'الاندماج'] },
  { factorySlug: 'phys_particles', liveSlug: 'tahsili-physics_c32', titleAr: 'فيزياء الجسيمات الأولية', titleKeywordsAr: ['الجسيمات', 'الكواركات'] },
  { factorySlug: 'phys_gas_expansion', liveSlug: 'tahsili-physics_c34', titleAr: 'التمدد الحراري وقوانين الغازات', titleKeywordsAr: ['التمدد', 'الغازات'] },
  { factorySlug: 'phys_magnification', liveSlug: 'tahsili-physics_c35', titleAr: 'التكبير والآلات البصرية', titleKeywordsAr: ['التكبير', 'البصرية'] },
  { factorySlug: 'phys_quantum_atom', liveSlug: 'tahsili-phys_12_08', titleAr: 'فيزياء الكم والذرة', titleKeywordsAr: ['الكم', 'الذرة'] },
];

const MAP_BY_FACTORY_SLUG = new Map<string, LiveSkillMappingEntry>(
  PHYSICS_FACTORY_TO_LIVE_SLUG_MAP.map((entry) => [entry.factorySlug, entry])
);

export function resolveLiveSkillSlug(factorySlug: string): string {
  return MAP_BY_FACTORY_SLUG.get(factorySlug)?.liveSlug ?? factorySlug;
}

export function getLiveSkillKeywords(factorySlug: string): ReadonlyArray<string> {
  return MAP_BY_FACTORY_SLUG.get(factorySlug)?.titleKeywordsAr ?? [];
}

/**
 * Matches a factory slug against a live `public.skills` list by:
 * 1) exact factorySlug, 2) explicit mapped liveSlug, 3) Arabic title keyword match.
 */
export function matchLiveSkillRecord(
  factorySlug: string,
  liveSkills: ReadonlyArray<{ id: string; slug: string; title_ar?: string | null }>
): { id: string; slug: string } | null {
  const byExact = liveSkills.find((s) => s.slug === factorySlug);
  if (byExact) return { id: byExact.id, slug: byExact.slug };

  const mappedSlug = resolveLiveSkillSlug(factorySlug);
  const byMapped = liveSkills.find((s) => s.slug === mappedSlug);
  if (byMapped) return { id: byMapped.id, slug: byMapped.slug };

  const keywords = getLiveSkillKeywords(factorySlug);
  if (keywords.length > 0) {
    let best: { id: string; slug: string; hits: number } | null = null;
    for (const s of liveSkills) {
      const title = s.title_ar ?? '';
      const hits = keywords.filter((kw) => title.includes(kw)).length;
      if (hits > 0 && (!best || hits > best.hits)) {
        best = { id: s.id, slug: s.slug, hits };
      }
    }
    if (best) return { id: best.id, slug: best.slug };
  }

  return null;
}
