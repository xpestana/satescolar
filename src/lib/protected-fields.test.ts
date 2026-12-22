import { describe, it, expect } from "vitest";
import { isEffectivelyRequired, isProtectedField } from "./protected-fields";

describe("student protected fields", () => {
  it("protects birth date and sex, used by the enrollment statistics", () => {
    for (const field of ["fecha_nacimiento", "genero", "sexo", " Genero "]) {
      expect(isProtectedField("student", field)).toBe(true);
    }
  });

  it("treats protected fields as required even when the form says otherwise", () => {
    expect(isEffectivelyRequired("student", "genero", false)).toBe(true);
    expect(isEffectivelyRequired("student", "usa_lentes", false)).toBe(false);
  });
});

describe("second name and second surname", () => {
  it("are never forced in any form, since some people lack them", () => {
    for (const formType of ["teacher", "representative", "student"] as const) {
      expect(isEffectivelyRequired(formType, "segundo_nombre", false)).toBe(false);
      expect(isEffectivelyRequired(formType, "segundo_apellido", false)).toBe(false);
      expect(isEffectivelyRequired(formType, "primer_apellido", false)).toBe(true);
      // A school can still choose to require them.
      expect(isEffectivelyRequired(formType, "segundo_apellido", true)).toBe(true);
    }
  });
});
