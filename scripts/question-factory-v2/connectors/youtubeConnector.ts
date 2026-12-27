import type { RawIntakeItem, SourceRegistryEntry } from '../types';

export interface HttpResponseLike {
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

export type FetchFn = (url: string) => Promise<HttpResponseLike>;
export type SleepFn = (ms: number) => Promise<void>;

export interface YouTubeConnectorOptions {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  env?: Record<string, string | undefined>;
  rateLimitMs?: number;
  videoUrls?: ReadonlyArray<string>;
  transcriptLang?: string;
}

export interface YouTubeConnectorResult {
  items: RawIntakeItem[];
  warnings: string[];
  mode: 'api+transcript' | 'transcript_only';
  skippedByLastChecked: number;
  fetchedVideoCount: number;
}

interface ParsedCue {
  startSec: number;
  durationSec: number;
  text: string;
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return id || null;
    }
    const v = parsed.searchParams.get('v');
    if (v) return v;
    const match = parsed.pathname.match(/\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{6,})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function parseTimedTextXml(xml: string): ParsedCue[] {
  const cues: ParsedCue[] = [];
  const regex = /<text\s+[^>]*start="([^"]+)"(?:[^>]*dur="([^"]+)")?[^>]*>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null = regex.exec(xml);
  while (match) {
    const startSec = Number.parseFloat(match[1]) || 0;
    const durationSec = Number.parseFloat(match[2] ?? '0') || 0;
    const decoded = match[3]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (decoded) {
      cues.push({ startSec: Math.round(startSec), durationSec: Math.round(durationSec), text: decoded });
    }
    match = regex.exec(xml);
  }
  return cues;
}

interface YouTubeApiVideoItem {
  id?: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    description?: string;
  };
}

interface YouTubeApiVideoResponse {
  items?: YouTubeApiVideoItem[];
}

export async function fetchYouTubeSource(
  source: SourceRegistryEntry,
  options: YouTubeConnectorOptions = {}
): Promise<YouTubeConnectorResult> {
  if (source.type !== 'youtube') {
    throw new Error(`YouTube connector expected source type 'youtube', got '${source.type}'`);
  }
  if (!source.enabled) {
    return {
      items: [],
      warnings: [`Source '${source.id}' is disabled.`],
      mode: 'transcript_only',
      skippedByLastChecked: 0,
      fetchedVideoCount: 0,
    };
  }
  if (!source.rightsNote.trim()) {
    throw new Error(`Source '${source.id}' missing rightsNote; refusing intake.`);
  }

  const fetchFn: FetchFn = options.fetchFn ?? ((url) => globalThis.fetch(url));
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const env = options.env ?? process.env;
  const rateLimitMs = options.rateLimitMs ?? 250;
  const lang = options.transcriptLang ?? 'ar';

  const apiKey = env.YOUTUBE_API_KEY?.trim() ?? '';
  const warnings: string[] = [];
  const mode: 'api+transcript' | 'transcript_only' = apiKey ? 'api+transcript' : 'transcript_only';

  if (!apiKey) {
    warnings.push(
      'YOUTUBE_API_KEY is not set in environment; continuing with transcript-only public path.'
    );
  }

  const candidateUrls = options.videoUrls && options.videoUrls.length > 0 ? options.videoUrls : [source.url];
  const videoIds = candidateUrls
    .map((u) => extractYouTubeVideoId(u))
    .filter((id): id is string => Boolean(id));

  if (videoIds.length === 0) {
    warnings.push(`No video IDs resolved from source '${source.id}' URL(s).`);
    return { items: [], warnings, mode, skippedByLastChecked: 0, fetchedVideoCount: 0 };
  }

  const lastCheckedMs = source.lastChecked ? Date.parse(source.lastChecked) : null;
  const items: RawIntakeItem[] = [];
  let skippedByLastChecked = 0;
  let fetchedVideoCount = 0;

  for (let idx = 0; idx < videoIds.length; idx += 1) {
    const videoId = videoIds[idx];
    if (idx > 0 && rateLimitMs > 0) {
      await sleepFn(rateLimitMs);
    }

    let title = `YouTube Video ${videoId}`;
    let publishedAt = new Date().toISOString();

    if (apiKey) {
      const apiUrl =
        `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}` +
        `&key=${encodeURIComponent(apiKey)}`;
      const metaRes = await fetchFn(apiUrl);
      if (metaRes.ok) {
        const parsed = (await metaRes.json()) as YouTubeApiVideoResponse;
        const snippet = parsed.items?.[0]?.snippet;
        if (snippet?.title) title = snippet.title;
        if (snippet?.publishedAt) publishedAt = snippet.publishedAt;
      } else {
        warnings.push(`YouTube Data API returned HTTP ${metaRes.status} for video ${videoId}.`);
      }
    }

    if (lastCheckedMs !== null && !Number.isNaN(lastCheckedMs)) {
      const pubMs = Date.parse(publishedAt);
      if (!Number.isNaN(pubMs) && pubMs <= lastCheckedMs) {
        skippedByLastChecked += 1;
        continue;
      }
    }

    fetchedVideoCount += 1;
    const transcriptUrl = `https://www.youtube.com/api/timedtext?lang=${encodeURIComponent(lang)}&v=${encodeURIComponent(videoId)}`;
    const transcriptRes = await fetchFn(transcriptUrl);
    if (!transcriptRes.ok) {
      warnings.push(`Public transcript unavailable (HTTP ${transcriptRes.status}) for video ${videoId}.`);
      continue;
    }

    const xml = await transcriptRes.text();
    const cues = parseTimedTextXml(xml);
    if (cues.length === 0) {
      warnings.push(`Empty transcript for video ${videoId}.`);
      continue;
    }

    // Group cues into question-sized windows (up to 4 cues per raw item)
    const windowSize = 4;
    for (let i = 0; i < cues.length; i += windowSize) {
      const slice = cues.slice(i, i + windowSize);
      const startSec = slice[0].startSec;
      const joinedText = slice.map((c) => c.text).join('\n');
      const timestampedTranscript = slice.map((c) => `[${c.startSec}s] ${c.text}`).join(' ');

      items.push({
        rawId: `yt-${videoId}-${startSec}`,
        provenance: {
          sourceId: source.id,
          sourceType: 'youtube',
          sourceName: source.name,
          sourceRef: `yt:${videoId}@${startSec}s`,
          retrievedAt: publishedAt,
          timestampSec: startSec,
          url: `https://www.youtube.com/watch?v=${videoId}&t=${startSec}s`,
        },
        stem: joinedText,
        options: {},
        audioTranscript: timestampedTranscript,
        metadata: {
          videoId,
          videoTitle: title,
          rightsNote: source.rightsNote,
          connectorMode: mode,
        },
      });
    }
  }

  return { items, warnings, mode, skippedByLastChecked, fetchedVideoCount };
}
