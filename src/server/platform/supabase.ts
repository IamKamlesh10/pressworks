import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { env } from "@/server/platform/env";

/** Acts as the signed-in person, so row-level security applies. Accepts cookies (web) or a Bearer token (future mobile app). */
export async function userClient(): Promise<SupabaseClient> {
  const bearer = (await headers()).get("authorization");
  if (bearer?.startsWith("Bearer "))
    return createClient(env.supabaseUrl, env.supabaseKey, {
      global: { headers: { Authorization: bearer } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  const jar = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Server components cannot set cookies; proxy.ts refreshes the session for them.
        try {
          for (const c of list) jar.set(c.name, c.value, c.options);
        } catch {}
      },
    },
  });
}

let admin: SupabaseClient | null = null;
/** Bypasses row-level security. Use only after an explicit permission check. */
export const serviceClient = () =>
  (admin ??= createClient(env.supabaseUrl, env.supabaseSecret, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
