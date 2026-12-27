import type { SourceRegistryEntry, SourceType } from './types';

const VALID_TYPES: ReadonlySet<SourceType> = new Set([
  'youtube',
  'telegram',
  'teacher_file',
  'official',
  'web',
]);

export function validateSourceEntry(entry: SourceRegistryEntry): void {
  if (!entry.id.trim()) throw new Error('Source entry id is required');
  if (!VALID_TYPES.has(entry.type)) {
    throw new Error(`Unsupported source type: ${String(entry.type)}`);
  }
  if (!entry.name.trim()) throw new Error(`Source name is required for ${entry.id}`);
  if (!entry.url.trim()) throw new Error(`Source url is required for ${entry.id}`);
  if (!entry.rightsNote.trim()) {
    throw new Error(`Rights/usage note is required for ${entry.id}`);
  }
}

export class SourceRegistry {
  private readonly entries = new Map<string, SourceRegistryEntry>();

  constructor(initialEntries: ReadonlyArray<SourceRegistryEntry> = []) {
    for (const entry of initialEntries) {
      this.register(entry);
    }
  }

  register(entry: SourceRegistryEntry): SourceRegistryEntry {
    validateSourceEntry(entry);
    const copy: SourceRegistryEntry = { ...entry };
    this.entries.set(copy.id, copy);
    return copy;
  }

  get(id: string): SourceRegistryEntry | undefined {
    const entry = this.entries.get(id);
    return entry ? { ...entry } : undefined;
  }

  list(filter?: { type?: SourceType; enabledOnly?: boolean }): SourceRegistryEntry[] {
    const result: SourceRegistryEntry[] = [];
    for (const entry of this.entries.values()) {
      if (filter?.type && entry.type !== filter.type) continue;
      if (filter?.enabledOnly && !entry.enabled) continue;
      result.push({ ...entry });
    }
    return result;
  }

  setEnabled(id: string, enabled: boolean): SourceRegistryEntry {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`Unknown source id: ${id}`);
    entry.enabled = enabled;
    return { ...entry };
  }

  markChecked(id: string, isoTimestamp: string): SourceRegistryEntry {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`Unknown source id: ${id}`);
    entry.lastChecked = isoTimestamp;
    return { ...entry };
  }
}

export const DEFAULT_FIXTURE_SOURCES: ReadonlyArray<SourceRegistryEntry> = [
  {
    id: 'src-yt-physics-01',
    type: 'youtube',
    name: 'Fixture Physics YouTube Channel',
    url: 'https://youtube.example.invalid/@safwa-physics-fixture',
    rightsNote: 'Metadata and transcript reference only; no verbatim republishing.',
    lastChecked: null,
    enabled: true,
  },
  {
    id: 'src-tg-tahsili-01',
    type: 'telegram',
    name: 'Fixture Tahsili Study Telegram Export',
    url: 'https://t.me/safwa_fixture_channel',
    rightsNote: 'Authorized teacher export JSON; personal identifiers stripped.',
    lastChecked: null,
    enabled: true,
  },
  {
    id: 'src-file-teacher-01',
    type: 'teacher_file',
    name: 'Fixture Teacher Physics Worksheet (PDF/DOCX)',
    url: 'file://fixtures/teacher-physics-batch.pdf',
    rightsNote: 'Internal Al-Safwa teacher-authored worksheet.',
    lastChecked: null,
    enabled: true,
  },
  {
    id: 'src-official-qiyas-01',
    type: 'official',
    name: 'Fixture Official Blueprint Sample',
    url: 'https://official.example.invalid/tahsili-blueprint',
    rightsNote: 'Public syllabus blueprint structure reference.',
    lastChecked: null,
    enabled: true,
  },
  {
    id: 'src-web-edu-01',
    type: 'web',
    name: 'Fixture Web Physics Reference',
    url: 'https://web.example.invalid/physics-notes',
    rightsNote: 'Summary/refinery extraction only; no direct copying.',
    lastChecked: null,
    enabled: true,
  },
];

