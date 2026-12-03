// ============================================================================
// Singleton Supabase Client
// GUARDRAIL 3: STRICTLY INTERNAL TO DATA ACCESS LAYER (`src/services/`)
// UI components, hooks, and pages MUST NEVER import this file directly.
// ============================================================================

import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
