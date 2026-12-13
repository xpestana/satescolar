import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ALL,
  countByStatus,
  emailLogDateBounds,
  emailLogSearchTerm,
  type EmailLogFilters,
  type PayrollEmailLogRow,
  type PayrollEmailStatus,
} from "@/lib/payroll/emailLog";

export const EMAIL_LOG_PAGE_SIZE = 50;
export const EMAIL_LOG_EXPORT_LIMIT = 5000;

/** Every column but the message body and the search text, which only the detail / the query use. */
const LIST_COLUMNS =
  "id, created_at, kind, status, error, recipients, bcc, sender, subject, attachments, beneficiary_id, beneficiary_name, " +
  "beneficiary_category, payment_id, withholding_id, reference, sent_by, sent_by_name, trigger, duration_ms, metadata";

// The query builder's generics don't survive being passed around; the filters only chain calls.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyFilters(query: any, schoolId: string, filters: EmailLogFilters, options: { skipStatus?: boolean } = {}) {
  let q = query.eq("school_id", schoolId);
  const { gte, lt } = emailLogDateBounds(filters);
  if (gte) q = q.gte("created_at", gte);
  if (lt) q = q.lt("created_at", lt);
  if (filters.kind !== ALL) q = q.eq("kind", filters.kind);
  if (filters.status !== ALL && !options.skipStatus) q = q.eq("status", filters.status);
  if (filters.category !== ALL) q = q.eq("beneficiary_category", filters.category);
  if (filters.trigger !== ALL) q = q.eq("trigger", filters.trigger);
  const term = emailLogSearchTerm(filters.search);
  if (term) q = q.ilike("search_text", `%${term}%`);
  return q;
}

/** One page of the log, newest first, with the total count. */
export function usePayrollEmailLog(schoolId: string | null | undefined, filters: EmailLogFilters, page: number) {
  return useQuery({
    queryKey: ["payroll-email-log", schoolId, "page", filters, page],
    enabled: !!schoolId,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<{ rows: PayrollEmailLogRow[]; total: number }> => {
      const from = (page - 1) * EMAIL_LOG_PAGE_SIZE;
      const { data, error, count } = await applyFilters(
        supabase.from("payroll_email_log").select(LIST_COLUMNS, { count: "exact" }),
        schoolId as string,
        filters
      )
        .order("created_at", { ascending: false })
        .range(from, from + EMAIL_LOG_PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as PayrollEmailLogRow[], total: count ?? 0 };
    },
  });
}

/** Sent / failed / not sent in the range, ignoring the status filter (the summary shows all three). */
export function usePayrollEmailLogSummary(schoolId: string | null | undefined, filters: EmailLogFilters) {
  return useQuery({
    queryKey: ["payroll-email-log", schoolId, "summary", { ...filters, status: ALL }],
    enabled: !!schoolId,
    queryFn: async (): Promise<Record<PayrollEmailStatus, number>> => {
      const { data, error } = await applyFilters(
        supabase.from("payroll_email_log").select("status"),
        schoolId as string,
        filters,
        { skipStatus: true }
      ).limit(EMAIL_LOG_EXPORT_LIMIT);
      if (error) throw error;
      return countByStatus((data ?? []) as { status: PayrollEmailStatus }[]);
    },
  });
}

/** All the filtered rows for the Excel report (up to EMAIL_LOG_EXPORT_LIMIT). */
export async function fetchPayrollEmailLogForExport(schoolId: string, filters: EmailLogFilters): Promise<PayrollEmailLogRow[]> {
  const { data, error } = await applyFilters(supabase.from("payroll_email_log").select(LIST_COLUMNS), schoolId, filters)
    .order("created_at", { ascending: false })
    .limit(EMAIL_LOG_EXPORT_LIMIT);
  if (error) throw error;
  return (data ?? []) as unknown as PayrollEmailLogRow[];
}

/** The message as it was sent, for the detail view. */
export function usePayrollEmailBody(id: string | null) {
  return useQuery({
    queryKey: ["payroll-email-log", "body", id],
    enabled: !!id,
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.from("payroll_email_log").select("html_body").eq("id", id as string).single();
      if (error) throw error;
      return data?.html_body ?? null;
    },
  });
}
