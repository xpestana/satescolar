import { describe, expect, it } from "vitest";
import {
  PROFILE_PHOTO_FIELD,
  checkStudentCompleteness,
  enrollmentRowStatus,
  findMissingRequiredFields,
  requiredFieldNames,
} from "./enrollment-completeness";

describe("findMissingRequiredFields", () => {
  const required = [PROFILE_PHOTO_FIELD, "primer_nombre", "documento"];

  it("counts the profile photo as filled when the person has a photo_url", () => {
    const formData = { primer_nombre: "Sofía", documento: "34567812" };
    expect(findMissingRequiredFields(required, formData, "https://cdn/x.png")).toEqual([]);
  });

  it("reports the profile photo when photo_url is empty, even if form_data has no such key", () => {
    const formData = { primer_nombre: "Sofía", documento: "34567812" };
    expect(findMissingRequiredFields(required, formData, null)).toEqual([PROFILE_PHOTO_FIELD]);
    expect(findMissingRequiredFields(required, formData, "  ")).toEqual([PROFILE_PHOTO_FIELD]);
  });

  it("reports blank or absent form_data values", () => {
    const formData = { primer_nombre: "  ", documento: null };
    expect(findMissingRequiredFields(required, formData, "x.png")).toEqual(["primer_nombre", "documento"]);
    expect(findMissingRequiredFields(required, null, "x.png")).toEqual(["primer_nombre", "documento"]);
  });

  it("keeps non-string values such as numbers or false as filled", () => {
    expect(findMissingRequiredFields(["edad", "acepta"], { edad: 0, acepta: false }, null)).toEqual([]);
  });
});

describe("requiredFieldNames", () => {
  const fields = [
    { field_name: "primer_nombre", form_type: "student", is_required: false, is_visible: true },
    { field_name: "impedimento", form_type: "student", is_required: true, is_visible: true },
    { field_name: "oculto", form_type: "student", is_required: true, is_visible: false },
    { field_name: "email_opcional", form_type: "student", is_required: false, is_visible: true },
    { field_name: "parentesco", form_type: "representative", is_required: true, is_visible: true },
  ];

  it("takes visible required fields and the protected ones of that form only", () => {
    expect(requiredFieldNames(fields, "student")).toEqual(["primer_nombre", "impedimento"]);
    expect(requiredFieldNames(fields, "representative")).toEqual(["parentesco"]);
  });
});

describe("checkStudentCompleteness", () => {
  const fields = [
    { field_name: "primer_nombre", form_type: "student", is_required: true, is_visible: true },
    { field_name: PROFILE_PHOTO_FIELD, form_type: "student", is_required: true, is_visible: true },
    { field_name: "segundo_nombre", form_type: "student", is_required: false, is_visible: true },
    { field_name: "parentesco", form_type: "representative", is_required: true, is_visible: true },
  ];

  it("is complete when every required field is filled, ignoring optional ones", () => {
    const r = checkStudentCompleteness(
      fields,
      { form_data: { primer_nombre: "Ana" }, photo_url: "a.png" },
      { form_data: { parentesco: "Madre" }, photo_url: null },
    );
    expect(r).toEqual({ isComplete: true, missingStudentFields: [], missingRepresentativeFields: [] });
  });

  it("lists what is missing with its form prefix", () => {
    const r = checkStudentCompleteness(
      fields,
      { form_data: { primer_nombre: "" }, photo_url: null },
      { form_data: {}, photo_url: null },
    );
    expect(r.isComplete).toBe(false);
    expect(r.missingStudentFields).toEqual(["student:primer_nombre", `student:${PROFILE_PHOTO_FIELD}`]);
    expect(r.missingRepresentativeFields).toEqual(["representative:parentesco"]);
  });

  it("checks only the student when there is no primary representative", () => {
    const r = checkStudentCompleteness(fields, { form_data: { primer_nombre: "Ana" }, photo_url: "a.png" }, null);
    expect(r.isComplete).toBe(true);
  });
});

describe("enrollmentRowStatus", () => {
  it("follows the legend", () => {
    expect(enrollmentRowStatus(true, true)).toBe("complete");
    expect(enrollmentRowStatus(true, false)).toBe("action");
    expect(enrollmentRowStatus(false, true)).toBe("action");
    expect(enrollmentRowStatus(false, false)).toBe("pending");
  });
});
