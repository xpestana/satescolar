// Guiones de los videos de Carnet (/school/configuraciones/utilidades).
// Nada se guarda: «Guardar» y «Restablecer» solo se señalan.
export const SCREEN = "Carnet";
export const PATH = "/school/configuraciones/utilidades";

const preview = (p) => p.getByText("Vista Previa Interactiva").locator("xpath=..");

export const VIDEOS = {
  colores: {
    title: "¿Cómo pongo los colores del colegio en el carnet?",
    subtitle: "Color principal y secundario",
    async run(r) {
      const p = r.page;
      r.caption("Elige el color principal y el secundario del colegio");
      await r.focus(p.getByText("Colores que identifican al Colegio").locator("xpath=.."), 1.4, 60);
      await r.point(p.getByText("Color Principal", { exact: true }), { ms: 800 });
      await r.point(p.getByText("Color Secundario", { exact: true }), { ms: 800 });
      await r.sleep(1200);
      r.camera(null);
      r.caption("A la derecha ves cómo queda el carnet");
      await r.point(preview(p), { ms: 900 });
      await r.sleep(2000);
    },
  },
  disenio: {
    title: "¿Cómo acomodo el logo, la foto y el QR?",
    subtitle: "Tamaños y posición",
    async run(r) {
      const p = r.page;
      r.caption("Con estos controles cambias el tamaño del logo, la foto, el QR y las letras");
      await r.point(p.getByText(/^Tamaño: \d+px/).first(), { ms: 800 });
      await r.sleep(1200);
      r.caption("La marca de agua es el logo; también puedes subir otra imagen");
      await r.point(p.getByText("Marca de Agua", { exact: true }), { ms: 800 });
      await r.sleep(1400);
      r.caption("En la vista previa arrastra cualquier elemento para moverlo");
      await r.focus(preview(p), 1.3, 40);
      await r.point(preview(p).getByText("QR", { exact: true }), { ms: 900 });
      await r.sleep(2200);
      r.camera(null);
    },
  },
  guardar: {
    title: "¿Cómo guardo el carnet o lo dejo como estaba?",
    subtitle: "Guardar o restablecer",
    async run(r) {
      const p = r.page;
      r.caption("Cuando te guste, pulsa «Guardar»: los carnets salen con este diseño");
      await r.point(p.getByRole("button", { name: "Guardar" }), { ms: 900 });
      await r.sleep(2000);
      r.caption("«Restablecer» vuelve al diseño inicial");
      await r.point(p.getByRole("button", { name: "Restablecer" }), { ms: 900 });
      await r.sleep(2000);
    },
  },
};
