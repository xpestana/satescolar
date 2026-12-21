// Guion de Datos de Familia (/representative/datos-familia). No se guarda nada.
import { EMAIL } from "./representante-common.mjs";
export { EMAIL };
export const SCREEN = "Datos de Familia";
export const PATH = "/representative/datos-familia";

export const VIDEOS = {
  actualizar: {
    title: "¿Cómo actualizo los datos de la familia?",
    subtitle: "Teléfono, dirección y más",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están los datos de tu familia: apellidos y teléfono de contacto");
      await r.focus(p.getByText("Datos Básicos"), 1.2, 180);
      await r.sleep(2000);
      r.camera(null);
      r.caption("Más abajo, la ubicación y la dirección del grupo familiar");
      await p.getByText("Ubicación del grupo familiar").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
      await r.sleep(2000);
      r.caption("Y la información adicional, como el contacto de emergencia");
      await p.getByText("Información Adicional").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
      await r.sleep(2000);
      r.caption("Cambia lo que haga falta y pulsa «Guardar Cambios»");
      const save = p.getByRole("button", { name: /Guardar Cambios/ });
      await save.scrollIntoViewIfNeeded();
      await r.point(save, { ms: 1000 });
      await r.sleep(2000);
    },
  },
};
