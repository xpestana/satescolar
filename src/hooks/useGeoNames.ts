import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";

interface GeoRow {
  id: string;
  name: string;
}

const NO_NAMES: Record<string, string> = {};

/** Names of every state, municipality, city and parish by id. They never change: read once. */
export function useGeoNames(): Record<string, string> {
  const { data = NO_NAMES } = useQuery({
    queryKey: ["geo-cache-all"],
    staleTime: Infinity,
    queryFn: async () => {
      // More than 1,000 parishes: read in blocks, or the last ones would show their id
      const lists = await Promise.all(
        (["states", "municipalities", "cities", "parishes"] as const).map((table) =>
          fetchAllRows<GeoRow>((from, to) => supabase.from(table).select("id, name").order("id").range(from, to)),
        ),
      );
      return Object.fromEntries(lists.flat().map((r) => [r.id, r.name]));
    },
  });
  return data;
}
