# Rendimiento y pruebas de esfuerzo

Seguimiento de las pruebas de esfuerzo y de los arreglos de rendimiento de la base de datos y del
servidor. Se trabaja **poco a poco**: cada hallazgo tiene un ID (`H1`, `H2`…), un estado y lo que se
midió. Al cerrar uno, anota el resultado en la **Bitácora** y documenta el cambio en el `docs/desc/`
del tema.

> 🧭 Al implementar, sigue las [Convenciones de desarrollo](desc/CONVENTIONS.md).
> Pendientes generales (no de rendimiento) en [PENDIENTES.md](PENDIENTES.md).

**Inicio:** 2026-12-02 · **Estado general:** línea base de producción tomada (ver §7); próximo paso,
arreglar H2 (RLS de `teachers`) y H8 (índices).

---

## 1. Cómo está armado el "servidor"

SAT Escolar **no tiene backend propio**: el servidor es Supabase.

| Pieza | Qué hace | Por qué importa para la carga |
|---|---|---|
| **PostgREST + RLS** | El navegador consulta las tablas directo (`supabase.from(...)` en más de 200 archivos). | Cada consulta evalúa las políticas RLS (617 `CREATE POLICY` en las migraciones) y sus helpers. |
| **Helpers de RLS** | `is_school_staff`, `is_school_teacher`, `is_school_family`, `school_has_module`, `representative_can_view_grades`, `student_has_overdue_balance`… (`STABLE SECURITY DEFINER`). | Si la política no los envuelve en un subselect, se ejecutan **una vez por fila**. |
| **RPC de Postgres** | Morosidad, búsqueda de familias, estadística de matrícula, nómina, copia de planes, `get_my_context`. | Algunas son `VOLATILE` y escriben (ver H1). |
| **Edge Functions (Deno)** | ~30 funciones en `supabase/functions/` (altas, importación, correos, asistencia QR, tasa BCV, cobro de clientes). | Casi todas con `verify_jwt = false`: validan al usuario dentro (`auth.getUser`, `getCallerRole`). |
| **pg_cron** | `delinquency-rebuild` 07:00 UTC, `delinquency-reminders` 12:00 UTC, `client-billing-reminders` 13:00 UTC, `payroll-monthly-report` día 1 06:00 UTC. | Trabajo de fondo que compite con el uso diurno. |
| **Navegador** | Genera PDF/Word/Excel; varios reportes descargan el año completo y filtran/ordenan en cliente. | Mucha transferencia de filas por pantalla. |
| **Frontend** | Cloudflare Pages (build con Bun). | Sin servidor intermedio ni caché propia. |

Contexto del usuario: una sola llamada `get_my_context()` con caché en `localStorage`
(ver [00-autenticacion-y-roles](desc/00-autenticacion-y-roles.md)).

## 2. Lo que ya se optimizó (no repetir)

| Cambio | Resultado | Dónde |
|---|---|---|
| `get_my_context` reemplaza 5–7 consultas encadenadas | ~3,9 s → ~0,9 s hasta pedir datos | [00](desc/00-autenticacion-y-roles.md) |
| RLS de pagos con `(select auth.uid())` / `(select public.is_admin())` + PK e índices faltantes | 1.096 ms → 6,1 ms; 190.000 → 4.471 buffers | `20260909120000_optimize_payments_rls_and_indexes.sql`, [12](desc/12-pagos.md) |
| Reporte de Pagos con consultas planas en paralelo (sin embebidos anidados) | Timeout `57014` → < 6 ms por consulta | [12](desc/12-pagos.md) |
| Familias filtradas y paginadas en BD (`search_school_families`) + índices | Solo viaja la página visible | `20261202140000_search_school_families.sql`, [03](desc/03-familias-y-representantes.md) |
| Resumen de asistencia del docente en BD (`get_teacher_attendance_summary`) + índice parcial | Ya no descarga todos los registros | `20261127120000_attendance_school_year_summary.sql`, [10](desc/10-asistencias.md) |
| Estadística de matrícula agregada en BD (dos RPC, una vez por año) | Filtros instantáneos en cliente | `20261125120000_student_demographics.sql`, [16](desc/16-centro-de-consultas.md) |
| Historiales de Mis Áreas y Aula Virtual con `head` + `count` | No descarga filas de contenido | [06](desc/06-areas-materias.md), [11](desc/11-aula-virtual.md) |

**Método de medición ya probado:** `EXPLAIN (ANALYZE, BUFFERS)` ejecutado **como el rol
`authenticated`** con el JWT de un usuario real del colegio (así se evalúa el RLS de verdad).

## 3. Hallazgos por medir y arreglar

Estados: ⏳ por medir · 🔍 medido, confirmado · 🛠 en arreglo · ✅ resuelto · ❌ descartado

> 🔐 **Antes de cualquier arreglo, leer §8 (revisión de seguridad).** La revisión del 2026-12-02
> encontró agujeros de seguridad **previos** más urgentes que el rendimiento (S1–S4, registrados
> en [PENDIENTES.md](PENDIENTES.md) §0). Se corrigen primero.

| ID | Hallazgo | Riesgo | Estado |
|---|---|---|---|
| H2 | RLS anidado: las políticas consultan `teachers`, cuyo propio RLS evalúa helpers en cada fila | **Muy alto** | ✅ aplicado 2026-12-13 |
| H8 | Faltan índices en tablas eje (`subject_teacher_assignments`, `teachers`, `families`, `enrollments`) | Alto | ✅ 23 índices, `20261227120100_missing_indexes.sql` |
| H3 | Lecturas sin paginar: se cortan en 1.000 filas (pagos, asistencia, admins) y listas de ids de más de ~660 | Alto (error de datos) | ✅ las 7 que se cortaban (2026-12-19) y las cercanas al límite (2026-12-27) |
| H4 | React Query sin `staleTime` por defecto: cada montaje vuelve a pedir | Medio | ✅ 30 s, con claves separadas y test |
| H5 | Consultas dentro de bucles (N+1) | Medio | ✅ pagos, grupos de campos, firmas y áreas del docente (2026-12-27) |
| H6 | Pantallas grandes con muchas consultas por carga | Medio | ⏳ |
| H1 | La consulta de morosidad escribe en **todos** los colegios | Bajo hoy (poco uso) | 🔍 |
| H7 | Edge Functions: costo de validación por llamada e importación masiva | Bajo/medio | ⏳ |

Orden de trabajo según la línea base del 2026-12-02: **H2 → H8 → H3 → H4**; el resto después.

### H1 — La morosidad reconstruye saldos de todos los colegios en cada lectura
- `_moroso_balance_lines(_school_id, _school_year_id)` (última definición en
  `20260514210000_fix_delinquency_type_mismatch.sql`, línea ~73) hace
  `PERFORM public.rebuild_student_concept_balances_for_active_year()`.
- Esa función (última definición en `20260714120000_apply_plan_concept_discount_to_balances.sql`)
  es un `INSERT … SELECT … WHERE NOT EXISTS` sobre `student_payment_plans × payment_plan_concepts`
  de **todos los colegios** con año activo, **sin filtro por `school_id`**.
- Se dispara desde `get_delinquent_students` (`/pagos/morosos`), `get_delinquent_families`
  (`DelinquentFamiliesView`), los recordatorios de morosidad y el cron de las 07:00.
- Todas son `VOLATILE`: una pantalla de lectura hace escritura global. Con varios usuarios a la vez
  → contención de locks, WAL y tiempos variables.
- **Qué medir:** duración y buffers de `get_delinquent_students` con y sin el `PERFORM`; cuántas
  filas inserta normalmente (debería ser 0 casi siempre); concurrencia de N llamadas simultáneas.
- **Idea de arreglo:** acotar el rebuild al colegio/año pedido, o dejarlo solo en el cron y en los
  triggers de alta de plan (`create_missing_student_concept_balances_for_assignment`), que ya
  siembran los saldos.
- **Medido 2026-12-02:** `rebuild_student_concept_balances_for_active_year()` se ejecutó 188 veces
  (cron), **207 ms** de media. Las RPC de morosidad desde la app se llaman poco (entre 4 y 70 veces
  desde mayo, ~90–105 ms). Con el volumen actual **no es un cuello de botella**; sigue siendo un
  problema de diseño (escritura global en una lectura) que conviene corregir antes de crecer.

### H2 — RLS por fila fuera del módulo de pagos
- En las migraciones hay ~419 líneas con `auth.uid()` sin envolver en `(select …)`. Solo las
  tablas de pagos se optimizaron (2026-09-09).
- Candidatas: `final_grades`, `student_grades`, `evaluation_plan_items`, `subject_teacher_assignments`,
  `enrollments`, `students`, `representatives`, `families`, `attendance_records`, `classroom_*`,
  `payroll_*`, `form_fields`.
- Las 147 políticas "School users …" de `20261006130000_restrict_school_policies_to_staff.sql`
  llaman `is_school_staff(school_id)`: comprobar si el planificador lo evalúa por fila.
- ⚠️ El pendiente #1 de [PENDIENTES.md](PENDIENTES.md) (permisos de sub-usuarios en RLS) va a
  agregar `has_school_permission(...)` a estas mismas políticas: conviene optimizarlas antes o a la vez.
- **Qué medir:** el estado **real** en producción (no el de las migraciones):
  `select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public'`
  y buscar `auth.uid()` / `is_admin()` / helpers sin `SELECT`. Luego `EXPLAIN (ANALYZE, BUFFERS)`
  como `authenticated` en las pantallas más usadas (Notas, Inscripciones, Familias, Asistencias).
- **Idea de arreglo:** el mismo patrón de `20260909120000`: envolver en subselect escalar, sin cambiar
  quién ve qué.

**Medido 2026-12-02 — causa raíz confirmada: RLS dentro de RLS sobre `teachers`.**
- Muchas políticas preguntan "¿es docente este usuario?" con
  `EXISTS (SELECT 1 FROM teachers t WHERE t.user_id = auth.uid() …)` (en `schools`,
  `subject_teacher_assignments`, `student_grades` y otras), y `is_school_teacher()` hace lo mismo.
- Esa subconsulta corre **con el RLS de `teachers`**, cuya política de lectura es
  `is_school_teacher(school_id) OR is_school_staff(school_id) OR teaches_my_children(id) OR is_admin()`.
  Postgres aplica las políticas **antes** que el filtro `user_id = auth.uid()`, así que evalúa esos
  helpers en **las 39 filas** de `teachers`.
- `teaches_my_children(id)` recorre `subject_teacher_assignments` y llama a
  `representative_child_in_assignment()`, que recorre `enrollments`. De ahí los números de
  `pg_stat_user_tables`: `enrollments` (558 filas) con **2,7 millones** de recorridos completos y
  947 millones de filas leídas; `teachers` con 1,4 millones; `subject_teacher_assignments` con 503.000.
