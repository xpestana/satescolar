import { supabase } from "@/integrations/supabase/client";

/** Keeps `.in(...)` URLs short for schools with many families. */
const ID_CHUNK = 200;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/**
 * Which of these users have the `representative` role. The Familias list and the family picker
 * only show families whose account is a representative (some old `families` rows belong to users
 * whose role changed).
 */
export async function fetchRepresentativeUserIds(userIds: string[]): Promise<Set<string>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const pages = await Promise.all(
    chunk(unique, ID_CHUNK).map(async (ids) => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "representative")
        .in("user_id", ids);
      if (error) throw error;
      return data ?? [];
    }),
  );
  return new Set(pages.flat().map((r) => r.user_id));
}
