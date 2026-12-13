import { QueryClient } from "@tanstack/react-query";

/**
 * How long fetched data is reused before a screen asks the server again (H4 in
 * docs/RENDIMIENTO.md). Moving between screens used to repeat every query, because the default
 * staleTime is 0.
 *
 * Data saved in this tab is never served stale: any write through Supabase marks the whole cache
 * stale (installStaleOnWrite), so the next screen refetches, exactly as before. Changes made by
 * other people show up within this time.
 *
 * Back to 0 (2026-12-13): several screens share a query key while selecting different columns or
 * filters (e.g. ["family", id] with "*" in EditFamily and 6 columns in AddStudent). With a
 * staleTime the second screen keeps the first one's data, so a form could open half empty. Raise it
 * again only once every shared key returns the same data (docs/RENDIMIENTO.md, H4).
 */
export const DEFAULT_STALE_TIME = 0;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: DEFAULT_STALE_TIME },
  },
});

/**
 * RPCs that only read. Every other RPC (move_*, copy_*, register_*, void_*, set_*…) counts as a
 * write.
 */
const READ_RPC = /^(get_|search_|resolve_|school_family_counts$|school_has_module$|representative_grades_gate$)/;

/** True when a request to Supabase may change data that cached queries show. */
export function isDataWrite(url: string, method: string, supabaseUrl: string): boolean {
  if (!supabaseUrl || !url.startsWith(supabaseUrl)) return false;
  const path = url.slice(supabaseUrl.length).replace(/^\/+/, "/");
  const verb = method.toUpperCase();
  if (path.startsWith("/functions/v1/")) return true;
  if (path.startsWith("/rest/v1/rpc/")) {
    const name = path.slice("/rest/v1/rpc/".length).split(/[?/]/)[0];
    return !READ_RPC.test(name);
  }
  if (path.startsWith("/rest/v1/") || path.startsWith("/storage/v1/object")) {
    return verb !== "GET" && verb !== "HEAD";
  }
  return false;
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method;
  if (typeof input === "object" && !(input instanceof URL)) return input.method;
  return "GET";
}

let installed = false;

/**
 * Wraps window.fetch (supabase-js calls it on every request) so that a successful write marks all
 * cached queries stale without refetching them: what is on screen is not overwritten (a sheet
 * with unsaved edits stays as it is) and the next screen that mounts asks the server again.
 */
export function installStaleOnWrite(client: QueryClient, supabaseUrl: string): void {
  if (installed || typeof window === "undefined" || typeof window.fetch !== "function") return;
  installed = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await originalFetch(input, init);
    if (response.ok && isDataWrite(requestUrl(input), requestMethod(input, init), supabaseUrl)) {
      void client.invalidateQueries({ refetchType: "none" });
    }
    return response;
  };
}