- Planes medidos (`EXPLAIN ANALYZE` como `authenticated`):

  | Consulta | Usuario | Tiempo | Bloques | De eso, en `teachers` |
  |---|---|---|---|---|
  | `schools` por `id` (1 fila) | dueño MLK | 25 ms | 6.631 | 6.625 (99,9 %) |
  | `subject_teacher_assignments` del año (79 filas) | dueño MLK | 39 ms | 7.104 | 6.775 (95 %) |
  | `count(*)` de `student_grades` de una asignación (91 filas) | docente | 180 ms | 44.659 | 2 × ~14.000 + 30.000 en asignaciones |

  Toda la base mide 43 MB (~5.500 bloques): una sola consulta de una fila lee más que la base entera.
- **Arreglo propuesto** (revisado en seguridad, ver §8.2):
  1. Helper sin parámetros `private.current_teacher_ids()` → `SETOF uuid` con los `teachers.id`
     cuyo `user_id = auth.uid()`. `SECURITY DEFINER STABLE`, `SET search_path = ''`, en un esquema
     **no expuesto** por la API (`private`), `EXECUTE` solo para `authenticated`.
  2. En las 19 políticas que hoy hacen `EXISTS (SELECT … FROM teachers t …)` (lista en §8.2):
     - `teacher_id IN (SELECT private.current_teacher_ids())` donde comparan `t.id`;
     - `public.is_school_teacher(school_id)` donde comparan `t.school_id` (ya es `SECURITY DEFINER`);
     - `assignment_id IN (SELECT sta.id FROM … WHERE sta.teacher_id IN (SELECT private.current_teacher_ids()))`
       vía un helper definer para las que unen `subject_teacher_assignments`.
     Mismo nombre, comando, roles, `PERMISSIVE` y `WITH CHECK` que la política original.
  3. Política "Families can view their children teachers" de `teachers`: anteponer una guarda
     evaluada una sola vez, `(SELECT private.is_family_user()) AND teaches_my_children(id)`, para que
     el personal y los docentes no paguen `teaches_my_children` por cada fila.
  4. Envolver `auth.uid()` / `is_admin()` en `(select …)` en las políticas que se reescriban.
  5. Medir de nuevo las tres consultas de la tabla: meta < 2 ms y < 50 bloques.
  6. Repetir la matriz de acceso (§8.3): debe salir **idéntica**.

**Arreglo aplicado en producción el 2026-12-13** (migración `20261213120000_h2_policies_private_helpers.sql`):
- 18 funciones en el esquema `private` (no expuesto por la API), todas sin parámetro de usuario: cada
  una devuelve los ids del propio usuario (`my_staff_school_ids`, `my_teacher_assignment_ids`,
  `my_children_ids`…). Fuente: `scripts/rls/h2-private-helpers.sql`.
- **359 de 538 políticas** reescritas por `scripts/rls/h2-policy-rewrite.mjs` a partir de las
  políticas vivas: `EXISTS (… teachers / families / students …)` y las llamadas por fila
  (`is_school_staff(x)`, `teacher_owns_assignment(auth.uid(), x)`…) pasan a
  `x IN (SELECT private.<conjunto>())`; `auth.uid()` e `is_admin()` envueltos en `(SELECT …)`.
  Las `RESTRICTIVE` `module_gate_*` no se tocan. Va junto con el rediseño de S4.
- **Equivalencia comprobada** (`scripts/sql/20261213120000-equivalence.sql`): cada expresión vieja
  y nueva, fila por fila, como 125 usuarios reales (todo el personal y los admin, 25 docentes,
  representantes con GCRP, aula virtual o varios colegios y 20 más, anónimo): **60.375
  comprobaciones, 0 diferencias**.
- **Ensayo** (`scripts/sql/20261213120000-dry-run.*`, revertido): 19 escrituras de prueba permitidas
  y prohibidas (docente en notas propias y ajenas, representante, personal, dueños, nómina, aula
  virtual) dan el mismo resultado antes y después. Tiempos (mejor de dos, `EXPLAIN ANALYZE` como
  cada usuario, colegio Demo):

  | Consulta | Antes | Después | Bloques antes → después |
  |---|---|---|---|
  | personal · `schools` (1 fila) | 51 ms | 0,4 ms | 20.000 → 19 |
  | personal · `school_years` | 52 ms | 0,4 ms | 20.004 → 19 |
  | personal · `final_grades` momento 0 | 208 ms | 1,7 ms | 46.853 → 1.457 |
  | personal · `families` | 90 ms | 0,7 ms | 10.075 → 30 |
  | personal · saldos del año | 17 ms | 1,1 ms | 4.298 → 140 |
  | docente · asignaciones + materias | 427 ms | 9,5 ms | 64.313 → 312 |
  | docente · notas de una asignación | 246 ms | 1,0 ms | 42.911 → 126 |
  | docente · `schools` | 50 ms | 0,3 ms | 19.708 → 15 |
  | representante · `students` | 405 ms | 2,7 ms | 38.797 → 151 |
  | representante · `schools` | 194 ms | 2,1 ms | 33.730 → 58 |
  | representante · `teachers` | 81 ms | 2,7 ms | 25.560 → 90 |

  Meta de §H2 (< 2 ms y < 50 bloques en consultas de una fila): cumplida.
- **Aplicación (2026-12-13):** 3 s. Verificación (`scripts/sql/20261213120000-verify.sql`): 18
  funciones en `private`, ninguna ejecutable por `anon`; 0 definer ejecutables por `anon`; las 14
  funciones con `_user_id` solo para `service_role`; 538 políticas, 0 con la forma lenta; versiones
  `20261213120000` y `20261209130000` registradas; sin U+FFFD. Las 19 escrituras de prueba y los
  tiempos, medidos de nuevo sobre las políticas ya aplicadas, coinciden con el ensayo.
- **Matriz de acceso** (§8.3, `backups/rls-matrix/2026-12-13-{before,after}-h2.json`): los 7 perfiles
  con sesión, **0 diferencias** en 119 tablas. `anon`: 95 diferencias, todas de error a error (solo
  cambia el nombre de la función en "permission denied"). La matriz completa de un perfil bajó de
  41–59 s a 2–5 s.
- Falta: repetir la prueba de carga de §9.2.1 con los mismos parámetros (necesita OK) y revisar
  pantallas con sesión en el navegador.

### H3 — Dashboard de pagos sin paginar
- `src/pages/school/PaymentDashboard.tsx` (líneas ~57–123) trae **sin `range()`**:
  - todos los `payments` completados del año con `payment_method_entries` y `payment_items` embebidos;
  - todos los `student_concept_balances` del año con `students(family_id)` embebido;
  - todas las `concept_exonerations` y `family_credits` del colegio.
- PostgREST corta en **1.000 filas** (`PGRST_DB_MAX_ROWS` / límite de Supabase). Un colegio con
  ~700 alumnos y ~13 cuotas tiene ~9.000 saldos: los KPIs (*Deuda total*, *Total recaudado*,
  *Morosos*) **podrían estar incompletos** sin ningún error visible.
- **Qué medir:** conteo real por colegio y año activo de `student_concept_balances` y `payments`;
  comparar el KPI de pantalla con un `SUM` directo en SQL.
- **Idea de arreglo:** RPC agregada (`get_payment_dashboard_kpis(school_id, school_year_id)`) que
  devuelva los totales calculados en BD; el cliente solo pide los 15 "Últimos Pagos".
- Revisar el mismo patrón en Estado de cuenta, Ingresos y `PaymentRegistration`
  (`refetchInterval: 60_000` en la línea ~183).
- **Medido 2026-12-02** (saldos y pagos por colegio y año):

  | Colegio | Año | Activo | `student_concept_balances` | pagos completados |
  |---|---|---|---|---|
  | Martin Luther King | 2025-2026 | no | **1.367** | 636 |
  | Colegio Demo | 2025-2026 | sí | **1.063** | 449 |
  | Resto | — | — | 0 | 0 |

  - El dashboard del **colegio demo ya pasa de 1.000 saldos** en su año activo: si el límite de filas
    del proyecto es el predeterminado (1.000, en Settings → API → *Max rows*; **confirmado el 2026-12-13: `max_rows` = 1000**), sus
    KPIs *Deuda total*, *Total recaudado* y *Morosos* salen incompletos sin aviso.
  - MLK 2025-2026 (1.367) también pasa del límite en las pantallas donde se elige ese año.
  - MLK 2026-2027 tiene 95 inscritos y todavía 0 saldos: con ~14 cuotas por alumno pasará de 1.000
    en cuanto se asignen los planes.
