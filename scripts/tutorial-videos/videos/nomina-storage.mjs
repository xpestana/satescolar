// Estado guardado común a los videos de Nómina: las guías de texto de cada pantalla ocultas (los
// videos ya explican) y el cuadro de tasas recogido para que no tape la tabla.
export const NOMINA_STORAGE = Object.fromEntries([
  ...["overview", "staff", "suppliers", "beneficiaries", "withholdings-vat", "withholdings-islr", "withholdings-annual", "email-log"]
    .map((id) => [`payroll-guide-hidden:${id}`, "1"]),
  ["exchange-widget-collapsed", "true"],
]);

/** Tarjeta (rectángulo redondeado) que contiene un texto. */
export const card = (p, label) =>
  p.getByText(label, { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
