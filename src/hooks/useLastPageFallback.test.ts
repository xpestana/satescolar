import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useLastPageFallback } from "./useLastPageFallback";

describe("useLastPageFallback", () => {
  const run = (page: number, total: number | undefined) => {
    const setPage = vi.fn();
    renderHook(() => useLastPageFallback(page, setPage, total, 20));
    return setPage;
  };

  it("vuelve a la última página cuando la actual se quedó sin filas", () => {
    expect(run(4, 60)).toHaveBeenCalledWith(3);
  });

  it("vuelve a la 1 cuando no queda ninguna fila", () => {
    expect(run(2, 0)).toHaveBeenCalledWith(1);
  });

  it("no se mueve si la página existe o el total aún no se conoce", () => {
    expect(run(4, 61)).not.toHaveBeenCalled();
    expect(run(1, 0)).not.toHaveBeenCalled();
    expect(run(4, undefined)).not.toHaveBeenCalled();
  });
});