- **Inventario del corte (2026-12-18).** Se revisaron las 456 lecturas sin `range`, `limit`,
  `single`/`maybeSingle` ni `fetchAllRows` de `src/` y `supabase/functions/` (script
  `scripts/scan-unbounded-reads.mjs`). Se cruzaron con lo que cada filtro abarca en producción (el
  colegio más grande en cada caso). Quedan fuera las que filtran por un estudiante, una familia, una
  asignación o una sección, y las tablas chicas.

  **Ya se cortan hoy (traen más de 1.000 filas y pierden datos sin aviso):**

  | Pantalla | Consulta | Filas que debería traer |
  |---|---|---|
  | Dashboard de pagos (`PaymentDashboard.tsx:125`) | saldos del colegio y año | 1.367 (MLK 2025-2026), 1.063 (Demo) |
  | Registrar pago (`PaymentRegistration.tsx:142`) | saldos del colegio y año | ídem |
  | Pago por familia (`FamilyPaymentRegistrationTab.tsx:151`) | saldos del colegio y año | ídem |
  | Asistencia, dashboard (`useSchoolAttendance.ts:80, 113, 148, 226, 278`) | registros del rango elegido | 2.113 en un mes, 2.782 en total |
  | Asistencia, listado (`AttendanceList.tsx:230`) | registros desde 30 días / 6 / 12 meses | hasta 2.782 |
  | Admin › Administradores (`AdminUsersList.tsx:80`) | **todos** los perfiles para buscar el nombre de 2 admins | 1.246 (el nombre del admin puede salir vacío) |
  | Edge Function `s3-migrate-existing` (líneas 182 y 195) | todos los estudiantes y representantes | 1.310 y 1.140 (herramienta de una sola vez) |

  **Cerca del límite (más de 500 hoy en el colegio más grande; se cortan al crecer):**

  | Pantalla | Consulta | Filas hoy |
  |---|---|---|
  | Reporte de pagos (`usePaymentsReportData.ts:94, 79, 108`) | líneas, pagos y métodos del año | 957, 649, 648 |
  | Ingresos (`IncomesReport.tsx:81`), Dashboard de pagos (`PaymentDashboard.tsx:69`), Estado de cuenta (`FamilyLedgerView.tsx:155`) | pagos del año | 649 |
  | Notas finales de preescolar (`FinalGradesTab.tsx:212`) | notas de todas las materias de la sección. Revisado 2026-12-27: la pantalla lee **una** materia (máximo 91), sin riesgo | 864 |
  | Estudiantes del colegio (`student_schools` en `SchoolDashboard`, `EnrollmentsList`, `PaymentRegistration`, `FamilyLedgerView`, `FamilyPaymentRegistrationTab`, `usePaymentsReportData`, `DocumentBuilder`, `useDashboardPendingItems`) | vínculos del colegio | 574 |
  | Familias del colegio (`family_schools` en `SchoolDashboard`, `useFamilyEmailRecipients`) | vínculos del colegio | 533 |
  | Usuarios del colegio (`SchoolUsersList.tsx:75`, `SchoolDashboard.tsx:133`) | roles del colegio | 550 |

  - Las inscripciones del año (`enrollments`, 17 lecturas) llegan a 406 por colegio: hoy no corren
    riesgo, pero van a crecer con cada año escolar.

  **Otro límite, la lista de ids:** una consulta `.in("id", lista)` falla con *400 Bad Request* cuando
  la lista pasa de unos **660 ids** (unos 25.000 caracteres en la dirección; medido el 2026-12-18).
  Varias pantallas piden los estudiantes o las familias del colegio con la lista completa de ids
  (`EnrollmentsList.tsx:355, 363, 429`, `PaymentRegistration.tsx:111`, `SchoolDashboard.tsx:124`,
  `GradeSheets.tsx:103`…): con 574 estudiantes en el colegio más grande, ese colegio está a ~90
  estudiantes de que esas pantallas fallen. El arreglo es el mismo que en Usuarios: `fetchAllRowsIn`
  (grupos de 200 ids, con páginas) o una consulta con `!inner` que no necesite la lista.

  **Cómo arreglarlo:** para listas, `fetchAllRows` / `fetchAllRowsIn` (`src/lib/fetch-all-rows.ts`).
  Para totales (dashboards de pagos y asistencia), que la base devuelva la suma o el conteo ya
  calculado (RPC `SECURITY INVOKER`, que respeta el RLS) en vez de bajar miles de filas.

  **Plan de arreglo de las 7 que ya se cortan (2026-12-19).** Reglas:
  1. Revisar quién más usa la consulta antes de cambiarla.
  2. Traer solo las columnas que la pantalla usa.
  3. Listas con paginación real: cada página se pide al servidor al cambiar de página.
  4. Menos de 0,5 s: la base hace la cuenta o la página y responde en un solo pedido.

  | # | Pantalla | Quién más lo usa | Arreglo | Paginación |
  |---|---|---|---|---|
  | 1 | Dashboard de pagos: deuda, recaudado, morosos | Solo el dashboard. La clave `all-balances-dashboard` la invalida `useConceptExonerations` | `get_payment_dashboard_totals(colegio, año, tasa USD, tasa EUR)` devuelve los 6 totales; el cálculo por cuota es el mismo de `balanceAmounts` (`displayCurrency.ts`) | No aplica (son totales) |
  | 2 | Registrar pago: pendiente por estudiante | Comparte la clave `all-student-balances` con Pago por familia; 12 pantallas la invalidan al guardar | `get_student_pending_totals(colegio, año, tasas)`: una fila por estudiante con lo pendiente en Bs y en USD. Se mantiene el prefijo de la clave | La lista ya pagina de a 20 en el navegador sobre ≤ 574 estudiantes. La paginación en el servidor con búsqueda queda como paso 2 |
  | 3 | Pago por familia: pendiente por estudiante | Igual que 2 | La misma función | Igual que 2 |
  | 4 | Dashboard de asistencia (5 consultas) | Solo `AttendanceDashboard` | `get_school_attendance_stats(colegio, desde, hasta)`: resumen, tendencia, por sección, por materia y los 10 con más faltas, con nombres incluidos, en un pedido | No aplica |
  | 5 | Listado de asistencia | Solo `AttendanceList`; exportar a Excel o PDF usa la lista filtrada completa | `get_attendance_records_page(colegio, tipo, desde, búsqueda, límite, desplazamiento)`: la página con nombre, cédula, correo, teléfono, materia y ficha, más el total. La búsqueda se hace en la base sin acentos. Exportar pide todo de una vez | **Nueva**, de 50 en 50 desde el servidor |
  | 6 | Admin › Administradores | Solo esa pantalla | Pedir los perfiles de los admins (`.in("user_id", ids)`) y no los 1.246 | No aplica (2 cuentas) |
  | 7 | `s3-migrate-existing` | Herramienta del admin para pasar fotos a S3 | Leer por páginas de 1.000 | No aplica |

  - Índices nuevos: `student_concept_balances (school_id, school_year_id)` y `attendance_records
    (school_id, entity_type, attendance_date)`.
  - Las 4 funciones son `SECURITY INVOKER`: corren con el RLS de quien llama, así que un
    representante o un docente solo suman lo que ya podía ver. Sin `anon` y nombradas `get_*`, que la
    caché trata como lecturas.
  - Paso 2, aparte: paginación en el servidor para Registrar pago y Pago por familia (búsqueda por
    nombre o cédula, grado y sección en la base), y lo que está cerca del límite.

  **Hecho 2026-12-19.** Migración `20261219120000_unbounded_reads_rpcs.sql` aplicada en producción.
  `20261219130000` y `20261219140000` (abajo) también están aplicadas. Antes de aplicarlas se ensayaron
  en una transacción descartada:
  - totales y pendientes iguales al cálculo de la pantalla, en Bs y en USD, sobre las 1.367 cuotas
    del año más grande (90 alumnos, 0 diferencias);
  - un representante de otro colegio recibe todo vacío y `anon` recibe 42501;
  - `verify.sql` sin cambios (`anon_executable_definer` 0, `private_anon` 0).

  Tiempo en la base (colegio más grande):

  | Función | Tiempo | Tamaño |
  |---|---|---|
  | `get_payment_dashboard_totals` | 20–35 ms | 148 B |
  | `get_student_pending_totals` | 16 ms | 9 KB |
  | `get_school_attendance_stats` | 20 ms | 31 KB |
  | `get_attendance_records_page`, página 1 y página 3 | 28–35 ms | ~30–66 KB |
  | `get_attendance_records_page`, búsqueda | 56 ms | ~30–66 KB |
  | `get_attendance_records_page`, exportar las 2.501 filas | 140–350 ms | 1,5–3,2 MB, solo al pulsar el botón |

  En el navegador, desde aquí cada pedido a Supabase tarda 0,45–0,6 s de red aunque la base responda
  en milisegundos. Por eso el objetivo es un solo pedido por dato:
  - **Dashboard de asistencia:** 5 consultas → 1 (0,36–0,8 s con la red).
  - **Dashboard de pagos:** los totales llegan en 0,56 s, en paralelo con el resto de la pantalla.
  - **Registrar pago / Pago por familia:** el pendiente llega en 0,4–0,56 s, en paralelo. Lo que
    sigue haciendo lenta esa pantalla son las otras ~15 consultas en 4 tandas; eso es el paso 2.
  - **Listado de asistencia:** la primera versión pedía la página dos veces (sin y con los campos
    del formulario, 1,3 s). `20261219140000_attendance_page_visible_fields.sql` hace que la base
    devuelva los campos visibles del formulario (`form_fields.is_visible`) y la pantalla pide una vez.
    Colegio Demo, 12 meses (2.501 registros): páginas 2, 3 y 51 en 0,42–0,44 s, sin filas repetidas
    entre páginas; búsqueda "gonzalez" (encuentra "González") en 0,59 s con un solo pedido.
  - **Admin › Administradores:** con `.in()` eran 3 pedidos seguidos (roles → perfiles →
    `get-user-emails`, 2,6 s). `20261219130000_get_system_admins.sql` los junta en una función solo
    para admin (DEFINER porque lee `auth.users`, como `get-user-emails`): 22 ms en la base y
    0,48–0,50 s en el navegador.
  - **`s3-migrate-existing`:** corregida y publicada el 2026-12-19 (versión 4). Sin sesión responde 401.
    Ese día también se publicaron `client-billing`, `send-test-email` y `update-system-admin`, que
    estaban detrás del código en git. Ninguna Edge Function quedó atrasada.

  Código: `src/lib/rpc.ts` (llamar funciones que aún no están en los tipos generados),
  `src/lib/attendanceStats.ts` (etiquetas y orden del dashboard, con pruebas) y
  `src/hooks/payments/useStudentPendingTotals.ts` (lo comparten Registrar pago y Pago por familia;
  la clave mantiene el prefijo `all-student-balances`, que invalidan 12 pantallas).

  **Paso 2: Registrar pago y Pago por familia con paginación en el servidor (plan, 2026-12-19).**
  Hoy cada pantalla baja todo el colegio (alumnos, inscripciones, planes, familias,
  representantes) y pagina de a 20 en el navegador: ~15 pedidos en 4 tandas, 2,8 s. Además, en
  modo familia, Registrar pago igual pedía las consultas del modo estudiante sin mostrarlas.
  - **Quién más lo usa:** los formularios de pago solo leen del alumno el id, la cédula, el nombre
    y la familia; de la inscripción, la sección; y del plan, su nombre (luego lo vuelven a pedir).
    Todas las escrituras que cambian estas listas (pagos, planes, inscripciones, exoneraciones)
    invalidan `all-student-balances`, así que la clave nueva va bajo ese prefijo.
    `all-student-plans`, `family-reg-*` y `families-payment-registration` quedan sin lectores; sus
    invalidaciones no hacen daño.
  - **`get_payment_registration_page(colegio, año, tasas, búsqueda, grado, sección, límite,
    desplazamiento)`:** devuelve 20 filas con alumno, sección, plan y pendiente en Bs y en USD, más
    el total. Los inscritos van primero, en orden de inscripción; después los activos o suspendidos
    sin inscripción, por nombre. La búsqueda por nombre o cédula se hace en la base, sin acentos.
  - **`get_family_payment_page(colegio, año, tasas, búsqueda, límite, desplazamiento)`:** devuelve
    20 familias ordenadas por apellido, con sus hijos (inscripción, plan, pendiente), el apellido ya
    resuelto (familia → representante principal → "Sin apellidos") y el correo.
  - **Correos sin la Edge Function** (2,8 s): `private.family_user_emails` (DEFINER, no expuesta en
    la API) aplica la misma regla que `get-user-emails`: admin, o personal del colegio y una familia
    vinculada a ese colegio por `family_schools`. Las dos funciones de página son `INVOKER`: cada
    usuario ve solo lo que ya veía.
  - **Índice:** `student_schools (school_id, student_id)`. Hoy solo existe `(student_id, school_id)`,
    que no sirve para filtrar por colegio.
  - **Pantallas:** página, búsqueda (con espera al escribir), grado y sección en la clave.
    Registrar pago no pide nada del modo estudiante cuando el colegio cobra por familia.
  - **Hecho 2026-12-19** (`20261219150000_payment_registration_pages.sql`, aplicada). En el ensayo
    salió igual que la lógica anterior: 114 familias de Martin Luther King con 0 diferencias en
    apellido, hijos, plan, sección, saldo y orden, y las 114 con correo; Registrar pago, 146 y 602
    alumnos con 0 diferencias. En la base: 6–60 ms por página. Un docente o un representante de otro
    colegio recibe la lista vacía; `anon` recibe 42501. En el navegador (8 de Diciembre, 602
    alumnos), la pantalla pasa de 4 tandas (~2,8 s) a 2: años, tasas y secciones, y luego la página
    (0,3–0,5 s). Cambiar de página tarda 0,3–0,9 s y buscar 0,34 s, con un solo pedido.
    `usePageForFilters` vuelve a la página 1 en el mismo render en que cambia un filtro; con un
    efecto se pedía también la página vieja con la búsqueda nueva.

  **Centro de Consultas (Estudiantes) e Inscripciones con paginación en el servidor (2026-12-26).**
  Las dos bajaban todos los estudiantes del colegio (más inscripciones, familias y representantes)
  y filtraban y paginaban en el navegador. Ahora piden su página, con un filtro de sección nuevo:
  - `get_student_search_page(colegio, año, búsqueda, grado, sección, límite, desplazamiento)`:
    10 filas y el total. La búsqueda mira cédula, apellidos de la familia y los campos visibles del
    formulario, sin acentos; los selects geográficos (guardan UUID) se buscan por su nombre.
  - **Búsqueda precalculada al guardar.** Quitar acentos a todo el formulario cuesta ~0,17 ms por
    alumno; hacerlo en cada búsqueda tardaba ~1,3 s con 6.000 alumnos. Ahora lo hace un trigger al
    guardar (`students_sync_search`, como `students_sync_demographics`): `students.search_text`
    (cédula y valores del formulario normalizados, ids geográficos por su nombre) y
    `students.sort_name` (apellidos y nombres, para ordenar). La búsqueda descarta con un `strpos`
    sobre `search_text` y la revisión exacta (solo campos visibles, ids geográficos por
    `geo_hits AS MATERIALIZED`) corre solo en los candidatos. El relleno de la migración pausa
    `update_students_updated_at`, así no cambia el `updated_at` de nadie.
  - Lo filtrado sale con columnas livianas; el formulario y la familia se leen solo para la página.
  - `get_enrollment_list_page(colegio, año, búsqueda, estado, grado, sección, límite, desplazamiento)`:
    20 filas, el total y los inscritos (los contadores cubren toda la búsqueda). La familia y el
    representante principal se piden solo para la página.
  - Las dos son `INVOKER`, sin `anon`, y solo responden a personal del colegio o al admin.
    Exportar pide todo de una vez (`_limit` NULL). La página se reinicia con `usePageForFilters`.
  - Ensayo en dev: los alumnos del colegio Demo multiplicados en una transacción descartada (dev es
    el plan gratuito; el colegio más grande de prod tiene ~600). Tiempo en la base:

    | Consulta | 98 | 2.058 | 5.978 |
    |---|---|---|---|
    | Centro de Consultas, página 1 / página 101 | 11 ms | 24–50 ms | 41–80 ms |
    | Año + grado + sección | — | 15 ms | 32 ms |
    | Búsqueda de texto o geográfica | 21–23 ms | 23–31 ms | 59–77 ms (antes 1,3 s) |
    | Inscripciones, página 1 | 9 ms | 50 ms | 86–100 ms |
    | Inscripciones, grado + sección / búsqueda | 8 ms | 21–38 ms | 54–105 ms |
    | Exportar todo (solo al pulsar) | 15 ms, 126 KB | 0,2–0,3 s, 2,5 MB | ~3 s, 7,4 MB |

  - Igual que antes: 1.141 combinaciones de año, grado, sección, estado y búsqueda dieron los mismos
    alumnos y totales que el filtrado anterior del navegador, y las páginas no se repiten.
  - Seguridad: representante, docente y usuario sin rol reciben 0 filas; `anon` recibe 42501 (401
    en la API); `anon_executable_definer` 0. Ninguna función nueva es `DEFINER`.
  - **En producción el 2026-12-26** (las 2 migraciones, una a la vez). El relleno dejó los 1.850
    alumnos con `search_text` y `sort_name` sin cambiar `updated_at`. En el colegio más grande
    (635 alumnos): consulta 44 ms, búsqueda 54 ms, inscripciones 27–30 ms. Mismos permisos que en
    dev (personal del colegio 635; representante, docente y sin rol 0; `anon` 42501 y 401 en la
    API) y `compare-security` igual en dev y prod.
  - Representantes y Docentes del Centro de Consultas también piden su página a la base desde el
    2026-12-27 ([PENDIENTES §7](PENDIENTES.md)).
  - **Revisión 2026-12-27** (navegador, 8 de Diciembre): una consulta por página en 0,34–0,37 s.
    Corregido en las pantallas: escribir en Estudiantes pedía además la página 1 de la búsqueda
    vieja; al quedarse sin filas la última página la lista salía vacía (`useLastPageFallback`,
    también en Pagos y Asistencia); un error de carga se leía como "no hay estudiantes";
    Inscripciones pedía 3 veces los campos del formulario y 2 veces las ubicaciones; las parroquias
    (1.132) se cortaban en 1.000 y las últimas salían con su código.

  **Ingresos y Reporte de Pagos por páginas (2026-12-27).** Las dos bajaban todas las facturas del año
  con sus líneas y filtraban, ordenaban y sumaban en el navegador (649 facturas: 3,2 s y 2,4 s).
  - `get_income_report_page` y `get_payments_report_page` (`20261227120400_payment_report_pages.sql`,
    `INVOKER`, sin `anon`, solo personal del colegio o admin) devuelven 20 filas, los totales de todo lo
    filtrado y las opciones de los filtros. `_limit` NULL trae todo (Excel, solo al pulsar).
  - Igual que antes: 634 comparaciones con la lógica del navegador (cada filtro, cada orden, páginas
    1, 2 y 3, totales en Bs y en dólares) en dev y con los datos de Martin Luther King en solo lectura,
    0 diferencias que importen. Única distinta: buscar solo el signo «·», que antes no filtraba.
  - En la base: Ingresos 35–55 ms; Reporte 90–260 ms (la primera vez) y todo el año 160–180 ms. En el
    navegador contra dev: página de Ingresos 0,35 s y 7 KB; página del Reporte 0,4–0,6 s y 31–40 KB.
  - Roles en una transacción descartada: docente, representante y colegio ajeno reciben 0 filas; `anon`,
    42501.
  - **En producción el 2026-12-27**: Martin Luther King 2025-2026 da los mismos totales que antes (649
    pagos, 20.637.780,59 Bs; Reporte 666 filas). En el navegador: Ingresos 0,68 s la primera página y
    0,36–0,54 s las demás; Reporte 0,40–0,50 s. `compare-security` igual en dev y prod.

  **Listas de ids largas (2026-12-27).** `.in("id", ids)` falla con 400 a partir de ~635–660 ids.
  El 8 de Diciembre llegó a 635 estudiantes y la lectura de estudiantes del Reporte de pagos **ya
  fallaba**, con el error ignorado (aún sin pagos registrados en el año, así que no se vio).
  - `src/lib/schoolPeople.ts` lee familias, representantes y estudiantes de un colegio con un
    filtro `!inner`, sin lista de ids, en bloques de 1.000 y solo con los campos del formulario que
    se usan. Lo usaban Correos y el Reporte de pagos, que ese mismo día pasaron a su propia consulta.
  - Estado de cuenta: por estudiante pide páginas de 20 (`useStudentLedgerPage`; antes, los 484
    inscritos con todo su formulario, 1,4 s); por familia usa `get_family_payment_page`. La
    búsqueda por estudiante mira ahora también segundos nombres y apellidos.
  - Constructor de documentos: busca 10 en la base (`useDocumentStudent`) en vez de bajar todos.
  - Panel del colegio: cuenta sin traer filas. Morosos: ids en tandas (`fetchAllRowsIn`).
  - Igual que antes: 575 familias, 574 representantes y 635 estudiantes con los mismos nombres,
    apellidos y destinatarios; 568 familias y 484 inscritos en los estados de cuenta.
  - Sin migraciones ni permisos nuevos: todo pasa por el RLS de siempre.

