# Tutoriales dentro de la app (próximo a desarrollar)

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).

> ⏳ **Estado: diseño, nada construido.** Definido el 2026-12-20. Es la **etapa 1** de la hoja de
> ruta de [21-modulo-ia](21-modulo-ia.md): primero tutoriales, después el chat de ayuda y después el
> Módulo IA.

## Resumen
Cada pantalla del colegio tiene su tutorial: la primera vez que se entra, aparece una ventana con
un mensaje y uno o varios videos que explican la pantalla. El primero es el de **bienvenida**, en
el panel de inicio, con los videos de configuración inicial. Se puede marcar como **completado**,
**saltar** o **cerrar** para verlo después, y volver a abrirlo cuando se quiera.

Orden de despliegue: **school** primero, luego **teacher** y **representative**. **admin no lleva
tutoriales.**

## Roles involucrados
- **school** (dueño y sub-usuarios) — primer rol con tutoriales.
- **teacher** y **representative** — segunda tanda.
- **admin** — no ve tutoriales; en el futuro, gestiona el catálogo y ve el avance por colegio.

## Casos de uso
- Un colegio nuevo entra por primera vez a su panel: aparece la **bienvenida** con el mensaje de
  SAT Escolar y los videos de configuración (Años y Secciones, Formularios, Usuarios y Permisos…).
- La secretaria entra por primera vez a **Registro de Pagos**: aparece el tutorial de esa pantalla.
- Pulsa **Completado**: no vuelve a aparecer y queda marcado como visto.
- Pulsa **Saltar**: no vuelve a aparecer, queda marcado como saltado.
- Pulsa **Cerrar** (o Esc, o fuera de la ventana): se cierra por ahora y vuelve a salir la próxima
  vez que entre a esa pantalla.
- Quiere verlo otra vez: botón **"Ver tutorial"** (icono de ayuda) en la cabecera de la pantalla.
- Un sub-usuario sin permiso de Pagos nunca entra a esas pantallas, así que nunca ve sus
  tutoriales.
- El colegio no tiene el módulo de Pagos: la pantalla muestra el overlay de módulo bloqueado
  ([19-modulos](19-modulos.md)) y **no** abre el tutorial encima.

## Experiencia y diseño
Moderno, pero dentro del orden gráfico actual de la app (shadcn/ui, Tailwind, mismos colores,
tipografía y radios). No es una pieza aparte: tiene que verse como parte de SAT Escolar.

- **Ventana** (`Dialog` de shadcn) centrada, ancho cómodo para video 16:9, esquinas redondeadas,
  sombra suave, fondo oscurecido con desenfoque leve.
- **Cabecera:** icono de la sección (los mismos de `AppSidebar.tsx`), título y una línea de
  subtítulo. Botón **X** = Cerrar.
- **Cuerpo:** mensaje corto y el video. Si hay varios videos (bienvenida), un indicador de pasos
  (puntos o "2 de 5"), con Anterior / Siguiente y el título de cada video.
- **Pie:** **Saltar** (botón secundario, a la izquierda) y **Completado** (botón principal, a la
  derecha). En la bienvenida, *Completado* aparece al llegar al último paso; antes es *Siguiente*.
- Videos **sin autoplay con sonido**; controles nativos; póster con la primera imagen.
- Animación de entrada sutil; respetar `prefers-reduced-motion`.
- Responsive: en móvil ocupa casi toda la pantalla y el video va a lo ancho.
- Accesible: foco atrapado en la ventana, Esc cierra, botones con texto (no solo iconos).
- Textos en español, centralizados (convención del repo).

## Datos / Tablas (propuesta)
- **`tutorials`** — catálogo global (no por colegio), lo carga una migración y más adelante el admin:
  `id`, `key` (slug, ej. `school.payments.register`), `role` (`school` | `teacher` |
  `representative`), `route` (ej. `/pagos/registro`), `title`, `message`, `steps` (jsonb: lista de
  `{ title, description, video_url, poster_url }`), `module_key` (opcional), `sort_order`,
  `is_active`, `created_at`, `updated_at`.
- **Estado de cada tutorial**, con la forma pedida: **una fila por colegio y por tutorial**, creada al
  crear el colegio, con estado inicial *no visto*:
  - `school_tutorial_status` (`school_id`, `tutorial_id`, `status`: `pending` | `completed` |
    `skipped`, `updated_by`, `updated_at`); PK (`school_id`, `tutorial_id`).
  - Trigger `AFTER INSERT` en `schools` que inserta una fila `pending` por cada tutorial activo
    (el alta de colegio es un insert directo desde `src/pages/admin/SchoolForm.tsx`).
  - Trigger `AFTER INSERT` en `tutorials` que inserta la fila `pending` en **todos** los colegios, para
    que un tutorial nuevo también salga a los colegios existentes.
  - Migración de relleno para los colegios que ya existen.
