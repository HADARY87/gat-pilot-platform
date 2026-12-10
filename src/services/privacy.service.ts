import { supabase } from '../lib/supabaseClient';
import {
  GuardianConsentRecord,
  loadGuardianConsent,
  normalizeSaudiPhone,
  saveGuardianConsent,
} from '../lib/privacy';

// ============================================================================
// Guardian Consent Database Persistence Service
// Persists and retrieves guardian consent & normalized (+966) phone in Supabase.
// ============================================================================

export async function persistGuardianConsentToDb(
  userId: string,
  record: GuardianConsentRecord
): Promise<boolean> {
  if (!userId) return false;
  const normalized = saveGuardianConsent(record, userId);

  const { error } = await supabase
    .from('guardian_consents')
    .upsert(
      {
        user_id: userId,
        guardian_phone: normalized.guardianPhone ?? null,
        is_minor: normalized.isMinor,
        guardian_consented: normalized.guardianConsented,
        consented_at: normalized.guardianConsented
          ? normalized.consentedAt || new Date().toISOString()
          : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    console.warn('Guardian consent sync warning:', error.message);
    return false;
  }

  return true;
}

export async function fetchGuardianConsentFromDb(
  userId: string
): Promise<GuardianConsentRecord | null> {
  if (!userId) return null;

  const { data, error } = await supabase
    .from('guardian_consents')
    .select('is_minor, guardian_consented, consented_at, guardian_phone')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return loadGuardianConsent(userId);
  }

  const record: GuardianConsentRecord = {
    isMinor: Boolean(data.is_minor),
    guardianConsented: Boolean(data.guardian_consented),
    consentedAt: data.consented_at || '',
    guardianPhone: normalizeSaudiPhone(data.guardian_phone),
  };

  saveGuardianConsent(record, userId);
  return record;
}