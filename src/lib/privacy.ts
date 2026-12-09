// ============================================================================
// Privacy & Minor Consent Helpers (PDPL Compliance)
// Ensures student full names are never leaked in shared/public surfaces.
// ============================================================================

const GUARDIAN_CONSENT_PREFIX = 'alsafwa_guardian_consent_v1:';

export interface GuardianConsentRecord {
  isMinor: boolean;
  guardianConsented: boolean;
  consentedAt: string;
}

/**
 * Returns only the student's first name for shared/public UI surfaces
 * (Flex Cards, watermarks, headers) per Privacy Policy data-minimization rules.
 */
export function formatStudentDisplayName(
  fullName: string | null | undefined,
  firstNameOnly = true
): string | null {
  const trimmed = String(fullName ?? '').trim();
  if (!trimmed) return null;
  if (!firstNameOnly) return trimmed;
  const first = trimmed.split(/\s+/)[0];
  return first || null;
}

export function loadGuardianConsent(userId?: string | null): GuardianConsentRecord | null {
  if (typeof window === 'undefined') return null;
  const key = `${GUARDIAN_CONSENT_PREFIX}${userId || 'guest'}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as GuardianConsentRecord;
  } catch {
    return null;
  }
}

export function saveGuardianConsent(
  record: GuardianConsentRecord,
  userId?: string | null
): void {
  if (typeof window === 'undefined') return;
  const key = `${GUARDIAN_CONSENT_PREFIX}${userId || 'guest'}`;
  try {
    window.localStorage.setItem(key, JSON.stringify(record));
  } catch {
    // Graceful no-op in restricted storage modes
  }
}
