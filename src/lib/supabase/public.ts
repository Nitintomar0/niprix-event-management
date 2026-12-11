import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Creates a sessionless anonymous Supabase server client using only the public
 * project URL and publishable key. Never uses service_role credentials and
 * never carries user session cookies, guaranteeing strict anonymous RLS reads.
 */
export function createPublicClient() {
  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnv();

  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
