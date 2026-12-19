import { useState } from "react";

/**
 * Current page of a list paged on the server, back to 1 as soon as its filters change.
 *
 * Resetting the page in an effect leaves one render with the new filters and the old page, so the
 * list asks for that page too (e.g. page 31 of a new search) before asking for page 1. Here the page
 * belongs to the filters it was chosen for: other filters read as page 1 in the same render.
 */
export function usePageForFilters(filtersKey: string): [number, (page: number) => void] {
  const [state, setState] = useState({ filtersKey, page: 1 });
  const page = state.filtersKey === filtersKey ? state.page : 1;
  return [page, (next: number) => setState({ filtersKey, page: next })];
}
