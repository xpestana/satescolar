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

/** Requests in flight at once when a job is split in parts: faster than one by one, gentle on the API. */
export const PARALLEL_REQUESTS = 4;

/** Runs `task` for every item with at most `limit` running at once; results keep the items' order. */
export async function mapWithLimit<I, R>(
  items: readonly I[],
  task: (item: I) => Promise<R>,
  limit: number = PARALLEL_REQUESTS,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await task(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Splits a list in consecutive parts of `size` items. */
export function chunked<T>(items: readonly T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < items.length; i += size) parts.push(items.slice(i, i + size));
  return parts;
}

/**
 * Runs a `.in(column, ids)` query in chunks so a long id list never builds an oversized URL, and
 * joins the rows (in chunk order). Each chunk is read whole with fetchAllRows, so it may also pass
 * the row limit; up to PARALLEL_REQUESTS chunks run at once.
 * `fetchPage` receives the chunk of ids and the range to request.
 */
export async function fetchAllRowsIn<T>(
  ids: readonly string[],
  fetchPage: (chunk: string[], from: number, to: number) => PromiseLike<PageResult<T>>,
  chunkSize: number = IN_FILTER_CHUNK,
  pageSize: number = SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  const parts = await mapWithLimit(chunked([...new Set(ids)], chunkSize), (chunk) =>
    fetchAllRows((from, to) => fetchPage(chunk, from, to), pageSize),
  );
  return parts.flat();
}
