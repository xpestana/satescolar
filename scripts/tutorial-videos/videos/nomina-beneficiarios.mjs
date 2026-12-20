// Guiones de los videos de Beneficiarios de Nómina (/pagos/nomina/beneficiarios).
// Los formularios se abren para mostrarlos y se cierran con «Cancelar»: nunca se guardan.
import { NOMINA_STORAGE } from "./nomina-storage.mjs";

export const SCREEN = "Beneficiarios";
export const PATH = "/pagos/nomina/beneficiarios";
export const STORAGE = NOMINA_STORAGE;

const dialog = (p) => p.getByRole("dialog").last();
const firstRow = (p) => p.locator("tbody tr", { has: p.getByRole("button", { name: "Conceptos" }) }).first();

export const VIDEOS = {
  nuevo: {
    title: "¿Cómo registro a un trabajador o a un proveedor?",
    subtitle: "Categoría, cómo se le paga y sus datos",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Nuevo beneficiario»");
      await r.click(p.getByRole("button", { name: "Nuevo beneficiario" }), { after: 1800 });
      const d = dialog(p);
      await r.focus(d.getByText("Categoría *").locator("xpath=ancestor::div[2]"), 1.3, 60);
      r.caption("Elige la categoría: docente, administrativo, obrero, proveedor…");
      await r.sleep(1800);
      r.caption("Y cómo se le paga: por nómina, o por factura u honorarios");
      await r.point(d.getByText("Cómo se le paga *"), { ms: 800 });
      await r.sleep(1800);
      r.camera(null);
      r.caption("Completa los campos con *: el formulario pide solo lo de ese tipo");
      await r.point(d.getByText("Nombre completo *"), { ms: 700 });
      await r.point(d.getByText("Cédula o pasaporte *"), { ms: 700 });
      await r.sleep(900);
      r.caption("Con su correo podrás enviarle el recibo de pago");
      await r.point(d.getByText("Correo", { exact: true }), { ms: 800 });
      await r.sleep(1600);
      r.caption("Al final pulsas «Registrar»");
      await r.point(d.getByRole("button", { name: "Registrar", exact: true }), { ms: 800 });
      await r.sleep(1400);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 600 });
    },
  },
  metodos: {
    title: "¿Cómo guardo la cuenta bancaria de una persona?",
    subtitle: "Sus métodos de pago",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("Pulsa «Métodos» en la fila de la persona");
      await r.click(row.getByRole("button", { name: "Métodos" }), { after: 1800 });
      const d = dialog(p);
      r.caption("Arriba ves sus cuentas guardadas; una es la predeterminada");
      await r.point(d.getByText("Predeterminado").first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Para agregar otra, elige el tipo y llena banco, cuenta y titular");
      await r.point(d.getByText("Tipo", { exact: true }), { ms: 700 });
      await r.point(d.getByText("Seleccione el banco"), { ms: 700 });
      await r.sleep(1200);
      r.caption("Y pulsa «Agregar método»: saldrá en el registro de pagos");
      await r.point(d.getByRole("button", { name: "Agregar método" }).last(), { ms: 800 });
      await r.sleep(1800);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
  conceptos: {
    title: "¿Cómo le pongo un sueldo o un bono fijo?",
    subtitle: "Lo que sale puesto al registrar su pago",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("Pulsa «Conceptos» en la fila de la persona");
      await r.click(row.getByRole("button", { name: "Conceptos" }), { after: 1800 });
      const d = dialog(p);
      r.caption("Marca lo que se le paga o descuenta normalmente");
      await r.point(d.getByRole("checkbox").first(), { ms: 800 });
      await r.sleep(1500);
      r.caption("Si su monto es distinto al de los demás, escríbelo aquí");
      await r.point(d.locator("input[type=text], input[type=number], input[inputmode]").first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Al registrar su pago saldrá ya puesto. Los conceptos se crean en Config. Nómina");
      await r.sleep(2400);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 600 });
    },
  },
  historial: {
    title: "¿Cómo veo lo que se le ha pagado y descargo su recibo?",
    subtitle: "El historial de cada persona",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      r.caption("Pulsa el reloj de la fila de la persona");
      await r.click(row.getByTitle("Historial"), { after: 1800 });
      const d = dialog(p);
      r.caption("Ves cada período, su estado y el neto, y el total pagado");
      await r.point(d.getByText(/Total pagado/), { ms: 800 });
      await r.sleep(1800);
      r.caption("Con «Descargar recibo» bajas el recibo de ese pago en PDF");
      await r.point(d.getByRole("button", { name: /Descargar recibo/ }).first(), { ms: 900 });
      await r.sleep(2200);
      await p.keyboard.press("Escape");
      await r.sleep(500);
    },
  },
  buscar: {
    title: "¿Cómo busco o corrijo los datos de un beneficiario?",
    subtitle: "Buscador, categorías y datos incompletos",
    async run(r) {
      const p = r.page;
      const name = (await firstRow(p).locator("td").first().innerText()).trim().split(/\s+/).at(-1);
      r.caption("Busca por nombre, cédula o RIF");
      await r.type(p.getByPlaceholder(/Buscar por nombre, cédula o RIF/), name, { after: 1600 });
      await r.fill(p.getByPlaceholder(/Buscar por nombre, cédula o RIF/), "", { after: 600 });
      r.caption("O filtra por categoría");
      await r.click(p.getByRole("combobox").first(), { after: 1200 });
      await r.click(p.getByRole("option", { name: "Proveedor", exact: true }), { after: 1500 });
      const badge = p.getByText("Datos incompletos").first();
      if (await badge.count()) {
        r.caption("«Datos incompletos»: pasa el cursor para ver qué le falta");
        await r.point(badge, { ms: 800 });
        await badge.hover();
        await r.sleep(2000);
        r.caption("Hasta completarlo no podrás registrarle pagos");
        await r.sleep(1400);
      }
      r.caption("Con el lápiz corriges sus datos");
      await r.point(p.locator("tbody tr").first().getByTitle("Editar"), { ms: 800 });
      await r.sleep(1800);
    },
  },
};
