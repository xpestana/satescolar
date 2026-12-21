// Datos comunes de los guiones del representante. Se graba con una familia sintética del demo de dev
// (correo @example.com); el anonimizador igual cambia nombres, cédulas y teléfonos.
import { fakeWrites } from "./docente-common.mjs";
export { fakeWrites };
export const EMAIL = "familia.hernandez.paredes@example.com";
export const BACH = "4f0f1a7e-deec-5eca-ba58-adb92f7ee2ab"; // 3er Año, notas numéricas
export const PRIM = "043be510-0ba3-5f51-8246-f8734e95b132"; // 6to Grado, informe y literal
export const BACH_CODE = "da95f3f7"; // Código Aula de BACH (se ve en su tarjeta)

/** Devuelve `rows` a los GET de una tabla (objeto si la app pide uno solo). */
export const mockTable = (context, table, rows) =>
  context.route((url) => url.pathname.endsWith(`/rest/v1/${table}`), (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const one = /vnd\.pgrst\.object/.test(route.request().headers()["accept"] ?? "");
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(one ? rows[0] ?? null : rows) });
  });

/** Métodos de pago ficticios: las cuentas reales del colegio de dev no salen en los videos. */
export const FAKE_METHODS = [
  { id: "00000000-0000-4000-8000-0000000000a1", method_type: "transferencia", label: "Transferencia Banco de Venezuela", display_order: 0, is_active: true,
    config: { bank_code: "0102", bank_name: "Banco de Venezuela", account_type: "corriente", account_number: "0102 0000 00 0000000000", account_holder: "U. E. Colegio Demo", document_id: "J-00000000-0" } },
  { id: "00000000-0000-4000-8000-0000000000a2", method_type: "pago_movil", label: "Pago Móvil", display_order: 1, is_active: true,
    config: { bank_code: "0134", bank_name: "Banesco Banco Universal, C.A.", document_id: "J-00000000-0", phone: "0414-000-0000" } },
  { id: "00000000-0000-4000-8000-0000000000a3", method_type: "zelle", label: "Zelle", display_order: 2, is_active: true,
    config: { email: "pagos@colegiodemo.com", account_holder: "Colegio Demo" } },
  { id: "00000000-0000-4000-8000-0000000000a4", method_type: "efectivo", label: "Efectivo en caja", display_order: 3, is_active: true, config: {} },
];
