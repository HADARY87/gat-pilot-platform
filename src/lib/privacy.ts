// ============================================================================
// Privacy Helpers (PDPL Compliance)
// Ensures student full names are never leaked in shared/public surfaces and
// normalizes Saudi mobile numbers (+966).
// ============================================================================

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
