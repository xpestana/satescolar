import { supabase } from "@/integrations/supabase/client";

/**
 * Calls a database function that is newer than the generated Supabase types
 * (src/integrations/supabase/types.ts is not edited by hand). Same as supabase.rpc, typed by the
 * caller.
 */
export const callRpc = supabase.rpc.bind(supabase) as unknown as <T>(
  fn: string,
  args?: Record<string, unknown>,
) => PromiseLike<{ data: T | null; error: Error | null }>;
