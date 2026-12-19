// Copies ONE school from production (read-only) into dev: every row that belongs to it, following the
// foreign keys, plus its users (auth.users with the same password hashes, auth.identities, profiles).
// Whatever dev had for that school is deleted first, so it can be run again. See docs/ENTORNO-DEV.md.
//
//   node scripts/supabase-api/copy-school-to-dev.mjs --school=<uuid> [--with-admins] [--dry-run]
// --with-admins also copies the system administrators (role admin) with their passwords.
//
// Safety:
// - Production is only read, inside READ ONLY transactions. Only dev is written.
// - It aborts if any row found has another school's school_id, or if a user/family/student of the
//   school also belongs to another school: it never drags real schools' data along.
// - User references to accounts outside the school (created_by, recorded_by, ...) are set to null.
// - Only for schools the owner agreed to copy (e.g. the demo school): school data is personal data.
// Nothing is printed except table names and counts.
import { fail, parseArgs, resolveTarget, sql } from "./lib.mjs";

const { flags } = parseArgs();
const school = flags.school;
if (!/^[0-9a-f-]{36}$/.test(school ?? "")) fail("Uso: --school=<uuid del colegio>");
const dev = resolveTarget({ target: "dev" });
const prod = resolveTarget({ target: "prod" }, { writes: false });
if (!dev.ref) fail("No hay proyecto dev.");

// Reference data that is not school data (copy-reference-data.mjs) or global catalogs: never walked.
const STOP = new Set(["states", "municipalities", "parishes", "cities", "bcv_rates", "permission_keys", "_docker_migrations"]);
const strip = (t) => t.replace(/^public\./, "");
const arr = (v) => (Array.isArray(v) ? v : String(v).replace(/^\{|\}$/g, "").split(","));
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const inList = (vals) => [...vals].map(lit).join(",");

async function schemaOf(t) {
  const fks = (
    await sql(
      t.token,
      t.ref,
      `select c.conrelid::regclass::text child, a.attname ccol, c.confrelid::regclass::text parent, pa.attname pcol
         from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
         join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = c.confkey[1]
        where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1`,
      { readOnly: t.target === "prod" },
    )
  ).map((f) => ({ child: strip(f.child), ccol: f.ccol, parent: f.parent === "auth.users" ? "auth.users" : strip(f.parent), pcol: f.pcol }));
  const cols = await sql(
    t.token,
    t.ref,
    `select c.relname t, a.attname col, a.attnotnull notnull, a.attgenerated <> '' generated, n.nspname sch
       from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'auth') and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped`,
    { readOnly: t.target === "prod" },
  );
  const pks = await sql(
    t.token,
    t.ref,
    `select c.relname t, array_agg(a.attname order by a.attnum) pk
       from pg_index i join pg_class c on c.oid = i.indrelid join pg_attribute a on a.attrelid = c.oid and a.attnum = any(i.indkey)
      where i.indisprimary and c.relnamespace = 'public'::regnamespace group by 1`,
    { readOnly: t.target === "prod" },
  );
  const table = {};
  for (const c of cols.filter((c) => c.sch === "public")) (table[c.t] ??= { cols: [] }).cols.push(c);
  for (const p of pks) if (table[p.t]) table[p.t].pk = arr(p.pk);
  const authCols = (tn) => cols.filter((c) => c.sch === "auth" && c.t === tn && !c.generated).map((c) => c.col);
  return { fks, table, authCols };
}

