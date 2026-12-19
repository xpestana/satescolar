import { describe, expect, it } from "vitest";
import { pendingIn, toFamilyPaymentRow, toPaymentRegistrationRow } from "./paymentRegistrationRows";

const student = { id: "s1", document_id: "V-1", family_id: "f1", form_data: { primer_nombre: "Ana" } };
const section = { id: "sec1", name: "A", grade_level: "1_ano", is_technical: false };
const plan = { id: "sp1", plan_id: "p1", student_id: "s1", payment_plans: { name: "Mensual" } };

describe("toPaymentRegistrationRow", () => {
  it("un inscrito conserva su inscripción, sección y plan", () => {
    const row = toPaymentRegistrationRow({ enrollment_id: "e1", student, section, plan, pending_ves: 10.5, pending_usd: 0.25 });
    expect(row).toEqual({ id: "e1", section_id: "sec1", students: student, sections: section, plan, pendingVes: 10.5, pendingUsd: 0.25 });
  });

  it("un alumno sin inscripción usa la clave de antes y no tiene sección", () => {
    const row = toPaymentRegistrationRow({ enrollment_id: null, student, section: null, plan: null, pending_ves: 0, pending_usd: 0 });
    expect(row.id).toBe("unenrolled-s1");
    expect(row.section_id).toBeNull();
    expect(row.sections).toBeNull();
  });
});

describe("toFamilyPaymentRow", () => {
  const raw = {
    family: { id: "f1", user_id: "u1", father_last_name: null, mother_last_name: null, contact_phone: null, is_suspended: false },
    display_name: "Gil Pérez",
    email: null,
    children: [
      { student, enrollment: null, plan: null, pending_ves: 5, pending_usd: 1 },
      { student: { ...student, id: "s2" }, enrollment: { id: "e2", section_id: "sec1", sections: section }, plan, pending_ves: 7, pending_usd: 2 },
    ],
    pending_ves: 12,
    pending_usd: 3,
  };

  it("arma hijos, totales, correo y si alguno tiene plan", () => {
    const row = toFamilyPaymentRow(raw);
    expect(row.displayName).toBe("Gil Pérez");
    expect(row.email).toBe("");
    expect(row.children.map((c) => c.student.id)).toEqual(["s1", "s2"]);
    expect(row.children[1]).toEqual({ student: raw.children[1].student, enrollment: raw.children[1].enrollment, plan });
    expect(row.hasAnyPlan).toBe(true);
    expect([row.pendingVes, row.pendingUsd]).toEqual([12, 3]);
  });

  it("sin planes no deja registrar el pago familiar", () => {
    const row = toFamilyPaymentRow({ ...raw, children: [raw.children[0]] });
    expect(row.hasAnyPlan).toBe(false);
  });
});

describe("pendingIn", () => {
  it("elige la moneda del encabezado", () => {
    expect(pendingIn({ pendingVes: 100, pendingUsd: 2 }, "VES")).toBe(100);
    expect(pendingIn({ pendingVes: 100, pendingUsd: 2 }, "USD")).toBe(2);
  });
});
