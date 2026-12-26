/**
 * Student search by name or document through PostgREST. `students.sort_name` keeps surnames and
 * names without accents (trigger students_sync_search), so every word typed must appear in it, in
 * any order.
 */

/** Same as the database's public.search_normalize: no accents, lower case. */
function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** `.or()` filter for the text typed, or null when it has nothing to search. */
export function studentNameFilter(search: string): string | null {
  // Only letters, digits and hyphens: the rest has a meaning inside a PostgREST filter
  const words = normalize(search).split(/[^\p{L}\p{N}-]+/u).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return null;
  const byName = words.map((w) => `sort_name.ilike.*${w}*`).join(",");
  return `and(${byName}),document_id.ilike.*${words.join("*")}*`;
}
