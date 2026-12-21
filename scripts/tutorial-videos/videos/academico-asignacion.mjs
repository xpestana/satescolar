// Guiones de los videos de Asignación de Áreas (/registros/asignacion-areas).
// Nada se guarda: «Asignar», «Suspender», «Eliminar» y la casilla de informe principal solo se señalan.
export const SCREEN = "Asignación de Áreas";
export const PATH = "/registros/asignacion-areas";

const firstRow = (p) => p.locator("main tbody tr").first();
const dialog = (p) => p.getByRole("dialog").last();
const dlgCombo = (p, i) => dialog(p).locator("button[role=combobox]").nth(i);

export const VIDEOS = {
  asignar: {
    title: "¿Cómo asigno un área a un docente?",
    subtitle: "Qué docente da cada materia en cada sección",
    async run(r) {
      const p = r.page;
      r.caption("Arriba eliges el año escolar");
      await r.point(p.locator("main button[role=combobox]").first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("Pulsa «Nueva Asignación»");
      await r.click(p.getByRole("button", { name: "Nueva Asignación" }), { after: 1600 });
      r.caption("Elige el área…");
      await r.click(dlgCombo(p, 0), { after: 800 });
      await r.click(p.getByRole("option", { name: "Matematicas", exact: true }), { after: 1200 });
      r.caption("…el docente que la dicta…");
      await r.point(dlgCombo(p, 1), { ms: 800 });
      await r.sleep(1400);
      r.caption("…y el grado y la sección");
      await r.point(dialog(p).getByText("Nivel / Grado").first(), { ms: 700 });
      await r.sleep(800);
      await r.point(dialog(p).getByText("Sección").first(), { ms: 600 });
      await r.sleep(1200);
      r.caption("Pulsa «Asignar»: el docente ya puede cargar sus notas");
      await r.point(dialog(p).getByRole("button", { name: /^Asignar/ }), { ms: 800 });
      await r.sleep(2000);
    },
  },
  gcrp: {
    title: "¿Cómo asigno un área GCRP?",
    subtitle: "Cuando el grupo mezcla estudiantes de varias secciones",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Nueva Asignación» y elige un área GCRP");
      await r.click(p.getByRole("button", { name: "Nueva Asignación" }), { after: 1400 });
      await r.click(dlgCombo(p, 0), { after: 800 });
      await r.click(p.getByRole("option", { name: /\(GCRP\)/ }).first(), { after: 1400 });
      r.caption("En las GCRP no se elige una sección: se eligen los estudiantes");
      await r.point(dialog(p).getByText("Seleccionar Estudiantes"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Filtra por grado y sección y marca a cada estudiante");
      await r.point(dialog(p).getByText("Nivel / Grado").first(), { ms: 700 });
      await r.sleep(900);
      await r.point(dialog(p).getByText("Sección").first(), { ms: 600 });
      await r.sleep(1400);
      r.caption("El botón «Asignar» te dice cuántos llevas");
      await r.point(dialog(p).getByRole("button", { name: /^Asignar/ }), { ms: 800 });
      await r.sleep(1800);
    },
  },
  informe: {
    title: "¿Qué es el «informe principal»?",
    subtitle: "Para la boleta descriptiva de primaria",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("En primaria, la boleta descriptiva usa un informe principal");
      await r.point(p.locator("main thead").getByText("Inf. Principal"), { ms: 800 });
      await r.sleep(1600);
      r.caption("Marca esta casilla en la asignación del docente guía del grado");
      await r.point(row.getByRole("checkbox"), { ms: 900 });
      await r.sleep(2200);
      r.camera(null);
    },
  },
  suspender: {
    title: "¿Cómo quito o cambio una asignación?",
    subtitle: "Suspender o eliminar",
    async run(r) {
      const p = r.page;
      const row = firstRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("«Suspender» la desactiva y guarda sus notas");
      await r.point(row.getByRole("button", { name: "Suspender" }), { ms: 900 });
      await r.sleep(1800);
      r.caption("«Eliminar» solo funciona si aún no tiene plan de evaluación ni notas");
      await r.point(row.getByRole("button", { name: "Eliminar" }), { ms: 800 });
      await r.sleep(2200);
      r.camera(null);
      r.caption("Para cambiar de docente, suspende la vieja y crea una nueva");
      await r.point(p.getByRole("button", { name: "Nueva Asignación" }), { ms: 800 });
      await r.sleep(1800);
    },
  },
};
