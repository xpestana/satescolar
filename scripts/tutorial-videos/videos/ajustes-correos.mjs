// Guiones de los videos de Templates de Correo (/school/configuraciones/correos).
// Nada se guarda ni se envía: «Guardar template» y «Enviar prueba» solo se señalan.
export const SCREEN = "Templates de Correo";
export const PATH = "/school/configuraciones/correos";

export const VIDEOS = {
  cuales: {
    title: "¿Qué correos envía el sistema?",
    subtitle: "Bienvenidas, morosidad y cuotas",
    async run(r) {
      const p = r.page;
      r.caption("Estos son los correos que el sistema envía solo");
      await r.point(p.getByText("Bienvenida Representante", { exact: true }), { ms: 700 });
      await r.point(p.getByText("Aviso de Morosidad", { exact: true }), { ms: 700 });
      await r.sleep(1000);
      r.caption("Cada uno dice cuándo se envía");
      await r.point(p.getByText(/Se envía automáticamente según la configuración/), { ms: 900 });
      await r.sleep(1600);
      r.caption("«Por defecto» usa el diseño de SAT Escolar; puedes personalizarlo");
      await r.point(p.getByText("Por defecto").first(), { ms: 800 });
      await r.sleep(2000);
    },
  },
  editar: {
    title: "¿Cómo cambio el texto o los colores de un correo?",
    subtitle: "Asunto, colores y cuerpo",
    async run(r) {
      const p = r.page;
      r.caption("Abre el correo que quieres cambiar");
      await r.click(p.getByText("Aviso de Morosidad", { exact: true }), { after: 2200 });
      r.caption("Cambia el asunto y los colores del encabezado y los botones");
      await r.point(p.getByText("Asunto del correo"), { ms: 800 });
      await r.point(p.getByText("Colores del correo"), { ms: 800 });
      await r.sleep(1200);
      r.caption("Escribe el cuerpo del correo como en un documento");
      await r.point(p.getByText("Cuerpo del correo"), { ms: 800 });
      await r.sleep(1400);
      r.caption("A la derecha ves cómo le llega a la familia");
      await r.point(p.getByText("Preview en vivo"), { ms: 900 });
      await r.sleep(1800);
    },
  },
  snippets: {
    title: "¿Cómo pongo el nombre del estudiante o la deuda en el correo?",
    subtitle: "Los datos que se llenan solos",
    async run(r) {
      const p = r.page;
      await r.click(p.getByText("Aviso de Morosidad", { exact: true }), { after: 2200 });
      r.caption("Estos datos se llenan solos con la información de cada familia");
      await r.focus(p.getByText("Datos disponibles (snippets)").locator("xpath=.."), 1.3, 60);
      await r.point(p.getByText("{{nombre_estudiante}}", { exact: true }), { ms: 800 });
      await r.point(p.getByText("Total adeudado", { exact: true }), { ms: 800 });
      await r.sleep(1200);
      r.camera(null);
      r.caption("Haz clic en uno y se inserta donde está el cursor en el texto");
      await r.sleep(1800);
    },
  },
  probar: {
    title: "¿Cómo pruebo el correo antes de guardarlo?",
    subtitle: "Enviar prueba y guardar",
    async run(r) {
      const p = r.page;
      await r.click(p.getByText("Aviso de Morosidad", { exact: true }), { after: 2200 });
      r.caption("«Enviar prueba» te manda el correo a ti para revisarlo");
      await r.point(p.getByRole("button", { name: "Enviar prueba" }), { ms: 900 });
      await r.sleep(1800);
      r.caption("Si te gusta, pulsa «Guardar template»; desde ahí se envía así");
      await r.point(p.getByRole("button", { name: "Guardar template" }), { ms: 900 });
      await r.sleep(1800);
      r.caption("«Volver» regresa a la lista sin guardar");
      await r.point(p.getByRole("button", { name: "Volver" }), { ms: 800 });
      await r.sleep(1400);
    },
  },
};
