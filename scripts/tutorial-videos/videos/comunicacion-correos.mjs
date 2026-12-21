// Guiones de los videos de Gestión de Correos (/utilidades/correo).
// Nunca se pulsa «Enviar Correo»: solo se señala (además el anonimizador bloquea el envío).
export const SCREEN = "Gestión de Correos";
export const PATH = "/utilidades/correo";

// La vista previa es un iframe aislado (sandbox="") y la captura de video lo pinta a medias.
// Para grabar, su mismo HTML se muestra en un bloque de la página (shadow DOM, sin scripts) del
// mismo tamaño, y el iframe se oculta: se ve igual, solo cambia cómo se pinta.
const unstick = (page) => page.evaluate(() => {
  const sync = (frame) => {
    let host = frame.nextElementSibling;
    if (!host?.hasAttribute("data-preview-copy")) {
      host = document.createElement("div");
      host.setAttribute("data-preview-copy", "");
      host.style.cssText = `width:100%;height:${frame.style.height};overflow:hidden;background:#f0f2f5`;
      host.attachShadow({ mode: "open" });
      frame.after(host);
      frame.style.display = "none";
    }
    host.shadowRoot.innerHTML = frame.getAttribute("srcdoc") ?? "";
  };
  const scan = () => document.querySelectorAll("main iframe[title='Email preview']").forEach(sync);
  new MutationObserver(scan).observe(document.querySelector("main"), { subtree: true, childList: true, attributes: true, attributeFilter: ["srcdoc"] });
  scan();
});

const pickFirst = async (page, button) => {
  await page.getByRole("button", { name: button }).click();
  await page.waitForTimeout(700);
  await page.locator("[cmdk-item]").first().click();
  await page.waitForTimeout(500);
};
const editor = (p) => p.locator("main [contenteditable=true]").first();

export const VIDEOS = {
  destinatarios: {
    title: "¿Cómo elijo a quién enviar el correo?",
    subtitle: "Docentes, familias o un correo cualquiera",
    setup: unstick,
    async run(r) {
      const p = r.page;
      await p.waitForTimeout(1500);
      r.caption("Con estos botones agregas a todos los docentes o a todas las familias");
      await r.point(p.getByRole("button", { name: /Todos los Docentes/ }), { ms: 800 });
      await r.point(p.getByRole("button", { name: /Todas las Familias/ }), { ms: 800 });
      await r.sleep(1200);
      r.caption("Para una sola familia, búscala en «Familia»");
      await r.click(p.getByRole("button", { name: /^Familia/ }), { after: 900 });
      await r.click(p.locator("[cmdk-item]").first(), { after: 900 });
      r.caption("Igual con un docente, en «Docente»");
      await r.click(p.getByRole("button", { name: /^Docente/ }), { after: 900 });
      await r.click(p.locator("[cmdk-item]").first(), { after: 900 });
      r.caption("También puedes escribir cualquier correo y pulsar Enter");
      await r.type(p.getByPlaceholder("Agregar correo manualmente..."), "direccion@colegio.com", { after: 300 });
      await p.getByPlaceholder("Agregar correo manualmente...").press("Enter");
      await r.sleep(1000);
      r.caption("Aquí ves a quién le llegará; con la × quitas a alguien");
      await r.focus(p.getByText(/destinatario\(s\) seleccionado/), 1.3, 140);
      await r.sleep(2600);
      r.camera(null);
      await r.sleep(600);
    },
  },
  redactar: {
    title: "¿Cómo escribo y envío el correo?",
    subtitle: "Asunto, mensaje y vista previa",
    setup: async (page) => { await unstick(page); await page.waitForTimeout(1500); await pickFirst(page, /^Familia/); },
    async run(r) {
      const p = r.page;
      r.caption("Escribe el asunto");
      await r.type(p.getByPlaceholder("Asunto del correo"), "Reunión de representantes", { after: 500 });
      r.caption("Luego el mensaje; con la barra le das formato");
      await r.click(editor(p), { after: 300 });
      await r.type(editor(p), "Les invitamos a la reunión del ", { after: 200 });
      await r.click(p.getByRole("button", { name: /Negrita/ }), { after: 200 });
      await r.type(editor(p), "viernes a las 8:00 a. m.", { after: 900 });
      r.caption("A la derecha ves cómo le llegará, con los colores del colegio");
      const preview = p.locator("main [data-preview-copy]");
      await preview.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      await r.sleep(700);
      await r.focus(preview, 1.15, 40);
      await r.sleep(2400);
      r.camera(null);
      r.caption("Cuando esté listo, pulsa «Enviar Correo»");
      await r.point(p.getByRole("button", { name: /Enviar Correo/ }), { ms: 1000 });
      await r.sleep(2000);
    },
  },
  historial: {
    title: "¿Cómo veo los correos que ya envié?",
    subtitle: "Historial de correos",
    async run(r) {
      const p = r.page;
      await p.waitForTimeout(1500);
      const hist = p.getByText("Historial de Correos");
      await hist.scrollIntoViewIfNeeded();
      r.caption("Abajo está el historial: asunto, destinatarios y fecha");
      await r.focus(hist, 1.2, 260);
      await r.sleep(2200);
      r.camera(null);
      r.caption("Verde si se envió bien, rojo si hubo un error");
      await r.click(p.locator("main button").filter({ hasText: "destinatario(s)" }).first(), { after: 1500 });
      r.caption("Al abrirlo ves a quién le llegó y el correo tal como se envió");
      await r.point(p.getByRole("dialog").getByText(/^Destinatarios/), { ms: 900 });
      await r.sleep(2600);
    },
  },
};