### H4 — React Query vuelve a pedir en cada montaje
- `src/App.tsx:91`: `new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })`
  → `staleTime` 0: al navegar entre pantallas se repiten las mismas consultas (años escolares,
  secciones, `form_fields`, geo, plantillas…).
- Solo algunos hooks fijan `staleTime` (`useSchoolData`, `useRepresentativeFamily`,
  `useSchoolFamilyOptions`, `SchoolDashboard`, estadística de matrícula).
- 32 páginas consultan con `useEffect` + `supabase` fuera de React Query (sin caché ni dedupe).
- **Qué medir:** número de peticiones a `/rest/v1/` por recorrido típico de cada rol (pestaña
  Network o `read_network_requests`).
- **Idea de arreglo:** `staleTime` por defecto razonable (p. ej. 30–60 s) y largo para catálogos
  (geo, `form_fields`, años, secciones); migrar los `useEffect` más usados a hooks con React Query.
- **Hecho 2026-12-13 (en código, sin publicar):** `src/lib/queryClient.ts`.
  - `staleTime` por defecto **30 s**; catálogos geográficos (`states`, `municipalities`,
    `parishes`, `cities`) 24 h.
  - Riesgo encontrado al revisar: varias pantallas guardan sin invalidar la consulta que muestran
    (p. ej. `TeacherGrades` guarda notas y no invalida `student-grades`). Con 30 s, volver a esa
    pantalla mostraría lo de antes de guardar. Por eso `installStaleOnWrite` envuelve `fetch`:
    toda escritura correcta a Supabase (tablas, RPC que no son de lectura, Edge Functions, subida
    de archivos) marca **toda** la caché como vieja sin recargar lo que está en pantalla. La
    siguiente pantalla vuelve a pedir, igual que antes. Solo se reutiliza lo que se consultó sin
    guardar nada en medio.
  - Seguridad (§8.2): la caché se vacía al cerrar sesión y cuando entra otro usuario en la misma
    pestaña (`useAuth`), así nadie ve, ni un instante, las listas del usuario anterior.
  - Pruebas: `src/lib/queryClient.test.ts` y `useAuth.test.tsx`.
  - Falta: probar pantallas con sesión en el navegador y medir peticiones por recorrido.
