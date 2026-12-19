// Fills the dev database with INVENTED data: one demo school, one user per role and a few students.
// No real person or school data. Safe to run again (fixed ids, upserts). See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/seed-dev.mjs
//
// Test logins (emails below, under the reserved .test domain so nothing is ever delivered) get random
// passwords the first time; they are saved in .env.dev as DEV_SEED_PASSWORD_<ROLE> and never printed.
// Only for dev: it refuses any other target.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { envFilePath, fail, resolveTarget, sql } from "./lib.mjs";

const dev = resolveTarget({ target: "dev" });
const url = dev.env.VITE_SUPABASE_URL_DEV;
const service = dev.env.SUPABASE_DEV_SERVICE_ROLE_KEY;
if (!dev.ref || !url?.includes(dev.ref) || !service) fail("Faltan datos del proyecto dev en .env.dev.");

// The school row the early seed creates (scripts/seeds/early): historical migrations point at this id.
// In dev it is renamed to an invented school.
const SCHOOL = "d743589d-6a26-474e-8cad-873909885851";
const ID = {
  year: "0d000000-0000-4000-8000-000000000001",
  secPrimaria: "0d000000-0000-4000-8000-000000000011",
  secMedia: "0d000000-0000-4000-8000-000000000012",
  subjMat: "0d000000-0000-4000-8000-000000000021",
  subjCas: "0d000000-0000-4000-8000-000000000022",
  teacher: "0d000000-0000-4000-8000-000000000031",
  assignMat: "0d000000-0000-4000-8000-000000000041",
  assignCas: "0d000000-0000-4000-8000-000000000042",
  fam1: "0d000000-0000-4000-8000-000000000051",
  fam2: "0d000000-0000-4000-8000-000000000052",
  rep1: "0d000000-0000-4000-8000-000000000061",
  rep2: "0d000000-0000-4000-8000-000000000062",
};

const USERS = [
  { key: "ADMIN", email: "admin@sat-dev.test", name: "Admin Sistema Dev" },
  { key: "COLEGIO", email: "colegio@sat-dev.test", name: "Directora Demo" },
  { key: "DOCENTE", email: "docente@sat-dev.test", name: "Docente Demo" },
  { key: "REPRESENTANTE", email: "representante@sat-dev.test", name: "Representante Demo" },
  { key: "REPRESENTANTE2", email: "representante2@sat-dev.test", name: "Representante Dos" },
];

const STUDENTS = [
  { id: "0d000000-0000-4000-8000-000000000071", fam: "fam1", sec: "secPrimaria", n: "Ana", a: "Prueba", sex: "female", born: "2019-03-14" },
  { id: "0d000000-0000-4000-8000-000000000072", fam: "fam1", sec: "secMedia", n: "Luis", a: "Prueba", sex: "male", born: "2013-07-02" },
  { id: "0d000000-0000-4000-8000-000000000073", fam: "fam2", sec: "secPrimaria", n: "María", a: "Ejemplo", sex: "female", born: "2019-11-20" },
  { id: "0d000000-0000-4000-8000-000000000074", fam: "fam2", sec: "secPrimaria", n: "José", a: "Ejemplo", sex: "male", born: "2018-09-05" },
  { id: "0d000000-0000-4000-8000-000000000075", fam: "fam2", sec: "secMedia", n: "Carla", a: "Ejemplo", sex: "female", born: "2012-01-30" },
];

// ── passwords (.env.dev) ──
const envPath = envFilePath(".env.dev");
let envText = readFileSync(envPath, "utf8").replace(/\s*$/, "\n");
const passwords = {};
for (const u of USERS) {
  const k = `DEV_SEED_PASSWORD_${u.key}`;
  passwords[u.key] = dev.env[k] ?? randomBytes(12).toString("base64url");
  if (!dev.env[k]) envText += `${k}=${passwords[u.key]}\n`;
}
writeFileSync(envPath, envText);

