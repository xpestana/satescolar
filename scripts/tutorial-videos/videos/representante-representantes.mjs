// Guiones de Mis Representantes (/representative/representantes). No se guarda ni se elimina nada.
import { EMAIL } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Representantes";
export const PATH = "/representative/representantes";

export const VIDEOS = {
  lista: {
    title: "¿Dónde veo a los representantes?",
    subtitle: "Principal, editar y carnet",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están los representantes de tu familia");
      await r.focus(p.locator("main").getByText("Representantes", { exact: true }).last(), 1.1, 260);
      await r.sleep(1800);
      r.camera(null);
      r.caption("«Principal» marca al representante que el colegio contacta primero");
      await r.point(p.locator("main").getByText("Principal").first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Con «Carnet» descargas su carnet de representante");
      await r.point(p.getByRole("button", { name: "Carnet" }).first(), { ms: 900 });
      await r.sleep(1600);
      r.caption("Y con «Eliminar» lo quitas de la familia");
      await r.point(p.getByRole("button", { name: "Eliminar" }).last(), { ms: 900 });
      await r.sleep(1600);
    },
  },
  editar: {
    title: "¿Cómo actualizo los datos de un representante?",
    subtitle: "Editar",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Editar» en el representante");
      await r.click(p.getByRole("button", { name: "Editar" }).or(p.getByRole("link", { name: "Editar" })).first(), { after: 2400 });
      r.caption("Revisa su foto, sus datos básicos y los demás campos");
      await p.mouse.wheel(0, 500);
      await r.sleep(1800);
      await p.mouse.wheel(0, 600);
      await r.sleep(1600);
      r.caption("Al final pulsas el botón de guardar");
      const save = p.locator("main").getByRole("button", { name: /Guardar|Actualizar/ }).last();
      await save.scrollIntoViewIfNeeded();
      await r.point(save, { ms: 1000 });
      await r.sleep(1800);
    },
  },
  agregar: {
    title: "¿Cómo agrego otro representante?",
    subtitle: "Agregar Representante",
    async run(r) {
      const p = r.page;
      r.caption("Pulsa «Agregar Representante»");
      await r.click(p.getByRole("button", { name: /Agregar Representante/ }).or(p.getByRole("link", { name: /Agregar Representante/ })).first(), { after: 2400 });
      r.caption("Llena el formulario con sus datos y su foto");
      await p.mouse.wheel(0, 500);
      await r.sleep(2000);
      r.caption("Los campos con * son obligatorios. Al final, guarda");
      const save = p.locator("main").getByRole("button", { name: /Guardar|Registrar|Agregar/ }).last();
      await save.scrollIntoViewIfNeeded();
      await r.point(save, { ms: 1000 });
      await r.sleep(1800);
    },
  },
};
