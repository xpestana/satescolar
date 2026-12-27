# Pendientes

Trabajo identificado y aún no hecho. Cada entrada lleva el contexto necesario para retomarla sin
tener que redescubrirlo. Al terminar una, bórrala de aquí (o muévela a la sección de hechos) y
documenta el resultado en el `docs/desc/` que corresponda.

> 🧭 Al implementar, sigue las [Convenciones de desarrollo](desc/CONVENTIONS.md).

---

## 0. Funciones `SECURITY DEFINER` que cualquiera puede ejecutar (seguridad, crítica)

**Prioridad:** crítica · **Detectado:** 2026-12-02, revisando la seguridad de los arreglos de
rendimiento ([RENDIMIENTO.md](RENDIMIENTO.md) §8). Verificado en producción con consultas de solo
lectura; **no se explotó** ninguna (no se llamó a las funciones).

### Contexto
Las funciones `SECURITY DEFINER` son de `postgres`, que tiene `BYPASSRLS`: saltan el RLS y solo las
protege lo que comprueben dentro. Postgres da `EXECUTE` a `PUBLIC` por defecto, todo `public` se
expone en `/rest/v1/rpc/…` y la clave `anon` va en el frontend. Hoy **33** funciones definer las
puede ejecutar `anon` (y `authenticated`). La app no llama a ninguna de las de S1–S3.

### S1 — Cualquiera puede borrar o "pagar" deudas (`retire_student_plan_balances`)
- `retire_student_plan_balances(_student_id, _school_id, _school_year_id, _plan_id)`: **borra** las
  cuotas sin pagos de ese plan y deja las parciales como **pagadas** (`total_amount = paid_amount`,
  `balance = 0`). No comprueba quién llama.
- Ejecutable por `anon` y `authenticated`. Un representante conoce los cuatro ids de su hijo (los lee
  en su portal), así que puede **borrar su propia deuda** con una llamada a la API.
- Solo la usan funciones de trigger definer (`handle_student_payment_plan_change`,
  `cleanup_student_balances_on_plan_removal`), que corren como `postgres`.
- **Arreglo:** `REVOKE EXECUTE … FROM PUBLIC, anon, authenticated`. No rompe nada.
- Mismo caso, menor daño (reescriben o siembran saldos con los valores del plan):
  `sync_unpaid_balances_for_plan_concept`, `create_missing_student_concept_balances_for_assignment`,
  `create_missing_student_concept_balances_for_plan_concept`, `populate_default_primary_indicators`.
  Solo los llaman funciones definer → mismo `REVOKE`.

### S2 — Morosidad de cualquier colegio sin iniciar sesión (`_moroso_balance_lines`)
- Sin guarda y ejecutable por `anon`: con el id de un colegio y de un año devuelve cada estudiante
  con su deuda y conceptos, y además dispara la reconstrucción global de saldos (escritura).
- La migración `20260514210000` la revocaba; un `DROP`/`CREATE` posterior restauró el permiso por
  defecto.
- Solo la llaman funciones definer (`get_delinquent_*`, `get_all_balances_for_family`) →
  `REVOKE … FROM PUBLIC, anon, authenticated`.

### S3 — Representantes y docentes ven la morosidad de todo su colegio (`get_delinquent_students`, `get_delinquent_families`)
- La guarda es `EXISTS (user_roles WHERE user_id = auth.uid() AND school_id = _school_id)` **sin
  filtrar el rol**. Representantes y docentes tienen fila en `user_roles` de su colegio, así que
  pueden listar a todos los morosos con montos y conceptos. Es el mismo error que corrigió
  `20261006130000` en las políticas, pero en RPC.
- `get_delinquent_students` además es ejecutable por `anon` (hoy devuelve vacío: sin `auth.uid()` la
  guarda corta antes de consultar nada).
