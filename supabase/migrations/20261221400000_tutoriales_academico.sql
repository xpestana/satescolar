-- Tutoriales de las 5 pantallas de Académico: videos cortos, uno por pregunta que suele
-- hacerse el colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los
-- mismos para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.academico-areas',
  'school',
  '/registros/areas',
  'Áreas',
  'Aquí creas las áreas (materias) del colegio y decides cómo se evalúan y en qué orden salen. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo creo un área?',
      'description', 'Pulsa «Agregar Área», escribe su nombre y su sigla (la que sale en las sábanas), el orden, si es regular o GCRP y si se evalúa con números o literales. Decide si sale en boletas y planillas y pulsa «Crear Área».',
      'video_path', 'school/academico-areas/01-crear.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cambio un área o su orden?',
      'description', 'La columna «Orden» dice en qué puesto sale cada área (0 = primero). Pulsa «Editar», cambia lo que necesites y pulsa «Guardar Cambios».',
      'video_path', 'school/academico-areas/02-editar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo quito un área que ya no se dicta?',
      'description', 'Pulsa «Suspender»: deja de salir sin borrar sus notas. Con «Mostrar suspendidas» la vuelves a ver y la puedes activar.',
      'video_path', 'school/academico-areas/03-suspender.mp4')
  ),
  NULL,
  260
),
(
  'school.academico-asignacion',
  'school',
  '/registros/asignacion-areas',
  'Asignación de Áreas',
  'Aquí decides qué docente da cada área en cada sección. Sin asignación, el docente no puede cargar notas. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo asigno un área a un docente?',
      'description', 'Elige el año escolar, pulsa «Nueva Asignación», elige el área, el docente, el grado y la sección, y pulsa «Asignar». Desde ahí el docente ya carga sus notas.',
      'video_path', 'school/academico-asignacion/01-asignar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo asigno un área GCRP?',
      'description', 'En las áreas GCRP no se elige una sección: filtras por grado y sección y marcas a cada estudiante del grupo. El botón «Asignar» muestra cuántos llevas.',
      'video_path', 'school/academico-asignacion/02-gcrp.mp4'),
    jsonb_build_object(
      'title', '¿Qué es el «informe principal»?',
      'description', 'En primaria la boleta descriptiva usa un informe principal. Marca la casilla «Inf. Principal» en la asignación del docente guía del grado.',
      'video_path', 'school/academico-asignacion/03-informe.mp4'),
    jsonb_build_object(
      'title', '¿Cómo quito o cambio una asignación?',
      'description', '«Suspender» la desactiva y guarda sus notas. «Eliminar» solo funciona si aún no tiene plan de evaluación ni notas. Para cambiar de docente, suspende la vieja y crea una nueva.',
      'video_path', 'school/academico-asignacion/04-suspender.mp4')
  ),
  NULL,
  270
),
(
  'school.academico-notas',
  'school',
  '/notas/consulta',
  'Notas y Boletas',
  'Aquí revisas las notas, las corriges, armas las boletas y decides qué ven los representantes. Primero elige el año, el área, la sección y el momento. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo veo las notas que cargó un docente?',
      'description', 'Elige el área, la sección y el momento. En «Consulta de Notas del Docente» ves cada evaluación de su plan con su nota. Es solo de consulta: el docente las carga desde su sesión.',
      'video_path', 'school/academico-notas/01-consultar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pongo o corrijo una nota en bachillerato?',
      'description', 'En «Notas Finales y Construcción de Boletas» cada momento trae el promedio del plan del docente. Si la cambias, se guarda sola al salir de la casilla. Debajo van la observación y las asistencias. Con «Ajustes» cambias cómo se calculan las notas.',
      'video_path', 'school/academico-notas/02-nota-bachillerato.mp4',
      'link_to', '/school/configuraciones/ajustes-notas',
      'link_label', 'Ir a Ajustes de Notas'),
    jsonb_build_object(
      'title', '¿Cómo subo o bajo un punto a una nota?',
      'description', 'Con + y − junto a la nota ya guardada la subes o bajas un punto, sin tocar el plan del docente. El icono de información dice cuántos puntos lleva ajustados.',
      'video_path', 'school/academico-notas/03-ajustar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo guardo la Definitiva Final?',
      'description', 'La Definitiva Final es el promedio de los tres momentos. Indica si fue Asistente o Inasistente y si aprobó. No se guarda sola con los momentos: sal de su casilla o pulsa «Guardar Todos». Sin guardarla no sale en la boleta anual.',
      'video_path', 'school/academico-notas/04-definitiva.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cargo las notas e informes de primaria?',
      'description', 'Cada momento lleva un literal de la A a la E. Con el botón del informe redactas el informe descriptivo del momento y ves cómo queda; abajo van el literal, las inasistencias y el proyecto. Pulsa «Guardar Informe».',
      'video_path', 'school/academico-notas/05-nota-primaria.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cargo los informes de preescolar?',
      'description', 'En preescolar cada momento se evalúa con un informe. Ábrelo con su botón, redacta cómo le fue al estudiante y pulsa «Guardar Informe».',
      'video_path', 'school/academico-notas/06-nota-preescolar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo las boletas?',
      'description', 'El momento elegido arriba define qué periodos salen. En «Descarga de Boletas», «Descargar Boleta» te la muestra y desde ahí la descargas en PDF. «Descargar Definitiva Final» es el boletín del año. También puedes descargar las de toda la sección.',
      'video_path', 'school/academico-notas/07-boletas.mp4'),
    jsonb_build_object(
      'title', '¿Cómo redacto el diagnóstico?',
      'description', 'En preescolar y primaria, abre «Diagnóstico» y pulsa «Redactar» en un estudiante. Llena fortalezas, debilidades y aspectos a superar y pulsa «Guardar» o «Siguiente». Con «PDF» lo descargas.',
      'video_path', 'school/academico-notas/08-diagnostico.mp4'),
    jsonb_build_object(
      'title', '¿Cómo publico las notas a los representantes?',
      'description', 'En «Visibilidad para Representantes» enciendes cada momento cuando quieras que lo vean; aplica a todo el colegio. Quien tenga cuotas vencidas queda bloqueado solo. Abajo bloqueas a un estudiante en particular.',
      'video_path', 'school/academico-notas/09-visibilidad.mp4')
  ),
  NULL,
  280
),
(
  'school.academico-planillas',
  'school',
  '/planillas',
  'Planillas',
  'Aquí generas constancias, sábanas de notas y las planillas del ministerio. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo hago una constancia?',
      'description', 'En «Constructor» escribe el texto y usa los botones de variables para poner los datos del estudiante. Busca un estudiante para ver sus datos, elige las líneas de firma y descárgalo en PDF.',
      'video_path', 'school/academico-planillas/01-constructor.mp4'),
    jsonb_build_object(
      'title', '¿Cómo reuso un documento?',
      'description', 'Guárdalo como plantilla con «Guardar». Después la cargas en «Plantillas» y solo cambias el estudiante. «Nuevo» empieza un documento en blanco.',
      'video_path', 'school/academico-planillas/02-plantilla.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo la sábana de notas?',
      'description', 'En «Sábana de Notas» elige el momento o la Definitiva Anual. Descarga la de una sección con su botón o todas juntas con «Descargar Todas». A la izquierda ajustas color, márgenes y letra.',
      'video_path', 'school/academico-planillas/03-sabana.mp4'),
    jsonb_build_object(
      'title', '¿Cómo genero el Resumen Final?',
      'description', 'En «Resumen Final» elige la sección y el tipo de planilla (31059 sin mención o 31060 con mención). Llena observaciones, fecha de remisión, registro y profesor y pulsa «Guardar». Corrige nombres y siglas si hace falta y descárgala en Word.',
      'video_path', 'school/academico-planillas/04-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo hago una certificación de notas?',
      'description', 'En «Certificación de Notas» elige el formato y llena una vez los datos del CDCEE. Elige al estudiante, pulsa «Sincronizar notas» para traer las que ya están en el sistema, revisa y descárgala en Word.',
      'video_path', 'school/academico-planillas/05-certificacion.mp4'),
    jsonb_build_object(
      'title', '¿Dónde pongo el código del plantel y el director?',
      'description', 'En «Configuraciones» llena el código, la zona educativa, el director y el coordinador de control de estudio, y pulsa «Guardar». Salen en las cabeceras de todas las planillas.',
      'video_path', 'school/academico-planillas/06-datos.mp4')
  ),
  NULL,
  290
),
(
  'school.academico-supervision',
  'school',
  '/school/aula-virtual/supervision',
  'Supervisión de Aulas',
  'Aquí ves si los docentes usan el aula virtual. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo sé si los docentes usan el aula virtual?',
      'description', 'Arriba ves cuántas aulas están activas, configuradas y con actividades. Abajo, cada aula con su docente, publicaciones y actividades. «Sin uso» quiere decir que el docente aún no la configuró.',
      'video_path', 'school/academico-supervision/01-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco el aula de una materia o docente?',
      'description', 'Escribe la materia, el docente o la sección en el buscador y la lista muestra solo esas aulas.',
      'video_path', 'school/academico-supervision/02-buscar.mp4')
  ),
  NULL,
  300
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
