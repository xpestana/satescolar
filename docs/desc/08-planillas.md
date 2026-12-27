# Planillas

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** mixto. Planilla de inscripción, constructor y Datos comunes: Registro. Sábana: `grades`. Resumen Final, Certificación de Notas y códigos/RFRE: `ministry_forms`. Ver [19-modulos](19-modulos.md).

## Resumen
Generación y configuración de planillas (formatos de datos/listados) del colegio.

## Roles involucrados
- **school** — genera y configura planillas (permiso `planillas.config`).
- **representative** — puede descargar la planilla de inscripción de sus estudiantes
  (lectura de config vía RLS; ver migraciones de políticas en
  `enrollment_planilla_sections` y `planilla_general_config`).

## Casos de uso
- El colegio configura la **planilla de inscripción**: qué campos se muestran, en qué
  secciones, con qué firmas y cabecera.
- El colegio ajusta el **modal de inscripción** (campos visibles al inscribir).
- Se genera/imprime la planilla de inscripción de un estudiante con ese formato.
- El **representante** descarga la planilla desde **Mis Estudiantes**
  (`/representative/estudiantes` → menú Descargas → Planilla de Inscripción), con el
  mismo comportamiento que el colegio: sin bloqueo por campos opcionales vacíos.

## Configuración de Planillas (`/school/configuraciones/inscripcion-campos`)
Pantalla `EnrollmentDisplayConfig` ("Configuración de Planillas") con **3 pestañas**:
- **Modificaciones Generales** — ajustes globales de presentación.
- **Modal de Inscripción** — qué campos (`form_fields`) se muestran/ocultan en el modal
  de inscripción y su comportamiento.
- **Planilla de Inscripción** — armado de la planilla imprimible: secciones
  (`enrollment_planilla_sections`), bloques de firma (`planilla_signature_blocks`) y
  configuración general de la planilla (`planilla_general_config`, ej. cabecera/logo).

> Nota: las **líneas de firma** de algunas boletas (estilo `simple`) también se toman de
> aquí (Planillas → Configuración General) — ver [09-notas](09-notas-y-boletas.md).

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Planillas | school | `/planillas` | `planillas.config` | Generación de planillas (sábana, resumen final, etc.). |
| Config. planillas | school | `/school/configuraciones/inscripcion-campos` | `planillas.config` | Campos/estructura de la planilla de inscripción. |
| Descargar planilla inscripción | school | `/inscripciones` | `enrollments.view` | PDF por estudiante desde menú de acciones. |
| Descargar planilla inscripción | representative | `/representative/estudiantes` | — | PDF por estudiante desde menú Descargas. |

> **Sábana de notas y GCRP** (`GradeSheets.tsx`, reglas puras en `src/lib/sabana-rules.ts`):
> - salen las áreas de la sección y **todos** los grupos GCRP en que estén sus alumnos, siempre que el
>   área tenga **Mostrar en Planillas** (`show_in_planilla`); un área con el interruptor apagado no sale
>   ni cuenta para nada;
> - varios grupos GCRP de una misma área comparten **una sola columna**; cada alumno lleva la nota de
>   su grupo;
> - **el GCRP nunca afecta el promedio ni la posición** (igual que en la boleta); sí cuenta en
>   *reprobadas* si la nota es menor de 10.

## Rutas (frontend)
- `/planillas`
- `/school/configuraciones/inscripcion-campos` (pestañas: Generales / Modal / Planilla)
- `/inscripciones` (descarga school)
- `/representative/estudiantes` (descarga representative)

## Endpoints / Edge Functions
- CRUD directo a tablas vía RLS. Subida de imágenes vía `s3-sign-upload`.
- Generación PDF planilla inscripción: cliente (`downloadPlanillaInscripcion`).

## Datos / Tablas (Supabase)
- `enrollment_display_config` — configuración de visualización de la inscripción.
- `enrollment_planilla_sections` — secciones de la planilla de inscripción.
- `planilla_signature_blocks` — bloques/líneas de firma.
- `planilla_general_config` — configuración general (cabecera, logo, etc.).
- `form_fields` — campos disponibles (compartidos con Formularios, ver [15](15-configuracion-colegio.md)).
- Geo (referencia): `states`, `municipalities`, `cities`, `parishes`.

