// Guiones de los videos de Planilla de Inscripción (/school/configuraciones/inscripcion-campos).
// Nada se guarda: «Guardar» y «Descargar PDF» solo se señalan.
export const SCREEN = "Planilla de Inscripción";
export const PATH = "/school/configuraciones/inscripcion-campos";

const tab = (p, name) => p.locator("main [role=tab]", { hasText: name }).first();

export const VIDEOS = {
  encabezado: {
    title: "¿Qué sale en el encabezado y el pie de la planilla?",
    subtitle: "Logo, códigos, dirección, RIF y fotos",
    async run(r) {
      const p = r.page;
      r.caption("Enciende o apaga lo que quieres en el encabezado de la planilla");
      await r.focus(p.getByText("Encabezado", { exact: true }).first().locator("xpath=.."), 1.25, 60);
      await r.point(p.getByText("Logo del Colegio", { exact: true }), { ms: 700 });
      await r.point(p.getByText("Espacio para foto del estudiante", { exact: true }), { ms: 700 });
      await r.sleep(1400);
      r.camera(null);
      r.caption("Los datos salen solos de la información del colegio");
      await r.point(p.getByText(/^pie de página$/i).first(), { ms: 700 });
      await r.sleep(1200);
      r.caption("Abajo ves cómo queda, y al final pulsas «Guardar»");
      await r.point(p.getByText("Previsualización de Encabezado/Pie"), { ms: 900 });
      await r.sleep(1600);
      await r.point(p.getByRole("button", { name: "Guardar" }).first(), { ms: 800 });
      await r.sleep(1600);
    },
  },
  firmas: {
    title: "¿Cómo pongo las firmas en la planilla?",
    subtitle: "Bloques de firmas reutilizables",
    async run(r) {
      const p = r.page;
      r.caption("En «Bloques de Firmas» creas grupos de firmas, por ejemplo Director y Representante");
      await r.point(p.getByText("Bloques de Firmas", { exact: true }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Pulsa «Nuevo bloque», ponle nombre y agrega cada firma");
      await r.click(p.getByRole("button", { name: "Nuevo bloque" }), { after: 1200 });
      await r.sleep(1600);
      r.caption("Guarda, y en la pestaña «Planilla de Inscripción» eliges en qué sección sale cada bloque");
      await r.point(p.getByRole("button", { name: "Guardar" }).first(), { ms: 800 });
      await r.sleep(1200);
      await r.point(tab(p, "Planilla de Inscripción"), { ms: 900 });
      await r.sleep(1800);
    },
  },
  modal: {
    title: "¿Qué datos del estudiante veo al inscribir?",
    subtitle: "Los campos de la ventana de inscripción",
    async run(r) {
      const p = r.page;
      r.caption("Abre la pestaña «Modal de Inscripción»");
      await r.click(tab(p, "Modal de Inscripción"), { after: 1400 });
      r.caption("Son los datos que ves como referencia al inscribir a un estudiante");
      await r.point(p.getByText("Campos visibles en el modal"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Enciende solo los que te sirven para revisar antes de inscribir");
      await r.point(p.getByRole("switch").nth(2), { ms: 900 });
      await r.sleep(2200);
    },
  },
  secciones: {
    title: "¿Cómo armo la planilla de inscripción?",
    subtitle: "Sus secciones, campos y firmas",
    async run(r) {
      const p = r.page;
      r.caption("Abre la pestaña «Planilla de Inscripción»");
      await r.click(tab(p, "Planilla de Inscripción"), { after: 1500 });
      r.caption("Cambia el título y los colores del encabezado de la planilla");
      await r.point(p.getByText("Título de la planilla"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Agrega secciones de datos o bloques de texto libre");
      await r.point(p.getByRole("button", { name: "Agregar" }), { ms: 800 });
      await r.sleep(1300);
      const sec = p.locator("main input[value='Datos de Familia']").locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
      r.caption("En cada sección eliges sus firmas y si empieza en una página nueva");
      await r.focus(sec, 1.3, 40);
      await r.point(sec.getByText("Sin firmas"), { ms: 800 });
      await r.point(sec.getByText("Nueva página"), { ms: 800 });
      await r.sleep(1000);
      r.caption("Con la flecha la abres para elegir qué campos salen");
      await r.click(sec.locator("button").nth(-2), { after: 1500 });
      await r.sleep(1600);
      r.camera(null);
      r.caption("Al final ves la previsualización y puedes descargarla en PDF");
      await r.point(p.getByRole("button", { name: "Descargar PDF" }), { ms: 900 });
      await r.sleep(1800);
    },
  },
};