const MIMICRY_RIGHTS_NOTE = 'pattern/mimicry reference only, no verbatim copying';

/**
 * Curated Saudi exam reference sources across GAT (Quant/Verbal), Tahsili (4 subjects), and STEP.
 * ALL entries start with `enabled: false` until Mohamed explicitly approves each source.
 */
export const CURATED_SAUDI_EXAM_SOURCES: ReadonlyArray<SourceRegistryEntry> = [
  // --- GAT Quantitative ---
  {
    id: 'gat-quant-fahad-altamimi',
    type: 'youtube',
    exam: 'gat',
    section: 'quant',
    name: 'Fahad Al-Tamimi (فهد التميمي — قدرات كمي)',
    url: 'https://www.youtube.com/@fahad-altamimi-placeholder',
    skillsCovered: ['quant-powers', 'quant-ratios-proportions', 'quant-triangles-pythagoras', 'quant-shaded-areas'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-quant-emad-aljaziri-almoasser',
    type: 'youtube',
    exam: 'gat',
    section: 'quant',
    name: 'Emad Al-Jaziri / Al-Moasser (عماد الجزيري / المعاصر)',
    url: 'https://www.youtube.com/@almoasser-placeholder',
    skillsCovered: ['quant-equations', 'quant-inequalities', 'quant-percentages', 'quant-charts-graphs'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-quant-almunsif',
    type: 'telegram',
    exam: 'gat',
    section: 'quant',
    name: 'Al-Munsif Compilations (تجميعات المنصف)',
    url: 'https://t.me/almunsif_placeholder',
    skillsCovered: ['quant-angles-polygons', 'quant-circles', 'quant-3d-solids', 'quant-shaded-areas'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-quant-mazalla',
    type: 'telegram',
    exam: 'gat',
    section: 'quant',
    name: 'Mazalla Quant (مظلة كمي)',
    url: 'https://t.me/mazalla_quant_placeholder',
    skillsCovered: ['quant-powers', 'quant-percentages', 'quant-charts-graphs'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-quant-sahab',
    type: 'telegram',
    exam: 'gat',
    section: 'quant',
    name: 'Sahab Quant (سحاب قدرات)',
    url: 'https://t.me/sahab_quant_placeholder',
    skillsCovered: ['quant-equations', 'quant-ratios-proportions', 'quant-angles-polygons'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'biweekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-quant-ghasham',
    type: 'teacher_file',
    exam: 'gat',
    section: 'quant',
    name: 'Ghasham Quant Bank (غشام كمي)',
    url: 'file://approved-banks/ghasham-quant.pdf',
    skillsCovered: ['quant-powers', 'quant-shaded-areas', 'quant-triangles-pythagoras', 'quant-charts-graphs'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'monthly',
    lastChecked: null,
    enabled: false,
  },

  // --- GAT Verbal ---
  {
    id: 'gat-verbal-ihab-abdelazim-nasr',
    type: 'youtube',
    exam: 'gat',
    section: 'verbal',
    name: 'Ihab Abdelazim / Nasr (إيهاب عبدالعظيم / نصر — لفظي)',
    url: 'https://www.youtube.com/@ihab-verbal-placeholder',
    skillsCovered: ['gat-analogy', 'gat-sentence-completion', 'gat-contextual-error', 'gat-reading-comp'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'gat-verbal-mazalla',
    type: 'telegram',
    exam: 'gat',
    section: 'verbal',
    name: 'Mazalla Verbal (مظلة لفظي)',
    url: 'https://t.me/mazalla_verbal_placeholder',
    skillsCovered: ['gat-analogy', 'gat-contextual-error', 'gat-odd-one-out', 'gat-reading-comp'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },

  // --- Tahsili (Nasser Abdulkarim 4 subjects + specialized channels) ---
  {
    id: 'tahsili-math-nasser-abdulkarim',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-math',
    name: 'Nasser Abdulkarim — Tahsili Math (ناصر عبدالكريم — رياضيات)',
    url: 'https://www.youtube.com/@nasser-math-placeholder',
    skillsCovered: ['math_10_01', 'math_11_01', 'math_12_01', 'math_12_05'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-physics-nasser-abdulkarim',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-physics',
    name: 'Nasser Abdulkarim — Tahsili Physics (ناصر عبدالكريم — فيزياء)',
    url: 'https://www.youtube.com/@nasser-physics-placeholder',
    skillsCovered: ['phys_10_02', 'phys_11_09', 'phys_11_10', 'phys_12_01', 'phys_12_02', 'phys_12_04', 'phys_12_05', 'phys_12_08'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-chemistry-nasser-abdulkarim',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-chemistry',
    name: 'Nasser Abdulkarim — Tahsili Chemistry (ناصر عبدالكريم — كيمياء)',
    url: 'https://www.youtube.com/@nasser-chemistry-placeholder',
    skillsCovered: ['chem_10_01', 'chem_10_03', 'chem_11_04', 'chem_12_06'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-biology-nasser-abdulkarim',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-biology',
    name: 'Nasser Abdulkarim — Tahsili Biology (ناصر عبدالكريم — أحياء)',
    url: 'https://www.youtube.com/@nasser-biology-placeholder',
    skillsCovered: ['bio_10_01', 'bio_11_03', 'bio_12_02', 'bio_12_05'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-einstein',
    type: 'telegram',
    exam: 'tahsili',
    section: 'tahsili-physics',
    name: 'Einstein Tahsili (أينشتاين تحصيلي)',
    url: 'https://t.me/einstein_tahsili_placeholder',
    skillsCovered: ['phys_11_09', 'phys_12_02', 'phys_12_04', 'phys_12_08'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-rakan-ali',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-physics',
    name: 'Rakan Ali (راكان علي — تحصيلي)',
    url: 'https://www.youtube.com/@rakan-ali-placeholder',
    skillsCovered: ['phys_10_02', 'phys_11_09', 'phys_12_01', 'phys_12_05'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'biweekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-mohandisat-altahsili',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-math',
    name: 'Mohandisat Al-Tahsili (مهندسة التحصيلي)',
    url: 'https://www.youtube.com/@mohandisat-altahsili-placeholder',
    skillsCovered: ['math_11_01', 'math_12_01', 'phys_12_08'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-dabour',
    type: 'telegram',
    exam: 'tahsili',
    section: 'tahsili-chemistry',
    name: 'Dabour Tahsili (دبور تحصيلي)',
    url: 'https://t.me/dabour_tahsili_placeholder',
    skillsCovered: ['chem_10_01', 'chem_10_03', 'bio_10_01'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'biweekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'tahsili-wameed-physics',
    type: 'youtube',
    exam: 'tahsili',
    section: 'tahsili-physics',
    name: 'Wameed Physics (وميض الفيزياء)',
    url: 'https://www.youtube.com/@wameed-physics-placeholder',
    skillsCovered: ['phys_11_09', 'phys_11_10', 'phys_12_01', 'phys_12_02', 'phys_12_03', 'phys_12_04', 'phys_12_05'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },

  // --- STEP Specialized Channels ---
  {
    id: 'step-grammar-specialized',
    type: 'youtube',
    exam: 'step',
    section: 'step-grammar',
    name: 'STEP Grammar & Structure Channel (قواعد ستيب)',
    url: 'https://www.youtube.com/@step-grammar-placeholder',
    skillsCovered: ['step-grammar-core', 'step-conditionals', 'step-tenses', 'step-subject-verb-agreement'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'weekly',
    lastChecked: null,
    enabled: false,
  },
  {
    id: 'step-reading-compositional-specialized',
    type: 'web',
    exam: 'step',
    section: 'step-reading',
    name: 'STEP Reading & Compositional Channel (قراءة وتحليل كتابي ستيب)',
    url: 'https://web.example.invalid/step-reading-compositional',
    skillsCovered: ['step-reading-core', 'step-listening-core', 'cohesion', 'punctuation'],
    rightsNote: MIMICRY_RIGHTS_NOTE,
    updateCadence: 'biweekly',
    lastChecked: null,
    enabled: false,
  },
];
