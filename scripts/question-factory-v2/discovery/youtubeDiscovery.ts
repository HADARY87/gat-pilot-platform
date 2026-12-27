import {
  extractYouTubeVideoId,
  parseTimedTextXml,
  type FetchFn,
  type SleepFn,
} from '../connectors/youtubeConnector';
import type { RawIntakeItem } from '../types';
import type { DiscoveredCandidate } from './googleDiscovery';
import { safeFetch } from './resilientFetch';

const AUTHORITY_SIGNALS: ReadonlyArray<string> = [
  'ناصر عبدالكريم',
  'وميض الفيزياء',
  'فهد التميمي',
  'المعاصر',
  'عماد الجزيري',
  'راكان علي',
  'مهندسة التحصيلي',
  'إيهاب عبدالعظيم',
  'أينشتاين',
  'غشام',
  'المنصف',
];

export interface RankedYouTubeCandidate extends DiscoveredCandidate {
  videoId: string;
  rankScore: number;
}

export interface YouTubeDiscoveryOptions {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  env?: Record<string, string | undefined>;
  rateLimitMs?: number;
  timeoutMs?: number;
  retries?: number;
  topNTranscripts?: number;
  lastCheckedIso?: string | null;
  verbose?: boolean;
  verboseLog?: (line: string) => void;
}

export interface YouTubeDiscoveryResult {
  candidates: RankedYouTubeCandidate[];
  rawItems: RawIntakeItem[];
  warnings: string[];
  mode: 'youtube_data_api' | 'public_html_fallback';
  skippedByLastChecked: number;
  transcriptStats: {
    attempted: number;
    succeeded: number;
    successRate: number;
  };
}

export function parseYouTubePublicSearchHtml(
  html: string,
  query: string,
  skillSlug: string,
  discoveredAt: string
): DiscoveredCandidate[] {
  const results: DiscoveredCandidate[] = [];
  const regex = /"videoId":"([A-Za-z0-9_-]{6,})"[\s\S]{0,400}?"title":\{"runs":\[\{"text":"([^"]+)"\}\]/g;
  const seen = new Set<string>();
  let match: RegExpExecArray | null = regex.exec(html);

  while (match) {
    const videoId = match[1];
    const title = match[2];
    if (!seen.has(videoId)) {
      seen.add(videoId);
      results.push({
        platform: 'youtube',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        title,
        snippet: title,
        query,
        skillSlug,
        discoveredAt,
      });
    }
    match = regex.exec(html);
  }
  return results;
}

export function rankYouTubeCandidate(c: DiscoveredCandidate, videoId: string): RankedYouTubeCandidate {
  let score = 40;
  const hay = `${c.title} ${c.snippet} ${c.channelName ?? ''}`;
  if (AUTHORITY_SIGNALS.some((sig) => hay.includes(sig))) score += 25;
  if (/شرح|تجميعات|أسئلة|تحصيلي|قدرات|STEP/i.test(hay)) score += 15;
  if (c.publishedAt && c.publishedAt >= '2026-01-01') score += 10;
  if (c.hasTranscript) score += 10;
  return { ...c, videoId, rankScore: Math.min(100, score) };
}

interface YouTubeSearchApiResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      description?: string;
      channelTitle?: string;
      publishedAt?: string;
    };
  }>;
}

