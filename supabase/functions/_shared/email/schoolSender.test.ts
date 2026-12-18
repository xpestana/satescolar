import { describe, expect, it } from "vitest";
import { schoolSenderName } from "./schoolSender";

function client(result: { data?: unknown; throws?: boolean }) {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => {
      if (result.throws) throw new Error("boom");
      return { data: result.data ?? null };
    },
  };
  return { from: () => query };
}

describe("schoolSenderName", () => {
  it("returns the school's trimmed name", async () => {
    expect(await schoolSenderName(client({ data: { name: "  U. E. Colegio Demo " } }), "s1")).toBe("U. E. Colegio Demo");
  });

  it("is undefined without a school, a name, or when the read fails", async () => {
    expect(await schoolSenderName(client({ data: { name: "X" } }), null)).toBeUndefined();
    expect(await schoolSenderName(client({ data: { name: "  " } }), "s1")).toBeUndefined();
    expect(await schoolSenderName(client({ data: null }), "s1")).toBeUndefined();
    expect(await schoolSenderName(client({ throws: true }), "s1")).toBeUndefined();
  });
});
