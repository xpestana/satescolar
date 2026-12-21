// Guion de Mi Carnet del docente (/teacher/carnet). El demo de dev no tiene diseño de carnet:
// se simula uno con los valores por defecto para que salga el botón de descarga.
import { EMAIL } from "./docente-common.mjs";
export { EMAIL };
export const SCREEN = "Mi Carnet";
export const PATH = "/teacher/carnet";

export async function prepare(context) {
  await context.route(/\/rest\/v1\/carnet_config\b/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const cfg = { id: "00000000-0000-4000-8000-000000000001", primary_color: "#01051e", secondary_color: "#1e78c8", layout_config: {} };
    const one = /vnd\.pgrst\.object/.test(route.request().headers()["accept"] ?? "");
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(one ? cfg : [cfg]) });
  });
}

export const VIDEOS = {
  descargar: {
    title: "¿Cómo descargo mi carnet?",
    subtitle: "Carnet del docente en PDF",
    async run(r) {
      const p = r.page;
      r.caption("Aquí está tu carnet con tu nombre y tu cédula");
      await r.focus(p.locator("main").getByText(/^V-\d+/).first(), 1.3, 220);
      await r.sleep(2000);
      r.camera(null);
      r.caption("Pulsa «Descargar Carnet en PDF» para imprimirlo o guardarlo");
      await r.point(p.getByRole("button", { name: /Descargar Carnet/ }), { ms: 1000 });
      await r.sleep(2000);
      r.caption("El PDF trae el código QR con el que marcas tu asistencia en la entrada");
      await r.sleep(2000);
    },
  },
};
