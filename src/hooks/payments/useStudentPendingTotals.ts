import { useQuery } from "@tanstack/react-query";
import { callRpc } from "@/lib/rpc";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import type { DisplayCurrency } from "@/lib/displayCurrency";

interface PendingRow {
  student_id: string;
  pending_ves: number;
  pending_usd: number;
}

/**
 * What each student of the school year still owes, in the chosen currency: real dollars, or Bs
 * at today's rate (pendingByStudent in src/lib/displayCurrency.ts). The database adds up the fees
 * (get_student_pending_totals); before, every fee was downloaded and those past row 1,000 were
 * lost (docs/RENDIMIENTO.md, H3).
 *
 * The key keeps the "all-student-balances" prefix: saving a payment, a plan or an exoneration
 * invalidates it from many screens.
 */
export function useStudentPendingTotals(
  schoolId: string | null | undefined,
  schoolYearId: string | null | undefined,
  currency: DisplayCurrency,
): Record<string, number> {
  const { rates, isLoading: ratesLoading } = useTodayRates(schoolId);
  const usd = rates.USD ?? null;
  const eur = rates.EUR ?? null;
  const { data } = useQuery({
    queryKey: ["all-student-balances", schoolId, schoolYearId, "pending-by-student", usd, eur],
    queryFn: async () => {
      const { data, error } = await callRpc<PendingRow[]>("get_student_pending_totals", {
        _school_id: schoolId,
        _school_year_id: schoolYearId,
        _usd_rate: usd,
        _eur_rate: eur,
      });
      if (error) throw error;
      const ves: Record<string, number> = {};
      const inUsd: Record<string, number> = {};
      for (const r of data ?? []) {
        ves[r.student_id] = Number(r.pending_ves) || 0;
        inUsd[r.student_id] = Number(r.pending_usd) || 0;
      }
      return { VES: ves, USD: inUsd };
    },
    enabled: !!schoolId && !!schoolYearId && !ratesLoading,
  });
  return (currency === "USD" ? data?.USD : data?.VES) ?? EMPTY;
}

const EMPTY: Record<string, number> = {};
