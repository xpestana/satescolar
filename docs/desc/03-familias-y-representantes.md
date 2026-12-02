# Familias y representantes

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** Registro (gratis). Ver [19-modulos](19-modulos.md).

## Resumen
Gestión de las familias del colegio y de la información de los representantes (padres/tutores).
El colegio administra el padrón de familias; el representante ve y edita su propia familia.

## Roles involucrados
- **school** — administra familias (permiso `families.view`).
- **representative** — ve/gestiona su familia, representantes y datos.

## Casos de uso
- El colegio da de alta una familia con su(s) representante(s).
- Se actualiza el email o la contraseña de acceso de una familia.
- El representante consulta y edita los datos de su familia.

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Listar familias | school | `/registros/familias` | `families.view` | Padrón de familias del colegio. |
| Agregar familia | school | `/registros/familias` (botón) | `families.view` | `AddFamilyModal`: correo de la cuenta + check **Enviar correo de bienvenida** (ver Reglas de negocio). |
| Bloquear notas de un estudiante | school | `/registros/familias` (acción) | `families.view` | Candado en Acciones → `FamilyGradeAccessDialog`: lista los estudiantes de la familia y bloquea solo al elegido — ver [09-notas](09-notas-y-boletas.md). |
| Ver familia | school | `/registros/familias` (ojo) | `families.view` | `ViewFamilyModal`: datos, estudiantes (estado, editar, bloqueo de notas) y representantes (principal, editar, eliminar). |
| Editar familia | school | `/registros/familias/:familyId/editar` | `families.view` | `EditFamily`: apellidos, contacto, ubicación, vivienda/ingresos y correo de acceso (`update-family-email`). |
| Agregar / editar representante | school | `/registros/familias/:familyId/representante/nuevo` · `/:representativeId/editar` | `families.view` | `AddRepresentative` (formulario dinámico). Al editar trae la tarjeta **Familia** para cambiarlo de familia (ver Reglas de negocio). |
| Eliminar representante | school | `ViewFamilyModal` (papelera) | `families.view` | `DeleteRepresentativeDialog`: confirma escribiendo el nombre. Si era el principal, el más antiguo que quede pasa a principal. |
| Mis representantes | representative | `/representative/representantes` | — | Representantes de la familia. |
| Datos de la familia | representative | `/representative/datos-familia` | — | Información de la familia. |
| Notas y boletas de un representado | representative | `/representative/estudiante/:studentId/notas` | — | Notas por momento y descarga de boleta — ver [09-notas](09-notas-y-boletas.md). |

## Rutas (frontend)
- `/registros/familias`
- `/representative/representantes`
- `/representative/datos-familia`
- `/representative/estudiante/:studentId/notas`

## Endpoints / Edge Functions
- `create-family` — alta de familia + representante + credenciales. Acepta `send_welcome_email`
  (bool): si viene, lo guarda en el colegio; si no, usa el valor guardado. Sin correo responde
  `email_skipped: true` y la contraseña.
- `update-family-email` — cambio de email de acceso.
- `update-family-password` — cambio de contraseña de acceso.
- RPC `move_representative_to_family(_representative_id, _target_family_id)` y
  `move_student_to_family(_student_id, _target_family_id)` (`SECURITY DEFINER`, migración
  `20261202120000_move_family_members`) — cambio de familia; ver Reglas de negocio.
- RPC `search_school_families(_school_id, _name, _email, _query, _status, _limit, _offset,
  _family_id)` y `school_family_counts(_school_id)` (`SECURITY DEFINER`, solo personal del
  colegio; migración `20261202140000_search_school_families`, que también crea índices en
  `family_schools.school_id`, `representatives.family_id` y `students.family_id`). Solo listan
  familias cuya cuenta tiene rol `representative`.

## Datos / Tablas (Supabase)
- `families` — datos socioeconómicos y de contacto de la familia: apellidos padre/madre
  (**`father_last_name`, `mother_last_name`**, ambos nullable → pueden venir vacíos),
  `default_invoice` (JSON con el titular de factura por defecto: `name`/`rif`/`phone`/`address`),
  vivienda (`housing_*`, `rooms_count`, `property_ownership`), ingresos (`monthly_income`,
  `income_contributor`), transporte, `dependents_count`, geo (`state_id`,
  `municipality_id`, `parish_id`, `city_id`), `is_suspended`, `user_id`.