- **Arreglo:** guarda `is_admin() OR is_school_staff(_school_id)`; `REVOKE … FROM PUBLIC, anon`.
- Revisar con el mismo criterio `resolve_student_display_names` y `resolve_user_display_names`
  (también aceptan cualquier fila de `user_roles`, y `anon` puede ejecutarlas).

### S4 — Funciones que responden sobre **otro** usuario (`_user_id` como argumento)
- `has_role`, `has_permission`, `user_has_permission`, `is_school_owner`, `user_school_id`,
  `user_shares_school`, `user_is_student`, `teacher_owns_assignment`,
  `representative_child_in_assignment`, `student_in_assignment`,
  `user_has_school_access_to_family`, `user_has_school_access_to_student`: ejecutables por `anon`.
  Sabiendo un UUID, cualquiera puede preguntar, por ejemplo, de qué colegio es un usuario
  (`user_school_id`) o si un representante tiene un hijo en cierta asignación.
- Varias las usan **políticas** (aula virtual, familias, estudiantes, permisos de usuarios), así que
  `authenticated` debe conservar `EXECUTE`. Quitar `anon` sí es posible: el anónimo ya recibe error
  en esas tablas por `is_school_staff`.
- **Arreglo a medio plazo:** versiones sin `_user_id` (que usen `auth.uid()`), en el esquema
  `private`, y cambiar las políticas a esas.

### Cómo abordarlo
1. Una migración por bloque, en este orden: S1 → S2 → S3 → S4 (anon) → S4 (rediseño).
2. Antes y después: matriz de acceso (`scripts/rls-access-matrix.mjs`, ver RENDIMIENTO.md §8.3) y la
   consulta de control de §8.4.
3. Probar en el stack local que siguen funcionando: asignar y quitar un plan a un estudiante, cambiar
   el monto de una cuota del plan, crear un colegio (indicadores de primaria), Morosos (personal) y
   el aviso de morosidad del representante.
4. Regla para el futuro, en [CONVENTIONS](desc/CONVENTIONS.md): toda función `SECURITY DEFINER`
   lleva `REVOKE … FROM PUBLIC, anon` (en cada migración que la recree) y su propia comprobación de
   permisos.

### Estado
| Bloque | Estado | Archivos |
|---|---|---|
| S1 + S2 | **Aplicada en producción** (2026-12-02). Ensayo OK; verificación OK (anon: 33 → 27 definer ejecutables); matriz de acceso antes/después sin diferencias (8 perfiles × 118 tablas). Quita EXECUTE a `PUBLIC`, `anon` y `authenticated` en 7 funciones; `service_role` lo conserva. | `supabase/migrations/20261202160000_revoke_internal_balance_functions.sql`, ensayo `scripts/sql/20261202160000-dry-run.sql`, verificación `scripts/sql/20261202160000-verify.sql` |
| S3 | **Aplicada en producción** (2026-12-09). Morosos solo para admin, personal del colegio (`is_school_staff`) y `service_role`. Ensayo: un representante de MLK veía 90 estudiantes / 70 familias morosas y un docente 45 / 26; ahora 0. El personal sigue viendo lo mismo (45 / 26). De paso, los recordatorios automáticos, que nunca encontraban morosos, funcionan (hoy ningún colegio los tiene activos). | `supabase/migrations/20261209130000_s3_s4_definer_guards_and_grants.sql`, ensayo `scripts/sql/20261209130000-dry-run.sql`, verificación `scripts/sql/20261209130000-verify.sql` |
| S4 (anon) | **Aplicada en producción** (2026-12-09), misma migración. Ninguna función definer de `public` la puede ejecutar `anon` (27 → 0); `authenticated` y `service_role` las conservan. | Igual que S3 |
| S4 (rediseño) | ✅ **Aplicada en producción el 2026-12-13**, junto con H2. Matriz de acceso sin diferencias para los usuarios con sesión. Las políticas usan 18 funciones de `private` basadas en `auth.uid()` y `authenticated` pierde EXECUTE en las 14 funciones que reciben un usuario (`has_role`, `has_permission`, `is_school_owner`, `user_shares_school`, `teacher_owns_assignment`, …); `service_role` lo conserva. Equivalencia: 125 usuarios reales, 0 diferencias. | `supabase/migrations/20261213120000_h2_policies_private_helpers.sql`, generador `scripts/rls/h2-policy-rewrite.mjs`, equivalencia `scripts/sql/20261213120000-equivalence.sql`, ensayo `scripts/sql/20261213120000-dry-run.*`, verificación `scripts/sql/20261213120000-verify.sql` |
| Regla (paso 4) | Hecha (2026-12-02) | [CONVENTIONS §6](desc/CONVENTIONS.md) |

