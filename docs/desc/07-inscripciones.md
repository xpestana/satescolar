# Inscripciones

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** Registro (gratis); la asignación de plan de pago requiere `payments`. Ver [19-modulos](19-modulos.md).

## Resumen
Proceso de inscripción de estudiantes al colegio (matrícula por año escolar/sección).

## Roles involucrados
- **school** — gestiona inscripciones y descarga planillas (permiso `enrollments.view`).
- **representative** — edita datos de sus estudiantes y puede descargar la planilla de
  inscripción desde Mis Estudiantes.

## Casos de uso
- Se inscribe a un estudiante en una **sección** para un **año escolar** concreto.
- Se registra el tipo de inscripción (nuevo ingreso / continuidad) y observaciones.
- La inscripción define la sección/grado que usarán notas y asistencias.
- El colegio o el representante descargan la **planilla de inscripción** en PDF para un
  estudiante (ver [08-planillas](08-planillas.md)).

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Inscripciones | school | `/inscripciones` | `enrollments.view` | Gestión de inscripciones, exportación y descarga de planilla. |
| Descargar planilla | representative | `/representative/estudiantes` | — | Planilla de inscripción desde menú Descargas. |

## Rutas (frontend)
- `/inscripciones` (school)
- `/representative/estudiantes` (representative — descarga de planilla)

## Endpoints / Edge Functions
> La lista se pide por páginas de 20 a `get_enrollment_list_page(colegio, año, búsqueda, estado,
> grado, sección, límite, desplazamiento)` (`SECURITY INVOKER`, solo personal del colegio o admin),
> que devuelve también el total y los inscritos para los contadores. Exportar la llama sin límite.
> CRUD directo a tablas vía Supabase/RLS. La planilla se genera en el cliente con
> `downloadPlanillaInscripcion` (`src/lib/export-utils.ts`).

## Datos / Tablas (Supabase)
- `enrollments` — inscripción: `student_id`, `school_year_id`, `section_id`, `school_id`,
  `enrollment_type`, `enrollment_date`, `enrolled_at`, `observations`.
- Referencia: `students`, `school_years`, `sections`.
- Planilla: `enrollment_planilla_sections`, `planilla_general_config`,
  `planilla_signature_blocks` (ver [08-planillas](08-planillas.md)).

## Reglas de negocio (datos)
- Una inscripción liga estudiante ↔ año escolar ↔ sección (y por la sección, el
  `grade_level`). Es la base para notas ([09](09-notas-y-boletas.md)) y asistencias.
- La **Estadística de matrícula** (edad × sexo × documento por sección) se obtiene de
  `enrollments` en el Centro de Consultas; ver [16](16-centro-de-consultas.md).
- Si la sección es técnica (`sections.is_technical`), el selector de sección, la lista de
  inscritos y la planilla la muestran como `A (Técnica)`.

## Reglas de negocio
- Los campos del formulario de inscripción se configuran en
  [15](15-configuracion-colegio.md) (`/school/configuraciones/inscripcion-campos`).
- **Modal de inscripción:** al inscribir un estudiante, se validan solo los campos
  **required** del formulario (`form_fields` + `isEffectivelyRequired` en
  `EnrollStudentModal`). No se exigen todos los campos de la planilla.
- **Colores de la lista (leyenda):** verde = inscrito y datos completos; amarillo = falta una
  acción (inscribir, o completar datos de un inscrito); rojo = pendiente y datos incompletos.
  «Datos completos» es **la misma regla del modal**: los campos visibles y required (más los
  protegidos) del formulario de estudiante del colegio y, si hay representante principal, del de
  representante; la foto cuenta por `photo_url`. Lo hacen `checkStudentCompleteness` y
  `enrollmentRowStatus` (`src/lib/enrollment-completeness.ts`), con los campos de
  `useEnrollmentFormFields`. Mientras cargan los campos o las familias de la página, la fila no
  lleva color.
  - Hasta el 2026-12-26 la lista exigía **todos los campos de la planilla**: también opcionales,
    ocultos, campos que el formulario del colegio no tiene (`student:email`,
    `student:numero_contacto`) y datos de familia sin formulario (`family:email`,
    `family:location_full`). Por eso ningún estudiante salía verde en ningún colegio.
- **Descarga de planilla (school y representative):** no bloquea por campos opcionales
  de la planilla. Se genera el PDF con los datos existentes; los vacíos aparecen como
  `"No registrado"`. El representante usa el mismo `downloadPlanillaInscripcion` que school
  (sin validación de completitud); su planilla sale **idéntica** gracias a las políticas RLS
  de lectura sobre `enrollment_planilla_sections`, `planilla_general_config`,
  `planilla_signature_blocks` y `form_fields` (ver [08-planillas](08-planillas.md)).
- **Representante principal:** el modal de inscripción valida los campos required del
  representante **principal** de la familia (`is_primary = true`), y la lista y la planilla
  muestran sus datos. Si la familia no tiene principal, esos campos no se validan ni se imprimen.
  Agregar, eliminar o cambiar de familia a un representante mantiene un principal por familia
  (ver [03](03-familias-y-representantes.md)).
- **Estudiante cambiado de familia:** su inscripción no cambia (cuelga del estudiante). La lista y
  la planilla pasan a mostrar la familia y el representante principal nuevos.
- **Filtros de la lista:** estado (inscritos/pendientes), año, grado y, al elegir un grado, la
  **sección** (solo los inscritos en ella). Con grado, los inscritos cuentan por la sección y los
  pendientes por el `nivel_grado` de su ficha; los pendientes sin `nivel_grado` siguen en la lista.
  La búsqueda (nombre, cédula o familia) no distingue acentos. Orden: apellidos y nombres. Los
  contadores de arriba cubren todo lo filtrado, no solo la página.
- **Lista de inscripciones (school):** `checkStudentCompleteness` compara los campos
  configurados en `enrollment_planilla_sections` solo para **colorear filas**
  (verde/ámbar/rojo), no para impedir la descarga.

## Archivos clave (código)
- `src/pages/school/EnrollmentsList.tsx` — página de Inscripciones (school); sus partes están en
  `src/components/enrollments/` (filtros, tabla, acciones, contadores, leyenda, eliminar).
- `src/hooks/enrollments/` — columnas, exportación, descarga de la planilla, datos de la página y
  guardado de la inscripción.
- `src/lib/enrollments/` — columnas y texto de la lista, y secciones que se ofrecen al inscribir, con
  pruebas.
- `src/pages/representative/StudentsList.tsx` — descarga de planilla (representative).
- `src/components/enrollments/EnrollStudentModal.tsx` + `useEnrollStudentData` — inscripción y validación required.
- `src/lib/export-utils.ts` — `downloadPlanillaInscripcion`.
- `src/lib/enrollment-completeness.ts` — regla de «datos completos» (modal y colores de la lista).
- `src/hooks/useEnrollmentFormFields.ts` — campos de los formularios con required/visible (modal y lista).
- `src/hooks/useEnrollmentListPage.ts` + `src/lib/studentLists/enrollmentListPage.ts` — página, contadores y familias de la página.
- `src/components/filters/GradeSectionFilter.tsx` — grado y sección (compartido con el Centro de Consultas).
- `supabase/migrations/20261226120000_student_list_pages.sql` — `get_enrollment_list_page`.

## Por documentar
- Estados de la inscripción y su relación con pagos.
