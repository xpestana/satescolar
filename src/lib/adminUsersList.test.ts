import { describe, expect, it } from "vitest";
import { toAdminUserRow, type AdminUserEntry } from "./adminUsersList";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const base = (over: Partial<AdminUserEntry>): AdminUserEntry => ({
  id: "r1",
  user_id: "u1",
  role: "school",
  ...over,
});

describe("toAdminUserRow", () => {
  it("usa el nombre del perfil y el colegio del rol", () => {
    const row = toAdminUserRow(
      base({ full_name: "Ana Pérez", school_id: "s1", school_name: "Colegio Uno", email: "a@x.com", login_count: 3, last_login_at: "2026-12-01" }),
      NOW,
    );
    expect(row).toEqual({
      id: "r1",
      user_id: "u1",
      full_name: "Ana Pérez",
      email: "a@x.com",
      school_id: "s1",
      school_name: "Colegio Uno",
      school_ids: ["s1"],
      role: "school",
      is_suspended: false,
      login_count: 3,
      last_login_at: "2026-12-01",
    });
  });

  it("rellena con vacíos lo que la función omite", () => {
    expect(toAdminUserRow(base({}), NOW)).toMatchObject({
      full_name: "Sin nombre",
      email: "",
      school_id: null,
      school_name: null,
      login_count: 0,
      last_login_at: null,
      is_suspended: false,
    });
  });

  it("docente: toma nombre y colegio de su ficha", () => {
    const row = toAdminUserRow(
      base({
        role: "teacher",
        teachers: [{ school_id: "s2", school_name: "Colegio Dos", form_data: { primer_nombre: "Luis", primer_apellido: "Rojas" } }],
      }),
      NOW,
    );
    expect(row.full_name).toBe("Luis Rojas");
    expect(row).toMatchObject({ school_id: "s2", school_name: "Colegio Dos" });
  });

  it("docente: el colegio del rol tiene prioridad sobre la ficha", () => {
    const row = toAdminUserRow(
      base({ role: "teacher", school_id: "s1", school_name: "Colegio Uno", teachers: [{ school_id: "s2", school_name: "Colegio Dos" }] }),
      NOW,
    );
    expect(row.school_name).toBe("Colegio Uno");
  });

  it("representante: nombre del representante principal y colegios de la familia", () => {
    const row = toAdminUserRow(
      base({
        role: "representative",
        families: [
          {
            primary_rep: { nombre: "Marta", apellido: "Gil" },
            schools: [
              { school_id: "s1", name: "Colegio Uno" },
              { school_id: "s2", name: "Colegio Dos" },
            ],
          },
        ],
      }),
      NOW,
    );
    expect(row.full_name).toBe("Marta Gil");
    expect(row).toMatchObject({ school_id: "s1", school_name: "Colegio Uno, Colegio Dos", school_ids: ["s1", "s2"] });
  });

  it("representante sin nombre: usa el apellido de la familia", () => {
    const row = toAdminUserRow(
      base({ role: "representative", families: [{ father_last_name: "Pestana", mother_last_name: "Quezada" }] }),
      NOW,
    );
    expect(row.full_name).toBe("Familia Pestana Quezada");
  });

  it("sin ningún nombre cargado: usa el del alta de la cuenta", () => {
    expect(toAdminUserRow(base({ role: "representative", families: [{}], meta_full_name: "  Rosa Díaz " }), NOW).full_name)
      .toBe("Rosa Díaz");
    expect(toAdminUserRow(base({ full_name: "Del perfil", meta_full_name: "Del alta" }), NOW).full_name).toBe("Del perfil");
  });

  it("suspendida solo si la suspensión no venció", () => {
    expect(toAdminUserRow(base({ banned_until: "2100-01-01T00:00:00Z" }), NOW).is_suspended).toBe(true);
    expect(toAdminUserRow(base({ banned_until: "2020-01-01T00:00:00Z" }), NOW).is_suspended).toBe(false);
  });
});
