// Datos inventados para los videos: reescribe las respuestas de la API (nombres, correos, cédulas,
// teléfonos, direcciones, fotos) solo en el navegador de grabación. La base no se toca.
// Las búsquedas que se escriben con nombres inventados se traducen de vuelta al nombre real.

const FIRST = `ANA ANDREA ANTONIO ARIANA BRUNO CAMILA CARLOS CAROLINA DANIEL DANIELA DIEGO ELENA EMILIA
FABIAN FERNANDA GABRIEL GABRIELA HUGO ISABELLA IVAN JAVIER JOSE JUAN JULIA LAURA LEONARDO LUCIA LUIS
MANUEL MARIA MARIANA MARTIN MATEO MIGUEL NICOLAS NOELIA OLIVIA PABLO PAOLA PEDRO RAFAEL RICARDO ROSA
SAMUEL SANTIAGO SARA SEBASTIAN SOFIA TOMAS VALENTINA VALERIA VICTOR ADRIAN ALEJANDRO ALICIA AMANDA
BEATRIZ CLARA CRISTINA DAVID EDUARDO ESTEBAN FELIPE GLORIA IRENE JORGE LORENA MARCOS MONICA NATALIA
OSCAR PATRICIA RAUL RENATA SERGIO SILVIA TERESA VICENTE XIMENA YOLANDA ZOE AURORA BLANCA CELESTE`.split(/\s+/);
const LAST = `ACOSTA AGUILAR ALVARADO ARANGUREN BARRIOS BELLO BLANCO BRICENO CAMPOS CARDENAS CASTILLO
CASTRO CHACON CONTRERAS CORDERO DELGADO DIAZ DUARTE ESCALANTE ESPINOZA FARIAS FIGUEROA FLORES GALINDO
GARCIA GIL GODOY GOMEZ GUERRERO HERNANDEZ HERRERA IBARRA JIMENEZ LARA LEON LINARES LOPEZ LOZADA LUGO
MARQUEZ MARTINEZ MEDINA MENDEZ MOLINA MONTILLA MORALES MORENO NAVARRO NUNEZ OCHOA OROPEZA ORTIZ PACHECO
PADRON PAREDES PENA PEREZ PINTO QUINTERO RAMIREZ RAMOS RANGEL REYES RINCON RIVAS RIVERO RODRIGUEZ ROJAS
ROMERO ROSALES RUIZ SALAZAR SALAS SANCHEZ SANTANA SILVA SOTO SUAREZ TORRES URDANETA VALERO VARGAS VASQUEZ
VELASQUEZ VERA VILLEGAS ZAMBRANO ZAMORA ALFONZO ARAUJO BRITO CABRERA COLMENARES GUEVARA MATA MOTA OSORIO`.split(/\s+/);

const NAME_FIRST = /(^|_)(primer_nombre|segundo_nombre|nombres?|first_name)($|_)/i;
const NAME_LAST = /(apellido|last_name|surname|display_name|family_name|full_name|invoice_name|razon_social|representative_name|student_name|beneficiary_name|sent_by_name|titular|account_holder|contact_name)/i;
const EMAIL = /(email|correo)/i;
// Nombres de cargos en planillas y certificaciones (director, coordinador, funcionario…).
const ROLE_NAME = /^(director|coordinador_control_estudio|funcionario_ministerio|\w*director_name)$/i;
const PHONE = /(phone|telefono|celular|movil|numero_contacto)/i;
const DOC = /(^|(?<!tipo)_)(documento|document_id|cedula|rif|ci|tax_id)($|_)|_document$/i;
const ACCOUNT = /(account_number|numero_cuenta|cuenta)/i;
const EMAIL_BODY = /^(html_body|body_html|html|message_html)$/i;
const ANY_EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// Fecha de nacimiento: se conserva el año (la edad) y se cambian mes y día.
const BIRTH = /(birth_?date|date_of_birth|fecha_(de_)?nacimiento)/i;
const ADDRESS = /(address|direccion|domicilio)/i;
const PHOTO = /(photo|foto|avatar)/i;
const FREE_TEXT = /^(notes?|notas?|comentarios?)$/i;
const OBSERVATION = /^(observations?|observaciones)$/i;
// Informes y diagnósticos que redacta el docente: suelen nombrar al estudiante.
const REPORT_TEXT = {
  descriptive_report: "El estudiante mostró un buen desempeño durante el momento. Participa en clase, cumple con sus asignaciones y colabora con sus compañeros.",
  strengths: "Reconoce vocales y consonantes y sigue instrucciones sencillas.",
  weaknesses: "Se encuentra en proceso de adaptación a las rutinas del aula.",
  improvements: "Reforzar el proceso de lectura en casa.",
};
// Imágenes de firmas y sellos de personas.
const SIGN_IMAGE = /(firma|sello|signature)_?(url|image|img)$/i;
// Textos libres de las fichas (trabajo, salud): se cambian por un valor genérico.
const WORK_TEXT = /(empresa|trabajo|profesion|ocupacion|oficio|cursos)/i;
const HEALTH_TEXT = /(alergi|medicament|enfermedad|seguro_medico|tratamiento|diagnostico|discapacidad)/i;
// "name" es ambiguo (planes, conceptos, colegio): solo se cambia dentro de personas.
const PERSON_PARENT = /^(users?|user_metadata|\w*profiles?|\w*invoice\w*|representatives?|students?|families|family|rows|members|people|persons|guardians?|\w*beneficiar\w*|beneficiary_snapshot|teachers?|\w*signatures?)$/i;