- `schools.send_family_welcome_email` (bool, default `true`) — si el alta de familia envía el
  correo de bienvenida; lo cambia el check del modal *Agregar Familia*.
  - **Nombre a mostrar de la familia:** `[father_last_name] [mother_last_name]`. Como ambos son
    nullable (a menudo vacíos), se usan **respaldos** para no mostrar "Sin apellidos":
    - Helper compartido **`src/lib/familyDisplayName.ts`** (`personSurname`,
      `resolveFamilySurname`, `familySurname` + `buildPrimaryRepMap`). Cadena de respaldo:
      1. apellidos propios de la familia (`father_last_name` + `mother_last_name`);
      2. apellidos del **representante principal** (`representatives.is_primary`, fallback:
         primer representante) desde su `form_data` (`primer_apellido`/`segundo_apellido`,
         con fallbacks EN `last_name`/`apellido`);
      3. apellidos del **estudiante** (mismo `form_data`), solo si la familia no tiene
         representante con apellidos;
      4. `"Sin apellidos"` (`familySurname`) o `""` (`resolveFamilySurname`).
      Lo usan **Registro de Pagos** (`FamilyPaymentRegistrationTab`), **Estado de cuenta por
      familia** (`FamilyLedgerView`), **Morosos por familia** (`DelinquentFamiliesView`) y
      el **portal del representante** (`useRepresentativeFamily` → `familyName`, que cae a
      `"Mi Familia"` en vez de `"Sin apellidos"`).
    - En **"Últimos Pagos"** del dashboard se cae a `payments.invoice_name` (titular de la
      factura) — ver [12-pagos](12-pagos.md).
- `representatives` — `family_id`, `document_id`, `email`, `phone`, `is_primary`,
  `photo_url`, **`form_data` (JSON)** (campos del Formulario de representantes).
- `students` — cuelgan de `family_id` (ver [04-estudiantes](04-estudiantes.md)).
- `family_schools` / `student_schools` — vínculo familia/estudiante ↔ colegio.

## Reglas de negocio (datos)
- Una familia agrupa representantes y estudiantes; `is_primary` marca al representante
  principal. Las credenciales de acceso se ligan por `user_id`.
- **La familia es la cuenta de acceso:** `families.user_id` es el login (el correo que se ve en la
  lista). Representantes y estudiantes **no** tienen login propio: los ve quien entra con la
  cuenta de su `family_id`.
- **Un solo representante principal por familia.** Inscripciones (`EnrollStudentModal`,
  `EnrollmentsList`), la planilla y el portal buscan `is_primary = true` con `maybeSingle()`:
  sin principal no validan ni imprimen los datos del representante, y con dos fallan. Lo
  mantienen: el alta (el primero que se agrega es principal), "Marcar" en Ver familia, el borrado
  (promueve al más antiguo) y el cambio de familia (abajo).

## Reglas de negocio
- **Lista y Búsqueda Avanzada de `/registros/familias`:** filtra, ordena (más nuevas primero) y
  pagina **la base de datos** con la RPC `search_school_families`; el navegador solo recibe la
  página visible (10) y el total (`useSchoolFamiliesPage`). Los filtros se envían 300 ms después
  de dejar de escribir. "Nombre de familia" busca en los apellidos de la familia **y** en los
  nombres de sus representantes y estudiantes; "Correo" busca en el correo de la cuenta, que la
  RPC lee de `auth.users` (ya no se llama a `get-user-emails` por cada familia). Ninguno distingue
  mayúsculas ni acentos (`search_normalize`). Los contadores salen de `school_family_counts`.
  Antes se cargaba una página y se filtraba solo esa página, así que no encontraba familias de
  otras páginas.
