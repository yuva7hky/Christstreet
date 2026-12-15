export interface AppEnvironment {
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
  isDev: boolean;
}

let hasWarnedMissingSupabase = false;

/**
 * Safely reads public Vite environment variables without crashing local prototype mode.
 */
export function getAppEnvironment(): AppEnvironment {
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const supabaseUrl = String(metaEnv?.VITE_SUPABASE_URL ?? '').trim();
  const supabaseAnonKey = String(metaEnv?.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
  const isDev = Boolean(metaEnv?.DEV);

  if (!isSupabaseConfigured && isDev && !hasWarnedMissingSupabase) {
    hasWarnedMissingSupabase = true;
    console.info(
      '[CHRIST STREET] Running in offline Phase 1 local prototype mode (Supabase credentials not configured).'
    );
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    isSupabaseConfigured,
    isDev,
  };
}
