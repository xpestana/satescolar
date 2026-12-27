import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { arrayMove } from "@dnd-kit/sortable";
import { supabase } from "@/integrations/supabase/client";
import {
  orderSearchColumns,
  PHOTO_COLUMN,
  searchColumns,
  type SearchColumn,
  type SearchFormType,
} from "@/lib/advancedSearch/columns";

function readKeys(storageKey: string): string[] | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function writeKeys(storageKey: string, keys: string[] | null) {
  if (keys) localStorage.setItem(storageKey, JSON.stringify(keys));
  else localStorage.removeItem(storageKey);
}

const toggled = (keys: readonly string[], key: string) =>
  keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];

/**
 * Columns of a tab: which ones are visible and in what order (remembered per school and tab in this
 * browser), and which ones are exported. null means the default: all of them, in their own order.
 */
export function useAdvancedSearchColumns(schoolId: string | null | undefined, formType: SearchFormType) {
  const [visibleKeys, setVisibleKeys] = useState<string[] | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [chosenExportKeys, setChosenExportKeys] = useState<string[] | null>(null);

  const { data: formFields } = useQuery({
    queryKey: ["form-fields-search", schoolId, formType],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("form_fields")
        .select("field_name, field_label, field_order")
        .eq("school_id", schoolId!)
        .eq("form_type", formType)
        .eq("is_visible", true)
        .order("field_order");
      if (error) throw error;
      return data;
    },
  });

  const visibilityKey = `adv-search-cols-${schoolId}-${formType}`;
  const orderKey = `adv-search-order-${schoolId}-${formType}`;

  useEffect(() => {
    if (!schoolId) return;
    setVisibleKeys(readKeys(visibilityKey));
    setOrder(readKeys(orderKey));
  }, [visibilityKey, orderKey, schoolId]);

  useEffect(() => {
    setChosenExportKeys(null);
  }, [formType]);

  const allColumns = useMemo(() => searchColumns(formType, formFields ?? []), [formType, formFields]);
  const exportableColumns = useMemo(() => allColumns.filter((c) => c.key !== PHOTO_COLUMN), [allColumns]);
  const activeKeys = useMemo(() => visibleKeys ?? allColumns.map((c) => c.key), [visibleKeys, allColumns]);
  const orderedColumns = useMemo<SearchColumn[]>(
    () => orderSearchColumns(allColumns, activeKeys, order),
    [allColumns, activeKeys, order],
  );
  const exportKeys = chosenExportKeys ?? activeKeys.filter((k) => k !== PHOTO_COLUMN);

  const saveVisible = (keys: string[] | null) => {
    setVisibleKeys(keys);
    writeKeys(visibilityKey, keys);
  };
  const saveOrder = (keys: string[] | null) => {
    setOrder(keys);
    writeKeys(orderKey, keys);
  };

  return {
    allColumns,
    exportableColumns,
    orderedColumns,
    activeKeys,
    exportKeys,
    toggleColumn: (key: string) => saveVisible(toggled(activeKeys, key)),
    /** Every column, in the default order. */
    resetColumns: () => {
      saveVisible(null);
      saveOrder(null);
    },
    hideAllColumns: () => saveVisible([]),
    moveColumn: (fromKey: string, toKey: string) => {
      const keys = orderedColumns.map((c) => c.key);
      saveOrder(arrayMove(keys, keys.indexOf(fromKey), keys.indexOf(toKey)));
    },
    toggleExportColumn: (key: string) => setChosenExportKeys(toggled(exportKeys, key)),
    resetExportColumns: () => setChosenExportKeys(null),
    clearExportColumns: () => setChosenExportKeys([]),
  };
}