- **Correo de bienvenida al agregar familia (opcional por colegio):** el modal *Agregar Familia*
  trae el check **Enviar correo de bienvenida**, marcado por defecto. Un colegio nuevo suele no
  tener los correos reales y registra correos ficticios; enviarles rebota en Mailgun y daña la
  reputación del remitente. Si el colegio lo desmarca, `create-family` no envía el correo, muestra
  la contraseña temporal en el aviso y **guarda la elección** en `schools.send_family_welcome_email`:
  el check aparece desmarcado en las próximas altas hasta que el colegio lo vuelva a marcar. No
  está en Configuración, solo en el modal. El correo se puede reenviar luego desde la lista.
- **Cambiar de familia a un estudiante o representante (corrección de errores):** si el colegio
  registró a alguien en la familia equivocada, en **Editar Estudiante** / **Editar Representante**
  aparece la tarjeta **Familia** (`FamilyTransferCard`) con un selector (`FamilySearchSelect`)
  que busca en la base de datos al escribir (correo, apellidos o nombres de miembros) y muestra
  las primeras 20 coincidencias (`useFamilySearchOptions` → `search_school_families` con
  `_query`). Cada opción es `correo de la cuenta — apellidos` (apellidos con los mismos respaldos
  de `familyDisplayName`, resueltos en la RPC). La familia actual sale marcada "(actual)". Al elegir otra se muestra
  un aviso con el efecto, y al pulsar **Guardar** se guardan los datos y después se llama a la RPC
  de cambio (`src/lib/families/moveFamilyMember.ts`).
  - Solo familias del **mismo colegio** y solo personal del colegio (`is_school_staff`); la RPC lo
    valida aunque se llame directo.
  - **Estudiante:** cambia solo `students.family_id`. Inscripciones, notas, plan de pago, saldos
    (`student_concept_balances`) y pagos individuales (`payments.student_id`) cuelgan del
    estudiante y se van con él. **Se quedan en la familia anterior** los pagos hechos como familia
    (`payments.family_id` con `student_id` nulo) y el saldo a favor (`family_credits`).
  - **Representante:** llega como principal solo si la familia destino no tiene principal; si era
    el principal de la familia anterior, el más antiguo que quede allí pasa a serlo.
  - Una familia que se queda sin miembros se puede eliminar desde la lista (papelera). ⚠️ Si
    tenía pagos de familia o saldo a favor, ver "Problemas conocidos".

## Archivos clave (código)
- `src/pages/school/FamiliesList.tsx`, `EditFamily.tsx`, `AddRepresentative.tsx` (alta y edición)
- `src/pages/representative/RepresentativesList.tsx`
- `src/components/families/...` (incluye `FamilyGradeAccessDialog.tsx`: bloqueo de notas y
  boletas por estudiante de la familia; `FamilyTransferCard.tsx`: cambio de familia;
  `DeleteRepresentativeDialog.tsx`)
- `src/hooks/useSchoolFamilyOptions.ts`, `src/lib/families/familyOptions.ts` (+ test),
  `src/lib/families/moveFamilyMember.ts`
- `src/hooks/useSchoolFamiliesList.ts` (página + contadores), `src/lib/families/familyListRows.ts`
  (+ test), `src/components/families/FamilySearchSelect.tsx`, `src/hooks/useDebouncedValue.ts`

## Problemas conocidos (revisión 2026-12-02)
- Eliminar una familia (papelera, solo si no tiene miembros) borra `families` y
  `family_schools`, pero no el usuario de acceso ni su rol `representative`. La papelera solo
  mira si quedan representantes o estudiantes: por las FK, sus pagos de familia quedan sin
  familia (`payments.family_id` → `ON DELETE SET NULL`, y con `student_id` nulo no aparecen en
  ningún estado de cuenta) y se borran en cascada su saldo a favor (`family_credits`) y sus
  reportes de pago. Pasa sobre todo tras vaciar una familia con el cambio de familia.

## Configuración relacionada
- El **formulario de representantes** se edita en Formularios
  (`/school/configuraciones/formularios/representantes`) — ver [15-configuracion-colegio](15-configuracion-colegio.md).

## Por documentar
- Pagos de familia y saldo a favor cuando un estudiante cambia de familia: hoy se quedan en la
  familia anterior (no hay forma de repartirlos).
