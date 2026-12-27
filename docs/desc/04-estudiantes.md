# Estudiantes

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** Registro (gratis). Ver [19-modulos](19-modulos.md).

## Resumen
Gestión de los estudiantes: alta, datos y relación con la familia. El representante ve
sus estudiantes; el colegio los gestiona a través de familias, inscripciones y notas.

## Roles involucrados
- **representative** — ve sus estudiantes, edita datos y descarga carnet/planilla.
- **school** — gestiona estudiantes (vía familias / inscripciones).

## Casos de uso
- El representante consulta la lista de estudiantes de su familia.
- Desde **Mis Estudiantes**, el representante puede descargar el **carnet** y la
  **planilla de inscripción** (menú Descargas en cada tarjeta de estudiante).
- El colegio gestiona estudiantes e inscripciones desde familias e inscripciones.

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Mis estudiantes | representative | `/representative/estudiantes` | — | Estudiantes de la familia. |
| Descargar carnet | representative | `/representative/estudiantes` | — | Carnet PDF desde menú Descargas. |
| Descargar planilla de inscripción | representative | `/representative/estudiantes` | — | Planilla PDF (misma lógica que school). |
| Agregar estudiante | school | `/registros/familias/:familyId/estudiante/nuevo` | `families.view` | `AddStudent`: foto + formulario dinámico; crea `students` y `student_schools`. |
| Editar estudiante | school | `/registros/familias/:familyId/estudiante/:studentId/editar` | `families.view` | `AddStudent` en modo edición. Trae la tarjeta **Familia** para cambiarlo de familia. |
| Cambiar de familia | school | Editar estudiante → tarjeta Familia | `families.view` | Selector `correo — apellidos`; al guardar llama a `move_student_to_family`. Ver [03](03-familias-y-representantes.md#reglas-de-negocio). |
| Estado del estudiante | school | Ver familia (`ViewFamilyModal`) | `families.view` | Activo / Suspendido / Egresado / Culminado. |

## Rutas (frontend)
- `/representative/estudiantes`

## Endpoints / Edge Functions
- Alta: RPC `create_student` (`SECURITY INVOKER`, migración `20261227120300_create_student.sql`), que
  guarda la ficha y el vínculo con el colegio juntos o nada, y exige que la familia sea del colegio.
  Un estudiante sin fila en `student_schools` no sale en Inscripciones ni en Consultas.
- Edición: directa a `students` vía RLS (no hay Edge Function);
  importación masiva con `import-school-data` ([17](17-importacion-de-datos.md)).
- RPC `move_student_to_family(_student_id, _target_family_id)` — cambio de familia dentro del
  mismo colegio (personal del colegio). Migración `20261202120000_move_family_members`.

## Datos / Tablas (Supabase)
- `students` — `family_id`, `document_id`, `photo_url`, `status` (enum `student_status`),
  **`form_data` (JSON)** con los campos dinámicos definidos por el Formulario de
  estudiantes (ver [15](15-configuracion-colegio.md)).
  - **Claves canónicas del nombre** dentro de `form_data`: `primer_nombre`, `segundo_nombre`,
    `primer_apellido`, `segundo_apellido`. El nombre a mostrar se arma
    `[primer_nombre, primer_apellido].filter(Boolean).join(" ")` (patrón usado en toda la app;
    ver búsqueda en `PaymentRegistration.tsx` y la tabla de "Últimos Pagos" en [12-pagos](12-pagos.md)).
- `birth_date` (`date`) y `sex` (enum `student_sex`): copias tipadas de `form_data.fecha_nacimiento`
  y `form_data.genero` que mantiene el trigger `students_sync_demographics`; alimentan la
  Estadística de matrícula ([16](16-centro-de-consultas.md)). No se editan directo.
- `search_text` y `sort_name` (`text`): datos de búsqueda que mantiene el trigger
  `students_sync_search` al insertar o al cambiar `form_data` o `document_id`. `search_text` es la
  cédula y todos los valores del formulario sin acentos y en minúsculas, con los ids geográficos
  cambiados por su nombre; `sort_name`, los apellidos y nombres normalizados para ordenar. Los usan
  las listas paginadas en la base del Centro de Consultas ([16](16-centro-de-consultas.md)) y de
  Inscripciones ([07](07-inscripciones.md)) para buscar y ordenar sin recalcular en cada consulta.
  No se editan directo.
- `student_grade_access` — **bloqueo del acceso del representante a notas y boletas**
  (PK `student_id`): `school_id`, `is_blocked`, `reason`. No es una columna de `students` a
  propósito: el representante tiene `UPDATE` sobre `students` sin restricción de columnas y
  podría desbloquearse solo. Ver [09-notas](09-notas-y-boletas.md).
- Vínculos: `enrollments` (año/sección, ver [07](07-inscripciones.md)),
  `student_schools`/`student_concept_balances`/`student_payment_plans`
  (ver [12-pagos](12-pagos.md)).

## Bloqueo de notas y boletas
El usuario escolar puede impedir que el representante vea las notas y descargue la boleta de un
estudiante concreto. El interruptor está en **cuatro sitios**, todos sobre `student_grade_access`
y con el mismo componente `StudentGradeAccessToggle`:

1. Ficha de la familia (`ViewFamilyModal`), junto al selector de estado del estudiante.
2. Centro de Consultas (`/registros/centro-consultas`), pestaña Búsqueda avanzada → Estudiantes → columna Acciones.
3. `/notas/consulta` → pestaña "Visibilidad para Representantes", como lista de todos los
   estudiantes inscritos en el año escolar.
4. Lista de familias (`/registros/familias`) → columna Acciones, ícono de candado: abre
   `FamilyGradeAccessDialog` con los estudiantes de esa familia, porque el bloqueo se decide por
   estudiante y no por familia (una familia puede tener varios hijos y bloquearse solo uno).

El bloqueo aplica a **todos los años escolares y momentos**, se evalúa en RLS y tiene prioridad
sobre la publicación por momento. Es independiente del `status` del estudiante
(`active`/`suspended`/…), que sigue rigiendo la inscripción y la morosidad.

## Reglas de negocio
- **Cambio de familia:** el estudiante se lleva lo que cuelga de su `id` (inscripciones, notas,
  asistencias, plan de pago, saldos, pagos individuales, bloqueo de notas). Los pagos hechos como
  familia y el saldo a favor se quedan en la familia anterior. Desde ese momento lo ve la cuenta
  de la nueva familia y deja de verlo la anterior. Detalle en
  [03-familias-y-representantes](03-familias-y-representantes.md).
- La descarga de planilla desde representante usa la configuración del colegio
  (`enrollment_planilla_sections`, `planilla_general_config`) y no bloquea por campos
  opcionales vacíos (ver [07-inscripciones](07-inscripciones.md)).

## Archivos clave (código)
- `src/pages/representative/StudentsList.tsx`
- `src/pages/school/AddStudent.tsx` — alta y edición (school), con `FamilyTransferCard`.
- `src/lib/students/createStudent.ts` — llamada que da de alta al estudiante, con pruebas.
- `src/components/students/StudentGradeAccessToggle.tsx` + `src/hooks/useStudentGradeBlock.ts`

## Configuración relacionada
- El **formulario de estudiantes** se edita en Formularios
  (`/school/configuraciones/formularios/estudiantes`) — ver [15-configuracion-colegio](15-configuracion-colegio.md).
- La **planilla de inscripción** se configura en
  `/school/configuraciones/inscripcion-campos` — ver [08-planillas](08-planillas.md).

## Por documentar
- Ciclo de vida del estudiante (inscripción → año escolar → sección → notas).
