import { stripPersonalIdentifiers } from '../connectors/telegramConnector';
import type { FetchFn, SleepFn } from '../connectors/youtubeConnector';
import type { OptionKey, RawIntakeItem } from '../types';
import { safeFetch } from './resilientFetch';

export interface TelegramChannelSeed {
  slug: string;
  name: string;
  exams: ReadonlyArray<'gat' | 'tahsili' | 'step'>;
}

/**
 * Verified real public Telegram channel handles for Saudi GAT/Tahsili discovery.
 * Public preview pages only (`https://t.me/s/<handle>`). No login, no private channels.
 */
export const KNOWN_PUBLIC_TELEGRAM_SEEDS: ReadonlyArray<TelegramChannelSeed> = [
  { slug: 'dabour_qudurat_tahsili', name: 'دبور قدرات وتحصيلي', exams: ['tahsili', 'gat'] },
  { slug: 'wameedphysics', name: 'وميض الفيزياء', exams: ['tahsili'] },
  { slug: 'noonksa', name: 'نون السعودية', exams: ['tahsili', 'gat'] },
  { slug: 'darbmadarik', name: 'درب مدارك', exams: ['tahsili', 'gat'] },
  { slug: 'Ghasham22', name: 'غشام', exams: ['gat', 'tahsili'] },
  { slug: 'khawarezmia18', name: 'خوارزمية', exams: ['gat', 'tahsili'] },
  { slug: 'FaaltrainOfficial', name: 'فال للتدريب', exams: ['tahsili', 'gat', 'step'] },
  { slug: 'QudratEngineering', name: 'هندسة القدرات', exams: ['gat'] },
  { slug: 'QuizT7sile', name: 'كويز تحصيلي', exams: ['tahsili'] },
  { slug: 'sarakh4f', name: 'تجميعات سارة', exams: ['tahsili', 'gat'] },
];

export interface ParsedTelegramPoll {
  question: string;
  options: string[];
  correctOptionIndex?: number;
}

export interface ParsedTelegramPreviewPost {
  postId: string;
  channelSlug: string;
  dateIso: string;
  text: string;
  mediaUrl: string | null;
  poll?: ParsedTelegramPoll;
}

