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