// Walks the school's rows: tables with school_id, then children and parents through the foreign keys.
async function closure(t, s) {
  const rows = {}; // table -> Map(pkKey -> row)
  const key = (tn, r) => (s.table[tn].pk ?? Object.keys(r)).map((c) => r[c]).join("|");
  const add = (tn, list) => {
    let added = 0;
    const m = (rows[tn] ??= new Map());
    for (const r of list) {
      const k = key(tn, r);
      if (!m.has(k)) {
        m.set(k, r);
        added++;
      }
    }
    return added;
  };
  const q = (query) => sql(t.token, t.ref, query, { readOnly: t.target === "prod" });
  // Runs many "rows of table T where column C in (values)" requests in few round trips.
  const fetchMany = async (requests) => {
    let changed = false;
    const batches = [[]];
    let size = 0;
    for (const r of requests) {
      if (size > 3000) {
        batches.push([]);
        size = 0;
      }
      batches.at(-1).push(r);
      size += r.vals ? r.vals.length : 1;
    }
    for (const b of batches) {
      if (!b.length) continue;
      const parts = b.map(
        (r) =>
          `select ${lit(r.tn)} as t, to_jsonb(x) as r from public.${r.tn} x where ${r.where ?? `x.${r.col}::text in (${inList(r.vals)})`}`,
      );
      for (const row of await q(parts.join("\nunion all\n"))) if (add(row.t, [row.r])) changed = true;
    }
    return changed;
  };
  await fetchMany(
    Object.entries(s.table)
      .filter(([tn, info]) => !STOP.has(tn) && (tn === "schools" || info.cols.some((c) => c.col === "school_id")))
      .map(([tn]) => ({ tn, where: tn === "schools" ? `x.id = ${lit(school)}` : `x.school_id = ${lit(school)}` })),
  );
  const seen = new Set(); // "dir|fk|value" already fetched
  for (let changed = true; changed; ) {
    const requests = [];
    for (const f of s.fks) {
      if (f.parent === "auth.users" || STOP.has(f.child) || STOP.has(f.parent)) continue;
      // children of included parents, and parents of included children
      for (const [dir, from, fromCol, to, toCol] of [
        ["c", f.parent, f.pcol, f.child, f.ccol],
        ["p", f.child, f.ccol, f.parent, f.pcol],
      ]) {
        const vals = [...(rows[from]?.values() ?? [])]
          .map((r) => r[fromCol])
          .filter((v) => v != null && !seen.has(`${dir}|${to}.${toCol}|${v}`));
        const uniq = [...new Set(vals)];
        uniq.forEach((v) => seen.add(`${dir}|${to}.${toCol}|${v}`));
        if (uniq.length) requests.push({ tn: to, col: toCol, vals: uniq });
      }
    }
    changed = requests.length ? await fetchMany(requests) : false;
  }
  // Guard: nothing of another school.
  for (const [tn, m] of Object.entries(rows))
    for (const r of m.values())
      if ("school_id" in r && r.school_id !== null && r.school_id !== school)
        fail(`${t.target}: ${tn} trae filas de otro colegio. No copio nada.`);
  // Users of the school.
  const users = new Set();
  for (const [tn, col] of [["user_roles", "user_id"], ["families", "user_id"], ["teachers", "user_id"], ["school_user_profiles", "user_id"]])
    for (const r of rows[tn]?.values() ?? []) if (r[col]) users.add(r[col]);
  if (users.size) {
    const elsewhere = await q(
      `select count(*)::int n from public.user_roles where user_id::text in (${inList(users)}) and school_id is distinct from ${lit(school)}`,
    );
    if (elsewhere[0].n) fail(`${t.target}: hay usuarios del colegio con roles en otros colegios o globales. No copio nada.`);
    await fetchMany([{ tn: "profiles", col: "user_id", vals: [...users] }]);
  }
  return { rows, users };
}

console.log("Leyendo el colegio en producción (solo lectura)...");
const ps = await schemaOf(prod);
const src = await closure(prod, ps);
// --with-admins: also the system administrators (role admin), so they can sign in to dev with their
// production password. Refused if an admin also has a role in another school.
const extra = {}; // rows outside the school walk (admins), left out of the final count check
if (flags["with-admins"]) {
  const ro = (query) => sql(prod.token, prod.ref, query, { readOnly: true });
  const adminRoles = await ro(`select * from public.user_roles where user_id in (select user_id from public.user_roles where role = 'admin')`);
  if (adminRoles.some((r) => r.school_id !== null && r.school_id !== school))
    fail("Un administrador tiene rol en otro colegio. No copio administradores.");
  const ids = new Set(adminRoles.map((r) => r.user_id));
  for (const r of adminRoles) src.rows.user_roles.set(String(r.id), r);
  extra.user_roles = adminRoles.length;
  for (const p of await ro(`select * from public.profiles where user_id::text in (${inList(ids)})`))
    (src.rows.profiles ??= new Map()).set(String(p.id), p), (extra.profiles = (extra.profiles ?? 0) + 1);
  ids.forEach((id) => src.users.add(id));
  console.log(`  + ${ids.size} administradores del sistema`);
}
const summary = Object.entries(src.rows).filter(([, m]) => m.size).map(([tn, m]) => `${tn}=${m.size}`);
console.log(`  ${summary.length} tablas, ${src.users.size} usuarios: ${summary.join(", ")}`);

const authUsers = src.users.size
  ? await sql(prod.token, prod.ref, `select * from auth.users where id::text in (${inList(src.users)})`, { readOnly: true })
  : [];
