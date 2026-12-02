import { describe, expect, it } from "vitest";
import { familyOptionLabel, toFamilyOption } from "./familyOptions";

describe("toFamilyOption", () => {
  it("labels the family with its account email and surname", () => {
    expect(toFamilyOption({ id: "f1", email: "perez@correo.com", surname: "Pérez Gómez" })).toEqual({
      familyId: "f1",
      email: "perez@correo.com",
      surname: "Pérez Gómez",
      label: "perez@correo.com — Pérez Gómez",
    });
  });

  it("uses placeholders when email or surname are missing", () => {
    expect(toFamilyOption({ id: "f1", email: null, surname: " " })).toMatchObject({
      email: "Sin correo",
      surname: "Sin apellidos",
    });
  });
});

describe("familyOptionLabel", () => {
  it("joins email and surname", () => {
    expect(familyOptionLabel("a@x.com", "Pérez")).toBe("a@x.com — Pérez");
  });
});
