// Video promocional del chat de ayuda (sin voz). No guarda nada: solo pregunta y navega.
import { closeTutorial } from "../recorder.mjs";
export const SCREEN = "Nuevo en SAT Escolar";
export const PATH = "/school/dashboard";

const panel = (p) => p.locator("section[aria-label='Chat de ayuda de SAT Escolar']");
const goButtons = (p) => panel(p).getByRole("button", { name: /^Ir a / });

async function zoomChat(r) {
  const b = await panel(r.page).boundingBox();
  r.camera({ x: b.x, y: b.y - 90, width: b.width + 420, height: b.height - 80 }, 1.45);
  await r.sleep(800);
}

async function ask(r, text) {
  const p = r.page;
  const before = await goButtons(p).count();
  await r.type(p.getByLabel("Tu pregunta"), text, { after: 300 });
  await p.keyboard.press("Enter");
  const go = goButtons(p).nth(before);
  await go.waitFor({ state: "visible", timeout: 60000 });
  await r.sleep(3200);
  return go;
}

async function goTo(r, go) {
  r.camera(null);
  await r.click(go, { after: 800 });
  await closeTutorial(r.page).catch(() => {});
  await r.sleep(2200);
}

export const VIDEOS = {
  promo: {
    title: "Tu asistente de ayuda con IA",
    subtitle: "Pregúntale y te lleva a la pantalla",
    async run(r) {
      const p = r.page;
      r.caption("Nuevo: «¿Necesitas ayuda?» en todas tus pantallas");
      await r.sleep(800);
      await r.click(p.getByRole("button", { name: "Abrir el chat de ayuda" }), { after: 900 });
      await zoomChat(r);
      r.caption("Escribe tu duda como se la dirías a un compañero");
      let go = await ask(r, "¿Dónde imprimo las planillas?");
      r.caption("Un clic y estás en la pantalla");
      await goTo(r, go);
      await zoomChat(r);
      r.caption("¿Cómo cambio una nota? Te explica paso a paso");
      go = await ask(r, "¿Cómo modifico la nota de un estudiante?");
      r.caption("Y cada respuesta trae su video tutorial");
      await r.point(panel(p).getByRole("button", { name: /Ver video/ }).last(), { ms: 900 });
      await r.sleep(1600);
      await goTo(r, go);
      await zoomChat(r);
      r.caption("¿Buscas un pago? También te lleva");
      go = await ask(r, "¿Dónde busco a una familia para registrar su pago?");
      await goTo(r, go);
      r.caption("Disponible ya, sin costo, en SAT Escolar");
      await r.sleep(2500);
    },
  },
};
