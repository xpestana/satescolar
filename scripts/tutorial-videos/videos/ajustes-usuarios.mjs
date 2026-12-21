// Guiones de los videos de Usuarios y Permisos (/school/configuraciones/usuarios).
// Nada se guarda: «Crear usuario» y «Guardar Perfil» solo se señalan; se sale con «Cancelar».
export const SCREEN = "Usuarios y Permisos";
export const PATH = "/school/configuraciones/usuarios";

const tab = (p, name) => p.locator("main [role=tab]", { hasText: name }).first();

export const VIDEOS = {
  nuevo: {
    title: "¿Cómo le doy acceso a otra persona del colegio?",
    subtitle: "Un usuario nuevo con sus permisos",
    async run(r) {
      const p = r.page;
      r.caption("Aquí están las personas que entran al sistema y sus permisos");
      await r.point(p.locator("main tbody tr").first(), { ms: 900 });
      await r.sleep(1400);
      r.caption("Pulsa «Nuevo Usuario»");
      await r.click(p.getByRole("button", { name: "Nuevo Usuario" }), { after: 2000 });
      r.caption("Escribe su nombre y su correo; le llega un correo para entrar");
      await r.point(p.getByText("Nombre completo *"), { ms: 700 });
      await r.point(p.getByText("Correo electrónico", { exact: true }), { ms: 700 });
      await r.sleep(1200);
      r.caption("Marca uno o más perfiles: tendrá la suma de sus permisos");
      await r.point(p.getByText("Perfiles de Permiso", { exact: true }), { ms: 800 });
      await r.sleep(1600);
      r.caption("Y pulsa «Crear usuario»");
      await r.point(p.getByRole("button", { name: "Crear usuario" }), { ms: 800 });
      await r.sleep(1400);
      await r.click(p.getByRole("button", { name: "Cancelar" }), { after: 800 });
    },
  },
  perfil: {
    title: "¿Cómo creo un perfil de permisos?",
    subtitle: "Por ejemplo, Caja o Secretaría",
    async run(r) {
      const p = r.page;
      r.caption("Un perfil reúne permisos que das a varias personas. Abre «Perfiles de Permiso»");
      await r.click(tab(p, "Perfiles de Permiso"), { after: 1500 });
      r.caption("Pulsa «Nuevo Perfil»");
      await r.click(p.getByRole("button", { name: "Nuevo Perfil" }), { after: 2000 });
      r.caption("Ponle nombre y marca lo que podrá ver y hacer");
      await r.point(p.getByText("Nombre del perfil *"), { ms: 700 });
      await r.point(p.getByText("Ver pagos y dashboard"), { ms: 700 });
      await r.point(p.getByText("Registrar pagos", { exact: true }), { ms: 700 });
      await r.sleep(1200);
      r.caption("Algunos permisos se pueden limitar a ciertos grados o años");
      await r.point(p.getByText("scope").first(), { ms: 800 });
      await r.sleep(1600);
      r.caption("Al final pulsas «Guardar Perfil»");
      await r.point(p.getByRole("button", { name: "Guardar Perfil" }), { ms: 800 });
      await r.sleep(1400);
      await r.click(p.getByRole("button", { name: "Cancelar" }), { after: 800 });
    },
  },
  editar: {
    title: "¿Cómo cambio los permisos o la contraseña de un usuario?",
    subtitle: "O le quito el acceso",
    async run(r) {
      const p = r.page;
      const row = p.locator("main tbody tr").nth(1);
      await r.focus(row, 1.3, 60);
      r.caption("Con el lápiz cambias su nombre y sus perfiles");
      await r.point(row.getByRole("button", { name: "Editar" }), { ms: 900 });
      await r.sleep(1500);
      r.caption("Con la llave le pones una contraseña nueva");
      await r.point(row.getByRole("button", { name: "Cambiar contraseña" }), { ms: 900 });
      await r.sleep(1500);
      r.caption("Y con la papelera le quitas el acceso al sistema");
      await r.point(row.getByRole("button", { name: "Eliminar" }), { ms: 900 });
      await r.sleep(1800);
      r.camera(null);
    },
  },
};