Para aplicar S1 + S2 en producción (con visto bueno explícito): matriz de acceso → ensayo (termina
siempre en `RAISE EXCEPTION 'DRYRUN …'`, todo se revierte) → migración por la Management API y su
versión en `supabase_migrations.schema_migrations` → revisar acentos (U+FFFD) → verificación (la
consulta §8.4 pasa de 33 a 27) → matriz de nuevo y `compare` → probar Morosos y el aviso de
morosidad del representante.

---

## 1. Los permisos de los sub-usuarios del colegio solo ocultan el menú (seguridad)

**Prioridad:** alta · **Detectado:** 2026-11-27, revisando el inicio de sesión (commit `1a3479b`).
**Temas:** [00-autenticacion-y-roles](desc/00-autenticacion-y-roles.md),
[02-usuarios-y-permisos](desc/02-usuarios-y-permisos.md).

### Qué pasa
Un colegio tiene un **dueño** (`user_roles.is_owner = true`, acceso total) y puede crear
**sub-usuarios** (`role = 'school'`, `is_owner = false`) a los que asigna perfiles de permisos
(`school_user_profiles` → `permission_profiles` → `permission_profile_items.permission_key`, con
`scope` opcional por grado o año escolar).

Esos permisos **solo se aplican en la interfaz**: `usePermissions().has(...)` esconde ítems del menú
(`AppSidebar.tsx`) y algunas pantallas redirigen. Pero:

- **Base de datos (RLS):** las políticas "School users …" exigen `is_school_staff(school_id)`, que
  es verdadero para **cualquier** usuario `school` del colegio, dueño o sub-usuario, tenga o no el
  permiso. Son ~186 usos en `20261006130000_restrict_school_policies_to_staff.sql`.
- **Rutas:** `ProtectedRoute` valida el rol, no el permiso. La doc ya lo advierte para
  `/notas/consulta` (`grades.view` no protege la ruta: basta escribir la URL).
- **Edge Functions:** `create-teacher`, `create-family` y `resend-welcome-email` solo comprueban que
  quien llama sea `school` del colegio (`getCallerRole(..., ["school"])`). No miran sus permisos.
  `manage-school-subuser` **sí** lo hace bien (dueño o `settings.users`) y sirve de modelo.

### Riesgo
Un sub-usuario al que el dueño le quitó, por ejemplo, Pagos o Docentes puede igualmente leer y
modificar esos datos llamando directo a la API de Supabase (con su propio token) o a las Edge
Functions: crear docentes o familias, ver pagos, notas, nómina… Siempre **dentro de su colegio**:
no cruza a otros colegios. Lo que falla es la separación de funciones dentro del colegio.

### Cómo abordarlo (propuesta)
1. **Catálogo:** cerrar la lista de `permission_key` y a qué tablas y acciones da derecho cada una
   (también está pendiente en `02-usuarios-y-permisos.md`).
2. **Helper SQL** `STABLE SECURITY DEFINER`, por ejemplo `has_school_permission(school_id, key)`:
   verdadero si es el dueño, o si es sub-usuario con ese `permission_key` en alguno de sus perfiles.
   El `scope` por grado o año puede ir en una segunda fase.
