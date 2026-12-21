// Guiones de los videos del Dashboard de Asistencia (/utilidades/asistencias-dashboard). Solo consulta.
export const SCREEN = "Dashboard de Asistencia";
export const PATH = "/utilidades/asistencias-dashboard";

const FROM = "2026-09-15";
const TO = "2026-12-10";
const custom = async (page) => {
  await page.getByRole("button", { name: "Personalizado" }).click();
  await page.waitForTimeout(700);
  await page.locator("main input[type=date]").nth(0).fill(FROM);
  await page.locator("main input[type=date]").nth(1).fill(TO);
  await page.waitForTimeout(3500);
};

export const VIDEOS = {
  periodo: {
    title: "¿Cómo veo la asistencia de un período?",
    subtitle: "Hoy, semana, mes o fechas propias",
    async run(r) {
      const p = r.page;
      r.caption("Elige el período: hoy, esta semana o este mes");
      await r.click(p.getByRole("button", { name: "Este mes" }), { after: 1500 });
      r.caption("Con «Personalizado» pones las fechas que quieras");
      await r.click(p.getByRole("button", { name: "Personalizado" }), { after: 800 });
      await r.fill(p.locator("main input[type=date]").nth(0), FROM);
      await r.fill(p.locator("main input[type=date]").nth(1), TO);
      await r.sleep(2500);
      r.caption("Arriba, el total de registros, presentes, ausencias y la tasa");
      await r.focus(p.getByText("Total registros"), 1.2, 260);
      await r.sleep(2800);
      r.camera(null);
      await r.sleep(800);
    },
  },
  graficos: {
    title: "¿Qué me dicen los gráficos?",
    subtitle: "Tendencia, secciones y áreas",
    setup: custom,
    async run(r) {
      const p = r.page;
      r.caption("La tendencia compara presentes y ausentes día a día");
      await r.focus(p.getByText("Tendencia de asistencia"), 1.15, 200);
      await r.sleep(2400);
      r.caption("Por sección: verde va bien, amarillo y rojo piden atención");
      await r.focus(p.getByText("Tasa de asistencia por sección"), 1.15, 200);
      await r.sleep(2600);
      r.camera(null);
      const subj = p.locator("main h3, main [class*=CardTitle], main div").filter({ hasText: /^Asistencia por área/ }).last();
      r.caption("Más abajo, la asistencia y las inasistencias por área");
      await subj.scrollIntoViewIfNeeded();
      await r.point(subj, { ms: 900, ring: false });
      await r.sleep(2600);
    },
  },
  ausentes: {
    title: "¿Qué estudiantes faltan más?",
    subtitle: "Top 10 del período",
    setup: custom,
    async run(r) {
      const p = r.page;
      const box = p.getByText("Estudiantes con más inasistencias");
      r.caption("Al final ves los 10 estudiantes con más inasistencias");
      await box.scrollIntoViewIfNeeded();
      await r.focus(box, 1.2, 300);
      await r.sleep(2400);
      r.caption("Cada uno con sus faltas, sus clases y el porcentaje");
      await r.point(p.getByText(/% ausencias/).first(), { ms: 900 });
      await r.sleep(2400);
      r.camera(null);
      r.caption("Cambia el período arriba para revisar otra época del año");
      await r.sleep(2000);
    },
  },
};
