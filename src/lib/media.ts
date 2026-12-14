// ============================================================================
// Cloudflare R2 Media URL Helper
// GUARDRAIL 2: Store ONLY relative paths in DB (e.g. `gat/quant/geo-014.webp`).
// Build full public URLs exclusively via `VITE_MEDIA_BASE_URL`.
// ============================================================================

import { env } from '../config/env';

const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

/**
 * Builds a complete public Cloudflare R2 URL from a relative object key stored in PostgreSQL.
 * Returns `null` when the question has no diagram/image (`media_rel_path` is null or empty).
 */
export function buildMediaUrl(mediaRelPath: string | null | undefined): string | null {
  if (!mediaRelPath) {
    return null;
  }

  const trimmed = mediaRelPath.trim();
  if (!trimmed) {
    return null;
  }

  if (ABSOLUTE_URL_PATTERN.test(trimmed)) {
    throw new Error(
      '[Guardrail 2 Violation] Question media_rel_path must be a relative R2 key (e.g., "gat/quant/geo-001.webp"), not a full domain URL.'
    );
  }

  const cleanRelPath = trimmed.replace(/^\/+/, '');
  const baseUrl = env.mediaBaseUrl.replace(/\/+$/, '');
  if (!baseUrl || baseUrl.includes('pub-placeholder') || baseUrl.includes('placeholder.invalid')) {
    return null;
  }
  return `${baseUrl}/${cleanRelPath}`;
}

/**
 * Validates and normalizes a relative R2 path before saving it to the database (Admin Panel).
 * Rejects full domain URLs to enforce Guardrail 2 at write time.
 */
export function normalizeMediaRelPath(input: string | null | undefined): string | null {
  if (!input) {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  if (ABSOLUTE_URL_PATTERN.test(trimmed)) {
    throw new Error(
      'يُمنع حفظ رابط كامل للصورة؛ أدخل المسار النسبي فقط على Cloudflare R2 (مثال: gat/quant/geo-001.webp).'
    );
  }

  return trimmed.replace(/^\/+/, '');
}

const UNSUPPORTED_IOS_AUDIO_EXT_RE = /\.(?:webm|ogg|opus)(?=($|[?#]))/i;

/**
 * Normalizes audio URLs/paths to prefer `.mp3` (universally supported on iOS Safari)
 * instead of `.webm` / `.ogg` / `.opus`.
 */
export function normalizeAudioMediaUrl(rawAudio: string | null | undefined): string | null {
  if (!rawAudio) return null;
  const trimmed = rawAudio.trim();
  if (!trimmed) return null;

  const normalized = trimmed.replace(UNSUPPORTED_IOS_AUDIO_EXT_RE, '.mp3');
  if (ABSOLUTE_URL_PATTERN.test(normalized)) {
    return normalized;
  }
  return buildMediaUrl(normalized);
}
