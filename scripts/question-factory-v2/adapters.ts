import type { IntakeAdapter, RawIntakeItem, SourceRegistryEntry } from './types';

export interface YouTubeTranscriptCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface YouTubeFixturePayload {
  videoId: string;
  title: string;
  channelTitle: string;
  cues: ReadonlyArray<YouTubeTranscriptCue>;
  items: ReadonlyArray<Omit<RawIntakeItem, 'provenance'> & { timestampSec?: number }>;
}

export class YouTubeIntakeAdapter implements IntakeAdapter {
  readonly sourceType = 'youtube' as const;

  constructor(private readonly fixtureProvider: (source: SourceRegistryEntry) => YouTubeFixturePayload) {}

  async fetchItems(source: SourceRegistryEntry): Promise<RawIntakeItem[]> {
    if (source.type !== 'youtube') {
      throw new Error(`YouTubeIntakeAdapter expected source type 'youtube', got '${source.type}'`);
    }
    const payload = this.fixtureProvider(source);
    const retrievedAt = '2026-12-27T00:00:00.000Z';

    return payload.items.map((item) => {
      const ts = item.timestampSec ?? 0;
      const cueText = payload.cues
        .filter((cue) => cue.startSec >= ts && cue.startSec <= ts + 120)
        .map((cue) => `[${cue.startSec}s] ${cue.text}`)
        .join(' ');
      return {
        ...item,
        audioTranscript: item.audioTranscript ?? (cueText || null),
        provenance: {
          sourceId: source.id,
          sourceType: 'youtube',
          sourceName: source.name,
          sourceRef: `yt:${payload.videoId}@${ts}s`,
          retrievedAt,
          timestampSec: ts,
          url: `${source.url}#t=${ts}`,
        },
      };
    });
  }
}

export interface TelegramMessageFixture {
  messageId: string;
  date: string;
  text: string;
  item: Omit<RawIntakeItem, 'provenance'>;
}

export class TelegramIntakeAdapter implements IntakeAdapter {
  readonly sourceType = 'telegram' as const;

  constructor(
    private readonly fixtureProvider: (source: SourceRegistryEntry) => ReadonlyArray<TelegramMessageFixture>
  ) {}

  async fetchItems(source: SourceRegistryEntry): Promise<RawIntakeItem[]> {
    if (source.type !== 'telegram') {
      throw new Error(`TelegramIntakeAdapter expected source type 'telegram', got '${source.type}'`);
    }
    const messages = this.fixtureProvider(source);
    return messages.map((msg) => ({
      ...msg.item,
      provenance: {
        sourceId: source.id,
        sourceType: 'telegram',
        sourceName: source.name,
        sourceRef: `tg:${source.id}/${msg.messageId}`,
        retrievedAt: msg.date,
        messageId: msg.messageId,
        url: `${source.url}/${msg.messageId}`,
      },
    }));
  }
}

export interface TeacherFileFixture {
  fileName: string;
  format: 'pdf' | 'docx';
  items: ReadonlyArray<Omit<RawIntakeItem, 'provenance'> & { pageNumber?: number }>;
}

export class FileIntakeAdapter implements IntakeAdapter {
  readonly sourceType = 'teacher_file' as const;

  constructor(private readonly fixtureProvider: (source: SourceRegistryEntry) => TeacherFileFixture) {}

  async fetchItems(source: SourceRegistryEntry): Promise<RawIntakeItem[]> {
    if (source.type !== 'teacher_file') {
      throw new Error(`FileIntakeAdapter expected source type 'teacher_file', got '${source.type}'`);
    }
    const file = this.fixtureProvider(source);
    if (file.format !== 'pdf' && file.format !== 'docx') {
      throw new Error(`Unsupported file format: ${file.format}`);
    }
    const retrievedAt = '2026-12-27T00:00:00.000Z';
    return file.items.map((item) => ({
      ...item,
      provenance: {
        sourceId: source.id,
        sourceType: 'teacher_file',
        sourceName: source.name,
        sourceRef: `file:${file.fileName}#p${item.pageNumber ?? 1}`,
        retrievedAt,
        fileName: file.fileName,
        pageNumber: item.pageNumber ?? 1,
        url: source.url,
      },
    }));
  }
}

export interface WebPageFixture {
  pageUrl: string;
  pageTitle: string;
  items: ReadonlyArray<Omit<RawIntakeItem, 'provenance'>>;
}

export class WebPageIntakeAdapter implements IntakeAdapter {
  readonly sourceType = 'web' as const;

  constructor(private readonly fixtureProvider: (source: SourceRegistryEntry) => WebPageFixture) {}

  async fetchItems(source: SourceRegistryEntry): Promise<RawIntakeItem[]> {
    if (source.type !== 'web') {
      throw new Error(`WebPageIntakeAdapter expected source type 'web', got '${source.type}'`);
    }
    const page = this.fixtureProvider(source);
    const retrievedAt = '2026-12-27T00:00:00.000Z';
    return page.items.map((item) => ({
      ...item,
      provenance: {
        sourceId: source.id,
        sourceType: 'web',
        sourceName: source.name,
        sourceRef: `web:${page.pageUrl}#${item.rawId}`,
        retrievedAt,
        url: page.pageUrl,
      },
    }));
  }
}
