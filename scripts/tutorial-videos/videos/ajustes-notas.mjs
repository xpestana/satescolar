// Guiones de los videos de Ajustes de Notas (/school/configuraciones/ajustes-notas).
// Nada se guarda: las opciones y «Guardar firmas» solo se señalan.
export const SCREEN = "Ajustes de Notas";
export const PATH = "/school/configuraciones/ajustes-notas";

const card = (p, title) => p.locator("main").getByText(title, { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'rounded')][1]");

export const VIDEOS = {
  boleta: {
    title: "¿Cómo elijo el tipo de boleta de cada nivel?",
    subtitle: "Preescolar, primaria y secundaria",
    async run(r) {
      const p = r.page;
      r.caption("Cada nivel tiene su forma de evaluar");
      await r.point(card(p, "Preescolar"), { ms: 700 });
      await r.point(card(p, "Primaria"), { ms: 700 });
      await r.point(card(p, "Secundaria"), { ms: 700 });
      await r.sleep(800);
      r.caption("En preescolar y primaria eliges si la boleta es descriptiva o por indicadores");
      await r.focus(card(p, "Primaria"), 1.5, 60);
      await r.point(card(p, "Primaria").getByText("Por Indicadores"), { ms: 900 });
      await r.sleep(2000);
      r.camera(null);
      r.caption("En secundaria decides si el plan de evaluación usa porcentajes");
      await r.point(card(p, "Secundaria").getByRole("switch"), { ms: 900 });
      await r.sleep(2200);
    },
  },
  componentes: {
    title: "¿Cómo cargo los componentes de preescolar?",
    subtitle: "Por nivel y momento",
    async run(r) {
      const p = r.page;
      r.caption("En preescolar pulsa «Gestionar Componentes»");
      await r.click(p.getByRole("button", { name: "Gestionar Componentes" }), { after: 1600 });
      const d = p.getByRole("dialog").last();
      r.caption("Elige el nivel y el momento, y escribe sus componentes");
      await r.point(d.getByRole("button").first(), { ms: 800 });
      await r.point(d.getByRole("button").nth(1), { ms: 800 });
      await r.sleep(2400);
      await p.keyboard.press("Escape");
      await r.sleep(600);
      r.caption("Son los que el docente evalúa en la boleta de preescolar");
      await r.sleep(1800);
    },
  },
  firmas: {
    title: "¿Cómo pongo las firmas del diagnóstico?",
    subtitle: "Hasta tres firmas con su sello",
    async run(r) {
      const p = r.page;
      const box = p.getByText("Firmas del Diagnóstico", { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
      r.caption("Estas firmas salen en la ficha de diagnóstico, después de la del docente");
      await r.point(p.getByText("Firmas del Diagnóstico", { exact: true }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Sube la imagen de la firma y el sello, y escribe nombre y cargo");
      await r.point(box.getByText("Imagen de firma").first(), { ms: 800 });
      await r.point(box.getByText("Cargo", { exact: true }).first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Con el interruptor dejas de imprimir una firma sin borrarla");
      await r.point(box.getByRole("switch").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Agrega hasta tres y pulsa «Guardar firmas»");
      await r.point(p.getByRole("button", { name: /Agregar firma/ }), { ms: 800 });
      await r.point(p.getByRole("button", { name: "Guardar firmas" }), { ms: 900 });
      await r.sleep(1600);
    },
  },
};
