import { useCallback, useSyncExternalStore } from "react";
import {
  DISPLAY_CURRENCY_EVENT,
  readDisplayCurrency,
  writeDisplayCurrency,
  type DisplayCurrency,
} from "@/lib/displayCurrency";

function subscribe(onChange: () => void) {
  window.addEventListener(DISPLAY_CURRENCY_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DISPLAY_CURRENCY_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** USD or Bs for the payment screens, shared by all of them and remembered per school. */
export function useDisplayCurrency(schoolId: string | null | undefined): [DisplayCurrency, (c: DisplayCurrency) => void] {
  const currency = useSyncExternalStore(
    subscribe,
    () => readDisplayCurrency(schoolId),
    () => "VES" as DisplayCurrency,
  );
  const setCurrency = useCallback(
    (c: DisplayCurrency) => {
      if (schoolId) writeDisplayCurrency(schoolId, c);
    },
    [schoolId],
  );
  return [currency, setCurrency];
}