// ── auth users (Admin API of the dev project) ──
const authHeaders = { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" };
const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers: authHeaders });
if (!listRes.ok) fail(`No pude listar usuarios: ${listRes.status}`);
const existing = (await listRes.json()).users ?? [];
const uid = {};
for (const u of USERS) {
  const found = existing.find((x) => x.email === u.email);
  if (found) {
    uid[u.key] = found.id;
    continue;
  }
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      email: u.email,
      password: passwords[u.key],
      email_confirm: true,
      user_metadata: { full_name: u.name },
    }),
  });
  const body = await res.json();
  if (!res.ok) fail(`No pude crear ${u.email}: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  uid[u.key] = body.id;
  console.log(`  + usuario ${u.email}`);
}

// ── data ──
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const j = (o) => `${q(JSON.stringify(o))}::jsonb`;
const statements = [];

statements.push(`update public.schools set
  name = 'U. E. Colegio Demo SAT (dev)', phone = '0212-000-0000', address = 'Calle Ficticia 123, Caracas',
  dea_code = 'DEV0000000', email = 'colegio@sat-dev.test', statistical_code = 'DEV-0000', rif = 'J-00000000-0',
  url = null, logo_url = null, institution_type = 'private', send_family_welcome_email = false
  where id = ${q(SCHOOL)};`);

for (const u of USERS)
  statements.push(`update public.profiles set full_name = ${q(u.name)} where user_id = ${q(uid[u.key])};`);

const role = (key, r, school, owner = false) =>
  `insert into public.user_roles (user_id, role, school_id, is_owner)
   select ${q(uid[key])}, ${q(r)}, ${school ? q(school) : "null"}, ${owner}
   where not exists (select 1 from public.user_roles where user_id = ${q(uid[key])} and role = ${q(r)});`;
statements.push(role("ADMIN", "admin", null));
statements.push(role("COLEGIO", "school", SCHOOL, true));
statements.push(role("DOCENTE", "teacher", SCHOOL));
statements.push(role("REPRESENTANTE", "representative", SCHOOL));
statements.push(role("REPRESENTANTE2", "representative", SCHOOL));

statements.push(`insert into public.school_years (id, school_id, year_range, is_active)
  values (${q(ID.year)}, ${q(SCHOOL)}, '2026-2027', true) on conflict (id) do nothing;`);
statements.push(`insert into public.sections (id, school_id, grade_level, name) values
  (${q(ID.secPrimaria)}, ${q(SCHOOL)}, '1_grado', 'A'),
  (${q(ID.secMedia)}, ${q(SCHOOL)}, '1_ano', 'A') on conflict (id) do nothing;`);
statements.push(`insert into public.school_subjects (id, school_id, name, abbreviation, display_order) values
  (${q(ID.subjMat)}, ${q(SCHOOL)}, 'Matemática', 'MAT', 1),
  (${q(ID.subjCas)}, ${q(SCHOOL)}, 'Castellano', 'CAS', 2) on conflict (id) do nothing;`);

statements.push(`insert into public.teachers (id, school_id, user_id, document_id, email, phone, form_data) values (
  ${q(ID.teacher)}, ${q(SCHOOL)}, ${q(uid.DOCENTE)}, '00000001', 'docente@sat-dev.test', '0414-000-0001',
  ${j({
    tipo_documento: "V", documento: "00000001", primer_nombre: "Docente", primer_apellido: "Demo",
    segundo_apellido: "Prueba", sexo: "femenino", fecha_nacimiento: "1990-05-10", pais_nacimiento: "Venezuela",
    numero_contacto: "0414-000-0001", correo_electronico: "docente@sat-dev.test", cargo: "Docente de aula",
    area_administrativa: "Docencia", fecha_ingreso: "2024-09-15",
  })}) on conflict (id) do nothing;`);
statements.push(`insert into public.subject_teacher_assignments (id, school_id, subject_id, teacher_id, school_year_id, section_id) values
  (${q(ID.assignMat)}, ${q(SCHOOL)}, ${q(ID.subjMat)}, ${q(ID.teacher)}, ${q(ID.year)}, ${q(ID.secMedia)}),
  (${q(ID.assignCas)}, ${q(SCHOOL)}, ${q(ID.subjCas)}, ${q(ID.teacher)}, ${q(ID.year)}, ${q(ID.secMedia)})
  on conflict (id) do nothing;`);

const families = [
  { id: ID.fam1, rep: ID.rep1, user: "REPRESENTANTE", last: ["Prueba", "Demo"], n: "Representante", doc: "00000101", mail: "representante@sat-dev.test" },
  { id: ID.fam2, rep: ID.rep2, user: "REPRESENTANTE2", last: ["Ejemplo", "Dos"], n: "Representante", doc: "00000102", mail: "representante2@sat-dev.test" },
];
for (const f of families) {
  statements.push(`insert into public.families (id, user_id, father_last_name, mother_last_name, contact_phone, address)
    values (${q(f.id)}, ${q(uid[f.user])}, ${q(f.last[0])}, ${q(f.last[1])}, '0414-000-0100', 'Dirección ficticia')
    on conflict (id) do nothing;`);
  statements.push(`insert into public.family_schools (family_id, school_id) select ${q(f.id)}, ${q(SCHOOL)}
    where not exists (select 1 from public.family_schools where family_id = ${q(f.id)} and school_id = ${q(SCHOOL)});`);
  statements.push(`insert into public.representatives (id, family_id, document_id, phone, email, is_primary, form_data)
    values (${q(f.rep)}, ${q(f.id)}, ${q(f.doc)}, '0414-000-0100', ${q(f.mail)}, true, ${j({
      tipo_documento: "V", documento: f.doc, primer_nombre: f.n, primer_apellido: f.last[0],
      numero_contacto: "0414-000-0100", genero: "femenino", parentesco_estudiantes: "Madre",
    })}) on conflict (id) do nothing;`);
}

for (const s of STUDENTS) {
  const sec = ID[s.sec];
  statements.push(`insert into public.students (id, family_id, document_id, status, birth_date, sex, form_data)
    values (${q(s.id)}, ${q(ID[s.fam])}, null, 'active', ${q(s.born)}, ${q(s.sex)}, ${j({
      primer_nombre: s.n, primer_apellido: s.a, fecha_nacimiento: s.born,
      genero: s.sex === "female" ? "femenino" : "masculino", pais_nacimiento: "Venezuela",
      nivel_grado: s.sec === "secPrimaria" ? "1_grado" : "1_ano",
    })}) on conflict (id) do nothing;`);
  statements.push(`insert into public.student_schools (student_id, school_id) select ${q(s.id)}, ${q(SCHOOL)}
    where not exists (select 1 from public.student_schools where student_id = ${q(s.id)} and school_id = ${q(SCHOOL)});`);
  statements.push(`insert into public.enrollments (student_id, section_id, school_year_id, school_id, enrollment_type)
    select ${q(s.id)}, ${q(sec)}, ${q(ID.year)}, ${q(SCHOOL)}, 'regular'
    where not exists (select 1 from public.enrollments where student_id = ${q(s.id)} and school_year_id = ${q(ID.year)});`);
}

await sql(dev.token, dev.ref, `begin;\n${statements.join("\n")}\ncommit;`);
const [c] = await sql(
  dev.token,
  dev.ref,
  `select (select count(*) from public.students)::int students, (select count(*) from public.enrollments)::int enrollments,
          (select count(*) from public.user_roles)::int roles, (select count(*) from auth.users)::int users`,
);
console.log(`Semilla lista: ${c.users} usuarios, ${c.roles} roles, ${c.students} alumnos, ${c.enrollments} inscripciones.`);
console.log("Usuarios de prueba: " + USERS.map((u) => u.email).join(", ") + " (contraseñas en .env.dev).");
