import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { callRpc } from "@/lib/rpc";
import { useTodayRates } from "@/hooks/payments/useTodayRates";
import {
  toFamilyPaymentRow,
  toPaymentRegistrationRow,
  type RawFamilyPaymentRow,
  type RawPaymentRegistrationRow,
} from "@/lib/paymentRegistrationRows";

export const REGISTRATION_PAGE_SIZE = 20;

/**
 * Registrar pago and Pago por familia ask the database for one page of 20 rows
 * (get_payment_registration_page / get_family_payment_page, docs/RENDIMIENTO.md H3 "Paso 2").
 * Before, each screen downloaded the whole school and paged in the browser.
 *
 * The keys keep the "all-student-balances" prefix: saving a payment, a plan, an enrollment or an
 * exoneration invalidates it from every screen that does so. Both currencies come in each row, so
 * the USD | Bs switch does not ask again.
 */
export function usePaymentRegistrationPage(
  schoolId: string | null | undefined,
  schoolYearId: string | null | undefined,
  filters: { search: string; gradeLevel: string | null; sectionId: string | null; page: number },
  enabled: boolean,
) {
  const { rates, isLoading: ratesLoading } = useTodayRates(schoolId);
  const usd = rates.USD ?? null;
  const eur = rates.EUR ?? null;
  const { search, gradeLevel, sectionId, page } = filters;
  return useQuery({
    queryKey: ["all-student-balances", schoolId, schoolYearId, "registration-page", search, gradeLevel, sectionId, page, usd, eur],
    queryFn: async () => {
      const { data, error } = await callRpc<{ total: number; rows: RawPaymentRegistrationRow[] }>(
        "get_payment_registration_page",
        {
          _school_id: schoolId,
          _school_year_id: schoolYearId,
          _usd_rate: usd,
          _eur_rate: eur,
          _search: search || null,
          _grade_level: gradeLevel,
          _section_id: sectionId,
          _limit: REGISTRATION_PAGE_SIZE,
          _offset: (page - 1) * REGISTRATION_PAGE_SIZE,
        },
      );
      if (error) throw error;
      return { total: Number(data?.total) || 0, rows: (data?.rows ?? []).map(toPaymentRegistrationRow) };
    },
    enabled: enabled && !!schoolId && !!schoolYearId && !ratesLoading,
    placeholderData: keepPreviousData,
  });
}

export function useFamilyPaymentPage(
  schoolId: string | null | undefined,
  schoolYearId: string | null | undefined,
  filters: { search: string; page: number },
) {
  const { rates, isLoading: ratesLoading } = useTodayRates(schoolId);
  const usd = rates.USD ?? null;
  const eur = rates.EUR ?? null;
  const { search, page } = filters;
  return useQuery({
    queryKey: ["all-student-balances", schoolId, schoolYearId, "family-page", search, page, usd, eur],
    queryFn: async () => {
      const { data, error } = await callRpc<{ total: number; rows: RawFamilyPaymentRow[] }>(
        "get_family_payment_page",
        {
          _school_id: schoolId,
          _school_year_id: schoolYearId,
          _usd_rate: usd,
          _eur_rate: eur,
          _search: search || null,
          _limit: REGISTRATION_PAGE_SIZE,
          _offset: (page - 1) * REGISTRATION_PAGE_SIZE,
        },
      );
      if (error) throw error;
      return { total: Number(data?.total) || 0, rows: (data?.rows ?? []).map(toFamilyPaymentRow) };
    },
    enabled: !!schoolId && !!schoolYearId && !ratesLoading,
    placeholderData: keepPreviousData,
  });
}