function parseTelegramPollFromChunk(chunk: string): ParsedTelegramPoll | undefined {
  const qMatch = chunk.match(
    /<div[^>]*class="[^"]*tgme_widget_message_poll_question[^"]*"[^>]*>([\s\S]*?)<\/div>/i
  );
  if (!qMatch) return undefined;

  const question = stripPersonalIdentifiers(
    decodeHtmlEntities(qMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
  );
  if (!question) return undefined;

  const options: string[] = [];
  let correctOptionIndex: number | undefined;
  const optRegex =
    /<div[^>]*class="([^"]*tgme_widget_message_poll_option(?:\s+[^"]*)?)"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
  let m: RegExpExecArray | null = optRegex.exec(chunk);

  if (!m) {
    const simpleOptRegex =
      /<div[^>]*class="[^"]*tgme_widget_message_poll_option_text[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let sm: RegExpExecArray | null = simpleOptRegex.exec(chunk);
    while (sm) {
      const optText = stripPersonalIdentifiers(
        decodeHtmlEntities(sm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      );
      if (optText) options.push(optText);
      sm = simpleOptRegex.exec(chunk);
    }
  } else {
    while (m) {
      const cls = m[1];
      const inner = m[2];
      const textMatch = inner.match(
        /<div[^>]*class="[^"]*tgme_widget_message_poll_option_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i
      );
      const optText = stripPersonalIdentifiers(
        decodeHtmlEntities((textMatch?.[1] ?? inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      );
      if (optText) {
        if (/correct|right|chosen_correct/i.test(cls) && correctOptionIndex === undefined) {
          correctOptionIndex = options.length;
        }
        options.push(optText);
      }
      m = optRegex.exec(chunk);
    }
  }

  // Fallback: check data-correct-option attribute if present on poll container
  if (correctOptionIndex === undefined) {
    const attrMatch = chunk.match(/data-correct-option="(\d+)"/i);
    if (attrMatch) {
      const idx = Number.parseInt(attrMatch[1], 10);
      if (!Number.isNaN(idx) && idx >= 0 && idx < options.length) {
        correctOptionIndex = idx;
      }
    }
  }

  return options.length >= 2 ? { question, options: options.slice(0, 4), correctOptionIndex } : undefined;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number.parseInt(code, 10)));
}

/**
 * Splits real `t.me/s/<handle>` HTML by `data-post="..."` boundaries so deeply nested
 * Telegram message bubbles parse reliably without greedy/fragile closing-div regexes.
 */
export function parseTelegramPublicPreviewHtml(
  html: string,
  channelSlug: string
): ParsedTelegramPreviewPost[] {
  const posts: ParsedTelegramPreviewPost[] = [];
  const chunks = html.split(/data-post="/i);
  if (chunks.length <= 1) return posts;

  for (let i = 1; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    const endAttr = chunk.indexOf('"');
    if (endAttr === -1) continue;
    const dataPost = chunk.slice(0, endAttr).trim();
    const postId = dataPost.split('/')[1] ?? dataPost;

    const poll = parseTelegramPollFromChunk(chunk);

    // Extract text div up to the next message footer/meta block
    const textStartMatch = chunk.match(
      /<div[^>]*class="[^"]*tgme_widget_message_text[^"]*"[^>]*>/i
    );
    let sanitized = '';
    if (textStartMatch && textStartMatch.index !== undefined) {
      const afterTextStart = chunk.slice(textStartMatch.index + textStartMatch[0].length);
      const footerIdx = afterTextStart.search(
        /<div[^>]*class="[^"]*tgme_widget_message_(?:footer|info|reactions|poll|reply)[^"]*"/i
      );
      const rawSegment = footerIdx !== -1 ? afterTextStart.slice(0, footerIdx) : afterTextStart.slice(0, 4000);

      const plain = decodeHtmlEntities(
        rawSegment
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/(?:p|div|li)>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{2,}/g, '\n')
          .trim()
      );
      sanitized = stripPersonalIdentifiers(plain);
    }

    if (!sanitized && !poll) continue;

    const timeMatch = chunk.match(/<time[^>]*datetime="([^"]+)"/i);
    const photoMatch = chunk.match(/background-image:url\('([^']+)'\)/i);

    posts.push({
      postId,
      channelSlug,
      dateIso: timeMatch?.[1] ?? '2026-12-27T00:00:00.000Z',
      text: sanitized || poll!.question,
      mediaUrl: photoMatch?.[1] ?? null,
      poll,
    });
  }

  return posts;
}

export function isDeadTelegramPreviewHtml(html: string): boolean {
  if (!html.trim()) return true;
  if (/If you have\s*<strong>Telegram<\/strong>,\s*you can contact/i.test(html)) return true;
  return !/data-post="/i.test(html);
}

export interface TelegramDiscoveryOptions {
  fetchFn?: FetchFn;
  sleepFn?: SleepFn;
  rateLimitMs?: number;
  timeoutMs?: number;
  retries?: number;
  extraChannels?: ReadonlyArray<string>;
  lastCheckedByChannel?: Record<string, string | null | undefined>;
  verbose?: boolean;
  verboseLog?: (line: string) => void;
}

export interface TelegramDiscoveryResult {
  channelsChecked: string[];
  postsByChannel: Record<string, number>;
  deadChannels: string[];
  rawItems: RawIntakeItem[];
  warnings: string[];
  skippedByLastChecked: number;
}

const QUESTION_LIKE_POST_CUE = /(?:[؟?]|(?:^|\n)\s*(?:أ|ب|ج|د|A|B|C|D)\s*[).:-]|سؤال|اختر|احسب|أوجد|الإجابة)/m;

