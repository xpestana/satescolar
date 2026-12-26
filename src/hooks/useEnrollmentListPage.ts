import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { callRpc } from "@/lib/rpc";
import { fetchAllRowsIn } from "@/lib/fetch-all-rows";
import {
  enrollmentListArgs,
  parseEnrollmentListPage,
  type EnrollmentListFilters,
  type EnrollmentListPage,
} from "@/lib/studentLists/enrollmentListPage";

interface YearRef {
  id: string;
  year_range: string;
}

/** Matching students from the database; `limit` null brings all of them (export). */
export async function fetchEnrollmentListPage(
  schoolId: string,
  year: YearRef | null | undefined,
  filters: EnrollmentListFilters,
  limit: number | null,
  offset = 0,
): Promise<EnrollmentListPage> {
  const { data, error } = await callRpc<unknown>(
    "get_enrollment_list_page",
    enrollmentListArgs(schoolId, year?.id ?? null, filters, limit, offset),
  );
  if (error) throw error;
  return parseEnrollmentListPage(data, year?.year_range ?? "");
}

/**
 * One page of Inscripciones. The database filters, sorts, pages and counts. Under the
 * "enrollment-students" prefix that the enrollment modal and the delete action invalidate.
 * `ready` waits until the school year is known, so the list is not asked twice.
 */
export function useEnrollmentListPage(
  schoolId: string | null | undefined,
  year: YearRef | null | undefined,
  filters: EnrollmentListFilters,
  page: number,
  pageSize: number,
  ready: boolean,
) {
  return useQuery({
    queryKey: ["enrollment-students", schoolId, year?.id ?? null, "page", filters, page, pageSize],
    enabled: !!schoolId && ready,
    placeholderData: keepPreviousData,
    queryFn: () => fetchEnrollmentListPage(schoolId as string, year, filters, pageSize, (page - 1) * pageSize),
  });
}

export interface PrimaryRepresentative {
  id: string;
  family_id: string;
  form_data: Record<string, string> | null;
  photo_url: string | null;
}

export interface EnrollmentFamilyContext {
  representatives: PrimaryRepresentative[];
  families: Record<string, unknown>[];
}

/** Family data the planilla can show as a list column (`family:contact_phone`, `family:address`). */
const FAMILY_COLUMNS = "id, contact_phone, address";

/** Primary representatives and family rows of the given families (completeness and columns). */
export async function fetchEnrollmentFamilyContext(familyIds: readonly string[]): Promise<EnrollmentFamilyContext> {
  if (familyIds.length === 0) return { representatives: [], families: [] };
  const [representatives, families] = await Promise.all([
    fetchAllRowsIn<PrimaryRepresentative>(familyIds, (chunk, from, to) =>
      supabase
        .from("representatives")
        .select("id, family_id, form_data, photo_url")
        .in("family_id", chunk)
        .eq("is_primary", true)
        .order("id")
        .range(from, to) as unknown as PromiseLike<{ data: PrimaryRepresentative[] | null; error: { message: string } | null }>,
    ),
    fetchAllRowsIn<Record<string, unknown>>(familyIds, (chunk, from, to) =>
      supabase.from("families").select(FAMILY_COLUMNS).in("id", chunk).order("id").range(from, to),
    ),
  ]);
  return { representatives, families };
}

/** Family context of the families on the page being shown. */
export function useEnrollmentFamilyContext(familyIds: readonly string[]) {
  const key = [...familyIds].sort();
  return useQuery({
    queryKey: ["enrollment-family-context", key],
    enabled: key.length > 0,
    placeholderData: keepPreviousData,
    queryFn: () => fetchEnrollmentFamilyContext(key),
  });
}