3. **RLS por módulo:** sustituir `is_school_staff(school_id)` por
   `has_school_permission(school_id, '<clave>')` en las políticas de las tablas sensibles
   (pagos, nómina, notas, docentes, familias, usuarios…). Mantener `is_school_staff` en las lecturas
   que todo el personal necesita (colegio, años, secciones…).
4. **Edge Functions:** en `create-teacher`, `create-family` y `resend-welcome-email` exigir el
   permiso como ya hace `manage-school-subuser`. Factorizarlo en `_shared` para no repetirlo.
5. **Rutas:** añadir un `requiredPermission` opcional a `ProtectedRoute`, para que la URL directa
   también respete el permiso (hoy solo se esconde el menú).
6. **Pruebas:** con un sub-usuario sin permiso, comprobar por API directa que recibe 403 o 0 filas.
   El dueño y un sub-usuario con el permiso deben seguir viendo exactamente lo mismo que hoy.

### Datos útiles
- Hoy hay 6 dueños y 11 sub-usuarios en producción. Para pruebas: el sub-usuario
  `709064e4-9a70-4de7-b01f-0403f02acedd` del colegio demo tiene 10 permisos.
- Los permisos del usuario llegan ya en `get_my_context()` (`permissions`), así que el front no
  necesita consultas nuevas.
- Aplicar migraciones desde Windows: `scripts/migrate.sh` no funciona (descarga la CLI de Linux);
  usar la API de administración y registrar la versión en `supabase_migrations.schema_migrations`.
  Revisar acentos después (ver la nota sobre U+FFFD en producción).

---

## 2. El skeleton de carga debe depender de los datos de la pantalla, no del inicio de sesión (UX)

**Prioridad:** media · **Detectado:** 2026-11-27, después del commit `1a3479b`.
**Temas:** [00-autenticacion-y-roles](desc/00-autenticacion-y-roles.md).

### Qué pasa
Con el contexto del usuario en caché (`get_my_context` + `localStorage`), `AuthProvider` deja
`loading = false` casi al instante. `ProtectedRoute` solo muestra `PageLoadingSkeleton` mientras
`loading` es verdadero, así que **el skeleton ya casi no aparece**: la pantalla se dibuja enseguida
con el marco (encabezado, pestañas, tablas o selectores vacíos) y los datos llegan después.
Las cifras mejoraron (los datos se piden a ~0,9 s en lugar de ~3,9 s), pero **se percibe más lento**:
antes el skeleton "llenaba" la espera y la pantalla aparecía completa de una vez. Ahora se ve un
marco vacío que se va rellenando.

### Cómo abordarlo (propuesta)
- El skeleton tiene que reflejar la carga de los **endpoints de la pantalla** (consultas de
  React Query), no la carga del front ni la del inicio de sesión:
  - en cada página, mostrar su skeleton mientras sus consultas principales estén en `isLoading`
    (como ya hacen algunas con `TableSkeleton` o `DashboardSkeleton`), en lugar de pintar tablas o
    selectores vacíos;
  - o un patrón común, por ejemplo `<PageDataGate queries={[...]}>`, o `useIsFetching` acotado por
    `queryKey`, para no repetirlo pantalla por pantalla.
- No devolverle la espera a `ProtectedRoute`: el inicio de sesión debe seguir siendo inmediato.
- Revisar primero las pantallas más usadas: panel de cada rol, Asistencias (Registrar),
  Mis Áreas, Notas, Familias y Pagos.
- Medir después: tiempo hasta que la pantalla muestra datos reales, y que no haya "saltos" de
  vacío → lleno.

---

## 3. Familias: el borrado puede perder pagos (datos)

**Prioridad:** media · **Detectado:** 2026-12-02, revisando registro de familias.
**Temas:** [03-familias-y-representantes](desc/03-familias-y-representantes.md).

