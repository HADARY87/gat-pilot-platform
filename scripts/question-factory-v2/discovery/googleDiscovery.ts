import type { FetchFn, SleepFn } from '../connectors/youtubeConnector';
import { safeFetch } from './resilientFetch';

export interface DiscoveredCandidate {
  platform: 'youtube' | 'telegram' | 'google_web';
  url: string;
  title: string;
  snippet: string;
  channelName?: string;
  channelSlug?: string;
  publishedAt?: string;
  hasTranscript?: boolean;
  query: string;
  skillSlug: string;
  discoveredAt: string;
}

export interface GoogleDiscoveryOptions {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  env?: Record<string, string | undefined>;
  rateLimitMs?: number;
  timeoutMs?: number;
  retries?: number;
  verbose?: boolean;
  verboseLog?: (line: string) => void;
}

export interface GoogleDiscoveryResult {
  candidates: DiscoveredCandidate[];
  discoveredTelegramChannels: string[];
  warnings: string[];
  mode: 'google_cse_api' | 'public_html_fallback';
}

export function extractTelegramSlugFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('t.me')) return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    const slug = parts[0] === 's' ? parts[1] : parts[0];
    if (!slug || slug.startsWith('+') || slug === 'joinchat') return null;
    return slug.toLowerCase();
  } catch {
    return null;
  }
}

const IGNORED_GOOGLE_HOSTS = [
  'google.com',
  'www.google.com',
  'accounts.google.com',
  'support.google.com',
  'policies.google.com',
  'maps.google.com',
  'translate.google.com',
  'consent.google.com',
  'play.google.com',
  'gstatic.com',
  'googleusercontent.com',
];

export function isGoogleBlockedHtml(html: string): boolean {
  return /(?:unusual traffic|\/sorry\/|consent\.google\.com|Our systems have detected|enablejs|g-recaptcha)/i.test(
    html
  );
}

function unwrapGoogleHref(rawHref: string): string | null {
  const clean = rawHref.replace(/&amp;/g, '&').trim();
  if (clean.startsWith('/url?')) {
    try {
      const parsed = new URL(`https://www.google.com${clean}`);
      const q = parsed.searchParams.get('q');
      return q && /^https?:\/\//i.test(q) ? q : null;
    } catch {
      return null;
    }
  }
  if (/^https?:\/\//i.test(clean)) return clean;
  return null;
}

function isIgnoredHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return IGNORED_GOOGLE_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return true;
  }
}

export function parseGooglePublicHtml(
  html: string,
  query: string,
  skillSlug: string,
  discoveredAt: string
): DiscoveredCandidate[] {
  if (isGoogleBlockedHtml(html)) return [];
  const candidates: DiscoveredCandidate[] = [];
  const seenUrls = new Set<string>();
  const anchorRegex = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null = anchorRegex.exec(html);

  while (match) {
    const url = unwrapGoogleHref(match[1]);
    if (!url || isIgnoredHost(url) || seenUrls.has(url)) {
      match = anchorRegex.exec(html);
      continue;
    }
    const title = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!title || title.length < 4) {
      match = anchorRegex.exec(html);
      continue;
    }
    seenUrls.add(url);

    const platform: DiscoveredCandidate['platform'] =
      url.includes('youtube.com') || url.includes('youtu.be')
        ? 'youtube'
        : url.includes('t.me/')
          ? 'telegram'
          : 'google_web';

    candidates.push({
      platform,
      url,
      title,
      snippet: title,
      channelSlug: platform === 'telegram' ? (extractTelegramSlugFromUrl(url) ?? undefined) : undefined,
      query,
      skillSlug,
      discoveredAt,
    });

    match = anchorRegex.exec(html);
  }
  return candidates;
}

interface GoogleCseResponse {
  items?: Array<{
    link?: string;
    title?: string;
    snippet?: string;
  }>;
}

