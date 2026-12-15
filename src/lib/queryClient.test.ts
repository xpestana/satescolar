import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { DEFAULT_STALE_TIME, installStaleOnWrite, isDataWrite, queryClient } from "./queryClient";

const URL = "https://abc.supabase.co";

describe("isDataWrite", () => {
  it("treats table reads as reads and table writes as writes", () => {
    expect(isDataWrite(`${URL}/rest/v1/students?select=*`, "GET", URL)).toBe(false);
    expect(isDataWrite(`${URL}/rest/v1/students?select=*`, "HEAD", URL)).toBe(false);
    for (const m of ["POST", "PATCH", "DELETE", "PUT", "post"]) {
      expect(isDataWrite(`${URL}/rest/v1/student_grades`, m, URL)).toBe(true);
    }
  });

  it("classifies RPCs by name", () => {
    for (const name of ["get_my_context", "search_school_families", "resolve_user_display_names", "school_family_counts", "school_has_module", "representative_grades_gate", "admin_users_list", "admin_user_role_counts"]) {
      expect(isDataWrite(`${URL}/rest/v1/rpc/${name}`, "POST", URL)).toBe(false);
    }
    for (const name of ["move_student_to_family", "copy_payment_plans_to_year", "void_payroll_payment", "set_payroll_withholdings_status", "school_family_counts_extra"]) {
      expect(isDataWrite(`${URL}/rest/v1/rpc/${name}`, "POST", URL)).toBe(true);
    }
  });

  it("counts Edge Functions and storage uploads as writes, auth and other hosts as neither", () => {
    expect(isDataWrite(`${URL}/functions/v1/create-family`, "POST", URL)).toBe(true);
    expect(isDataWrite(`${URL}/storage/v1/object/logos/a.png`, "POST", URL)).toBe(true);
    expect(isDataWrite(`${URL}/storage/v1/object/logos/a.png`, "GET", URL)).toBe(false);
    expect(isDataWrite(`${URL}/auth/v1/token?grant_type=refresh_token`, "POST", URL)).toBe(false);
    expect(isDataWrite("https://other.example.com/rest/v1/students", "POST", URL)).toBe(false);
    expect(isDataWrite(`${URL}/rest/v1/students`, "POST", "")).toBe(false);
  });
});

describe("queryClient defaults", () => {
  it("reuses data for 30 s and geographic catalogs for a day", () => {
    expect(DEFAULT_STALE_TIME).toBe(30_000);
    expect(queryClient.getDefaultOptions().queries?.staleTime).toBe(DEFAULT_STALE_TIME);
    expect(queryClient.getQueryDefaults(["states"]).staleTime).toBe(24 * 60 * 60_000);
    expect(queryClient.getQueryDefaults(["parishes", "x", "options"]).staleTime).toBe(24 * 60 * 60_000);
    expect(queryClient.getQueryDefaults(["students"]).staleTime).toBeUndefined();
  });
});

describe("installStaleOnWrite", () => {
  it("marks cached queries stale after a successful write, without refetching", async () => {
    const responses: Response[] = [
      new Response("[]", { status: 200 }),
      new Response("{}", { status: 201 }),
      new Response("{}", { status: 400 }),
    ];
    const fake = vi.fn(async () => responses.shift()!);
    vi.stubGlobal("fetch", fake);
    window.fetch = fake as unknown as typeof window.fetch;

    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const queryFn = vi.fn(async () => "rows");
    await client.prefetchQuery({ queryKey: ["students"], queryFn });
    const spy = vi.spyOn(client, "invalidateQueries");
    installStaleOnWrite(client, URL);

    await window.fetch(`${URL}/rest/v1/students?select=*`);
    expect(spy).not.toHaveBeenCalled();
    expect(client.getQueryState(["students"])?.isInvalidated).toBe(false);

    await window.fetch(`${URL}/rest/v1/students`, { method: "PATCH" });
    expect(spy).toHaveBeenCalledWith({ refetchType: "none" });
    expect(client.getQueryState(["students"])?.isInvalidated).toBe(true);
    expect(queryFn).toHaveBeenCalledTimes(1);

    spy.mockClear();
    await window.fetch(`${URL}/rest/v1/students`, { method: "PATCH" });
    expect(spy).not.toHaveBeenCalled(); // failed write: nothing changed
    vi.unstubAllGlobals();
  });
});
