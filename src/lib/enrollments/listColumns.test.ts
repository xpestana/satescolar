import { describe, expect, it, vi } from "vitest";
import { ENROLLMENT_CUSTOM_FIELDS } from "@/lib/enrollment-completeness";
import type { StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";
import {
  enrollmentExportTable,
  enrollmentStudentName,
  orderListColumns,
  planillaCellText,
  planillaColumns,
  type FamilyLookup,
} from "./listColumns";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const formFields = [
  { form_type: "student", field_name: "estado", field_label: "Estado de residencia" },
  { form_type: "representative", field_name: "estado", field_label: "Estado del representante" },
];

const student: StudentWithEnrollment = {
  id: "s1",
  document_id: "V-1",
  photo_url: null,
  form_data: { primer_nombre: "Ana", primer_apellido: "Pérez", estado: "0a1b2c3d-1111-2222", grado: "Primero" },
  family_id: "f1",
  familyName: "Pérez Gómez",
  isEnrolled: true,
  enrollmentGradeLevel: "1_grado",
  enrollmentSection: "A",
};

const lookup: FamilyLookup = {
  representatives: new Map([["f1", { form_data: { estado: "Zulia" } }]]),
  families: new Map([["f1", { contact_phone: "0414" }]]),
};
const geoNames = { "0a1b2c3d-1111-2222": "Carabobo" };

describe("planillaColumns", () => {
  it("takes the fields of the planilla once, with the label of their own form", () => {
    const columns = planillaColumns(
      [
        { section_type: "fields", field_names: ["student:estado", "representative:estado", "student:_edad", ENROLLMENT_CUSTOM_FIELDS[0]] },
        { section_type: "text", field_names: ["student:ignorado"] },
        { section_type: "fields", field_names: ["student:estado", "family:contact_phone", "student:sin_etiqueta"] },
        { section_type: "fields", field_names: null },
      ],
      formFields,
    );
    expect(columns).toEqual([
      { key: "student:estado", label: "Estado de residencia" },
      { key: "representative:estado", label: "Estado del representante" },
      { key: "family:contact_phone", label: "Contact Phone" },
      { key: "student:sin_etiqueta", label: "sin_etiqueta" },
    ]);
  });
});

describe("orderListColumns", () => {
  const columns = ["a", "b", "c", "d"].map((key) => ({ key, label: key }));
  const keys = (order: string[] | null) => orderListColumns(columns, order).map((c) => c.key);

  it("follows the dragged order and leaves new columns last, in their own order", () => {
    expect(keys(null)).toEqual(["a", "b", "c", "d"]);
    expect(keys(["c", "a"])).toEqual(["c", "a", "b", "d"]);
    expect(keys(["borrada", "d"])).toEqual(["d", "a", "b", "c"]);
  });
});

describe("cells", () => {
  it("reads each owner of the field and names the geographic ids", () => {
    const cell = (key: string) => planillaCellText(student, key, lookup, geoNames);
    expect(cell("student:estado")).toBe("Carabobo");
    expect(cell("representative:estado")).toBe("Zulia");
    expect(cell("family:contact_phone")).toBe("0414");
    expect(cell("family:address")).toBe("—");
    expect(cell("otro:x")).toBe("—");
    expect(planillaCellText({ ...student, family_id: "f2" }, "representative:estado", lookup, geoNames)).toBe("—");
  });

  it("has a name for a student without data", () => {
    expect(enrollmentStudentName(null)).toBe("Sin nombre");
    expect(enrollmentStudentName(student.form_data)).toBe("Ana Pérez");
  });
});

describe("enrollmentExportTable", () => {
  it("exports the visible columns in the order on screen, Grado last", () => {
    const { columns, rows } = enrollmentExportTable(
      [student, { ...student, id: "s2", isEnrolled: false }],
      (key) => key !== "_cedula",
      [{ key: "student:estado", label: "Estado de residencia" }],
      lookup,
      geoNames,
    );
    expect(columns.map((c) => c.key)).toEqual(["_estado", "_nombre", "_familia", "student:estado", "_grado"]);
    expect(rows[0]).toMatchObject({ _estado: "Inscrito - 1er Grado / A", _nombre: "Ana Pérez", "student:estado": "Carabobo", _grado: "Primero" });
    expect(rows[1]._estado).toBe("Pendiente");
  });
});
