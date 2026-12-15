import { describe, expect, it, vi } from "vitest";
import { fetchAllRows, fetchAllRowsIn, mapWithLimit } from "./fetch-all-rows";

function pagedSource(total: number) {
  const all = Array.from({ length: total }, (_, i) => i);
  return vi.fn(async (from: number, to: number) => ({ data: all.slice(from, to + 1), error: null }));
}

describe("fetchAllRows", () => {
  it("junta todas las páginas", async () => {
    const fetchPage = pagedSource(25);
    expect(await fetchAllRows(fetchPage, 10)).toHaveLength(25);
    expect(fetchPage.mock.calls).toEqual([[0, 9], [10, 19], [20, 29]]);
  });

  it("pide una página más cuando la última viene completa", async () => {
    const fetchPage = pagedSource(20);
    expect(await fetchAllRows(fetchPage, 10)).toHaveLength(20);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it("sin filas devuelve una lista vacía", async () => {
    expect(await fetchAllRows(async () => ({ data: null, error: null }), 10)).toEqual([]);
  });

  it("propaga el error de una página", async () => {
    await expect(fetchAllRows(async () => ({ data: null, error: { message: "sin permiso" } })))
      .rejects.toThrow("sin permiso");
  });
});

describe("fetchAllRowsIn", () => {
  it("parte la lista de ids, sin repetidos, y junta las filas", async () => {
    const fetchPage = vi.fn(async (chunk: string[]) => ({ data: chunk.map((id) => ({ id })), error: null }));
    const ids = ["a", "b", "c", "a", "d", "e"];
    const rows = await fetchAllRowsIn(ids, fetchPage, 2, 10);
    expect(rows.map((r) => r.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(fetchPage.mock.calls.map((c) => c[0])).toEqual([["a", "b"], ["c", "d"], ["e"]]);
  });

  it("pagina dentro de cada parte", async () => {
    const all = Array.from({ length: 25 }, (_, i) => i);
    const fetchPage = vi.fn(async (_chunk: string[], from: number, to: number) => ({ data: all.slice(from, to + 1), error: null }));
    expect(await fetchAllRowsIn(["x"], fetchPage, 200, 10)).toHaveLength(25);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it("sin ids no consulta", async () => {
    const fetchPage = vi.fn();
    expect(await fetchAllRowsIn([], fetchPage)).toEqual([]);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("propaga el error de una parte", async () => {
    await expect(fetchAllRowsIn(["a"], async () => ({ data: null, error: { message: "sin permiso" } })))
      .rejects.toThrow("sin permiso");
  });
});

describe("mapWithLimit", () => {
  it("no pasa del límite de tareas a la vez y respeta el orden", async () => {
    let running = 0;
    let peak = 0;
    const task = async (n: number) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5 * (10 - n)));
      running--;
      return n * 2;
    };
    expect(await mapWithLimit([1, 2, 3, 4, 5, 6, 7], task, 3)).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(peak).toBe(3);
  });

  it("propaga el primer error", async () => {
    await expect(mapWithLimit([1, 2], async (n) => { if (n === 2) throw new Error("falló"); return n; }))
      .rejects.toThrow("falló");
  });
});