- **Eliminar familia:** la papelera solo comprueba que no tenga representantes ni estudiantes.
  Por las FK, sus pagos de familia quedan con `family_id` nulo (sin estudiante, desaparecen de los
  estados de cuenta) y se borran su `family_credits` y sus `payment_reports`. Con el nuevo cambio
  de familia es más fácil vaciar una familia y borrarla. Propuesta: no ofrecer la papelera si tiene
  pagos, saldo a favor o reportes, o pedir antes a dónde trasladarlos.

---

## 4. Un usuario con dos roles no puede entrar (autenticación)

**Detectado:** 2026-12-05. La dueña de U.E.P Madariaga quedó en "Bienvenido" sin entrar: el colegio
la registró como docente con el correo de la cuenta del colegio y `create-teacher` le añadió un
segundo rol. `get_my_context` solo resuelve el rol si hay **exactamente una** fila en `user_roles`
(regla de seguridad, migración `20261127160000`); con dos devuelve `role: null`. Pasó lo mismo con
una representante registrada como docente. La suplantación también fallaba, porque
`impersonate-user` leía el rol con `.maybeSingle()`.

**Corregido (2026-12-05):**
- `create-teacher` e `import-school-data` rechazan un correo que ya tiene otro rol y piden otro
  correo, como ya hacía `create-family`. Esto también impide que un colegio añada un rol a la cuenta
  de otro colegio.
- `impersonate-user` lee todos los roles.
- `create-admin-user` y `manage-school-subuser` ya rechazaban correos existentes.

**Pendiente:**
- `create-family` todavía asocia una familia existente a un segundo colegio y le añade el rol
  `representative` de ese colegio. Con eso quedan dos filas y el representante no puede entrar.
  Hoy no hay ningún caso en producción.
- Arreglo propuesto: que `get_my_context` acepte varias filas cuando todas son `representative`.
- Si se quiere permitir docente + representante con un solo correo, hace falta un selector de rol.
  Es una funcionalidad nueva y requiere revisión de seguridad.

## 5. Usuarios del admin: la lista se corta en 1.000 (datos) — ✅ arreglado 2026-12-15

**Prioridad:** media · **Detectado:** 2026-12-13, revisando la app como admin.

- `src/pages/admin/UsersList.tsx` (`fetchUsers`) pide `user_roles` y `profiles` sin `range()`.
  PostgREST devuelve como máximo **1.000 filas** (`max_rows` del proyecto, confirmado).
- Producción tiene **1.118** filas en `user_roles`: la pantalla dice "… de 1000 usuarios" y **118
  usuarios no aparecen** (ni en la búsqueda ni para iniciar sesión como ellos).
- Mismo tipo de error que H3 ([RENDIMIENTO.md](RENDIMIENTO.md)). Arreglo: paginar con `range()`
  hasta traer todo, o mejor una búsqueda en servidor (RPC o Edge Function con filtro y página).
- Revisar el mismo patrón en las otras pantallas que listan tablas que pueden pasar de 1.000 filas.

**Hecho (2026-12-15):**
- `user_roles` y `profiles` se leen por páginas (`fetchAllRows`).
- Las consultas `.in()` de docentes, familias, representantes y colegios de la familia se parten en
  grupos de 200 ids (`fetchAllRowsIn` en `src/lib/fetch-all-rows.ts`). Antes mandaban más de 1.000
  ids en la URL; si fallaba, el error se ignoraba y faltaban nombres y colegios. Ahora un error se
  muestra.
- `get-user-emails` se llama de a 300 cuentas, dos llamadas a la vez.
- Las lecturas independientes van en paralelo (máximo 4 pedidos a la vez por consulta).
- Verificado como admin: **"1186 de 1186 usuarios"** (1.085 representantes, 79 docentes y 20 del
  personal + altas del día), 0 pedidos fallidos, 8 s de carga (28 s si se hacía todo en serie).
  17 cuentas quedan "Sin nombre" porque no tienen ninguno cargado.
