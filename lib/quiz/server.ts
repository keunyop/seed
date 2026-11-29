import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.generated";
import { parsePublicEnv } from "@/lib/env";

// Server-only transport for the owner-approved family-open quiz. The selected
// teacher is not authentication; RPCs validate organization and active scope.
export function createQuizServerClient() {
  const env = parsePublicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("QUIZ_NOT_CONFIGURED");
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secret, {
    db: { schema: "seed" },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
