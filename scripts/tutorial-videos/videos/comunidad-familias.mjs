// Guiones de los videos de Familias (/registros/familias).
// Nada se guarda: «Guardar», el bloqueo de notas y el reenvío solo se señalan; se sale con Cancelar o Escape.
export const SCREEN = "Familias";
export const PATH = "/registros/familias";

const btn = (row, icon) => row.locator(`button:has(svg.lucide-${icon})`).first();
// Una familia con estudiantes, para que salgan todos los botones de la fila.
const fullRow = (p) => p.locator("main tbody tr").filter({ has: p.locator("svg.lucide-lock") }).first();
const dialog = (p) => p.getByRole("dialog").last();

export const VIDEOS = {
  agregar: {
    title: "¿Cómo registro una familia nueva?",
    subtitle: "Su correo es su usuario",
    async run(r) {
      const p = r.page;
      r.caption("Cada familia agrupa a sus representantes y estudiantes. Pulsa «Agregar Familia»");
      await r.click(p.getByRole("button", { name: "Agregar Familia" }), { after: 1500 });
      const d = dialog(p);
      r.caption("Escribe el correo de la familia: con él entra al sistema");
      await r.point(d.getByPlaceholder("Correo electrónico"), { ms: 800 });
      await r.sleep(1400);
      r.caption("Si marcas esta casilla, le llega por correo su usuario y contraseña");
      await r.point(d.getByText("Enviar correo de bienvenida"), { ms: 800 });
      await r.sleep(1800);
      r.caption("Pulsa «Guardar»; luego le agregas representantes y estudiantes");
      await r.point(d.getByRole("button", { name: "Guardar", exact: true }), { ms: 800 });
      await r.sleep(1600);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  miembros: {
    title: "¿Cómo agrego un representante o un estudiante?",
    subtitle: "Desde la fila de su familia",
    async run(r) {
      const p = r.page;
      const row = fullRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("En la fila de la familia, este botón agrega un representante");
      await r.point(btn(row, "user-check"), { ms: 900 });
      await r.sleep(1500);
      r.caption("Y este agrega un estudiante");
      await r.point(btn(row, "graduation-cap"), { ms: 700 });
      await r.sleep(800);
      r.camera(null);
      await r.click(btn(row, "graduation-cap"), { after: 2800 });
      r.caption("Llenas su ficha con los datos que pide el formulario del colegio");
      await r.point(p.getByText("Datos Básicos").first(), { ms: 900 });
      await r.sleep(1800);
      r.caption("Y al final pulsas «Guardar Y Continuar»");
      await r.point(p.getByRole("button", { name: "Guardar Y Continuar" }), { ms: 900 });
      await r.sleep(1600);
    },
  },
  ver: {
    title: "¿Cómo veo o corrijo los datos de una familia?",
    subtitle: "Sus estudiantes y representantes",
    async run(r) {
      const p = r.page;
      const row = fullRow(p);
      r.caption("Con el ojo ves la familia completa");
      await r.click(btn(row, "eye"), { after: 3500 });
      const d = dialog(p);
      r.caption("«Editar Familia» corrige su teléfono, dirección y demás datos");
      await r.point(d.getByRole("button", { name: "Editar Familia" }), { ms: 900 });
      await r.sleep(1600);
      const st = d.locator("tbody tr").first();
      r.caption("En cada estudiante, el lápiz corrige su ficha");
      await r.point(st.getByTitle("Editar estudiante"), { ms: 900 });
      await r.sleep(1300);
      r.caption("Y aquí cambias su estado: activo, suspendido, egresado…");
      await r.point(st.getByRole("combobox"), { ms: 800 });
      await r.sleep(1600);
      r.caption("En los representantes, la estrella marca al principal; con «Marcar» eliges otro");
      await r.point(d.locator("tbody").last().locator("tr").first().getByText("Principal"), { ms: 900 });
      await r.sleep(1800);
      await p.keyboard.press("Escape");
      await r.sleep(600);
    },
  },
  acceso: {
    title: "¿La familia no puede entrar al sistema?",
    subtitle: "Contraseña nueva o reenviar la bienvenida",
    async run(r) {
      const p = r.page;
      const row = fullRow(p);
      await r.focus(row, 1.4, 60);
      r.caption("El sobre le reenvía el correo de bienvenida con su usuario y contraseña");
      await r.point(btn(row, "mail"), { ms: 900 });
      await r.sleep(1800);
      r.caption("Con la llave le pones una contraseña nueva");
      await r.point(btn(row, "key-round"), { ms: 800 });
      r.camera(null);
      await r.click(btn(row, "key-round"), { after: 1500 });
      const d = dialog(p);
      r.caption("Escríbela o genera una sencilla, y pulsa «Guardar». Luego se la das a la familia");
      await r.point(d.getByRole("button", { name: /Generar contraseña/ }), { ms: 900 });
      await r.sleep(1200);
      await r.point(d.getByRole("button", { name: "Guardar", exact: true }), { ms: 800 });
      await r.sleep(1600);
      await r.click(d.getByRole("button", { name: "Cancelar" }), { after: 700 });
    },
  },
  notas: {
    title: "¿Cómo le bloqueo las notas a una familia?",
    subtitle: "Por ejemplo, si tiene deuda",
    async run(r) {
      const p = r.page;
      const row = fullRow(p);
      r.caption("El candado controla si la familia puede ver las notas y boletas");
      await r.click(btn(row, "lock"), { after: 2000 });
      const d = dialog(p);
      r.caption("Enciende el interruptor del estudiante: su representante deja de ver sus notas y su boleta");
      await r.point(d.getByRole("switch").first(), { ms: 900 });
      await r.sleep(2400);
      r.caption("El bloqueo se quita apagando el mismo interruptor");
      await r.sleep(1600);
      await p.keyboard.press("Escape");
      await r.sleep(600);
    },
  },
  buscar: {
    title: "¿Cómo encuentro una familia?",
    subtitle: "Por apellido, correo o estado",
    async run(r) {
      const p = r.page;
      const name = (await p.locator("main tbody tr").nth(2).locator("td").nth(3).locator("p").first().innerText()).split(/\s+/)[0];
      r.caption("Pulsa «Búsqueda Avanzada»");
      await r.click(p.getByRole("button", { name: /Búsqueda Avanzada/ }), { after: 900 });
      r.caption("Escribe un apellido o el nombre de un miembro de la familia");
      await r.type(p.getByPlaceholder("Apellidos o nombre de un miembro..."), name, { after: 2200 });
      r.caption("También puedes buscar por correo o ver solo las familias suspendidas");
      await r.point(p.getByPlaceholder("Buscar por email..."), { ms: 800 });
      await r.sleep(1600);
    },
  },
};
