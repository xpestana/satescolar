import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { applyRateOverride } from "@/lib/exchangeRateOverride";
import type { TodayRates } from "@/lib/displayCurrency";

/**
 * Today's rates to bolívares (USD, EUR) for the school: the same source and personal override as
 * the payment form, so "owed in Bs" matches what the form would charge today.
 */
export function useTodayRates(schoolId: string | null | undefined) {
  const query = useQuery({
    queryKey: ["today-exchange-rates", schoolId],
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exchange_rates")
        .select("currency, rate_to_ves, updated_at")
        .eq("school_id", schoolId as string);
      if (error) throw error;
      return data ?? [];
    },
  });
  const rates: TodayRates = {};
  let updatedAt: string | null = null;
  for (const r of query.data ?? []) {
    const value = applyRateOverride(schoolId as string, r.currency, Number(r.rate_to_ves) || 0);
    if (value > 0) rates[r.currency.toUpperCase()] = value;
    if (r.currency === "USD") updatedAt = r.updated_at;
  }
  return { rates, usdRate: rates.USD ?? null, updatedAt, isLoading: query.isLoading };
}