- **Un rol a la vez (2026-12-15):** la lista abre en *Colegio* y ya no existe "Todos los roles":
  se elige Colegio, Docente o Representante y solo se piden las cuentas de ese rol (y docentes o
  familias solo cuando corresponde). Los números del selector salen de un conteo en la base.
  Medido: Colegio 20 cuentas en 2,1 s (7 pedidos), Docente 79 en 2,4 s (4), Representante 1.087 en
  8 s (30).
- **Una sola consulta (2026-12-15, aplicada en producción):** `admin_users_list(rol)` y
  `admin_user_role_counts()` (`supabase/migrations/20261215120000_admin_users_list.sql`) juntan en la
  base cuentas, perfiles, correos y suspensión (`auth.users`), fichas de docente y familias con su
  representante principal y colegios. Devuelven un solo JSON, así que no las corta el límite de
  1.000 filas. Solo el admin puede usarlas: docente, personal y anon reciben 42501 (probado en una
  transacción descartada antes de aplicar). La pantalla sigue armando el nombre en
  `src/lib/adminUsersList.ts` (con pruebas), con el mismo orden de antes.
  Medido en el navegador: Colegio 20 cuentas en 0,7 s, Docente 79 en 0,6 s, Representante 1.088 en
  1,2 s, cada uno con **1 pedido** (antes 7, 4 y 30; 2,1 s, 2,4 s y 8 s). En la base tarda 0,18 s
  para los representantes.
- **Contadores con filtros (2026-12-18):** el número junto a cada rol salía de
  `admin_user_role_counts()`, que cuenta las cuentas de toda la plataforma sin mirar los demás
  filtros: con un colegio nuevo elegido seguía diciendo "Representante (1121)". Ahora la pantalla
  carga los tres roles (el elegido primero) y cuenta en el navegador con los mismos filtros que la
  lista (institución, estado, actividad y búsqueda). El selector de instituciones también muestra
  cuántas cuentas del rol hay en cada una. Una familia en varios colegios aparece al filtrar por
  cualquiera de ellos (antes solo por el primero). El texto de la derecha dice "2 de 1121
  representantes" solo cuando hay filtros. `admin_user_role_counts()` ya no se usa (sigue solo
  para admin).
- Las demás pantallas con el mismo corte están inventariadas en [RENDIMIENTO.md](RENDIMIENTO.md)
  (H3, "Inventario del corte"): 7 se cortaban y 6 estaban cerca del límite. Todo hecho:
  - ~~publicar la Edge Function `s3-migrate-existing`~~ publicada el 2026-12-19 (versión 4);
  - ~~paso 2: Registrar pago y Pago por familia con paginación en el servidor~~ hecho el 2026-12-19;
  - ~~las 6 que están cerca del límite~~ hechas el 2026-12-27.

## 6. Tutoriales, chat de ayuda y Módulo IA (próximo a desarrollar)

**Prioridad:** próxima funcionalidad · **Ideado:** 2026-12-20. Hoja de ruta, decisiones,
proveedores investigados, riesgos y fases en [desc/21-modulo-ia.md](desc/21-modulo-ia.md).
Orden acordado:
1. **Tutoriales dentro de la app** para school, luego teacher y representative (admin no):
   [desc/22-tutoriales.md](desc/22-tutoriales.md). Estado por usuario. ✅ **Listo en producción** el 2026-12-21 para los tres
   roles. Al cambiar una pantalla, actualizar su tutorial ([Convenciones §7](desc/CONVENTIONS.md)).
2. **Chat de ayuda** gratis (Gemma 4 en Cloudflare Workers AI), solo temas de SAT Escolar.
   ✅ **En producción** desde el 2026-12-21 para school; docentes y representantes ✅ desde
   el 2026-12-22 (detalle en *Chat de ayuda: cómo quedó*
   de desc/21). La pantalla de admin
   para revisar las preguntas (`/admin/ayuda/preguntas`) está ✅ en producción.