const authIds = src.users.size
  ? await sql(prod.token, prod.ref, `select * from auth.identities where user_id::text in (${inList(src.users)})`, { readOnly: true })
  : [];

console.log("Buscando lo que dev ya tiene de ese colegio...");
const ds = await schemaOf(dev);
const old = await closure(dev, ds);
const oldSummary = Object.entries(old.rows).filter(([, m]) => m.size).map(([tn, m]) => `${tn}=${m.size}`);
console.log(`  dev: ${oldSummary.join(", ") || "nada"}; ${old.users.size} usuarios`);
if (flags["dry-run"]) process.exit(0);

// User columns pointing outside the school's users → null (they would be accounts we do not copy).
const allUsers = src.users;
for (const f of ps.fks.filter((f) => f.parent === "auth.users"))
  for (const r of src.rows[f.child]?.values() ?? [])
    if (r[f.ccol] && !allUsers.has(r[f.ccol])) {
      const col = ps.table[f.child].cols.find((c) => c.col === f.ccol);
      if (col.notnull) fail(`${f.child}.${f.ccol} apunta a un usuario fuera del colegio y no admite null.`);
      r[f.ccol] = null;
    }

const REPLICA = "set session_replication_role = replica;";
// 1. delete dev's old rows of the school, and its users
const del = [REPLICA];
for (const [tn, m] of Object.entries(old.rows)) {
  if (!m.size) continue;
  const pk = ds.table[tn].pk;
  if (!pk || pk.length !== 1) {
    del.push(`delete from public.${tn} where school_id = ${lit(school)};`);
    continue;
  }
  del.push(`delete from public.${tn} where ${pk[0]}::text in (${inList([...m.values()].map((r) => r[pk[0]]))});`);
}
const deadUsers = new Set([...old.users, ...src.users]);
if (deadUsers.size) {
  del.push(`delete from public.profiles where user_id::text in (${inList(deadUsers)});`);
  del.push(`delete from auth.identities where user_id::text in (${inList(deadUsers)});`);
  del.push(`delete from auth.users where id::text in (${inList(deadUsers)});`);
}
await sql(dev.token, dev.ref, `begin;\n${del.join("\n")}\ncommit;`);
console.log("  dev limpio para ese colegio.");

// 2. insert, in chunks; triggers off (replica) so nothing is derived twice
async function insert(schemaTable, colNames, list) {
  for (let i = 0; i < list.length; i += 300) {
    const chunk = list.slice(i, i + 300).map((r) => Object.fromEntries(colNames.map((c) => [c, r[c]])));
    const cl = colNames.map((c) => `"${c}"`).join(",");
    await sql(
      dev.token,
      dev.ref,
      `begin; ${REPLICA}
       insert into ${schemaTable} (${cl}) select ${cl} from json_populate_recordset(null::${schemaTable}, ${lit(JSON.stringify(chunk))}::json)
       on conflict do nothing; commit;`,
    );
  }
}
await insert("auth.users", ds.authCols("users"), authUsers);
await insert("auth.identities", ds.authCols("identities"), authIds);
for (const [tn, m] of Object.entries(src.rows)) {
  if (!m.size) continue;
  if (!ds.table[tn]) fail(`dev no tiene la tabla ${tn}: aplica antes las migraciones.`);
  const colNames = ds.table[tn].cols.filter((c) => !c.generated).map((c) => c.col);
  await insert(`public.${tn}`, colNames, [...m.values()]);
}

// 3. sequences of serial columns, past the copied ids
await sql(
  dev.token,
  dev.ref,
  `do $$ declare r record; begin
     for r in select c.relname t, a.attname col, pg_get_serial_sequence(format('public.%I', c.relname), a.attname) seq
                from pg_attribute a join pg_class c on c.oid = a.attrelid
               where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
                 and pg_get_serial_sequence(format('public.%I', c.relname), a.attname) is not null loop
       execute format('select setval(%L, greatest((select coalesce(max(%I), 0) from public.%I), 1))', r.seq, r.col, r.t);
     end loop; end $$;`,
);

const after = await closure(dev, ds);
const bad = Object.entries(src.rows).filter(([tn, m]) => m.size - (extra[tn] ?? 0) !== (after.rows[tn]?.size ?? 0));
for (const [tn, m] of bad) console.log(`  ! ${tn}: prod ${m.size}, dev ${after.rows[tn]?.size ?? 0}`);
console.log(`Copiado: ${summary.length} tablas, ${authUsers.length} usuarios (mismas contraseñas), ${authIds.length} identidades.`);
if (bad.length) process.exit(1);
