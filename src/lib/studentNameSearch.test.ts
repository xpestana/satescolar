import { describe, expect, it } from "vitest";
import { studentNameFilter } from "./studentNameSearch";

describe("studentNameFilter", () => {
  it("busca cada palabra en el nombre, sin acentos, o el texto en la cédula", () => {
    expect(studentNameFilter("  José  Peña ")).toBe(
      "and(sort_name.ilike.*jose*,sort_name.ilike.*pena*),document_id.ilike.*jose*pena*",
    );
  });

  it("conserva el guion de la cédula", () => {
    expect(studentNameFilter("V-123")).toBe("and(sort_name.ilike.*v-123*),document_id.ilike.*v-123*");
  });

  it("no deja pasar los signos que cambiarían el filtro", () => {
    expect(studentNameFilter("ana),id.neq.(x*%")).toBe(
      "and(sort_name.ilike.*ana*,sort_name.ilike.*id*,sort_name.ilike.*neq*,sort_name.ilike.*x*),document_id.ilike.*ana*id*neq*x*",
    );
  });

  it("sin letras ni números no busca", () => {
    expect(studentNameFilter("  -- ")).toBeNull();
    expect(studentNameFilter("")).toBeNull();
  });
});
