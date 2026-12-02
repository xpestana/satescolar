import { describe, expect, it } from "vitest";
import { buildFamilyOptions, familyOptionLabel } from "./familyOptions";

describe("buildFamilyOptions", () => {
  it("labels each family with its account email and its own surnames", () => {
    const options = buildFamilyOptions(
      [{ id: "f1", user_id: "u1", father_last_name: "Pérez", mother_last_name: "Gómez" }],
      [],
      [],
      { u1: "perez@correo.com" },
    );
    expect(options).toEqual([
      { familyId: "f1", email: "perez@correo.com", surname: "Pérez Gómez", label: "perez@correo.com — Pérez Gómez" },
    ]);
  });

  it("falls back to the primary representative, then to a student, for the surname", () => {
    const options = buildFamilyOptions(
      [
        { id: "f1", user_id: "u1", father_last_name: null, mother_last_name: null },
        { id: "f2", user_id: "u2", father_last_name: null, mother_last_name: null },
      ],
      [
        { family_id: "f1", is_primary: false, form_data: { primer_apellido: "Otro" } },
        { family_id: "f1", is_primary: true, form_data: { primer_apellido: "Rojas", segundo_apellido: "Luna" } },
      ],
      [{ family_id: "f2", form_data: { primer_apellido: "Mora" } }],
      { u1: "a@x.com", u2: "b@x.com" },
    );
    expect(options.map((o) => o.surname)).toEqual(["Rojas Luna", "Mora"]);
  });

  it("keeps families without email or surname, with placeholders", () => {
    const options = buildFamilyOptions([{ id: "f1", user_id: null }], [], [], {});
    expect(options[0]).toMatchObject({ email: "Sin correo", surname: "Sin apellidos" });
  });

  it("sorts by email", () => {
    const options = buildFamilyOptions(
      [
        { id: "f1", user_id: "u1", father_last_name: "Z" },
        { id: "f2", user_id: "u2", father_last_name: "A" },
      ],
      [],
      [],
      { u1: "zeta@x.com", u2: "alfa@x.com" },
    );
    expect(options.map((o) => o.familyId)).toEqual(["f2", "f1"]);
  });

  it("returns an empty list when there are no families", () => {
    expect(buildFamilyOptions([], [], [], {})).toEqual([]);
  });
});

describe("familyOptionLabel", () => {
  it("joins email and surname", () => {
    expect(familyOptionLabel("a@x.com", "Pérez")).toBe("a@x.com — Pérez");
  });
});
