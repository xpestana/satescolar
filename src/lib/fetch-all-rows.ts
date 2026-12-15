/** PostgREST returns at most this many rows per request. */
export const SUPABASE_PAGE_SIZE = 1000;

interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

/**
 * Reads every row of a query that can pass the PostgREST row limit, one page at a time.
 * `fetchPage` receives the inclusive range to request (`.range(from, to)`); the query must have a
 * stable order so pages do not overlap.
 */
export async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/** Ids per `.in()` filter: they travel in the URL, and a long URL is rejected (~200 uuids ≈ 7 KB). */
export const IN_FILTER_CHUNK = 200;

/**
 * Runs a `.in(column, ids)` query in chunks so a long id list never builds an oversized URL, and
 * joins the rows. Each chunk is read whole with fetchAllRows, so it may also pass the row limit.
 * `fetchPage` receives the chunk of ids and the range to request.
 */
export async function fetchAllRowsIn<T>(
  ids: readonly string[],
  fetchPage: (chunk: string[], from: number, to: number) => PromiseLike<PageResult<T>>,
  chunkSize: number = IN_FILTER_CHUNK,
  pageSize: number = SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  const unique = [...new Set(ids)];
  const rows: T[] = [];
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    rows.push(...(await fetchAllRows((from, to) => fetchPage(chunk, from, to), pageSize)));
  }
  return rows;
}
