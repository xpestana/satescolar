import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { formFieldColumns, withFormData } from "./schoolPeople";

describe("campos sueltos del formulario", () => {
  it("pide cada campo por separado", () => {
    expect(formFieldColumns(["primer_nombre", "last_name"])).toBe(
      "fd_primer_nombre:form_data->>primer_nombre, fd_last_name:form_data->>last_name",
    );
  });

  it("los devuelve dentro de form_data, sin los vacíos ni las columnas auxiliares", () => {
    const row = { id: "s1", email: null, fd_primer_nombre: "Ana", fd_last_name: null };
    expect(withFormData(row, ["primer_nombre", "last_name"])).toEqual({
      id: "s1",
      email: null,
      form_data: { primer_nombre: "Ana" },
    });
  });

  it("acepta una fila sin ningún campo del formulario", () => {
    expect(withFormData({ id: "s1" }, ["primer_nombre"])).toEqual({ id: "s1", form_data: {} });
  });
});