3. **Módulo IA** de pago: chat de docentes, administradores y coordinadores; consejo por estudiante
   según sus notas (siempre con aviso de IA); redacción asistida de boletas de primaria, preescolar
   y diagnóstico.
   Incluye consultas de datos reales con herramientas (morosos, notas, asistencia), solo lectura y
   con los permisos del usuario: ver 4d de desc/21.

## 7. Filtro por sección y listas paginadas en la base (Centro de Consultas e Inscripciones)

Hecho y en producción el 2026-12-26 (migraciones `20261226120000_student_list_pages.sql` y
`20261226120100_tutoriales_filtro_seccion.sql`) para la pestaña **Estudiantes** y para
Inscripciones. Detalle en
[RENDIMIENTO › H3](RENDIMIENTO.md), [desc/16](desc/16-centro-de-consultas.md) y
[desc/07](desc/07-inscripciones.md).

- **Probado en el navegador el 2026-12-27**: búsqueda, cambio de página y totales. Falta probar ahí
  el filtro de grado y sección y exportar (en la base, 1.141 combinaciones iguales).
- **Representantes y Docentes** también piden su página a la base desde el 2026-12-27
  (`20261227120000_people_search_pages.sql`), con la misma búsqueda que Estudiantes.
- **Videos** de Consultas e Inscripciones: siguen valiendo, pero no muestran el campo de sección.
  Regrabar cuando se rehagan (Convenciones §7).
- Las funciones `get_*_page` y las de guardar pagos se llaman con `callRpc` porque no están en
  `types.ts`; quedan tipadas al regenerar los tipos.

## 8. Proteger los campos de texto contra HTML y scripts (seguridad, inyección de código / XSS)

**Prioridad:** alta · **Pedido por el usuario:** 2026-12-27. Revisado leyendo el código; no se probó
ningún ataque. **Temas:** [13-correos](desc/13-correos.md), [CONVENTIONS §6](desc/CONVENTIONS.md).

### Qué pasa
Todos los que escriben tienen cuenta, pero lo que escribe un rol lo abre **otro con más permisos**
(representante → personal del colegio, docente → representante). La sesión se guarda en
`localStorage`, así que un script que corra en la pantalla de otro usuario podría actuar con su
sesión.

**Ya protegido:** el texto normal (React lo escapa); el diagnóstico (`sanitizeRichText`), la factura
sobrepuesta y la plantilla de boletas (escapan los valores); las plantillas de correo
(`fillPlaceholders` escapa) y las vistas previas de correo (iframe con `sandbox`).

**Sin proteger:**

| # | Dónde | Quién escribe → quién lo abre | Falta |
|---|---|---|---|
| 1 | Generador de documentos: `resolveSnippets` en `DocumentBuilder.tsx` (vista y PDF) | Representante (dirección y datos de familia en `EditFamilyData`) → personal del colegio | Escapar los valores de `{{…}}` |
| 2 | Notas del representante: `StudentGradesPanel.tsx:74`, informe descriptivo | Docente → representante | `sanitizeRichText` al mostrar |
| 3 | Vista previa y PDF de los informes de primaria y preescolar (`PrimaryFinalReportModal`, `PreschoolFinalReportModal`, `htmlToPdfDownload.ts`: `doc.write` en un iframe sin `sandbox`) | Docente → personal del colegio | `sanitizeRichText` y `sandbox` sin scripts |
| 4 | `RichTextEditor.tsx:62` carga lo guardado con `innerHTML` | Quien guardó → quien abre a editar | Limpiar al cargar y al guardar; el enlace solo `http(s)` o `mailto` |
| 5 | Adjuntos del aula virtual (`file_url` en `href`: `SubmissionReview`, `StreamFeed`, `ActivityFormModal`, `StudentSubmissionPanel`) | Quien entrega → docente | La base acepta cualquier texto: exigir `https://` (CHECK) y validarlo al mostrar, porque React 18 permite `javascript:` |
| 6 | `BolletasFormatTab.tsx:530`, iframe sin `sandbox` | Personal del colegio | Agregar `sandbox` |
| 7 | `s3-sign-upload` toma el `contentType` del navegador | Quien sube → quien abre | Lista de tipos permitidos (sin HTML ni SVG). Riesgo menor: S3 es otro dominio |
| 8 | No hay `Content-Security-Policy` (`public/_headers` no existe) | — | Segunda barrera |

