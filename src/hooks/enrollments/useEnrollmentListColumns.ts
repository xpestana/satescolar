import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { arrayMove } from "@dnd-kit/sortable";
import { supabase } from "@/integrations/supabase/client";
import type { EnrollmentFormField } from "@/hooks/useEnrollmentFormFields";
import { FIXED_LIST_COLUMNS, orderListColumns, planillaColumns } from "@/lib/enrollments/listColumns";

const NO_FIELDS: EnrollmentFormField[] = [];

/** Columns of the Inscripciones list: which ones there are, which are hidden and in what order. */
export function useEnrollmentListColumns(
  schoolId: string | null | undefined,
  formFields: EnrollmentFormField[] = NO_FIELDS,
) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [order, setOrder] = useState<string[] | null>(null);

  const { data: sections } = useQuery({
    queryKey: ["enrollment-planilla-sections", schoolId, "columns"],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollment_planilla_sections")
        .select("section_type, field_names")
        .eq("school_id", schoolId!)
        .order("display_order");
      if (error) throw error;
      return data;
    },
  });

  const planilla = useMemo(() => planillaColumns(sections ?? [], formFields), [sections, formFields]);
  const ordered = useMemo(() => orderListColumns(planilla, order), [planilla, order]);
  const allColumns = useMemo(() => [...FIXED_LIST_COLUMNS, ...planilla], [planilla]);
  const dynamicColumns = useMemo(() => ordered.filter((c) => !hidden.has(c.key)), [ordered, hidden]);

  return {
    allColumns,
    /** Visible fields of the planilla, in order. */
    dynamicColumns,
    isVisible: (key: string) => !hidden.has(key),
    toggleColumn: (key: string) =>
      setHidden((prev) => {
        const next = new Set(prev);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    showAll: () => setHidden(new Set()),
    hideAll: () => setHidden(new Set(allColumns.map((c) => c.key))),
    moveColumn: (fromKey: string, toKey: string) => {
      const keys = ordered.map((c) => c.key);
      setOrder(arrayMove(keys, keys.indexOf(fromKey), keys.indexOf(toKey)));
    },
  };
}

export type EnrollmentListColumns = ReturnType<typeof useEnrollmentListColumns>;
