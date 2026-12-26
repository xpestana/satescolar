# Tutoriales dentro de la app ✅ listo

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).

> ✅ **Estado: listo en producción** (2026-12-21). Todas las pantallas del menú de school, teacher y
> representative tienen su tutorial con videos. Es la **etapa 1** de la hoja de ruta de
> [21-modulo-ia](21-modulo-ia.md).
>
> 🔁 **Mantenimiento:** en cada modificación fuerte de una pantalla hay que revisar su tutorial,
> regrabar el video, subirlo con nombre nuevo y borrar el antiguo. Ver
> [Convenciones §7](CONVENTIONS.md#7-tutoriales-mantenerlos-al-día-obligatorio).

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

## Datos / Tablas
Decidido el 2026-12-20: **estado por usuario**. Con el estado por colegio, el primero que completara
un tutorial se lo quitaba a todos (otras secretarias, todos los docentes, cientos de representantes).

- **`tutorials`** — catálogo global (no por colegio), lo carga una migración y más adelante el admin:
  `id`, `key` (slug, ej. `school.welcome`), `role` (`school` | `teacher` | `representative`),
  `route` (patrón de React Router, ej. `/teacher/materias/:assignmentId/notas`), `title`, `message`,
  `steps` (jsonb: `[{ title, description, video_path, link_to?, link_label?, billing_mode? }]`),
  `module_key` (opcional), `sort_order`,
  `is_active`, `created_at`, `updated_at`. Únicos: `key` y (`role`, `route`).
- **Campos opcionales de cada paso** (desde el 2026-12-20):
  - `link_to` + `link_label`: botón que lleva a otra pantalla (ej. «¿Cómo creo un plan?» →
    `/pagos/configuracion`). Solo rutas internas (`isInternalPath`: una `/`, sin protocolo, sin `//`
    ni `..`); si no, el botón no sale.
  - `billing_mode` (`student` | `family`): el paso solo lo ve el colegio que cobra de esa forma
    (`school_payment_settings.billing_mode`, por defecto `student`). Sirve para Pagos, donde la
    pantalla cambia según el modo. Mientras no se sabe el modo, la ventana no se abre sola.
- **`user_tutorial_status`** — `user_id`, `tutorial_id`, `school_id` (desde qué colegio, para el
  resumen del admin), `status` (`completed` | `skipped`), `updated_at`; PK (`user_id`,
  `tutorial_id`). **Sin fila = no visto**: no hace falta crear filas al dar de alta un colegio, un
  usuario o un tutorial nuevo.
- RLS:
  - `tutorials`: lo lee cualquier `authenticated` (activos); solo el admin escribe. `anon` nada.
  - `user_tutorial_status`: cada usuario lee, crea, cambia y borra **sus** filas, y solo con un
    `school_id` al que pertenece (staff, docente o familia) o null. El admin lee todo. `anon` nada.
  - Sin funciones `SECURITY DEFINER` ni triggers nuevos (salvo `updated_at`).
- Bucket `tutorials` de Supabase: lo crea la migración pero ya no se usa (los videos están en S3,
  ver «Videos»). Público para leer por URL, sin políticas en `storage.objects`.
- Probado en dev el 2026-12-20 (9 casos: propio sí, ajeno no, otro colegio no, catálogo solo lectura,
  anon nada, bucket sin listado).

## Catálogo inicial

### school
| Pantalla | Ruta | Contenido |
|---|---|---|
| **Bienvenida** | `/school/dashboard` | Mensaje de bienvenida + videos de configuración: Años y Secciones, Formularios, Planilla de Inscripción, Usuarios y Permisos, Carnet, Templates de Correo (y Config. Pagos / Notas si el colegio tiene esos módulos) |
| **Familias** ✅ prod | `/registros/familias` | 6 videos: familia nueva, agregar representante o estudiante, ver y corregir, acceso (contraseña o bienvenida), bloquear notas, buscar |
| **Inscripciones** ✅ prod | `/inscripciones` | 5 videos: inscribir, por qué no deja inscribir (enlace a Planilla de Inscripción), pendientes, menú de la fila, lista y exportar. 2026-12-26: el paso de la lista menciona el filtro de sección (el video aún no lo muestra) |
| **Docentes** ✅ prod | `/registros/docentes` | 5 videos: docente nuevo, ver y corregir, acceso, suspender, lista y exportar |
| **Centro de Consultas** ✅ prod | `/registros/centro-consultas` | 5 videos: buscar en todos los campos, acciones de la fila, representantes y docentes, columnas y exportar, estadística de matrícula. 2026-12-26: el paso de búsqueda menciona el filtro de sección (el video aún no lo muestra) |
| **Áreas** ✅ prod | `/registros/areas` | 3 videos: crear, editar y orden, suspender |
| **Asignación de Áreas** ✅ prod | `/registros/asignacion-areas` | 4 videos: asignar, GCRP (estudiantes uno a uno), informe principal, suspender o eliminar |
| **Notas y Boletas** ✅ prod | `/notas/consulta` | 9 videos: consultar el plan del docente, nota de bachillerato (enlace a Ajustes de Notas), ajuste ±1, Definitiva Final, primaria (literal e informe), preescolar (informe), boletas, diagnóstico, visibilidad. Las casillas de nota se guardan al salir: en los videos solo se señalan |
| **Planillas** ✅ prod | `/planillas` | 6 videos: Constructor, plantillas, Sábana de Notas, Resumen Final, Certificación de Notas, datos comunes |
| **Supervisión de Aulas** ✅ prod | `/school/aula-virtual/supervision` | 2 videos: resumen de aulas, buscar |
| **Escáner QR** ✅ prod | `/utilidades/escaner-qr` | 3 videos: lector USB (enlace al diseño del carnet), carnet ya registrado, cámara. La respuesta del escaneo se simula con una persona ficticia: no se guarda nada |
| **Registro de Asistencias** ✅ prod | `/utilidades/asistencias` | 4 videos: consultar, buscar, columnas, exportar. Se graba solo con nombre, cédula y datos de clase visibles (el formulario trae datos de salud) |
| **Dashboard de Asistencia** ✅ prod | `/utilidades/asistencias-dashboard` | 3 videos: período, gráficos, estudiantes con más inasistencias |
| **Registro de Pagos** ✅ prod | `/pagos/registro` | 9 videos cortos, grabados en modo **por familia** (decisión del 2026-12-20: por ahora solo familia): registrar un pago, abono, descuento, exonerar, historial, asignar/cambiar plan, crear plan o cuota (con botón a Configuración de Pagos), reportes de representantes, tasa del día |
| **Dashboard Pagos** ✅ prod | `/pagos` | 4 videos: tarjetas de ingresos, tarjetas de deuda, resumen del día y últimos pagos, USD/Bs |
| **Estado de Cuenta** ✅ prod | `/pagos/estado-cuenta` | 5 videos: año escolar y buscador, resumen, saldos por concepto, descargar recibo, anular pago. Sin imprimir factura: el botón de la impresora se quitó del estado de cuenta (2026-12-20), ya no se entrega factura por ahí |
| **Morosos** ✅ prod | `/pagos/morosos` | 4 videos: la lista, el detalle por hijo, vencimiento por cuota (botón a Configuración de Pagos) y día de corte + recordatorios (botón a Config. Morosidad) |
| **Ingresos** ✅ prod | `/pagos/ingresos` | 4 videos: mes y tarjetas por tipo de cuota, detalle de pagos, filtros por columna, Excel |
| **Reporte de Pagos** ✅ prod | `/pagos/reporte` | 6 videos: tarjetas y orden, buscador y filtros avanzados, detalle de la factura, recibo PDF y reenvío por correo, imprimir factura, Excel |
| **Nómina** ✅ prod | `/pagos/nomina` | 4 videos: por dónde empezar (enlace a Config. Nómina), resumen, USD/Bs, Excel y planillas |
| **Registro de Nómina** ✅ prod | `/pagos/nomina/registro` | 7 videos: período y filtros, registrar un pago, copiar datos para la transferencia, aprobar y pagar, enviar recibo, corregir o anular, proveedores |
| **Beneficiarios** ✅ prod | `/pagos/nomina/beneficiarios` | 5 videos: nuevo beneficiario, métodos de pago, conceptos fijos, historial y recibo, buscar y datos incompletos |
| **Retenciones** ✅ prod | `/pagos/nomina/retenciones` | 5 videos: IVA por quincena, comprobante PDF o correo, declarar y enterar, ISLR, comprobante anual |
| **Correos enviados** ✅ prod | `/pagos/nomina/correos` | 4 videos con correos de ejemplo (dev no tiene): resumen, buscar y filtrar, detalle, Excel |
| **Gestión de Correos** ✅ prod | `/utilidades/correo` | 3 videos: destinatarios, escribir y enviar (enlace a los colores del carnet), historial. «Enviar Correo» solo se señala. La vista previa (iframe aislado) se pinta a medias en la captura: al grabar se muestra su mismo HTML en un bloque de la página |
| **Años y Secciones** ✅ prod | `/school/configuraciones/anos-secciones` | 3 videos: año nuevo, año activo, agregar sección |
| **Formularios** ✅ prod | `/school/configuraciones/formularios` | 4 videos: cuáles hay, agregar campo, obligatorio u oculto, grupos |
| **Planilla de Inscripción** ✅ prod | `/school/configuraciones/inscripcion-campos` | 4 videos: encabezado y pie, firmas, modal de inscripción, secciones |
| **Carnet** ✅ prod | `/school/configuraciones/utilidades` | 3 videos: colores, tamaños y posición, guardar o restablecer |
| **Usuarios y Permisos** ✅ prod | `/school/configuraciones/usuarios` | 3 videos: usuario nuevo, perfil de permisos, editar, contraseña o quitar acceso |
| **Templates de Correo** ✅ prod | `/school/configuraciones/correos` | 4 videos: cuáles hay, editar, snippets, enviar prueba y guardar |
| **Ajustes de Notas** ✅ prod | `/school/configuraciones/ajustes-notas` | 3 videos: tipo de boleta, componentes de preescolar, firmas del diagnóstico |
| **Formatos** ✅ prod | `/formatos` | 3 videos: ajustar factura, calibrar, boletas |
| **Config. Pagos** ✅ prod | `/pagos/configuracion` | 5 videos: conceptos, copiar de otro año, planes, métodos de pago, modo de facturación |
| **Config. Morosidad** ✅ prod | `/pagos/morosidad` | 2 videos: día de corte, recordatorios (enlace a Templates de Correo) |
| **Config. Nómina** ✅ prod | `/pagos/nomina/configuracion` | 4 videos: conceptos, períodos, retenciones, parafiscales |

### teacher (segunda tanda) — ✅ prod
Migración `20261221700000_tutoriales_docente.sql` (keys `teacher.*`, videos en `tutorials/teacher/`).
Se graba con `docenteprueba1@email.com` del demo (guiones `scripts/tutorial-videos/videos/docente-*.mjs`).
Guardar notas, boletas, diagnósticos y asistencias se **simula en el navegador** (`fakeWrites` en
`docente-common.mjs`, que además refleja lo "guardado" al recargar): no se escribe nada en la base.
Publicar, crear y guardar finales solo se señalan.

| Pantalla | Ruta | Videos |
|---|---|---|
| **Inicio** | `/teacher/dashboard` | 1 video: recorrido por el menú (enlace a Mis Áreas) |
| **Mis Áreas** | `/teacher/materias` | 4 videos: áreas y momento, plan de evaluación, plan de clases y diagnóstico en primaria, ir a notas |
| **Registro de Notas** | `/teacher/materias/:assignmentId/notas` | 3 videos: nota de bachillerato, nota descriptiva de primaria, boleta (informe, literal, asistencias, firma) |
| **Diagnóstico** | `/teacher/materias/:assignmentId/diagnostico` | 2 videos: redactar, descargar PDF |
| **Aula Virtual** | `/teacher/aula-virtual` | 1 video: entrar al aula |
| **Aula de un área** | `/teacher/aula-virtual/:assignmentId` | 4 videos: muro, crear actividad, revisar entregas, calendario/personas/configurar |
| **Mi Carnet** | `/teacher/carnet` | 1 video (el demo de dev no tiene diseño de carnet: se simula uno) |
| **Asistencia de Clases** | `/teacher/asistencias` | 3 videos: pasar la lista, historial, resumen |

### representative (segunda tanda) — ✅ prod
Migración `20261221800000_tutoriales_representante.sql` (keys `representative.*`, videos en
`tutorials/representative/`). Se graba con la familia sintética `familia.hernandez.paredes@example.com`
del demo (guiones `scripts/tutorial-videos/videos/representante-*.mjs`). Los métodos de pago y los
reportes de pago son ficticios (no salen las cuentas del colegio de dev); verificar el Código Aula se
simula. Guardar, eliminar y «Reportar pago» solo se señalan.

| Pantalla | Ruta | Videos |
|---|---|---|
| **Inicio** | `/representative/dashboard` | 1 video: recorrido por el menú (enlace a Mis Estudiantes) |
| **Mis Representantes** | `/representative/representantes` | 3 videos: lista (principal, carnet, eliminar), editar, agregar |
| **Mis Estudiantes** | `/representative/estudiantes` | 3 videos: tarjeta (notas, descargas, editar), Código Aula, agregar |
| **Datos de Familia** | `/representative/datos-familia` | 1 video: actualizar los datos |
| **Notas y Boletas** | `/representative/estudiante/:studentId/notas` | 4 videos: notas por momento, primaria (informe y literal), boleta PDF, cómo leer las notas |
| **Aula Virtual** | `/representative/aula-virtual/:studentId` | 2 videos: código de acceso, dentro del aula (enlace al Código Aula) |
| **Mis Pagos** | `/representative/pagos` | 4 videos: cuotas, métodos de pago, reportar un pago, mis reportes |

## Videos
- **Cortos y sin voz**: un video por tarea (15–30 s) que muestra dónde entrar. Tarjeta de título
  con la mascota, cursor visible, resaltado de lo que se toca, zoom cuando hace falta y subtítulos
  numerados con la mascota señalando.
- **Grabador automático** (`scripts/tutorial-videos/`, ver su README): abre dev con la sesión del
  colegio demo, sigue un guion por video y arma el MP4 (1920×1080, H.264). **Datos inventados:** el
  demo de dev es copia de datos reales, así que el grabador reescribe en el navegador nombres,
  correos, cédulas, teléfonos, direcciones, notas y fotos (`anonymize.mjs`). La base no se toca.
- Se producen con el colegio demo (ver datos de prueba en [PENDIENTES](../PENDIENTES.md)) y el
  proyecto de Remotion (`tmp-videos-demo`). Los 4 de la bienvenida ya existían
  (`D:\videos\tmp-videos-tutorial`).
- Se guardan en AWS S3, en la carpeta `tutorials/` del bucket `satescolar` (us-east-1, público
  por la política del bucket), no en el bundle. `steps[].video_path` es la ruta dentro de esa
  carpeta (o una URL https); la app arma la URL con `TUTORIALS_MEDIA_BASE`
  (`src/lib/tutorials/tutorialRules.ts`). **Dev y prod leen los mismos archivos**: subir un video
  lo cambia en los dos lados a la vez, sin paso aparte para prod.
- Subirlos: `node scripts/supabase-api/upload-tutorial-media.mjs --env=<ruta al .env> <archivo> <ruta>`
  (llaves `AWS_*` del `.env`, nunca se imprimen). Nombres en minúsculas, sin acentos. Reemplazar
  un video con el mismo nombre puede tardar hasta 7 días en verse en navegadores que ya lo
  guardaron (`Cache-Control`); para un cambio grande, usa un nombre nuevo y cambia la ruta en la migración.
- Hasta el 2026-12-20 estaban en el bucket `tutorials` de Supabase (dev y prod por separado); ese
  día se borraron de allí. El bucket quedó vacío.
- Un tutorial puede salir sin video al principio (solo mensaje y pasos) y sumar el video después.

## Mascota
Niña estilo anime (hecha con Magnific el 2026-12-20, parecida a la foto de referencia pero no igual),
suéter azul del color primario con una estrella. Poses en `src/assets/mascot/*.webp` (~30 KB cada
una), componente `Mascot`:
`wave` (intro / bienvenida), `point` (cada paso), `celebrate` (al completar), `thumbs-up`,
`thinking` (para el chat de ayuda) y `tablet` (para `/ayuda`). Es decorativa (`aria-hidden`) y
flota suave solo si el usuario no pidió menos movimiento.

## Relación con lo que sigue
- El mensaje y los pasos de cada tutorial son también la **guía de usuario** que usará el chat de
  ayuda (etapa 2): se escriben una sola vez. Ver [21-modulo-ia](21-modulo-ia.md).
- El área `/ayuda` puede listar todos los tutoriales del rol para verlos cuando se quiera.

## Archivos clave
- `supabase/migrations/20261220120000_tutorials.sql` — tablas, RLS, bucket y la bienvenida de school.
- `supabase/migrations/20261220140000_tutorial_pagos_registro.sql` — tutorial de Registro de Pagos.
- `supabase/migrations/20261220180000_tutoriales_pagos_dashboard_estado_morosos.sql` — Dashboard de Pagos, Estado de Cuenta y Morosos.
- `supabase/migrations/20261220200000_tutoriales_pagos_ingresos_reporte.sql` — Ingresos y Reporte de Pagos.
- `supabase/migrations/20261221100000_tutoriales_nomina.sql` — las 5 pantallas de Nómina.
- `supabase/migrations/20261221200000_tutoriales_ajustes.sql` — las 11 pantallas de Ajustes del Colegio.
- `supabase/migrations/20261221300000_tutoriales_comunidad.sql` — las 4 pantallas de Comunidad Escolar.
- `supabase/migrations/20261221400000_tutoriales_academico.sql` — las 5 pantallas de Académico.
- `supabase/migrations/20261221500000_tutoriales_asistencias.sql` — las 3 pantallas de Asistencias.
- `supabase/migrations/20261221600000_tutoriales_comunicacion.sql` — Gestión de Correos.
- `scripts/tutorial-videos/` — grabador de los videos (guiones por pantalla en `videos/`).
- `src/lib/tutorials/` — tipos y reglas puras (qué tutorial toca en una ruta, cuándo se abre solo,
  URL de los videos), con tests.
- `src/hooks/useTutorials.ts` — catálogo del rol + estado del usuario con React Query.
- `src/components/tutorials/` — `TutorialProvider` (montado en `DashboardLayout`), `TutorialDialog`,
  `TutorialVideo`, `TutorialButton` (en `TopBar`), `Mascot`, textos en `tutorialTexts.ts`.

## Pendiente
Nada para cerrar el área: school, teacher y representative están en producción. Ideas opcionales
para más adelante:
- Página `/ayuda` que liste todos los tutoriales del rol.
- Pantalla de admin para editar el catálogo y ver el avance por colegio.
- Videos de Registro de Pagos en modo **por estudiante** (hoy están grabados en modo por familia).