## Reglas de negocio
- La planilla se arma a partir de `form_fields` + secciones + firmas configuradas.
- Las líneas de firma configuradas aquí se reutilizan en boletas estilo `simple`.
- La descarga no exige que todos los campos de la planilla estén llenos; los vacíos se
  muestran como `"No registrado"` en el PDF.
- **RLS de lectura del representante:** el representante lee vía políticas `SELECT`
  (patrón `family_schools` + `families`) las tablas `enrollment_planilla_sections`,
  `planilla_general_config`, `planilla_signature_blocks` y `form_fields`. Con esto su planilla
  se genera **idéntica a la de school** (mismos labels configurados y bloques de firma). Ver
  migraciones `20260221231522` (sections/config) y
  `20260710120000_add_representative_planilla_signature_rls` (firmas + form_fields).

## Archivos clave (código)
- `src/pages/school/EnrollmentDisplayConfig.tsx`
- `src/pages/school/EnrollmentsList.tsx` — descarga planilla (school)
- `src/pages/representative/StudentsList.tsx` — descarga planilla (representative)
- `src/lib/export-utils.ts` — `downloadPlanillaInscripcion`
- `src/lib/imageShrink.ts` — reduce logo y fotos a 300 px (se imprimen a 2 cm): el PDF pasa de decenas de MB a menos de 0,5 MB
- `src/components/planilla/...`, `src/components/planillas/...`

## Resumen Final (`/planillas` → pestaña Resumen Final)
Configuración por sección + parte (partes de 35 alumnos) en `resumen_final_config`.
- **Bachillerato (1er–6to Año):** tipo de planilla 31059 (sin mención) / 31060 (con mención),
  observaciones, profesor, cédula y editor de nombres/siglas de materias
  (`resumen_final_subject_overrides`).
- **Primaria (1er–6to Grado):** planilla propia, formato **RR-DEA-06-04** (Legal largo
  25.5 × 37 cm, Arial 10, logo MPPE nuevo). En lugar del tipo 31059/31060 se edita el
  **Código (COD)** (por defecto `21000`, guardado en `tipo_planilla`, texto libre), más
  observaciones, profesor y cédula. No lleva nombres de materias.
  - Máximo **20 estudiantes por hoja** (bachillerato: 35); si hay más, la sección se divide en partes.
    Siempre se imprimen 20 filas. Estudiantes ordenados **de menor a mayor por el número de cédula**,
    sin mirar el tipo ni los puntos (`compareByPrimariaCedula`); los que no tienen cédula van al final.
    El orden se aplica antes de repartir en partes.
  - **Tipo de documento:** la cédula del estudiante se imprime **con `V`** en lugar del tipo guardado
    (CE, E o sin tipo): `CE-11912910676` → `V 11912910676` (`formatPrimariaCedula`). **Excepción: el
    pasaporte se queda con `P`** (`P-DA088636` → `P DA088636`). Solo en esta planilla; la cédula de la
    docente conserva su tipo real (`formatDocumentWithType`).
  - **Casillas vacías:** ver *Rellenos de casillas vacías* más abajo (iguales en bachillerato).
  - Tabla 1: N°, cédula ("V 123…"; V salvo pasaporte "P …"), lugar de nacimiento, EF, sexo, fecha, **resultados A–E** y **P.**
    Todas las casillas llevan `*`; el literal de la **definitiva final** (`primary_final_reports`,
    `momento = 0`) se marca con `X`. La columna **P.** lleva la **nota numérica de esa misma definitiva** (`literal_numerico`, redondeada a entero, "09" si tiene un dígito); sin nota, `*`. Literal y nota salen del mismo registro (`pickPrimariaFinalResults`).
    Fila TOTAL con el conteo por literal y, en **P.**, la suma de esos conteos (`sumPrimariaLiteralTotals`).
  - Tabla 2: N°, apellidos y nombres (mismo orden). Luego docente (configurado; si está vacío,
    el docente de la asignación principal), observaciones, fechas y firmas.
  - Con varias partes, el **COD y la docente se comparten** en toda la sección: al guardar una parte
    se copian a las demás. **Las observaciones son propias de cada parte.**
  - **CDCEE** = campo "Zona Educativa" de Planillas → Datos comunes.
