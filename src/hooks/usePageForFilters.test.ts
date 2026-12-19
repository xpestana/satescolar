import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePageForFilters } from "./usePageForFilters";

describe("usePageForFilters", () => {
  it("vuelve a la página 1 en el mismo render en que cambian los filtros", () => {
    const { result, rerender } = renderHook(({ key }) => usePageForFilters(key), { initialProps: { key: "a" } });
    act(() => result.current[1](31));
    expect(result.current[0]).toBe(31);
    rerender({ key: "b" });
    expect(result.current[0]).toBe(1);
    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    rerender({ key: "a" });
    expect(result.current[0]).toBe(1);
  });
});
