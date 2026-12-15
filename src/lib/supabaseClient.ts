import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getAppEnvironment } from '../config/environment';

let cachedClient: SupabaseClient | null | undefined;

/**
 * Returns a shared Supabase browser client if VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 * are configured, or `null` when running in offline local mode.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  const env = getAppEnvironment();
  if (!env.isSupabaseConfigured) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 12,
      },
    },
  });

  return cachedClient;
}
