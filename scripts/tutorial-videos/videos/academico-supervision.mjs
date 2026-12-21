// Guiones de los videos de Supervisión de Aulas (/school/aula-virtual/supervision). Solo consulta.
export const SCREEN = "Supervisión de Aulas";
export const PATH = "/school/aula-virtual/supervision";

export const VIDEOS = {
  resumen: {
    title: "¿Cómo sé si los docentes usan el aula virtual?",
    subtitle: "Resumen de todas las aulas",
    async run(r) {
      const p = r.page;
      r.caption("Arriba ves cuántas aulas están activas, configuradas y con actividades");
      await r.focus(p.getByText("Aulas Activas").first(), 1.3, 220);
      await r.sleep(2200);
      r.camera(null);
      r.caption("Abajo, cada aula con su docente, publicaciones y actividades");
      await r.point(p.locator("main thead").getByText("Publicaciones"), { ms: 800 });
      await r.sleep(1600);
      r.caption("«Sin uso» quiere decir que el docente aún no configuró su aula");
      await r.point(p.locator("main tbody").getByText("Sin uso").first(), { ms: 900 });
      await r.sleep(2200);
    },
  },
  buscar: {
    title: "¿Cómo busco el aula de una materia o docente?",
    subtitle: "Filtrar la lista",
    async run(r) {
      const p = r.page;
      r.caption("Escribe la materia, el docente o la sección");
      await r.type(p.getByPlaceholder(/Buscar por materia/), "Quimica", { after: 1600 });
      r.caption("La lista muestra solo esas aulas");
      await r.point(p.locator("main tbody tr").first(), { ms: 800, ring: false });
      await r.sleep(2000);
    },
  },
};