- **Fecha de remisión y número de registro** (primaria y bachillerato 31059/31060), por sección
  y parte en `resumen_final_config` (`fecha_remision` date, `numero_registro` text):
  - **Fecha de remisión:** por defecto **31-07 del año de cierre** del año escolar (2025-2026 →
    31-07-2026); el colegio puede cambiarla en el panel de la sección. `NULL` = la de por defecto.
    Reglas en `src/lib/resumen-final-remision.ts`. Solo aplica al Resumen Final (la *Fecha de
    Remisión* de Datos comunes no se usa aquí).
  - **Número de registro:** texto libre (formato habitual `01-2026`), centrado debajo de la última
    línea de la planilla. Vacío = no se imprime. En bachillerato su alto entra en el cálculo de la
    hoja; además la hoja nunca pasa el máximo de Word (22").
  - En primaria con varias partes, ambos son **propios de cada parte** (como las observaciones).
- **EF (entidad federal)** (primaria y bachillerato): si `pais_nacimiento` existe y no es Venezuela,
  siempre **`EX`** (`isBornAbroad` en `src/lib/birthCountry.ts`). Si no, la sigla del estado de
  nacimiento (`states.acronym`); como respaldo el campo `entidad_federal` o las dos primeras letras
  del estado. Sin país guardado se asume Venezuela, igual que el formulario.
- **Rellenos de casillas vacías** (fila sin estudiante o dato sin registrar), iguales en primaria y
  bachillerato 31059/31060 — `PLANILLA_EMPTY` / `orPlanillaEmpty` en `src/lib/resumen-final-text.ts`:
  cédula, lugar de nacimiento, apellidos y nombres `*****`; EF, día y mes `**`; año `****`;
  sexo `*` (en primaria también resultados A–E y P. sin nota). **Los rellenos van centrados** aunque la
  columna alinee a la izquierda cuando hay dato (`isPlanillaPlaceholder`). En bachillerato, las
  **notas vacías** de las materias (y GP en la 31059) llevan `**`; la columna GRUPO queda en blanco.
- **Totales por área (bachillerato):** *Aprobados* / *No Aprobados* se cuentan con el **Estado**
  que el colegio marca en la Definitiva Final de cada materia (`final_grades.final_status`,
  `momento = 0`: `aprobado` / `no_aprobado`), no con la nota; vale igual para materias literales.
  Sin Estado, *No Cursante* o *PP* no suman a ninguno de los dos (PP pendiente de definir).
  *Asistentes* / *Inasistentes* son **cantidades de estudiantes**: cada inscrito es Asistente salvo
  que el colegio lo marque Inasistente en la Definitiva Final de la materia
  (`final_grades.is_final_absentee`, `momento = 0`; por defecto `false`). Un marcado Inasistente
  cuenta como inscrito aunque no tenga nota, así **Inscritos = Asistentes + Inasistentes**. Antes se
  sumaban los días de asistencia de cada estudiante (salían cifras como 1006). Ver
  `src/lib/resumen-final-subject-totals.ts`.
- **V. Profesores por Áreas (bachillerato):** la columna **Firma** lleva su ancho base (2 columnas de
  materia) más el **15% del ancho de "Áreas de Formación"** (`FIRMA_SHARE_FROM_AREA` en
  `src/lib/resumen-final-profesores-curso.ts`), para que quepa la firma a mano. En la 31059 un nombre
  de área largo (p. ej. "Geografía, Historia y Soberanía Nacional") puede ocupar dos líneas.
- Archivos: `src/components/planillas/resumen-final/ResumenFinalTab.tsx`,
  `src/hooks/useResumenFinalConfig.ts`, `src/lib/resumen-final-level.ts` (nivel y filas por parte),
  `src/lib/resumen-final-docx*.ts` (bachillerato), `src/hooks/useResumenFinalPrimariaDocxData.ts`,
  `src/lib/resumen-final-primaria.ts` y `src/lib/resumen-final-primaria-docx.ts` (primaria).

## Certificación de Notas (`/planillas` → pestaña Certificación de Notas)
Captación de los datos de la **Certificación de Calificaciones EMG** (1er–5to año) de un
estudiante y descarga de la planilla en Word, en formato **31059** (sin mención) o **31060** (con
mención).

- **Formato 31059 / 31060** — se elige a mano arriba de la pestaña. Como en el Resumen Final, **los
  datos son los mismos** (un solo documento por estudiante) y solo cambia el formato que se imprime.
  Cada formato tiene su **propio código**, para que un cambio en uno no toque al otro:
  `grade-certificate-31059-print.ts` + `grade-certificate-31059-docx.ts` y
  `grade-certificate-31060-print.ts` + `grade-certificate-31060-docx.ts`; `grade-certificate-docx.ts`
  solo elige cuál usar y `grade-certificate-formats.ts` da a la pantalla las áreas y textos por defecto.
  El formato elegido cambia: las áreas por defecto de un año vacío, el bloque extra del editor
  (31059: Orientación y Convivencia + Grupo GCRP; 31060: Innovación Tecnológica y Productiva +
  Orientación Vocacional) y el Word que se descarga.

- **Quién aparece:** cualquier estudiante con alguna inscripción en una sección de `1_ano`…`5_ano`
  del colegio, en cualquier año escolar (activos, egresados, retirados). 6to año queda fuera.
  Buscador por nombre o cédula, sin acentos ni mayúsculas.
- **Los datos son propios de la certificación y no dependen de `final_grades`**: un estudiante puede
  haber cursado años en otro plantel, así que todo se edita a mano. Un registro por estudiante en
  `grade_certificates` (documento JSON que se guarda completo):
  - **Instituciones donde cursó** — texto libre (denominación, localidad, E.F.), hasta 5; el N° es
    su posición. Al quitar una, las notas que la usaban quedan sin institución.
  - **Plan de estudio** — por año: área de formación, nota, T-E (por defecto `F`), mes, año e
    institución. La nota en letras se calcula (`gradeInWords`). Un año sin notas muestra las **7 áreas
    por defecto** (`DEFAULT_CERTIFICATE_SUBJECTS`) con `**`; al escribir en una pasan a ser filas reales.
  - **Orientación** (literal por año): la 31059 la imprime como Orientación y Convivencia y la 31060
    como Orientación Vocacional. **Grupo GCRP** (nombre + literal, solo 31059) e **Innovación
    Tecnológica y Productiva** (nota, T-E, mes, año e institución, solo 31060), por año. Las
    certificaciones guardadas antes de la 31060 leen la innovación vacía.
  - **Observaciones** y **fecha de expedición** (vacía = el día en que se genere).
- **Sincronizar notas** — trae la **definitiva final** (`final_grades`, `momento = 0`) de las
  inscripciones del estudiante. El usuario elige qué traer; cada materia indica *Nueva*, *Actualiza*,
  *Sin cambios* o *Sin definitiva*. Reglas (`src/lib/grade-certificate-sync.ts`):
  - Empareja por la materia de origen (`sourceSubjectId`) y, si no, por nombre (sin acentos ni
    mayúsculas). Lo que coincide se **pisa (nombre y nota)**; lo demás no se toca.
  - Nota igual que el Resumen Final (`formatResumenFinalGrade`: definitiva + ajuste, entero, "09").
    Mes `07`, año = año de cierre del año escolar (2025-2026 → 2026). Conserva el T-E ya escrito.
  - `regular` → área; `orientacion` → literal del año. En la **31059** `gcrp` → grupo + literal e
    `innovacion_tecnologica_productiva` queda fuera. En la **31060** no hay grupo: por cada año el
    diálogo pregunta de dónde sale la **Innovación Tecnológica y Productiva** (materia de
    `innovacion_tecnologica_productiva` o un `gcrp`; sugiere la de Innovación con definitiva) y la
    nota se escribe en número (`formatResumenFinalGrade` numérica). Quedan fuera las materias
    suspendidas y las de `show_in_planilla = false`.
  - Las notas se asignan a **"mi plantel"** (`isOwnSchool`); si no está en las instituciones se crea
    con Datos comunes (nombre, municipio, sigla del estado).
  - En un año repetido se listan ambas inscripciones y viene marcada la más reciente.
- **Guardado:** todo (incluida la sincronización) va a un borrador; nada llega a la base de datos
  hasta pulsar **Guardar**. Avisa al cambiar de estudiante o cerrar con cambios pendientes.
- **Datos de la certificación** (una vez por colegio, `planilla_general_config.grade_certificate_config`):
  CDCEE (31059), lugar de expedición, director(a) del CDCEE / Zona Educativa y su cédula (sección VIII
  de ambos formatos), y en pestañas **Cabecera 31059 / 31060** el **título** y el **plan de estudio** de
  cada formato (vacíos = los del formato; aparte de la mención del Resumen Final). No tocan Datos
  comunes; CDCEE y lugar vacíos caen en la entidad federal de Datos comunes. La **Zona Educativa** de la
  31060 sale de Datos comunes (`zona_educativa`).
- **Datos del estudiante** (cédula, apellidos, nombres, fecha y lugar de nacimiento): se leen de la
  ficha (`students.form_data`) y no se editan aquí; la pestaña avisa de los que faltan.
- **Descargar Word {formato}** (botón de la barra de guardado, por estudiante): genera el `.docx` en el
  navegador con la librería `docx`, replicando el formato oficial. Ambos formatos usan la misma hoja
  (24,5 × 36,5 cm), márgenes, logo y tipografía (Arial 10 etiquetas, 8 encabezados, 7 celdas).
  Solo se habilita **sin cambios pendientes**: imprime lo guardado.
- **31059:**
  - `buildCertificate31059PrintModel` (`src/lib/grade-certificate-31059-print.ts`) resuelve todo a texto: rellenos
    de asteriscos (`CERTIFICATE_EMPTY`: instituciones `********`, orientación `**********`, grupo
    `***************`, celdas `**`), 7 áreas por defecto en los años sin notas, nota en letras, N° de
    institución, y siempre 5 filas de instituciones (1–2 a la izquierda, 3–5 a la derecha).
  - Cabecera, director y cédula salen de Datos comunes. **Lugar y fecha de expedición:** lugar
    configurado (o la entidad federal) + la fecha de expedición guardada (o la de hoy, hora de Caracas).
  - `src/lib/grade-certificate-31059-docx.ts` solo maqueta. Con más de 22 áreas entre las tres franjas
    (1°–2°, 3°–4°, 5°) las filas se achican (`certificate31059DataRowHeight`) para seguir en una hoja; con
    11 áreas en 3°, 4° y 5° todavía cabe. Las filas vacías de un año no se imprimen.
- **31060** (forma del formato oficial 31060): título `CERTIFICACIÓN DE CALIFICACIONES EMGCT`, plan
  `EDUCACIÓN MEDIA GENERAL MENCIÓN CIENCIA Y TECNOLOGÍA`; II "Institución Educativa o Zona Educativa"
  con Epónimo y Zona Educativa; banda **COMPONENTE GENERAL** y un año por tabla (8 áreas por defecto:
  Lengua y Literatura, Idiomas, Matemática, Educación Física, Biología Ambiente y Tecnología, Física,
  Química, Geografía Historia y Soberanía Nacional); al lado de 5° el **componente de formación
  científica, tecnológica y productiva** (Innovación por año + Orientación Vocacional), y Observaciones
  bajo 5°; VII Institución / VIII Zona Educativa; nota "Timbre fiscal". Las filas de áreas se achican
  pasadas 20 (`certificate31060DataRowHeight`): con las 8 áreas de los 5 años cabe en una hoja.
- Archivo: `Certificacion_de_Notas_<31059|31060>_<APELLIDOS>_<NOMBRES>_<CEDULA>.docx`.
- Archivos: `src/components/planillas/grade-certificate/*` (UI), `src/hooks/useGradeCertificate*.ts`,
  `src/hooks/useCertificateStudentIdentity.ts`, `src/hooks/useOwnSchoolInstitution.ts`,
  `src/lib/grade-certificate*.ts` (documento, sincronización, lista, identidad, impresión y Word),
  `src/lib/grade-in-words.ts`, `src/lib/fetch-all-rows.ts`. Migración
  `20261011120000_create_grade_certificates.sql` (RLS `is_school_staff` + gate `ministry_forms`).

## Por documentar
- Diferencia exacta entre `/planillas` (generación) y la config de inscripción.
- Esquema de `enrollment_display_config` y de las secciones/firmas.
