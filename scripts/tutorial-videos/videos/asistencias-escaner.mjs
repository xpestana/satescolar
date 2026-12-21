// Guiones de los videos del Escáner QR (/utilidades/escaner-qr).
// Escanear guarda la asistencia, así que la respuesta de record-attendance se simula en `setup`
// con una persona ficticia: no se envía nada a la base de datos.
export const SCREEN = "Escáner QR";
export const PATH = "/utilidades/escaner-qr";

// Lo que lee un lector USB al pasar el carnet: el enlace con el código del carnet (ficticio).
const QR = "https://app.satescolar.com/attendance/scan/3f6c2a9e-8b41-4d7a-9c55-1e2f8a7b6d10";

const fakeScan = (body) => async (page) => {
  await page.route(/\/functions\/v1\/record-attendance/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }));
};
const PERSON = { personName: "María Fernanda Rojas Díaz", role: "Estudiante", date: "2026-12-21", time: "07:12" };

const reader = (p) => p.getByPlaceholder("Esperando lectura de QR...");

export const VIDEOS = {
  lector: {
    title: "¿Cómo registro la asistencia con un lector QR?",
    subtitle: "Lector USB en la entrada",
    setup: fakeScan({ ...PERSON, status: "success" }),
    async run(r) {
      const p = r.page;
      r.caption("Conecta un lector QR USB y deja abierta esta pantalla");
      await r.click(p.getByRole("tab", { name: /Lector Físico/ }), { after: 900 });
      await r.point(reader(p), { ms: 900 });
      await r.sleep(1200);
      r.caption("Al pasar el carnet, el lector escribe el código solo");
      await reader(p).fill(QR);
      await r.sleep(900);
      await reader(p).press("Enter");
      await r.sleep(1200);
      r.caption("Listo: ves el nombre, el rol y la hora de llegada");
      await r.focus(p.getByText("Asistencia Registrada"), 1.3, 160);
      await r.sleep(2600);
      r.camera(null);
      r.caption("Unos segundos después queda listo para el siguiente carnet");
      await r.sleep(1800);
    },
  },
  repetido: {
    title: "¿Qué pasa si escanean el mismo carnet dos veces?",
    subtitle: "Ya registrado",
    setup: fakeScan({ ...PERSON, status: "duplicate" }),
    async run(r) {
      const p = r.page;
      r.caption("Si el carnet ya se escaneó hoy, no se cuenta dos veces");
      await reader(p).fill(QR);
      await r.sleep(700);
      await reader(p).press("Enter");
      await r.sleep(1000);
      r.caption("Sale en amarillo: «Ya Registrado», con el nombre de la persona");
      await r.focus(p.getByText("Ya Registrado", { exact: true }), 1.3, 160);
      await r.sleep(2800);
      r.camera(null);
      r.caption("Si el código no es un carnet válido, sale un aviso en rojo");
      await r.sleep(2000);
    },
  },
  camara: {
    title: "¿Puedo escanear con la cámara?",
    subtitle: "Teléfono o computadora",
    async run(r) {
      const p = r.page;
      r.caption("Sin lector, usa la cámara del teléfono o de la computadora");
      await r.click(p.getByRole("tab", { name: /Cámara/ }), { after: 900 });
      r.caption("Pulsa «Escanear con Cámara» y permite el acceso a la cámara");
      await r.point(p.getByRole("button", { name: /Escanear con Cámara/ }), { ms: 1000 });
      await r.sleep(2200);
      r.caption("Muestra el carnet frente a la cámara y se registra solo");
      await r.sleep(2400);
    },
  },
};