- **Revertido a 0 s el mismo día** (tras la revisión en el navegador). Varias pantallas usan la misma
  clave de React Query con columnas o filtros distintos; con 30 s la segunda pantalla se queda con
  los datos de la primera. Visto: Inscripciones mostraba "Año activo (undefined)" después del
  Dashboard (`["active-school-year", id]` con `id` en uno y `*` en el otro). Casos con riesgo real:
  - `["family", id]`: 6 columnas en Agregar estudiante / representante, `*` en Editar familia (el
    formulario podría abrirse con campos vacíos y guardarlos así);
  - `form-fields`, `enrollment-display-config`, `school-payment-methods`: los formularios filtran
    visibles o activos y las pantallas de configuración muestran todos;
  - `grades-config`: el docente pide una sola columna, Notas finales y Ajustes de Notas todas.
  En total 19 claves. Con 0 s quedan como
  antes de H4: una fracción de segundo con datos ajenos hasta que llega la respuesta.
  Se mantienen la marca de "viejo" tras escribir y el vaciado de la caché al cambiar de usuario.
  **Para volver a subirlo:** dar a cada consulta una clave propia cuando las columnas o filtros
  difieren (p. ej. agregar un último elemento `"form"` / `"full"`; la invalidación por prefijo sigue
  funcionando) y un test que falle si dos `useQuery` comparten clave con consultas distintas.
- **Vuelto a 30 s (2026-12-13)** tras separar las claves:
  - `src/lib/queryKeys.test.ts` lee todos los `useQuery` de `src/` y falla si dos claves que pueden
    coincidir (mismo largo; cada elemento igual o variable) cargan datos distintos: tabla, columnas,
    filtros, orden, una fila o varias, y lo que devuelve. No sigue claves armadas en variables o
    fábricas (`clientQueryKeys`, `studentDiagnosesKey`…), que hoy son únicas por nombre.
  - 21 claves separadas en 29 archivos agregando un último elemento (`["family", id, "address"]`,
    `["active-school-year", id, "id"]`, `["form-fields", id, "student", "visible"]`…); invalidar la
    clave corta sigue refrescando todas. Tres `.single()` que aceptaban "sin filas" pasaron a
    `.maybeSingle()` (mismos datos). `usePayrollEmailLog` usa `"page"` para no chocar con `"summary"`.
  - Catálogos geográficos otra vez a 24 h.

### H5 — Consultas dentro de bucles (N+1)
Archivos con `await supabase…` dentro de `for (… of …)`:
`src/components/payments/EditPaymentModal.tsx` (2), `src/pages/school/StudentLedger.tsx`,
`src/components/payments/PaymentHistoryModal.tsx`, `src/components/payments/FamilyPaymentHistoryModal.tsx`,
`src/pages/school/SchoolUsersList.tsx`, `src/components/planilla/GeneralConfigTab.tsx`,
`src/components/forms/FormGroupsManager.tsx`, `src/lib/geo` (2).
- En los de pagos, además de latencia, varias escrituras sueltas sin transacción (riesgo de
  quedar a medias si falla una).
- **Hecho el 2026-12-27** (`20261227120200_payment_writes.sql`):
  - `save_payment`, `reverse_payment` y `exonerate_concepts` guardan el pago, sus líneas y los
    saldos **en una sola transacción**: o se guarda todo o nada. Son `SECURITY INVOKER`: valen las
    mismas políticas de antes. Los montos los sigue calculando la app (`src/lib/paymentBalances.ts`,
    20.000 casos al azar iguales a la fórmula anterior).
  - Cada saldo viaja con lo que la pantalla vio. Si otra persona cobró esa cuota mientras tanto, no
    se guarda nada y se avisa (antes el último pisaba al primero).
  - Reordenar grupos de campos y guardar las firmas de la planilla: un pedido en vez de uno por
    fila. Áreas del docente con notas: uno en vez de uno por área.
  - Quedan fuera `SchoolUsersList` y `src/lib/geo` (pocas filas, acciones puntuales).

### H6 — Pantallas grandes con muchas consultas
- Más grandes: `FinalGradesTab.tsx` (1.824 líneas), `PaymentFormModal.tsx` (1.190),
  `FamilyPaymentFormModal.tsx` (1.177), `EnrollmentsList.tsx` (1.163), `EditPaymentModal.tsx` (1.059),
  `EnrollmentDisplayConfig.tsx` (1.036), `GradesConsultation.tsx` (1.021), `admin/UsersList.tsx` (938),
  `AdvancedSearchTab.tsx` (917).
- **Qué medir:** peticiones y filas transferidas al abrir cada una con un colegio grande.

### H7 — Edge Functions
- `verify_jwt = false` en casi todas: cada llamada valida con `auth.getUser` + consulta de rol.
- `get-user-emails` busca las cuentas **una por una**: 12,7 s con las 575 familias del 8 de Diciembre
  (2026-12-27, pantalla Correos). **Correos ya no la usa:** `get_family_email_recipients`
  (`20261227120500_family_email_recipients.sql`, en prod desde el 2026-12-27) devuelve nombre y correo de cada
  familia en una consulta, 89 ms con esas 575. Comparada con la lista anterior en los 6 colegios con
  familias: las mismas y en el mismo orden. Docente, representante y otro colegio, 0 filas; `anon`,
  42501. La función sigue para pantallas que piden pocas cuentas (Usuarios del colegio, Editar familia).
- `import-school-data` (593 líneas) y `send-email` (BCC en tandas de 50) son las más pesadas.
- `record-attendance`: muchas llamadas seguidas en la entrada al colegio (pico de la mañana).
- **Qué medir:** latencia p50/p95 de `record-attendance` con N escaneos concurrentes; tiempo de una
  importación de un colegio grande.

### H8 — Índices faltantes en las tablas eje
Encontrado en la línea base (§7). Índices que existen hoy en producción:

| Tabla | Filas | Índices | Falta (según los filtros de la app y del RLS) |
|---|---|---|---|
| `subject_teacher_assignments` | 294 | solo `pkey` | `school_id, school_year_id`; `teacher_id`; `section_id`; `subject_id` |
| `teachers` | 39 | solo `pkey` | `user_id`; `school_id` |
| `families` | 469 | solo `pkey` | `user_id` (lo usan todas las políticas del representante) |
| `enrollments` | 558 | `pkey`, `(student_id, school_year_id, school_id)`, `(school_year_id, school_id)` | `section_id`; `school_id` solo |

Con tablas tan pequeñas el índice por sí solo gana poco; lo que dispara el costo es que el RLS
(H2) las recorre **una vez por cada fila** de otra tabla. Ir junto con H2.

## 4. Reglas para las pruebas

- **El `.env` solo apunta a producción** (`hqiqvegpyxsshxkdyigs`), con service role, contraseña de
  la base y token de administración. No hay staging documentado. **Nada de carga contra producción**
  sin acordarlo antes; ahí operan colegios reales.
- En producción, solo lectura de bajo costo: `pg_stat_statements`, `pg_policies`, conteos,
  `EXPLAIN` puntuales. Usar `node scripts/prod-readonly-query.mjs <archivo.sql>`: envuelve el SQL en
  una transacción `READ ONLY` (cualquier escritura falla). El encabezado del script explica cómo
  medir como un usuario concreto (`set local role authenticated` + `request.jwt.claims`).
- **No llamar** desde ahí RPC que escriben aunque parezcan lecturas (`get_delinquent_*` hace un
  `INSERT`, ver H1): la transacción de solo lectura las haría fallar.
- La instancia es pequeña: **60 conexiones máximas**, `shared_buffers` 224 MB,
  `statement_timeout` 8 s para `authenticated`. Tenerlo en cuenta al diseñar la carga.
- **Carga y concurrencia → stack local:** `docker-compose.yml` (Postgres 15, PostgREST v12 con
  `PGRST_DB_MAX_ROWS=1000`, GoTrue, Edge Runtime) + `scripts/seed-from-production.sh`.
  Docker está instalado; faltan herramientas de carga (p. ej. k6) y `psql`.
- **Migraciones a producción desde Windows:** `scripts/migrate.sh` no sirve (descarga la CLI de
  Linux). Usar la API de administración y registrar la versión en
  `supabase_migrations.schema_migrations`. Después, buscar acentos dañados
  (`like '%'||chr(65533)||'%'` en columnas de texto/jsonb y en `pg_proc.prosrc`).
- **Políticas nuevas o editadas:** siempre `(select auth.uid())` / `(select public.is_admin())`.
- **Funciones en RLS:** solo `STABLE`; nunca llamar algo `VOLATILE` (como el rebuild de saldos).
- Lógica nueva en `src/lib/**` con pruebas; consultas acotadas por `school_id`; código en inglés.

## 5. Plan de trabajo

1. **Línea base en producción (solo lectura):** top de consultas por tiempo total y por llamada en
   `pg_stat_statements`; tamaño de las tablas principales por colegio; estado real de `pg_policies`.
2. **Confirmar H3** (totales del dashboard) con conteos: si hay datos cortados, es un error de datos
   y va primero.
3. **Medir H1 y H2** con `EXPLAIN (ANALYZE, BUFFERS)` como `authenticated`.
4. **Stack local con datos de producción** y escenarios de carga por rol:
   - colegio: Morosos, Dashboard de pagos, Registro de pagos, Notas y Boletas, Inscripciones;
   - docente: Mis Áreas → notas, asistencia;
   - representante: dashboard, pagos, notas;
   - escáner QR: ráfaga de `record-attendance`.
5. Arreglar de a un hallazgo, medir antes/después y anotar en la Bitácora.

## 6. Bitácora