- Funciones de trigger: `SECURITY DEFINER` con las reglas de [CONVENTIONS](CONVENTIONS.md)
  (`SET search_path = ''`, `REVOKE ALL … FROM PUBLIC, anon`, sin `GRANT` a nadie).
- RLS: `tutorials` lo lee cualquier `authenticated`; el estado lo lee y actualiza solo el personal
  de **su** colegio (`private.my_staff_school_ids()`), solo la columna de estado. El admin lee todo.

### ⚠️ Decisión pendiente: estado por colegio o por usuario
Con el estado **por colegio**, cuando una persona completa o salta un tutorial, **nadie más de ese
colegio lo vuelve a ver**:
- En `school` puede servir para el dueño, pero un sub-usuario nuevo (otra secretaria) no verá los
  tutoriales que ya marcó otra persona.
- En `teacher` y `representative` no funciona: el primer docente que complete un tutorial se lo
  quita a todos los demás docentes del colegio, y lo mismo con cientos de representantes.

Alternativa recomendada: **estado por usuario** (`user_tutorial_status`: `user_id`, `school_id`,
`tutorial_id`, `status`, `updated_at`; PK `user_id` + `tutorial_id`). *Sin fila = no visto*, así que
no hace falta crear filas al crear el colegio: sirve igual para colegios nuevos, colegios
existentes, usuarios nuevos y tutoriales nuevos. El admin puede ver el avance agregado por colegio.
También se pueden combinar: por usuario para mostrar, y un resumen por colegio para el admin.

## Catálogo inicial

### school
| Pantalla | Ruta | Contenido |
|---|---|---|
| **Bienvenida** | `/school/dashboard` | Mensaje de bienvenida + videos de configuración: Años y Secciones, Formularios, Planilla de Inscripción, Usuarios y Permisos, Carnet, Templates de Correo (y Config. Pagos / Notas si el colegio tiene esos módulos) |
| Familias | `/registros/familias` | |
| Inscripciones | `/inscripciones` | |
| Docentes | `/registros/docentes` | |
| Centro de Consultas | `/registros/centro-consultas` | |
| Áreas / Asignación de Áreas | `/registros/areas`, `/registros/asignacion-areas` | |
| Notas y Boletas | `/notas/consulta` | |
| Planillas | `/planillas` | |
| Supervisión de Aulas | `/school/aula-virtual/supervision` | |
| Asistencias (escáner, registro, dashboard) | `/utilidades/escaner-qr`, `/utilidades/asistencias`, `/utilidades/asistencias-dashboard` | |
| Pagos (dashboard, registro, estado de cuenta, morosos, ingresos, reporte) | `/pagos/*` | |
| Nómina (nómina, registro, beneficiarios, retenciones, correos) | `/pagos/nomina/*` | |
| Gestión de Correos | `/utilidades/correo` | |
| Ajustes (Notas, Formatos, Config. Pagos, Morosidad, Nómina) | ver `AppSidebar.tsx` | |

### teacher (segunda tanda)
Bienvenida (`/teacher/dashboard`), Áreas (`/teacher/materias`), Registrar notas
(`/teacher/materias/:assignmentId/notas`), Diagnóstico, Aula Virtual, Carnet, Asistencias.

### representative (segunda tanda)
Bienvenida (`/representative/dashboard`), Estudiantes, Representantes, Datos de la familia, Pagos,
Notas del estudiante.

## Videos
- Se producen con el colegio demo (ver datos de prueba en [PENDIENTES](../PENDIENTES.md)) y el
  proyecto de Remotion (`tmp-videos-demo`).
- Se guardan en S3 (ya existe `s3-sign-upload`), no en el bundle: son pesados.
- Un tutorial puede salir sin video al principio (solo mensaje y pasos) y sumar el video después.

## Relación con lo que sigue
- El mensaje y los pasos de cada tutorial son también la **guía de usuario** que usará el chat de
  ayuda (etapa 2): se escriben una sola vez. Ver [21-modulo-ia](21-modulo-ia.md).
- El área `/ayuda` puede listar todos los tutoriales del rol para verlos cuando se quiera.

## Archivos clave (previstos)
- `src/lib/tutorials/` — reglas puras (qué tutorial toca en una ruta, con módulo y estado), con tests.
- `src/hooks/useTutorial.ts` — catálogo + estado con React Query.
- `src/components/tutorials/` — `TutorialDialog`, `TutorialSteps`, `TutorialVideo`, `TutorialButton`.
- Montaje en `DashboardLayout`, que ya conoce la ruta, el rol y los módulos.
- Migración con tablas, RLS y triggers.

## Por decidir
- Estado por colegio (como se pidió) o por usuario (recomendado). Ver arriba.
- Si *Cerrar* vuelve a mostrar el tutorial en la próxima visita (propuesto) o solo en la próxima
  sesión.
- Pantalla de admin para editar el catálogo y ver el avance por colegio (puede esperar).