export async function discoverTelegramPublicChannels(
  channels: ReadonlyArray<string>,
  options: TelegramDiscoveryOptions = {}
): Promise<TelegramDiscoveryResult> {
  const sleepFn: SleepFn =
    options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rateLimitMs = options.rateLimitMs ?? 250;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const retries = options.retries ?? 1;
  const vlog = options.verbose ? (options.verboseLog ?? console.error) : null;

  const seenLower = new Set<string>();
  const uniqueChannels: string[] = [];
  for (const raw of [...channels, ...(options.extraChannels ?? [])]) {
    const clean = raw.trim();
    const lower = clean.toLowerCase();
    if (!clean || clean.startsWith('+') || lower === 'joinchat' || seenLower.has(lower)) continue;
    seenLower.add(lower);
    uniqueChannels.push(clean);
  }

  const rawItems: RawIntakeItem[] = [];
  const warnings: string[] = [];
  const postsByChannel: Record<string, number> = {};
  const deadChannels: string[] = [];
  let skippedByLastChecked = 0;

  for (let i = 0; i < uniqueChannels.length; i += 1) {
    const slug = uniqueChannels[i];
    if (i > 0 && rateLimitMs > 0) await sleepFn(rateLimitMs);

    const previewUrl = `https://t.me/s/${encodeURIComponent(slug)}`;
    const fetched = await safeFetch(previewUrl, {
      fetchFn: options.fetchFn,
      sleepFn,
      timeoutMs,
      retries,
      retryDelayMs: rateLimitMs > 0 ? Math.min(rateLimitMs, 200) : 0,
    });
    if (!fetched.ok) {
      deadChannels.push(slug);
      postsByChannel[slug] = 0;
      warnings.push(`[telegram] host=${fetched.host} channel=${slug} failed: ${fetched.errorCause}`);
      vlog?.(`[verbose][telegram] channel=${slug} status=FAILED (${fetched.errorCause}) posts=0`);
      continue;
    }

    const html = await fetched.response.text();
    if (isDeadTelegramPreviewHtml(html)) {
      deadChannels.push(slug);
      postsByChannel[slug] = 0;
      warnings.push(`[telegram] dead or non-public handle dropped: t.me/s/${slug}`);
      vlog?.(`[verbose][telegram] channel=${slug} status=DEAD_HANDLE posts=0`);
      continue;
    }

    const posts = parseTelegramPublicPreviewHtml(html, slug);
    postsByChannel[slug] = posts.length;
    vlog?.(`[verbose][telegram] channel=${slug} status=OK posts=${posts.length}`);

    const lastCheckedIso = options.lastCheckedByChannel?.[slug] ?? options.lastCheckedByChannel?.[slug.toLowerCase()];
    const lastCheckedMs = lastCheckedIso ? Date.parse(lastCheckedIso) : null;

    for (const post of posts) {
      if (lastCheckedMs !== null && !Number.isNaN(lastCheckedMs)) {
        const postMs = Date.parse(post.dateIso);
        if (!Number.isNaN(postMs) && postMs <= lastCheckedMs) {
          skippedByLastChecked += 1;
          continue;
        }
      }

      const pollKeys: OptionKey[] = ['A', 'B', 'C', 'D'];
      const pollOptions: Partial<Record<OptionKey, string>> = {};
      let pollAnswer: OptionKey | undefined;
      if (post.poll) {
        post.poll.options.forEach((opt, idx) => {
          if (idx < 4) pollOptions[pollKeys[idx]] = opt;
        });
        if (post.poll.correctOptionIndex !== undefined && post.poll.correctOptionIndex < 4) {
          pollAnswer = pollKeys[post.poll.correctOptionIndex];
        }
      }

      if (!post.poll && !QUESTION_LIKE_POST_CUE.test(post.text) && post.text.length < 40) {
        continue;
      }

      rawItems.push({
        rawId: `disc-tg-${slug}-${post.postId}`,
        provenance: {
          sourceId: `discovered-tg-${slug}`,
          sourceType: 'telegram',
          sourceName: `t.me/${slug}`,
          sourceRef: `tg:${slug}/${post.postId}`,
          retrievedAt: post.dateIso,
          messageId: post.postId,
          url: `https://t.me/${slug}/${post.postId}`,
        },
        stem: post.poll ? post.poll.question : post.text,
        options: pollOptions,
        answer: pollAnswer,
        metadata: {
          channelSlug: slug,
          mediaRef: post.mediaUrl,
          publicPreviewOnly: true,
          isPoll: Boolean(post.poll),
        },
      });
    }
  }

  return {
    channelsChecked: uniqueChannels,
    postsByChannel,
    deadChannels,
    rawItems,
    warnings,
    skippedByLastChecked,
  };
}