| Fecha | ID | Qué se hizo | Antes | Después | Commit / migración |
|---|---|---|---|---|---|
| 2026-12-02 | — | Revisión de contexto (docs, migraciones, cliente). Sin mediciones. | — | — | — |
| 2026-12-02 | H1, H2, H3, H8 | Línea base de producción, solo lectura (§7). Causa raíz de H2 confirmada. | — | — | `scripts/prod-readonly-query.mjs` |
| 2026-12-02 | §8 | Revisión de seguridad de los arreglos. Hallados S1–S4 (previos). Matriz de acceso base: 8 perfiles × 118 tablas. | — | — | `scripts/rls-access-matrix.mjs` |
| 2026-12-02 | S1, S2 | Migración preparada, **sin aplicar**: quita EXECUTE público en 7 funciones internas de saldos. Ensayo y verificación en `scripts/sql/`. Regla de `SECURITY DEFINER` añadida a CONVENTIONS. | 33 definer ejecutables por anon | 27 (esperado) | `20261202160000_revoke_internal_balance_functions.sql` |
| 2026-12-02 | S1, S2 | **Aplicada en producción.** Ensayo: Morosos (45), saldos del representante (3/3) responden; llamadas directas denegadas a `authenticated` y `anon`. Verificación: las 7 funciones sin EXECUTE para anon/authenticated, `service_role` sí; versión en `schema_migrations`; sin U+FFFD. Matriz de acceso antes/después: sin diferencias (8 perfiles × 118 tablas). | 33 | 27 | `20261202160000_revoke_internal_balance_functions.sql` |
| 2026-12-03 | §9 | Prueba de carga en producción (solo lectura, colegio Demo, fuera de horario). Techo ≈4,5 pantallas/s (≈19 peticiones/s), ≈60–70 usuarios activos a la vez; 0 errores; la base volvió a la normalidad sola. | — | ≈19 req/s | `scripts/load/load-test.mjs` |
| 2026-12-09 | S3, S4 | **Aplicada en producción** `20261209130000`. Morosos solo para admin, personal y `service_role` (antes: representante de MLK 90 estudiantes / 70 familias, docente 45 / 26; ahora 0; personal igual 45 / 26). Recordatorios automáticos reparados. Ninguna función definer ejecutable por `anon`. Matriz: los 7 perfiles con sesión sin cambios (salvo un alta real de estudiante durante la prueba, cuyo trigger funcionó); `anon` pasa de 0 filas a error en 5 tablas, 91 → 96 con error. | 27 definer ejecutables por anon | 0 | `20261209130000_s3_s4_definer_guards_and_grants.sql` |
| 2026-12-13 | H2, S4 | Migración `20261213120000` preparada y ensayada, **sin aplicar**: 18 helpers en `private`, 359 políticas reescritas, `authenticated` sin EXECUTE en las 14 funciones con `_user_id`. Equivalencia: 125 usuarios, 60.375 comprobaciones, 0 diferencias; 19 escrituras de prueba iguales. | docente asignaciones 427 ms / 64.313 bloques; `schools` 51 ms / 20.000 | 9,5 ms / 312; 0,4 ms / 19 | `20261213120000_h2_policies_private_helpers.sql` |
| 2026-12-13 | H2, S4 | **Aplicada en producción** `20261213120000` (3 s). Verificación completa; matriz de acceso: 7 perfiles con sesión sin diferencias, `anon` solo cambia el texto del error (95 tablas, error → error). Tiempos en vivo iguales al ensayo. | matriz por perfil 41–59 s | 2–5 s | `20261213120000_h2_policies_private_helpers.sql` |
| 2026-12-13 | §9 | Prueba de carga repetida tras H2 (mismos parámetros, colegio Demo, solo lectura). 40 usuarios virtuales: 34 pantallas/s, p95 1,7 s, CPU 50 %, 4–13 ms por consulta. El techo no se alcanzó; los pocos errores son de conexión del cliente. | ≈4,5 pantallas/s, p95 12,5 s | ≥34 pantallas/s, p95 1,7 s | `scripts/load/load-test.mjs` |
| 2026-12-13 | H4 | `staleTime` 30 s con caché marcada como vieja tras cualquier escritura; caché vaciada al cambiar de usuario. | 0 s | 30 s | `src/lib/queryClient.ts` |
| 2026-12-13 | H4 | Revisión en el navegador (personal del colegio Demo, 41 pantallas sin errores). **30 s revertido a 0**: 19 claves de React Query compartidas con columnas o filtros distintos. Arreglado de paso el bucle de renders de «Copiar de otro año» en Configuración de Pagos. | 30 s | 0 s | `src/lib/queryClient.ts` |
| 2026-12-13 | H4 | Claves de React Query separadas (21 en 29 archivos) y test que impide compartir una clave entre consultas distintas; `staleTime` otra vez 30 s. Docente del colegio Demo revisado en el navegador: 5 pantallas y notas (35/35) sin errores. Personal: Inscripciones muestra el año activo tras el Dashboard y Editar familia abre igual de completa tras Agregar estudiante (13 de 24 campos, como en una carga nueva). | 0 s | 30 s | `src/lib/queryKeys.test.ts` |
| 2026-12-13 | H2, H4 | Revisión en el navegador como representante (familia de prueba del colegio Demo): inicio, representantes, estudiantes, datos de familia, pagos, notas (bloqueadas por cuota vencida, como corresponde) y verificación del aula virtual, sin errores ni peticiones fallidas. Con esto quedan revisados personal, docente y representante tras H2. | — | — | — |
| 2026-12-13 | — | La migración de S3/S4 compartía versión con `20261209120000_representative_gcrp_report_card`; renombrada a `20261209130000` (falta registrarla en `schema_migrations` al aplicar H2). | — | — | — |
| 2026-12-15 | H3 | Admin › Usuarios: la lista traía solo 1.000 cuentas (PostgREST `max_rows`). Ahora carga un rol a la vez (Colegio por defecto, sin "Todos los roles") con una sola función de base solo para admin, `admin_users_list(rol)`, en lugar de 6 tablas más la Edge Function `get-user-emails`. Representantes: 1.088 cuentas en 1,2 s con 1 pedido (antes 28 s todo junto; 8 s y 30 pedidos por rol). | 28 s | 1,2 s | `20261215120000_admin_users_list.sql` |
| 2026-12-19 | H3 | Las 7 lecturas que se cortaban en 1.000 filas: Dashboard de pagos, Registrar pago y Pago por familia (pendientes), Dashboard y Listado de asistencia, Administradores y `s3-migrate-existing`. La base calcula los totales o la página en 4 funciones `get_*` (`SECURITY INVOKER`) y la pantalla hace un solo pedido por dato. Totales iguales al cálculo anterior (0 diferencias en 90 alumnos). El Listado de asistencia ahora pagina en el servidor de a 50, busca en la base y exporta todo al pulsar. | 5 pedidos (asistencia) y datos cortados | 1 pedido, 16–60 ms en la base | `20261219120000_unbounded_reads_rpcs.sql` |
| 2026-12-26 | H3 | Centro de Consultas (Estudiantes) e Inscripciones piden su página al servidor, con filtro de sección nuevo (`20261226120000_student_list_pages.sql`, aplicada en prod); búsqueda precalculada al guardar (`students.search_text`). | — | 41–100 ms en la base con 6.000 alumnos; 27–54 ms en prod (635) | `useStudentSearchPage`, `useEnrollmentListPage` |
| 2026-12-19 | H3 | Registrar pago y Pago por familia piden su página de 20 al servidor, con búsqueda, grado y sección en la base y los correos sin la Edge Function. 0 diferencias con la lógica anterior. | ~15 pedidos en 4 tandas, 2,8 s | 2 tandas, página en 0,3–0,5 s | `20261219150000_payment_registration_pages.sql` |
| 2026-12-27 | H3 | Listas de ids largas: Correos, Reporte de pagos, Estado de cuenta, Morosos, Constructor de documentos, Panel del colegio y Representantes de Consultas. Revisión de Inscripciones y Consultas. | Reporte de pagos: 400 con 635 alumnos; estado de cuenta 1,4 s | sin error; página en ~0,6 s | `schoolPeople.ts`, `useStudentLedgerPage`, `useLastPageFallback` |
| 2026-12-27 | H3 | Representantes y Docentes del Centro de Consultas piden su página a la base (`20261227120000_people_search_pages.sql`). 0 diferencias con el filtro anterior en 19 búsquedas por pestaña. | lista completa del colegio, ~2 s con 574 | una página de 10: 117 ms en la base en prod, 285 ms buscando (el colegio más grande) | `useAdvancedSearchPage` |
| 2026-12-27 | H3 | Lecturas que se acercaban a 1.000 filas: gráficos del inicio, Reporte de pagos, Ingresos, Dashboard de pagos, Morosos, pagos de nómina, pendientes del inicio, Resumen Final, visibilidad de representantes, asistencia, boletín completo y sábanas. | se cortaban en 1.000 sin aviso | leídas por bloques con orden fijo | `fetchAllRows` |
| 2026-12-27 | H3 | Ingresos y Reporte de Pagos piden su página a la base (`20261227120400_payment_report_pages.sql`; en prod). 0 diferencias con el cálculo anterior | Ingresos 3,2 s → 0,36–0,68 s; Reporte 2,4 s → 0,40–0,50 s |
| 2026-12-27 | H7 | Correos: los destinatarios "Familias" salen de una consulta (`20261227120500_family_email_recipients.sql`; en prod) | 12,7 s → 89 ms en la base (575 familias); 0,43 s en el navegador (Martin Luther King, 127) |
| 2026-12-27 | H5, H8 | Pagos en una transacción, guardados en lote y 23 índices. Las tres migraciones `20261227*` están en prod. | un pago: 5 o más pedidos sueltos | `save_payment` ~110 ms en la base; 0,46 s con red | `paymentWrites.ts` |

## 7. Línea base de producción (2026-12-02)

Tomada con consultas de solo lectura. `pg_stat_statements` acumula desde el **2026-05-28**, así que
incluye periodos anteriores a optimizaciones ya hechas; sirve para ver el orden de magnitud.

**Instancia:** PostgreSQL 17.6, base de **43 MB**, 60 conexiones máximas, `shared_buffers` 224 MB,
`statement_timeout` 8 s para `authenticated`.

**Volumen:** las tablas son pequeñas. Las mayores: `student_grades` 6.035 filas, `final_grades`
4.691, `attendance_records` 2.778, `student_concept_balances` 2.430, `primary_grade_indicators` 2.016,
`payment_items` 1.711, `payments` 1.085. **El problema no es el volumen, es el trabajo por fila del RLS.**

**Total del rol `authenticated`:** 4.971 s en 433.452 llamadas (11,5 ms de media).

**Consultas más costosas por tiempo total** (rol `authenticated`):

| # | Consulta (PostgREST) | Llamadas | Media | Máx. | Bloques por llamada |
|---|---|---|---|---|---|
| 1 | `schools` por `id` (`id, name, logo_url`) | 6.566 | 52 ms | 734 ms | 5.225 |
| 2 | `student_grades` por `assignment_id` con conteo exacto | 327 | **866 ms** | 1.733 ms | **43.375** |
| 3 | `subject_teacher_assignments` con área embebida | 1.228 | 123 ms | 527 ms | 7.964 |
| 4 | `student_schools` → `students` → `families` → `representatives` (embebidos) | 349 | 398 ms | 965 ms | 30.722 |
| 5 | `school_years` del colegio | 1.923 | 72 ms | 801 ms | 4.659 |
| 6 | `school_subjects` del colegio | 894 | 140 ms | 1.412 ms | 9.098 |
| 7 | `pg_timezone_names` (interna de PostgREST al conectar) | 492 | 234 ms | 1.923 ms | — |
| 8 | `subject_teacher_assignments.teacher_id` | 1.496 | 72 ms | 701 ms | 4.460 |
| 9 | `get_my_context()` | 454 | 125 ms | 1.489 ms | 15.751 |
| 10 | `final_grades` de una sección/año | 222 | 292 ms | 2.137 ms | 19.725 |

