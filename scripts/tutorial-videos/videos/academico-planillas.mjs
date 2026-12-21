// Guiones de los videos de Planillas (/planillas).
// Nada se guarda: «Guardar», «Guardar Plantilla», los ajustes de la sábana y las descargas
// solo se señalan. En el Constructor se escribe un texto de ejemplo que no se guarda.
export const SCREEN = "Planillas";
export const PATH = "/planillas";

const tab = (p, name) => p.getByRole("tab", { name });
const editor = (p) => p.locator("main .ProseMirror, main [contenteditable=true]").first();

export const VIDEOS = {
  constructor: {
    title: "¿Cómo hago una constancia?",
    subtitle: "El Constructor de planillas",
    async run(r) {
      const p = r.page;
      r.caption("Escribe el texto del documento");
      await r.type(editor(p), "Hacemos constar que ", { after: 500 });
      r.caption("Los botones de variables ponen los datos del estudiante");
      await r.click(p.getByText("Nombre Completo", { exact: true }).first(), { after: 600 });
      r.caption("Hay variables para el grado, la sección, la familia y el representante");
      await r.point(p.getByText("Grado / Nivel", { exact: true }).first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Busca un estudiante para ver sus datos reales");
      await r.type(p.getByPlaceholder(/Nombre o cédula/), "Blanco", { after: 1600 });
      await r.click(p.getByText(/^V-\d+$/).first(), { after: 1800 });
      r.caption("Elige las líneas de firma (son obligatorias)");
      await r.point(p.getByText("Líneas de Firma (obligatorio)"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Y descárgalo en PDF, con la cabecera y el pie del colegio");
      await r.point(p.getByRole("button", { name: "Descargar PDF" }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  plantilla: {
    title: "¿Cómo reuso un documento?",
    subtitle: "Plantillas del Constructor",
    async run(r) {
      const p = r.page;
      r.caption("Cuando el documento esté listo, guárdalo como plantilla");
      await r.point(p.getByRole("button", { name: "Guardar", exact: true }).first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Después la cargas aquí y solo cambias el estudiante");
      await r.click(p.locator("main button[role=combobox]").first(), { after: 1400 });
      await p.keyboard.press("Escape");
      await r.sleep(600);
      r.caption("Con «Nuevo» empiezas un documento en blanco");
      await r.point(p.getByRole("button", { name: "Nuevo", exact: true }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  sabana: {
    title: "¿Cómo descargo la sábana de notas?",
    subtitle: "Todas las notas de una sección en un PDF",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Sábana de Notas»");
      await r.click(tab(p, "Sábana de Notas"), { after: 2200 });
      r.caption("Elige el momento, o la Definitiva Anual");
      await r.click(p.locator("main button[role=combobox]").filter({ hasText: /Momento/ }).first(), { after: 1400 });
      await p.keyboard.press("Escape");
      await r.sleep(500);
      r.caption("Descarga la sábana de una sección…");
      await r.point(p.locator("main button[title^='Descargar']").first(), { ms: 900 });
      await r.sleep(1500);
      r.caption("…o todas juntas en un solo PDF");
      await r.point(p.getByRole("button", { name: "Descargar Todas" }), { ms: 800 });
      await r.sleep(1600);
      r.caption("A la izquierda ajustas color, márgenes y letra; la vista previa cambia al instante");
      await r.point(p.getByText("Color de cabecera"), { ms: 900 });
      await r.sleep(2400);
    },
  },
  resumen: {
    title: "¿Cómo genero el Resumen Final?",
    subtitle: "Planilla 31059 / 31060 del ministerio",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Resumen Final»");
      await r.click(tab(p, "Resumen Final"), { after: 2200 });
      r.caption("Elige la sección");
      await r.click(p.locator("main button[role=combobox]").nth(1), { after: 900 });
      await r.click(p.getByRole("option", { name: /Año/ }).first(), { after: 2200 });
      r.caption("Escoge 31059 (sin mención) o 31060 (con mención)");
      await r.point(p.getByText("31060").first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Llena observaciones, fecha de remisión, registro y profesor");
      await r.point(p.getByText("Observaciones").first(), { ms: 800 });
      await r.sleep(1200);
      await r.point(p.getByText("Nombre de Profesor").first(), { ms: 700 });
      await r.sleep(1200);
      r.caption("Y pulsa «Guardar»");
      await r.point(p.getByRole("button", { name: "Guardar", exact: true }).first(), { ms: 800 });
      await r.sleep(1400);
      r.caption("Aquí corriges nombres y siglas de las materias si hace falta");
      await r.point(p.getByText("Nombres de Materias").first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Al final descargas la planilla en Word");
      await r.point(p.getByRole("button", { name: "Descargar Word" }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  certificacion: {
    title: "¿Cómo hago una certificación de notas?",
    subtitle: "Bachillerato, formato 31059 o 31060",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Certificación de Notas»");
      await r.click(tab(p, "Certificación de Notas"), { after: 2400 });
      r.caption("Elige el formato; las notas son las mismas");
      await r.point(p.getByText("31060").first(), { ms: 800 });
      await r.sleep(1400);
      r.caption("Los datos del CDCEE se llenan una sola vez para todo el colegio");
      await r.point(p.getByText("Datos de la certificación").first(), { ms: 800 });
      await r.sleep(1800);
      r.caption("Elige al estudiante");
      await r.click(p.locator("main").getByText(/^V-\d/).first(), { after: 3000 });
      r.caption("«Sincronizar notas» trae las que ya están en el sistema");
      await r.point(p.getByRole("button", { name: "Sincronizar notas" }), { ms: 800 });
      await r.sleep(1800);
      r.caption("Revisa y descárgala en Word");
      await r.point(p.getByRole("button", { name: /Descargar Word/ }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  datos: {
    title: "¿Dónde pongo el código del plantel y el director?",
    subtitle: "Datos comunes de las planillas",
    async run(r) {
      const p = r.page;
      r.caption("Abre «Configuraciones»");
      await r.click(tab(p, "Configuraciones"), { after: 2200 });
      r.caption("Llena el código, la zona educativa, el director…");
      await r.point(p.getByText("Codigo del plantel"), { ms: 800 });
      await r.sleep(900);
      await r.point(p.getByText("Director(a)", { exact: true }), { ms: 700 });
      await r.sleep(1400);
      r.caption("…y el coordinador de control de estudio");
      await r.point(p.getByText("Coordinador de Control de Estudio"), { ms: 800 });
      await r.sleep(1400);
      r.caption("Pulsa «Guardar»: salen en las cabeceras de todas las planillas");
      await r.point(p.getByRole("button", { name: "Guardar", exact: true }).last(), { ms: 800 });
      await r.sleep(2000);
    },
  },
};
