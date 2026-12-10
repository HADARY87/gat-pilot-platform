// ============================================================================
// Privacy & Minor Consent Helpers (PDPL Compliance)
// Ensures student full names are never leaked in shared/public surfaces and
// normalizes guardian phone numbers (+966) with local cache support.
// ============================================================================

const GUARDIAN_CONSENT_PREFIX = 'alsafwa_guardian_consent_v1:';

export interface GuardianConsentRecord {
  isMinor: boolean;
  guardianConsented: boolean;
  consentedAt: string;
  guardianPhone?: string | null;
}

/**
 * Normalizes Saudi mobile numbers to +9665XXXXXXXX format when possible.
 */
export function normalizeSaudiPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d+]/g, '');
  if (!digits) return null;

  const clean = digits.startsWith('+') ? digits.slice(1) : digits;
  if (clean.startsWith('966') && clean.length === 12) {
    return `+${clean}`;
  }
  if (clean.startsWith('05') && clean.length === 10) {
    return `+966${clean.slice(1)}`;
  }
  if (clean.startsWith('5') && clean.length === 9) {
    return `+966${clean}`;
  }
  return digits.startsWith('+') ? digits : `+${clean}`;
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
    const parsed = JSON.parse(raw) as GuardianConsentRecord;
    return {
      ...parsed,
      guardianPhone: normalizeSaudiPhone(parsed.guardianPhone),
    };
  } catch {
    return null;
  }
}

export function saveGuardianConsent(
  record: GuardianConsentRecord,
  userId?: string | null
): GuardianConsentRecord {
  const normalizedRecord: GuardianConsentRecord = {
    ...record,
    guardianPhone: normalizeSaudiPhone(record.guardianPhone),
  };
  if (typeof window !== 'undefined') {
    const key = `${GUARDIAN_CONSENT_PREFIX}${userId || 'guest'}`;
    try {
      window.localStorage.setItem(key, JSON.stringify(normalizedRecord));
    } catch {
      // Graceful no-op in restricted storage modes
    }
  }
  return normalizedRecord;
}