export async function discoverYouTubeSources(
  queries: ReadonlyArray<{ query: string; skillSlug: string }>,
  options: YouTubeDiscoveryOptions = {}
): Promise<YouTubeDiscoveryResult> {
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const env = options.env ?? process.env;
  const rateLimitMs = options.rateLimitMs ?? 250;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const retries = options.retries ?? 1;
  const topN = options.topNTranscripts ?? 5;
  const vlog = options.verbose ? (options.verboseLog ?? console.error) : null;
  const apiKey = env.YOUTUBE_API_KEY?.trim() ?? '';

  const mode: YouTubeDiscoveryResult['mode'] = apiKey ? 'youtube_data_api' : 'public_html_fallback';
  const warnings: string[] = [];
  if (mode === 'public_html_fallback') {
    warnings.push('YOUTUBE_API_KEY is not set; using public YouTube search results parsing fallback.');
  }

  const discoveredAt = '2026-12-27T00:00:00.000Z';
  const lastCheckedMs = options.lastCheckedIso ? Date.parse(options.lastCheckedIso) : null;
  let skippedByLastChecked = 0;

  const byVideoId = new Map<string, RankedYouTubeCandidate>();

  for (let i = 0; i < queries.length; i += 1) {
    const q = queries[i];
    if (i > 0 && rateLimitMs > 0) await sleepFn(rateLimitMs);

    if (mode === 'youtube_data_api') {
      const url =
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5` +
        `&q=${encodeURIComponent(q.query)}&key=${encodeURIComponent(apiKey)}`;
      const fetched = await safeFetch(url, {
        fetchFn: options.fetchFn,
        sleepFn,
        timeoutMs,
        retries,
        retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
      });
      if (!fetched.ok) {
        warnings.push(`[youtube] host=${fetched.host} query="${q.query}" failed: ${fetched.errorCause}`);
        vlog?.(`[verbose][youtube] query="${q.query}" status=FAILED (${fetched.errorCause}) candidates=0`);
        continue;
      }
      const data = (await fetched.response.json()) as YouTubeSearchApiResponse;
      let added = 0;
      for (const item of data.items ?? []) {
        const videoId = item.id?.videoId;
        if (!videoId) continue;
        const publishedAt = item.snippet?.publishedAt;
        if (lastCheckedMs !== null && publishedAt && Date.parse(publishedAt) <= lastCheckedMs) {
          skippedByLastChecked += 1;
          continue;
        }
        const cand: DiscoveredCandidate = {
          platform: 'youtube',
          url: `https://www.youtube.com/watch?v=${videoId}`,
          title: item.snippet?.title ?? videoId,
          snippet: item.snippet?.description ?? '',
          channelName: item.snippet?.channelTitle,
          publishedAt,
          query: q.query,
          skillSlug: q.skillSlug,
          discoveredAt,
        };
        const ranked = rankYouTubeCandidate(cand, videoId);
        if (!byVideoId.has(videoId) || ranked.rankScore > byVideoId.get(videoId)!.rankScore) {
          byVideoId.set(videoId, ranked);
        }
        added += 1;
      }
      vlog?.(`[verbose][youtube] query="${q.query}" status=OK candidates=${added}`);
    } else {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q.query)}`;
      const fetched = await safeFetch(url, {
        fetchFn: options.fetchFn,
        sleepFn,
        timeoutMs,
        retries,
        retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
      });
      if (!fetched.ok) {
        warnings.push(`[youtube] host=${fetched.host} query="${q.query}" failed: ${fetched.errorCause}`);
        vlog?.(`[verbose][youtube] query="${q.query}" status=FAILED (${fetched.errorCause}) candidates=0`);
        continue;
      }
      const html = await fetched.response.text();
      const parsed = parseYouTubePublicSearchHtml(html, q.query, q.skillSlug, discoveredAt);
      for (const c of parsed) {
        const videoId = extractYouTubeVideoId(c.url);
        if (!videoId) continue;
        const ranked = rankYouTubeCandidate(c, videoId);
        if (!byVideoId.has(videoId)) byVideoId.set(videoId, ranked);
      }
      vlog?.(`[verbose][youtube] query="${q.query}" status=OK candidates=${parsed.length}`);
    }
  }

  const rankedList = Array.from(byVideoId.values()).sort((a, b) => b.rankScore - a.rankScore);
  const rawItems: RawIntakeItem[] = [];
  let transcriptAttempted = 0;
  let transcriptSucceeded = 0;

  for (const top of rankedList.slice(0, topN)) {
    transcriptAttempted += 1;
    const candidateTranscriptUrls = [
      `https://www.youtube.com/api/timedtext?lang=ar&v=${encodeURIComponent(top.videoId)}`,
      `https://www.youtube.com/api/timedtext?lang=ar&kind=asr&v=${encodeURIComponent(top.videoId)}`,
      `https://www.youtube.com/api/timedtext?lang=en&kind=asr&v=${encodeURIComponent(top.videoId)}`,
    ];

    let cues: ReturnType<typeof parseTimedTextXml> = [];
    let lastErr = 'empty transcript';

    for (const transcriptUrl of candidateTranscriptUrls) {
      const tRes = await safeFetch(transcriptUrl, {
        fetchFn: options.fetchFn,
        sleepFn,
        timeoutMs,
        retries,
        retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
      });
      if (!tRes.ok) {
        lastErr = tRes.errorCause;
        continue;
      }
      const parsedCues = parseTimedTextXml(await tRes.response.text());
      if (parsedCues.length > 0) {
        cues = parsedCues;
        break;
      }
    }

    if (cues.length === 0) {
      warnings.push(`[youtube-transcript] video=${top.videoId} unavailable: ${lastErr}`);
      continue;
    }

    transcriptSucceeded += 1;
    top.hasTranscript = true;
    top.rankScore = Math.min(100, top.rankScore + 10);

    const startSec = cues[0].startSec;
    rawItems.push({
      rawId: `disc-yt-${top.videoId}-${startSec}`,
      provenance: {
        sourceId: `discovered-yt-${top.videoId}`,
        sourceType: 'youtube',
        sourceName: top.channelName ?? top.title,
        sourceRef: `yt:${top.videoId}@${startSec}s`,
        retrievedAt: top.publishedAt ?? discoveredAt,
        timestampSec: startSec,
        url: `${top.url}&t=${startSec}s`,
      },
      stem: cues.map((c) => c.text).join('\n'),
      options: {},
      skillSlugHint: top.skillSlug,
      audioTranscript: cues.map((c) => `[${c.startSec}s] ${c.text}`).join(' '),
      metadata: { videoId: top.videoId, videoTitle: top.title, rankScore: top.rankScore },
    });
  }

  return {
    candidates: rankedList,
    rawItems,
    warnings,
    mode,
    skippedByLastChecked,
    transcriptStats: {
      attempted: transcriptAttempted,
      succeeded: transcriptSucceeded,
      successRate:
        transcriptAttempted > 0 ? Number((transcriptSucceeded / transcriptAttempted).toFixed(2)) : 0,
    },
  };
}