Tablas de pocas filas (`schools`, `school_years`, `sections`, `school_modules`) tardan 50–140 ms y
leen miles de bloques: casi todo es el RLS de `teachers` (H2).

**Tablas más recorridas completas** (`pg_stat_user_tables`):

| Tabla | Filas | Recorridos completos | Filas leídas así |
|---|---|---|---|
| `enrollments` | 558 | 2.686.524 | 947.041.381 |
| `subject_teacher_assignments` | 294 | 502.955 | 112.593.505 |
| `teachers` | 39 | 1.420.440 | 46.862.168 |
| `family_schools` | 465 | 209.845 | 12.083.733 |
| `user_roles` | 527 | 177.308 | 10.611.863 |

**Cómo repetir la medición:** consultas de este apartado sobre `pg_stat_statements`,
`pg_stat_user_tables`, `pg_policies` y `pg_stat_user_indexes`, más `EXPLAIN (ANALYZE, BUFFERS)` como
el usuario (ver el encabezado de `scripts/prod-readonly-query.mjs`). Usuarios de prueba usados: dueño
de MLK `9213d932-197c-4b8d-aac0-397a5bbe5d37` y un docente
`6e4b0281-8545-45a2-a073-c8e702b739bb` (asignación `a9b3a5be-bb3f-4ada-b16a-da105ffcef8c`, 91 notas).
Tras cada arreglo se puede reiniciar el contador con `pg_stat_statements_reset()` (es una escritura:
pedir permiso antes).

## 8. Revisión de seguridad de los arreglos (2026-12-02)

Objetivo: que ningún arreglo de rendimiento cambie **quién puede ver o escribir qué**. Los arreglos
de H2 tocan el RLS y usan funciones `SECURITY DEFINER`, que **saltan el RLS**. Por eso cada uno se
revisa con las reglas de §8.2, se justifica su equivalencia y se comprueba con la matriz de acceso
(§8.3).

### 8.1 Hechos de la base que condicionan el diseño
- Las funciones helper son propiedad de `postgres`, que tiene **`BYPASSRLS`**: una función
  `SECURITY DEFINER` lee y escribe **cualquier fila de cualquier colegio**. Solo la protege lo que
  ella misma compruebe.
- Ninguna tabla de `public` tiene el RLS desactivado ni `FORCE ROW LEVEL SECURITY`.
- Postgres crea las funciones con `EXECUTE` para `PUBLIC` (incluye `anon`). Un `DROP` + `CREATE`
  borra los `REVOKE` anteriores: así se perdió el de `_moroso_balance_lines` (la migración
  `20260514210000` lo revocaba y hoy `anon` puede ejecutarla).
- Todo lo que está en `public` se expone como `/rest/v1/rpc/<función>`, y la clave `anon` va en el
  bundle del frontend: **cualquiera** puede llamar lo que `anon` pueda ejecutar.
- Hoy el anónimo **no ve ninguna fila** de ninguna tabla (91 tablas responden error por
  `is_school_staff`, 27 devuelven 0 filas).

### 8.2 Reglas para cada arreglo y revisión de cada uno

**Reglas obligatorias para funciones `SECURITY DEFINER` nuevas o modificadas:**
1. `SET search_path = ''` y nombres calificados (`public.tabla`, `auth.uid()`).
2. Sin parámetros de identidad: el usuario sale de `auth.uid()`, **nunca** de un argumento
   `_user_id` (con argumento, cualquiera puede preguntar por otro usuario).
3. Si recibe `_school_id` u otro id, comprobar que quien llama tiene derecho con los helpers que
   filtran el rol (`is_school_staff`, `is_school_teacher`…), nunca con "tiene fila en `user_roles`"
   (representantes y docentes también tienen; ver [00](desc/00-autenticacion-y-roles.md)).
4. `REVOKE EXECUTE … FROM PUBLIC, anon` y `GRANT EXECUTE … TO authenticated` **solo** si una
   política o la app la llaman como usuario. Las que solo llaman triggers u otras funciones definer:
   sin `GRANT` a nadie.
5. Helpers que solo usan las políticas: en el esquema `private` (no expuesto por la API).
6. Repetir el `REVOKE` en **cada** migración que haga `DROP`/`CREATE` de la función.

**Reglas para reescribir políticas:**
- Mismo nombre, comando, roles (`TO public` / `TO authenticated`), `PERMISSIVE`/`RESTRICTIVE` y
  `WITH CHECK` (en `ALL` sin `WITH CHECK`, Postgres usa el `USING` también al escribir).
- `DROP POLICY` + `CREATE POLICY` en la misma transacción. Si algo falla se revierte todo; y si una
  tabla quedara sin políticas, el RLS niega todo (falla cerrado, no abierto).
- No tocar las políticas `RESTRICTIVE` `module_gate_*` ([19-modulos](desc/19-modulos.md)).

**Revisión por arreglo:**

| Arreglo | ¿Cambia quién ve qué? | Por qué | Riesgo nuevo | Mitigación |
|---|---|---|---|---|
| H2 · `current_teacher_ids()` en las 19 políticas | **No** | Ver la equivalencia abajo. | Un definer más | Sin parámetros; devuelve solo los ids del propio usuario (que ya puede leer); en `private`; sin `anon`. |
| H2 · guarda `is_family_user()` en "Families can view their children teachers" | **No** | `teaches_my_children` exige `families.user_id = auth.uid()`: sin familia ya era falso. | — | Misma condición, evaluada una vez. |
| H2 · `(select auth.uid())` | **No** | Mismo valor; se calcula una vez por consulta. | — | — |
| H8 · índices | **No** | Un índice no cambia resultados ni permisos. | Bloqueo breve de escrituras al crearlo | Tablas de < 600 filas: milisegundos. |
| H3 · RPC de KPIs del dashboard | Puede, si se hace mal | Una RPC definer leería pagos de cualquier colegio. | Fuga entre colegios o hacia representantes | Preferir `SECURITY INVOKER` (respeta el RLS de pagos, ya optimizado). Si es definer: regla 3 con `is_school_staff`. |
| H1 · acotar el rebuild al colegio | **No** en lecturas | Solo cambia qué cuotas faltantes inserta. | — | Además revocar `anon`/`authenticated` en `_moroso_balance_lines` (S1). |
| H4 · `staleTime` mayor | **No** en la BD | El RLS sigue igual. | Al **cerrar sesión no se vacía la caché** de React Query (`signOut` en `useAuth.tsx` solo limpia el contexto): con más `staleTime`, quien entre después en la misma pestaña vería más tiempo datos del anterior. | `queryClient.clear()` al cerrar sesión y al cambiar de `user.id`. (La impersonación ya recarga la página.) |
| H5 · RPC transaccional para guardar pagos | Puede, si se hace mal | Igual que H3. | — | `SECURITY INVOKER`, o regla 3 + permiso de pagos. |

**Equivalencia de H2 (por qué no abre ni cierra nada):**
- Hoy, dentro de una política, `EXISTS (SELECT 1 FROM teachers t WHERE t.user_id = auth.uid() AND …)`
  solo ve las filas de `teachers` que su propio RLS deja ver. La fila propia
  (`t.user_id = auth.uid()`) **siempre** pasa: "Teachers can view their school teachers" usa
  `is_school_teacher(t.school_id)`, que es verdadero precisamente porque existe esa fila.
- Por lo tanto, las filas propias son las mismas con RLS (hoy) y sin RLS (`current_teacher_ids()`),
  para cualquier usuario: docente, personal, representante, admin o anónimo.
- En las que unen `subject_teacher_assignments`: las asignaciones con `teacher_id` del propio docente
  siempre son visibles para él ("Teachers can view own assignments"), así que saltar ese RLS tampoco
  cambia el resultado.
- La suspensión (`teachers.is_suspended`) **no** se mira hoy y seguirá sin mirarse (comportamiento
  idéntico; si se quiere cambiar, es otro arreglo).

Políticas afectadas por H2 (19): `attendance_tokens`, `carnet_config`, `evaluation_plan_items` (ALL),
`final_grades`, `gcrp_assignment_students`, `preschool_final_indicator_grades` (ALL),
`preschool_final_reports` (ALL), `primary_final_indicator_grades` (ALL), `primary_final_reports` (ALL),
`primary_indicator_areas`, `school_modules`, `school_subjects`, `school_years`, `schools`, `sections`,
`student_diagnoses` (ALL), `student_grades` (ALL), `subject_teacher_assignments`,
`teacher_signatures` (ALL). Las `ALL` tienen `WITH CHECK`: se reescribe igual.

### 8.3 Cómo se comprueba que nada cambió
1. **Matriz de acceso** (`scripts/rls-access-matrix.mjs`): para cada perfil, cuántas filas y qué
   contenido (hash) ve en cada una de las 118 tablas con RLS, en transacciones de solo lectura.
   - Perfiles en `backups/rls-matrix/personas.json` (fuera de git): admin, dueño de MLK, dueño de
     Pastor Cortés, sub-usuario del demo, dos docentes del demo, un representante de MLK y anónimo.
   - Base: `backups/rls-matrix/2026-12-02-baseline.json` (tarda ~6 min).
   - Antes de aplicar una migración, nueva toma; justo después, otra. `compare` debe dar
     *No differences*, salvo filas editadas por usuarios entre las dos tomas, que se revisan una a
     una. Si un cambio **quita** a propósito un permiso de `anon` sobre funciones, el anónimo pasa de
     "0 filas" a "error" en algunas tablas: es esperado y se anota.
2. **Escrituras** (`INSERT`/`UPDATE`/`DELETE`): la matriz solo mide lecturas. Probar en el stack
   local con datos de producción: como docente, guardar una nota de su asignación (debe funcionar) y
   de una ajena (debe fallar); como representante y como sub-usuario sin permiso, intentar escribir
   notas (debe fallar).
3. **Funciones:** tras la migración, repetir la consulta de §8.4; la lista no puede crecer.

### 8.4 Consulta de control: funciones definer que puede ejecutar `anon`
```sql
select p.proname, pg_get_function_identity_arguments(p.oid) args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
order by 1;
```
El 2026-12-02 devuelve **33** funciones; **27** tras aplicar S1 + S2 ese mismo día; **0** tras S3 + S4 (2026-12-09). Tras corregir
S1–S4 deberían quedar solo las que una política evaluada para `anon` necesite (idealmente ninguna).

## 9. Capacidad actual y escalabilidad (2026-12-03)

