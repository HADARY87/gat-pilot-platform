import type { RawIntakeItem, SourceRegistryEntry } from '../types';

export type TelegramTextPart = string | { type?: string; text?: string };

export interface TelegramExportMessage {
  id: number | string;
  type?: string;
  date?: string;
  from?: string;
  from_id?: string;
  actor?: string;
  actor_id?: string;
  forwarded_from?: string;
  text?: string | ReadonlyArray<TelegramTextPart>;
  photo?: string;
  file?: string;
  media_type?: string;
}

export interface TelegramChannelExport {
  name?: string;
  type?: string;
  id?: number | string;
  messages: ReadonlyArray<TelegramExportMessage>;
}

export interface TelegramConnectorResult {
  items: RawIntakeItem[];
  warnings: string[];
  skippedByLastChecked: number;
  strippedPiiFields: number;
}

export function flattenTelegramText(text: TelegramExportMessage['text']): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return text
    .map((part) => (typeof part === 'string' ? part : part.text ?? ''))
    .join('')
    .trim();
}

/**
 * Strips personal identifiers (handles, emails, phone numbers) from exported message bodies.
 */
export function stripPersonalIdentifiers(input: string): string {
  return input
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]')
    .replace(/(?:\+?\d[\d\s-]{7,}\d)/g, '[redacted-phone]')
    .replace(/@[A-Za-z0-9_]{3,}/g, '[redacted-handle]')
    .trim();
}

export function parseTelegramExport(
  source: SourceRegistryEntry,
  exportPayload: TelegramChannelExport
): TelegramConnectorResult {
  if (source.type !== 'telegram') {
    throw new Error(`Telegram connector expected source type 'telegram', got '${source.type}'`);
  }
  if (!source.enabled) {
    return {
      items: [],
      warnings: [`Source '${source.id}' is disabled.`],
      skippedByLastChecked: 0,
      strippedPiiFields: 0,
    };
  }
  if (!source.rightsNote.trim()) {
    throw new Error(`Source '${source.id}' missing rightsNote; refusing intake.`);
  }

  const lastCheckedMs = source.lastChecked ? Date.parse(source.lastChecked) : null;
  const items: RawIntakeItem[] = [];
  const warnings: string[] = [];
  let skippedByLastChecked = 0;
  let strippedPiiFields = 0;

  for (const msg of exportPayload.messages) {
    if (msg.type && msg.type !== 'message') continue;

    if (msg.from) strippedPiiFields += 1;
    if (msg.from_id) strippedPiiFields += 1;
    if (msg.actor) strippedPiiFields += 1;
    if (msg.actor_id) strippedPiiFields += 1;
    if (msg.forwarded_from) strippedPiiFields += 1;

    const msgDate = msg.date ?? '2026-12-27T00:00:00.000Z';
    if (lastCheckedMs !== null && !Number.isNaN(lastCheckedMs)) {
      const msgMs = Date.parse(msgDate);
      if (!Number.isNaN(msgMs) && msgMs <= lastCheckedMs) {
        skippedByLastChecked += 1;
        continue;
      }
    }

    const rawText = flattenTelegramText(msg.text);
    const sanitizedText = stripPersonalIdentifiers(rawText);
    if (!sanitizedText) continue;

    const mediaRef = msg.photo ?? msg.file ?? null;
    const msgId = String(msg.id);

    items.push({
      rawId: `tg-${source.id}-${msgId}`,
      provenance: {
        sourceId: source.id,
        sourceType: 'telegram',
        sourceName: source.name,
        sourceRef: `tg:${source.id}/${msgId}`,
        retrievedAt: msgDate,
        messageId: msgId,
        url: `${source.url}/${msgId}`,
      },
      stem: sanitizedText,
      options: {},
      metadata: {
        channelName: exportPayload.name ?? source.name,
        mediaRef,
        mediaType: msg.media_type ?? (msg.photo ? 'photo' : msg.file ? 'file' : null),
        rightsNote: source.rightsNote,
      },
    });
  }

  return { items, warnings, skippedByLastChecked, strippedPiiFields };
}