// Funciones o RPC que cambian datos (por su nombre) y escrituras permitidas.
const WRITE_NAME = /(^|[_-])(create|update|delete|insert|upsert|set|save|remove|add|approve|pay|void|cancel|undo|mark|register|record|send|toggle|import|copy|clone|close|open|reset|invite|enroll|assign|generate)([_-]|$)/i;
const WRITE_ALLOWED = /^user_tutorial_status$/;

function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}

export function createAnonymizer() {
  const words = new Map(); // real (mayúsculas) -> falso (mayúsculas)
  const used = new Set();
  const back = new Map(); // falso -> real

  const fakeWord = (real, pool) => {
    const key = real.toUpperCase();
    if (words.has(key)) return words.get(key);
    let i = hash(key) % pool.length;
    let fake = pool[i];
    for (let tries = 0; used.has(fake) && tries < pool.length; tries++) fake = pool[(i = (i + 1) % pool.length)];
    // Si ya se usaron todos, se repite un nombre (sin números raros); la búsqueda usa el primero.
    if (used.has(fake)) fake = pool[hash(key) % pool.length];
    used.add(fake);
    words.set(key, fake);
    if (!back.has(fake)) back.set(fake, key);
    return fake;
  };
  const sameCase = (model, fake) =>
    model === model.toUpperCase() ? fake : model === model.toLowerCase() ? fake.toLowerCase() : fake.charAt(0) + fake.slice(1).toLowerCase();
  const mapName = (s, pool) =>
    s.replace(/[\p{L}][\p{L}'’.-]*/gu, (w) => (w.length < 2 || /^(de|del|la|las|los|y)$/i.test(w) ? w : sameCase(w, fakeWord(w, pool))));
  const digits = (s, n) => String(hash(s)).padStart(10, "7").slice(0, n);

  const fieldValue = (key, parent, v) => {
    if (typeof v !== "string" || !v.trim()) return v;
    if (PHOTO.test(key)) return null;
    if (EMAIL_BODY.test(key)) return "<p>Buen día,</p><p>Le enviamos adjunto su recibo de pago.</p><p>Saludos.</p>";
    if (ACCOUNT.test(key)) return `0102${digits(v, 8)}${digits(v + "c", 8)}`;
    if (FREE_TEXT.test(key)) return "Pago de la mensualidad";
    if (OBSERVATION.test(key)) return "Buen desempeño durante el período.";
    if (Object.hasOwn(REPORT_TEXT, key)) return REPORT_TEXT[key];
    if (SIGN_IMAGE.test(key)) return null;
    if (HEALTH_TEXT.test(key)) return "Ninguna";
    if (WORK_TEXT.test(key)) return /empresa/i.test(key) ? "Empresa privada" : "Comerciante";
    if (EMAIL.test(key)) return v.includes("@") ? `familia${digits(v, 4)}@correo.com` : v;
    if (PHONE.test(key)) return `0414-${digits(v, 3)}-${digits(v + "x", 4)}`;
    if (DOC.test(key)) return (v.match(/^[VEJGPvejgp]-?/)?.[0] ?? "") + digits(v, 8);
    if (BIRTH.test(key)) {
      const m = /^(\d{4})-\d{2}-\d{2}/.exec(v);
      if (m) return `${m[1]}-${String((hash(v) % 12) + 1).padStart(2, "0")}-${String((hash(v + "d") % 28) + 1).padStart(2, "0")}${v.slice(10)}`;
    }
    if (ADDRESS.test(key)) return `Av. Principal, casa ${(hash(v) % 90) + 10}, Ciudad Guayana`;
    if (ROLE_NAME.test(key)) return mapName(v, LAST);
    if (NAME_FIRST.test(key)) return mapName(v, FIRST);
    if (NAME_LAST.test(key)) return mapName(v, LAST);
    if (key === "name" && PERSON_PARENT.test(parent) && !/^permission_profiles?$|template/i.test(parent)) return mapName(v, LAST);
    // Red de seguridad: cualquier correo que quede dentro de un texto.
    return v.includes("@") ? v.replace(ANY_EMAIL, (m) => `persona${digits(m, 4)}@correo.com`) : v;
  };

  const walk = (v, key = "", parent = "") => {
    if (Array.isArray(v)) return v.map((x) => (x && typeof x === "object" ? walk(x, key, parent) : fieldValue(key, parent, x)));
    if (v && typeof v === "object") {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = x && typeof x === "object" ? walk(x, k, k) : fieldValue(k, key, x);
      return out;
    }
    return v;
  };

  /** Traduce nombres inventados escritos en una búsqueda a los reales. */
  const unfake = (s) => {
    if (!s || !back.size) return s;
    const swap = (txt) => txt.replace(/[\p{L}][\p{L}'’.-]*/gu, (w) => {
      const real = back.get(w.toUpperCase());
      return real ? sameCase(w, real) : w;
    });
    try {
      const u = new URL(s);
      for (const [k, val] of u.searchParams) u.searchParams.set(k, swap(val));
      return u.toString();
    } catch {
      return swap(s);
    }
  };

  /** Nombre inventado que corresponde a uno real (para escribirlo en una búsqueda). */
  const fakeName = (real, kind = "last") => mapName(real, kind === "first" ? FIRST : LAST);

  return { walk, unfake, fakeName };
}

/** Conecta el anonimizador a todas las llamadas a la API de Supabase del contexto. */
export async function anonymizeContext(context, ref) {
  const anon = createAnonymizer();
  // También las funciones (p. ej. get-user-emails trae nombres y correos de los usuarios).
  await context.route(new RegExp(`^https://${ref}\\.supabase\\.co/(rest|functions)/v1/`), async (route) => {
    const req = route.request();
    // Seguro: durante la grabación nada se guarda. Se bloquea toda escritura a tablas y las
    // funciones o RPC con nombre de acción; solo pasa el estado visto de los tutoriales.
    const name = new URL(req.url()).pathname.split("/").pop() ?? "";
    const callable = /\/(rpc|functions\/v1)\//.test(new URL(req.url()).pathname);
    const writes = callable ? WRITE_NAME.test(name) : !["GET", "HEAD", "OPTIONS"].includes(req.method());
    if (writes && !WRITE_ALLOWED.test(name)) {
      console.warn(`  BLOQUEADO ${req.method()} ${name}`);
      return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ message: "Bloqueado en la grabación" }) });
    }
    const post = req.postData();
    let res;
    try {
      res = await route.fetch({ url: anon.unfake(req.url()), postData: post ? anon.unfake(post) : undefined });
    } catch {
      return route.abort().catch(() => {}); // contexto cerrado o red caída: no tumbar la grabación
    }
    const type = res.headers()["content-type"] ?? "";
    if (!type.includes("json")) return route.fulfill({ response: res });
    let body;
    try {
      const table = new URL(req.url()).pathname.split("/").pop() ?? "";
      let data = anon.walk(await res.json(), table, table);
      // Un guion puede reflejar aquí lo que simuló guardar (videos/docente-common.mjs, fakeWrites).
      if (context.__patchResponse) data = context.__patchResponse(table, data);
      body = JSON.stringify(data);
    } catch {
      return route.fulfill({ response: res });
    }
    return route.fulfill({ response: res, body });
  });
  return anon;
}