### Cómo abordarlo (propuesta)
1. **Limpiar al mostrar**, no solo al guardar: en la base puede haber texto viejo, y se puede escribir
   por la API sin pasar por el formulario. Reutilizar `src/lib/richTextSanitize.ts` y un solo
   `escapeHtml` compartido (hoy hay varias copias).
2. **No rechazar `<` ni `>` en los campos normales:** React ya los escapa y se perderían textos
   válidos. La limpieza va donde el texto se convierte en HTML.
3. Antes de cambiar el limpiador, contar en producción (solo lectura) qué etiquetas usan los informes
   guardados. Hoy quita imágenes, enlaces, colores y bordes de tabla: hay que confirmar que no cambie
   ningún informe ni documento existente.
4. Restricción de `file_url` en la base, revisando antes los valores que ya hay.
5. CSP en modo **solo informe** primero (S3, Supabase, videos y fuentes), y activarla cuando no avise.
6. Regla en CONVENTIONS §6: ningún `dangerouslySetInnerHTML`, `innerHTML` o `srcDoc` con texto de
   usuarios sin limpiar, y una prueba que lo revise.
7. **Pruebas** en dev con textos como `<img src=x onerror=…>`, `<script>` y `javascript:` en cada
   punto de la tabla: deben verse como texto o desaparecer, nunca ejecutarse.

---

## Otros cabos sueltos (menores)

- **Pago sin líneas en producción:** Martin Luther King, factura 016463 (13.759,72 Bs, fecha
  20/11/2025) no tiene conceptos ni formas de pago, y hay otros 2 pagos con ese mismo número de
  factura. Parece un guardado a medias de antes de `save_payment`. Preguntar al colegio antes de
  tocarlo.
- **Anular un pago que dejó saldo a favor** no quita ese saldo a favor.

- **Datos de prueba en el colegio demo** (creados para los videos tutoriales del 2026-11-26/27):
  - 4 áreas «(Demo)»: Química, Grupo de Creación y Producción, Orientación y Convivencia,
    Innovación Tecnológica.
  - La docente **Andrea Demo Prueba** (V-30111222, andrea.demo@example.com) y su asignación
    Química (Demo) → 4to Año U.
  - Dos notas descriptivas de Julieta Sara Dávila (1er Grado U, Momento 1).
  - La asistencia del 27/11 en Matemáticas 3er Año U, Momento 1.

  Decidir si se borran.
- **Carnet del colegio demo:** no tiene diseño configurado (Ajustes del Colegio → Carnet), así que
  el docente solo ve un aviso. Configurarlo si se quiere grabar un tutorial del carnet.
- **`src/integrations/supabase/types.ts`:** se añadieron a mano `attendance_records.school_year_id`,
  `get_teacher_attendance_summary` y `get_my_context`. Regenerar los tipos con la CLI para que
  queden exactamente como los produce Supabase.
- **Usuarios con más de una fila en `user_roles`:** un comentario de `create-teacher` y
  `create-family` dice que el personal "puede ser también representante". Si eso ocurre, el inicio de
  sesión no le asigna rol, igual que antes de `get_my_context` (hoy no hay ninguno en producción).
  Definir qué debería pasar en ese caso.
