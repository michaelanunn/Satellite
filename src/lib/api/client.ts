import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Every function in src/lib/api takes the backend client as its first argument,
 * so the same data layer works from the web app and from a future Expo app.
 * Nothing in src/lib/api or src/lib/core may import React or touch the DOM.
 */
export type Db = SupabaseClient<Database>;

export function fail(context: string, error: { message: string } | null): never {
  throw new Error(error?.message ? `${context}: ${error.message}` : context);
}