export async function discoverViaGoogle(
  queries: ReadonlyArray<{ query: string; skillSlug: string }>,
  options: GoogleDiscoveryOptions = {}
): Promise<GoogleDiscoveryResult> {
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const env = options.env ?? process.env;
  const rateLimitMs = options.rateLimitMs ?? 300;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const retries = options.retries ?? 1;
  const vlog = options.verbose ? (options.verboseLog ?? console.error) : null;
  const apiKey = env.GOOGLE_SEARCH_API_KEY?.trim() ?? '';
  const cx = env.GOOGLE_SEARCH_CX?.trim() ?? '';

  const mode: GoogleDiscoveryResult['mode'] = apiKey && cx ? 'google_cse_api' : 'public_html_fallback';
  const warnings: string[] = [];
  if (mode === 'public_html_fallback') {
    warnings.push(
      'GOOGLE_SEARCH_API_KEY/GOOGLE_SEARCH_CX not set; using public search HTML parsing fallback with rate limits.'
    );
  }

  const expandedQueries: Array<{ q: string; skillSlug: string }> = [];
  for (const item of queries) {
    expandedQueries.push({ q: `site:youtube.com ${item.query}`, skillSlug: item.skillSlug });
    expandedQueries.push({ q: `site:t.me ${item.query}`, skillSlug: item.skillSlug });
    expandedQueries.push({ q: item.query, skillSlug: item.skillSlug });
  }

  const discoveredAt = '2026-12-27T00:00:00.000Z';
  const candidates: DiscoveredCandidate[] = [];
  const telegramChannelSet = new Set<string>();

  for (let i = 0; i < expandedQueries.length; i += 1) {
    const entry = expandedQueries[i];
    if (i > 0 && rateLimitMs > 0) {
      await sleepFn(rateLimitMs);
    }

    if (mode === 'google_cse_api') {
      const url =
        `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}` +
        `&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(entry.q)}`;
      const fetched = await safeFetch(url, {
        fetchFn: options.fetchFn,
        sleepFn,
        timeoutMs,
        retries,
        retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
      });
      if (!fetched.ok) {
        warnings.push(`[google] host=${fetched.host} query="${entry.q}" failed: ${fetched.errorCause}`);
        vlog?.(`[verbose][google] query="${entry.q}" status=FAILED (${fetched.errorCause}) candidates=0`);
        continue;
      }
      const data = (await fetched.response.json()) as GoogleCseResponse;
      let added = 0;
      for (const item of data.items ?? []) {
        if (!item.link) continue;
        const platform: DiscoveredCandidate['platform'] =
          item.link.includes('youtube.com') || item.link.includes('youtu.be')
            ? 'youtube'
            : item.link.includes('t.me/')
              ? 'telegram'
              : 'google_web';
        const tgSlug = platform === 'telegram' ? extractTelegramSlugFromUrl(item.link) : null;
        if (tgSlug) telegramChannelSet.add(tgSlug);
        candidates.push({
          platform,
          url: item.link,
          title: item.title ?? item.link,
          snippet: item.snippet ?? '',
          channelSlug: tgSlug ?? undefined,
          query: entry.q,
          skillSlug: entry.skillSlug,
          discoveredAt,
        });
        added += 1;
      }
      vlog?.(`[verbose][google] query="${entry.q}" status=OK candidates=${added}`);
    } else {
      const url = `https://www.google.com/search?hl=ar&q=${encodeURIComponent(entry.q)}`;
      const fetched = await safeFetch(url, {
        fetchFn: options.fetchFn,
        sleepFn,
        timeoutMs,
        retries,
        retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
      });
      if (!fetched.ok) {
        warnings.push(`[google] host=${fetched.host} query="${entry.q}" failed: ${fetched.errorCause}`);
        vlog?.(`[verbose][google] query="${entry.q}" status=FAILED (${fetched.errorCause}) candidates=0`);
        continue;
      }
      const html = await fetched.response.text();
      if (isGoogleBlockedHtml(html)) {
        warnings.push(`[google] host=${fetched.host} query="${entry.q}" blocked/consent page; returning 0 candidates.`);
        vlog?.(`[verbose][google] query="${entry.q}" status=BLOCKED_CONSENT candidates=0`);
        continue;
      }
      const parsed = parseGooglePublicHtml(html, entry.q, entry.skillSlug, discoveredAt);
      for (const c of parsed) {
        if (c.channelSlug) telegramChannelSet.add(c.channelSlug);
        candidates.push(c);
      }
      vlog?.(`[verbose][google] query="${entry.q}" status=OK candidates=${parsed.length}`);
    }
  }

  return {
    candidates,
    discoveredTelegramChannels: Array.from(telegramChannelSet),
    warnings,
    mode,
  };
}
