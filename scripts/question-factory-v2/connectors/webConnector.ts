import type { RawIntakeItem, SourceRegistryEntry } from '../types';
import type { FetchFn, SleepFn } from './youtubeConnector';

export interface WebConnectorOptions {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  rateLimitMs?: number;
  pageUrls?: ReadonlyArray<string>;
}

export interface WebConnectorResult {
  items: RawIntakeItem[];
  warnings: string[];
  fetchedPages: number;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|article|section|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

const QUESTION_BLOCK_CUE = /(?:[؟?]|(?:^|\n)\s*(?:أ|ب|ج|د|A|B|C|D)\s*[).:-])/m;

export function extractQuestionLikeBlocks(html: string): string[] {
  const blocks: string[] = [];
  const containerRegex = /<(article|section|div)[^>]*class="[^"]*(?:question|quiz|problem|mcq)[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null = containerRegex.exec(html);

  while (match) {
    const text = stripHtmlTags(match[2]);
    if (text && QUESTION_BLOCK_CUE.test(text)) {
      blocks.push(text);
    }
    match = containerRegex.exec(html);
  }

  if (blocks.length > 0) return blocks;

  // Fallback: split sanitized body by double newlines / horizontal dividers
  const plain = stripHtmlTags(html);
  const candidates = plain
    .split(/\n-{3,}\n|\n(?=س\s*\d+\s*[:.)-]|\d+\s*[:.)-]\s)/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 15 && QUESTION_BLOCK_CUE.test(b));

  return candidates;
}

export async function fetchWebSource(
  source: SourceRegistryEntry,
  options: WebConnectorOptions = {}
): Promise<WebConnectorResult> {
  if (source.type !== 'web' && source.type !== 'official') {
    throw new Error(`Web connector expected source type 'web' or 'official', got '${source.type}'`);
  }
  if (!source.enabled) {
    return { items: [], warnings: [`Source '${source.id}' is disabled.`], fetchedPages: 0 };
  }
  if (!source.rightsNote.trim()) {
    throw new Error(`Source '${source.id}' missing rightsNote; refusing intake.`);
  }

  const fetchFn: FetchFn = options.fetchFn ?? ((url) => globalThis.fetch(url));
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rateLimitMs = options.rateLimitMs ?? 250;
  const urls = options.pageUrls && options.pageUrls.length > 0 ? options.pageUrls : [source.url];

  const items: RawIntakeItem[] = [];
  const warnings: string[] = [];
  let fetchedPages = 0;

  for (let i = 0; i < urls.length; i += 1) {
    const pageUrl = urls[i];
    if (!/^https?:\/\//i.test(pageUrl)) {
      warnings.push(`Skipping non-HTTP(S) URL: ${pageUrl}`);
      continue;
    }
    if (i > 0 && rateLimitMs > 0) {
      await sleepFn(rateLimitMs);
    }

    const res = await fetchFn(pageUrl);
    if (!res.ok) {
      warnings.push(`Web source returned HTTP ${res.status} for ${pageUrl}`);
      continue;
    }

    fetchedPages += 1;
    const html = await res.text();
    const blocks = extractQuestionLikeBlocks(html);
    const retrievedAt = new Date().toISOString();

    blocks.forEach((block, idx) => {
      items.push({
        rawId: `web-${source.id}-${i + 1}-${idx + 1}`,
        provenance: {
          sourceId: source.id,
          sourceType: source.type,
          sourceName: source.name,
          sourceRef: `web:${pageUrl}#block-${idx + 1}`,
          retrievedAt,
          url: pageUrl,
        },
        stem: block,
        options: {},
        metadata: {
          pageUrl,
          blockIndex: idx + 1,
          rightsNote: source.rightsNote,
        },
      });
    });
  }

  return { items, warnings, fetchedPages };
}
