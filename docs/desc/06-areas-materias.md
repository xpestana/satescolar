# Áreas / materias y su asignación

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** se habilita con cualquiera de `grades`, `virtual_classroom` o `attendance` (`TEACHING_MODULES`). Ver [19-modulos](19-modulos.md).

## Resumen
Definición de las áreas (materias) del colegio y su asignación a docentes/secciones.
El docente ve las áreas que tiene asignadas.

## Roles involucrados
- **school** — define áreas (`subjects.view`) y las asigna (`subjects.manage`).
- **teacher** — ve sus áreas asignadas.

## Casos de uso
- El colegio crea sus áreas/materias y define cómo se evalúan y muestran.
- El colegio asigna un área a un docente para una sección y año escolar concretos.
- El docente ve las áreas que tiene asignadas y trabaja sobre ellas.

## Concepto central: la "asignación" (`subject_teacher_assignments`)
La tabla **`subject_teacher_assignments`** es el **eje del sistema académico**: representa
la tupla **docente × área × sección × año escolar**. Casi todo lo académico cuelga de ella:
plan de evaluación, notas, aula virtual y (parcialmente) asistencias referencian el
`assignment_id`. Verlo así ayuda a entender [09-notas](09-notas-y-boletas.md),
[11-aula-virtual](11-aula-virtual.md) y [10-asistencias](10-asistencias.md).

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Áreas | school | `/registros/areas` | `subjects.view` | ABM de áreas/materias. |
| Asignación de áreas | school | `/registros/asignacion-areas` | `subjects.manage` | Asignar áreas a docentes/secciones. |
| Mis áreas | teacher | `/teacher/materias` | — | Áreas asignadas al docente, filtradas por año escolar. |

## Rutas (frontend)
- `/registros/areas`
- `/registros/asignacion-areas`
- `/teacher/materias`

## Endpoints / Edge Functions
- CRUD directo a tablas vía RLS (sin Edge Function propia).

## Datos / Tablas (Supabase)
- `school_subjects` — áreas/materias del colegio: `name`, `abbreviation`, `subject_type`,
  `evaluation_type`, `display_order`, `show_in_planilla`, `show_in_report_card`,
  `is_suspended`.
- `subject_teacher_assignments` — asignación **docente × área × sección × año**:
  `teacher_id`, `subject_id`, `section_id` (nullable), `school_year_id`, `is_suspended`,
  `is_main_report`, `report_title` (título de esa parte en la boleta de primaria; ver abajo).
- `evaluation_plan_items` — plan de evaluación por asignación: `momento` (lapso),
  `percentage`, `description`, `display_order` (ver [09](09-notas-y-boletas.md)).
- `gcrp_assignment_students` — estudiantes vinculados a una asignación (grupos/GCRP).
  Una asignación GCRP no tiene sección (`section_id = null`). La casilla de la columna principal
  (`is_main_report`) decide qué grupo GCRP sale en la boleta de secundaria (ver [09](09-notas-y-boletas.md)).

## Mis Áreas del docente (`/teacher/materias`)
`TeacherSubjects` muestra **un solo año escolar a la vez**: un selector arriba (por defecto el año
activo; si el docente no tiene áreas allí, el más reciente que sí tenga) y un único selector de
momento para toda la pantalla. Antes se listaban seguidas las tarjetas de **todos** los años, lo
que obligaba a bajar mucho en cuanto el docente acumulaba años.

Debajo de las tarjetas hay un **historial de los otros años** (los que no está viendo) con, por
cada uno: cuántas áreas tiene, cuántas con plan de evaluación cargado (en cualquier momento) y
cuántas con notas cargadas (`student_grades`). Tocar una fila cambia el año seleccionado.

> El estado "con plan" de **las tarjetas** es el del momento seleccionado; el del **historial** es
> "tiene plan en algún momento", que es lo útil para saber si ese año quedó a medias.
> El conteo de notas se resuelve con peticiones `head` + `count` por asignación, así que el
> historial no descarga ninguna fila de `student_grades`.

## Especialistas en la misma área del grado (`report_title`, desde el 22/12/2026)
En primaria un colegio puede tener una sola área por grado ("1er Grado", "III Nivel"…) y asignar en
ella, además de la docente de aula, a los especialistas (Educación Física, Inglés…). Todos comparten la
boleta del alumno:
- la docente de aula lleva **Inf. Principal** (`is_main_report`): su informe va arriba y ella firma;
- cada especialista escribe su parte en su propia asignación, y la boleta la agrega debajo. Nadie
  edita el texto de otro (RLS de `primary_final_reports` por asignación).
- **Título en la boleta:** columna de `/registros/asignacion-areas`. Vacío = nombre del área; con
  texto, esa parte de la boleta se titula así ("Educación Física" en vez de repetir "1er Grado").
  Se guarda al salir del campo; escribir el nombre del área o dejarlo vacío lo borra. Máx. 80 caracteres.
- Código: `src/lib/assignmentReportTitle.ts` (con pruebas), usado en
  `fetchAssignmentsAndReports` de `src/lib/primaryDescriptiveBoleta.ts`. Migración
  `20261222140000_assignment_report_title.sql`.
- Solo cambia el título de la boleta descriptiva; Mis Áreas, planillas y notas siguen mostrando el
  nombre del área.

## Reglas de negocio
- Un área puede ocultarse en planilla y/o boletín (`show_in_planilla`,
  `show_in_report_card`) y suspenderse sin borrarla (`is_suspended`).
- La asignación siempre está acotada a un **año escolar**; al cambiar de año se crean
  asignaciones nuevas.
- `evaluation_type` / `subject_type` definen cómo se evalúa/clasifica el área.

## Archivos clave (código)
- `src/pages/school/...` (Áreas y Asignación de Áreas) — ⏳ confirmar nombres exactos.
- `src/pages/teacher/TeacherSubjects.tsx` (Mis áreas: selector de año + historial de otros años).

## Por documentar
- Valores posibles de `subject_type` y `evaluation_type`.
- UI exacta de asignación y su relación con `gcrp_assignment_students`.
