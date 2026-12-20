import "server-only";
import type { DbAdapter } from "./adapter";
import { createSupabaseAdapter } from "./supabase";
import { createLocalAdapter } from "./local";

declare global { var __nzDb: DbAdapter | undefined; }

export function isSupabaseConfigured(): boolean {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Point d'accès unique à la base. Les variables SUPABASE_* ne sont lues que côté serveur.
 * Sans Supabase : repli local (.data/) uniquement hors production.
 */
export function db(): DbAdapter {
  if (globalThis.__nzDb) return globalThis.__nzDb;
  if (isSupabaseConfigured()) {
    globalThis.__nzDb = createSupabaseAdapter(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  } else if (process.env.NODE_ENV !== "production" || process.env.NZ_LOCAL_DB === "1") {
    globalThis.__nzDb = createLocalAdapter();
  } else {
    throw new Error("Supabase n'est pas configuré : renseignez SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY.");
  }
  return globalThis.__nzDb;
}

export function dbMode(): "supabase" | "local" {
  return isSupabaseConfigured() ? "supabase" : "local";
}