### 9.1 Punto de partida (producción, solo lectura)
| Dato | Valor |
|---|---|
| Cuentas (`auth.users`) | 534 · activas en 30 días: 25 · en el último día: 9 |
| Colegios / estudiantes / familias / docentes | 6 / 558 / 472 / 39 |
| Tamaño de la base | 43 MB (unos 7 MB por colegio y año) |
| Instancia | `max_connections` 60, `shared_buffers` 224 MB, `effective_cache_size` 384 MB. Corresponde al cómputo **Micro** de Supabase (≈1 GB de RAM, 2 vCPU ARM compartidas). Es una inferencia: confirmarlo en Dashboard → Settings → Compute. |
| Consultas de usuarios (`authenticated`) desde 2026-05-28 | 435.023 llamadas, **13 ms de media** (inflada por el RLS de H2) |
| Conexiones del navegador a la base | Ninguna directa: no se usa Realtime y solo hay un sondeo (`PaymentRegistration`, cada 60 s). Todo pasa por PostgREST, que reutiliza un pool pequeño. |

### 9.2 Cuánto aguanta hoy (estimación previa a la medición)
Supuestos: un usuario activo abre una pantalla cada ~15 s y cada pantalla hace ~8 consultas, o sea
≈0,5 consultas/s por usuario; en horas pico se conecta entre el 5 % y el 10 % de las cuentas.

- **Usuarios registrados:** no son el límite. Una cuenta que no entra no cuesta nada, y Postgres
  maneja millones de filas. Lo que sí cambia es la RAM: con ≈1 GB, los datos caben en memoria
  hasta unos 300–400 MB, o sea **≈40–50 colegios** del tamaño actual (≈5.000 estudiantes). Más allá
  sigue funcionando, pero lee más de disco y se vuelve más lento.
- **Usuarios conectados a la vez:** el límite es la CPU. 2 vCPU entre 13 ms por consulta dan
  ≈150 consultas/s teóricas; con margen, ≈75/s. Eso son **≈100–150 usuarios activos a la vez** en
  pantallas normales, y unas pocas decenas si son docentes cargando notas (≈180 ms por consulta,
  §7). En cuentas registradas: **≈1.000–3.000**.
- **Tras arreglar H2 y H8** (consultas de 1–3 ms): ≈5 veces más, **≈500–750 activos a la vez** y
  ≈5.000–15.000 cuentas en el mismo cómputo Micro. Subir de plan de cómputo multiplica casi en
  proporción a los vCPU.
- **Para un millón de cuentas** (10.000–50.000 sesiones en pico, unos pocos miles de consultas/s)
  hace falta lo de §9.4: cómputo grande, réplicas de lectura, caché y colas.

**Medido el 2026-12-03 (§9.2.1):** el techo real es más bajo que esta estimación, ≈60–70 usuarios
activos a la vez. **Tras H2 (2026-12-13, §9.2.2):** al menos ≈500 a la vez, y la base todavía no
llega a su límite.

### 9.2.1 Prueba de carga en producción (2026-12-03)
Hecha con autorización del dueño, fuera de horario (nadie trabajando), con
`scripts/load/load-test.mjs`.

**Cómo se hizo:**
- Solo lecturas por la ruta real: PostgREST con RLS y sesiones de tres usuarios del colegio Demo
  (personal, docente, representante).
- Las sesiones se generaron con magic link y service role, el mismo método que `impersonate-user`,
  y se cerraron al final.
- Se dejaron fuera `get_delinquent_students` y `get_all_balances_for_family`, que escriben (H1).
- Cada usuario virtual abre pantallas sin pausa.
- La CPU viene del endpoint de métricas de Supabase y el tiempo de base de `pg_stat_statements`
  (deltas, solo lectura).
- Desde esta máquina hay ≈500 ms de red por petición, así que los tiempos del cliente incluyen
  esa red.

| Usuarios virtuales | Pantallas/s | Peticiones/s | p50 | p95 | Errores | CPU de la base | Base, ms por consulta |
|---|---|---|---|---|---|---|---|
| reposo | — | — | — | — | — | 1 % | — |
| 2 | 2,3 | 9,7 | 0,5 s | 1,0 s | 0 % | 47 % | 78 |
| 5 | 4,1 | 17,3 | 0,7 s | 1,5 s | 0 % | 64 % | 160 |
| 10 | 4,6 | 19,4 | 1,1 s | 2,7 s | 0 % | 72 % | 240 |
| 20 | 4,3 | 18,0 | 2,1 s | 6,4 s | 0 % | 72 % | 259 |
| 40 | 4,4 | 18,5 | 3,5 s | 12,5 s | 0 % | 76 % | 253 |

**Lectura:**
- **Techo: ≈4,5 pantallas/s (≈19 peticiones/s).** Pasado ese punto ya no responde más rápido; solo
  crece la cola. Con 40 usuarios virtuales, el p95 llega a 12,5 s.
- **Por qué es tan bajo:**
  - Cada consulta cuesta 80–250 ms de base por el RLS (H2). Incluso `schools`, `school_years` y
    `get_my_context`, que se piden en todas las pantallas, tardan lo mismo que las pesadas.
  - PostgREST abrió ≈11 conexiones (de 1 en reposo). Con ≈10 consultas a la vez sobre 2 CPU, cada
    una se vuelve más lenta.
- **Lo bueno:** ningún error ni tiempo agotado, incluso en saturación. Al terminar, la base volvió
  sola a su estado normal: sin consultas activas, CPU baja y RAM igual que antes.
- **En usuarios reales:** una persona abre una pantalla cada ~15 s (≈0,07 pantallas/s). El techo
  equivale a **≈60–70 usuarios activos a la vez** con tiempos aceptables. En cuentas registradas,
  con un 5–10 % conectado en pico, son **≈600–1.400 cuentas**. Hoy usan ≈9 por día.
- **Qué cambia el techo:**
  - H2 y H8 bajan el costo por consulta: es la palanca principal.
  - H4 (`staleTime`) reduce cuántas consultas hace cada pantalla.
  - Subir de cómputo multiplica casi en proporción a los vCPU.
  - Repetir esta prueba tras cada arreglo, con los mismos parámetros, para comparar.
- **Resultados en bruto:** `backups/load/2026-12-03-before-fixes.json` (fuera de git).

### 9.2.2 Prueba de carga tras H2 y S4 (2026-12-13)
Mismo script, mismos parámetros y mismos usuarios que en §9.2.1, domingo por la tarde (nadie
trabajando). H4 no influye: el script no usa la caché del navegador.

| Usuarios virtuales | Pantallas/s | Peticiones/s | p50 | p95 | Errores | CPU de la base | Base, ms por consulta |
|---|---|---|---|---|---|---|---|
| reposo | — | — | — | — | — | 3 % | — |
| 2 | 3,6 | 15,0 | 0,33 s | 0,68 s | 0 % | 12 % | 4,0 |
| 5 | 8,5 | 35,6 | 0,32 s | 0,70 s | 0 % | 16 % | 4,3 |
| 10 | 14,5 | 60,9 | 0,32 s | 0,81 s | 0,4 % | 24 % | 5,1 |
| 20 | 21,7 | 91,0 | 0,36 s | 1,1 s | 1,7 % | 54 % | 9,3 |
| 40 | 34,2 | 143,6 | 0,45 s | 1,7 s | 3,4 % | 50 % | 12,8 |

**Lectura:**
- **≈7,5 veces más pantallas por segundo** con 40 usuarios virtuales (34 frente a 4,4), con p95 de
  1,7 s en lugar de 12,5 s, y la base a la mitad de CPU. **El techo no se alcanzó.**
- Cada consulta cuesta 4–13 ms de base en lugar de 80–260 ms.
- **Los errores no vienen del servidor:** ninguna respuesta tuvo código de error HTTP. Todos son
  fallos de conexión de esta máquina (`fetch` sin respuesta, cortado a los ~10 s; de ahí el p99 de
  10,5 s), que abre ≈160 conexiones a la vez a ≈300 ms de distancia. No se pudo cruzar con los
  registros del servidor (la API de logs cambió de formato). Para medir el techo real hace falta
  generar carga desde varias máquinas o desde la misma región que Supabase.
- El p50 de ≈0,33 s es casi todo red: la base tarda unos pocos milisegundos.
- **En usuarios reales** (una pantalla cada ~15 s): 34 pantallas/s son **≈500 usuarios activos a la
  vez** sin acercarse al límite (antes ≈60–70). Con 5–10 % conectado en pico, **≈5.000–10.000
  cuentas** en el mismo cómputo Micro.
- Al terminar, la base volvió sola a su estado normal: sin consultas activas, conexiones en reposo.
- **Resultados en bruto:** `backups/load/2026-12-13-after-h2.json` (fuera de git).

### 9.3 ¿Backend propio en Node o Supabase? (opinión, 2026-12-03)
- **Ninguno de los dos aguanta más por sí solo.** Un backend en Node reemplazaría solo a PostgREST.
  Los dos son stateless y escalan añadiendo instancias. El techo es el mismo Postgres: un único
  primario que recibe todas las escrituras.
- **Lo que Node aporta a gran escala es control, no capacidad:**
  - caché (Redis) para catálogos, configuración y notas publicadas;
  - colas y trabajos en segundo plano para importaciones, correos masivos, nómina y recálculo de
    saldos;
  - límites por colegio o por usuario;
  - un endpoint por pantalla que junte sus consultas;
  - observabilidad propia;
  - menos dependencia de Supabase.
- **Lo que cuesta:**
  - reescribir el acceso a datos de toda la app;
  - operar un servicio más (despliegue, secretos, escalado, alertas);
  - y, si usa una conexión privilegiada, filtrar `school_id` a mano en cada consulta. Hoy el RLS
    protege los olvidos. Si se mantiene PostgREST abierto, la superficie de ataque crece.
- **Conclusión:** no migrar ahora; preparar el terreno para que, si hace falta, el cambio sea barato.

### 9.4 Hoja de ruta de escalabilidad
1. **Ahora, hasta decenas de miles de cuentas:**
   - Supabase como está, con S1–S4, H2 y H8 corregidos.
   - Paginación en la base (H3).
   - `staleTime` razonable (H4).
   - Un **entorno de staging** para pruebas de carga.
2. **Preparar la salida, sin costo:**
   - Acceso a datos del frontend concentrado en hooks o servicios por módulo, nunca
     `supabase.from(...)` repartido por los componentes.
   - Lógica crítica (pagos, saldos, notas) en el servidor: RPC o Edge Functions.
   - Así, cambiar PostgREST por Node sería cambiar lo que hay detrás de esa capa.
3. **Cuándo introducir Node** (al lado de Supabase, no en su lugar). Cuando las métricas lo pidan:
   - CPU de la base sostenido por encima del ~60 % en horas pico;
   - conexiones saturadas;
   - necesidad real de caché o colas;
   - una app móvil que comparta lógica.

   Empezar por los trabajos pesados: importaciones, correos masivos, recálculo de saldos.
4. **Más allá de cientos de miles de usuarios activos:**
   - réplicas de lectura;
   - partición de las tablas grandes (`student_grades`, `final_grades`, `attendance_records`,
     `student_concept_balances`) por colegio o año;
   - y, si hace falta, un backend propio delante de todo.
