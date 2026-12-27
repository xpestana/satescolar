import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetch-all-rows";
import { useDisplayCurrency } from "@/hooks/payments/useDisplayCurrency";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import { pendingIn, type DisplayCurrency } from "@/lib/displayCurrency";

/** An overdue fee as the delinquency RPCs return it (its pending, in the ledger's bolívares). */
export interface OwedConcept {
  plan_concept_id?: string | null;
  balance?: number | null;
}

/**
 * Turns what the delinquency RPCs report as owed (bolívares at each fee's last rate) into the
 * currency of the switch: real dollars, or bolívares at today's rate. It reads the currency and
 * rate of each fee from the ledger of that year.
 */
export function useOwedInCurrency(schoolId: string | null | undefined, schoolYearId: string | null | undefined) {
  const [currency] = useDisplayCurrency(schoolId);
  const { rates } = useTodayRates(schoolId);

  const { data: feeRates = [] } = useQuery({
    queryKey: ["owed-fee-rates", schoolId, schoolYearId],
    enabled: !!schoolId && !!schoolYearId,
    queryFn: async () => {
      // At the start of the year every fee is owed: more than 1,000 rows in a school of 400 students
      return fetchAllRows((from, to) =>
        supabase
          .from("student_concept_balances")
          .select("student_id, plan_concept_id, currency, exchange_rate_snapshot")
          .eq("school_id", schoolId as string)
          .eq("school_year_id", schoolYearId as string)
          .gt("balance", 0)
          .order("id")
          .range(from, to),
      );
    },
  });

  const byFee = useMemo(() => {
    const map = new Map<string, { currency: string; exchange_rate_snapshot: number }>();
    for (const f of feeRates) map.set(`${f.student_id}:${f.plan_concept_id}`, f);
    return map;
  }, [feeRates]);

  const ratesKey = JSON.stringify(rates);
  /** What one student owes for these fees, in the chosen currency. */
  const owed = useCallback(
    (studentId: string, concepts: OwedConcept[], as: DisplayCurrency = currency) =>
      Math.round(
        concepts.reduce((s, c) => {
          const fee = byFee.get(`${studentId}:${c.plan_concept_id}`);
          // Without the fee's currency it is taken as bolívares, as the RPC reports it.
          return s + pendingIn({ balance: c.balance, currency: fee?.currency ?? "VES", exchange_rate_snapshot: fee?.exchange_rate_snapshot }, rates, as);
        }, 0) * 100,
      ) / 100,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byFee, ratesKey, currency],
  );

  return { currency, owed };
}
