-- Tutoriales de las 3 pantallas de Asistencias: videos cortos, uno por pregunta que suele
-- hacerse el colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los
-- mismos para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.asistencias-escaner',
  'school',
  '/utilidades/escaner-qr',
  'Escáner QR',
  'Aquí registras la llegada de estudiantes, docentes y representantes escaneando su carnet QR. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo registro la asistencia con un lector QR?',
      'description', 'Conecta un lector QR USB, abre «Lector Físico» y deja la pantalla abierta. Al pasar el carnet, el lector escribe el código solo y ves el nombre, el rol y la hora. El carnet se diseña en Ajustes del Colegio.',
      'video_path', 'school/asistencias-escaner/01-lector.mp4',
      'link_to', '/school/configuraciones/utilidades',
      'link_label', 'Ir al diseño del carnet'),
    jsonb_build_object(
      'title', '¿Qué pasa si escanean el mismo carnet dos veces?',
      'description', 'La asistencia se cuenta una sola vez por día: sale en amarillo «Ya Registrado». Si el código no es un carnet válido, sale un aviso en rojo.',
      'video_path', 'school/asistencias-escaner/02-repetido.mp4'),
    jsonb_build_object(
      'title', '¿Puedo escanear con la cámara?',
      'description', 'Sí. En «Cámara» pulsa «Escanear con Cámara», permite el acceso y muestra el carnet frente a la cámara del teléfono o de la computadora.',
      'video_path', 'school/asistencias-escaner/03-camara.mp4')
  ),
  NULL,
  310
),
(
  'school.asistencias-registro',
  'school',
  '/utilidades/asistencias',
  'Registro de Asistencias',
  'Aquí consultas todas las asistencias registradas, con QR o por los docentes, y las descargas. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo veo quién asistió?',
      'description', 'Elige estudiantes, docentes o representantes y el período. Cada fila es una asistencia con su fecha y hora; «Estado» dice si estuvo presente o ausente y «Tipo» si se tomó con QR o a mano.',
      'video_path', 'school/asistencias-registro/01-consultar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco la asistencia de una persona?',
      'description', 'Escribe el nombre, el apellido o la cédula en el buscador. Ves solo sus asistencias del período elegido y abajo el total.',
      'video_path', 'school/asistencias-registro/02-buscar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo elijo qué columnas se ven?',
      'description', 'En «Columnas» marcas o desmarcas cada dato del formulario; fecha, hora, tipo y estado siempre se ven. Arrastra el título de una columna para cambiar su orden. La pantalla lo recuerda.',
      'video_path', 'school/asistencias-registro/03-columnas.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo las asistencias?',
      'description', 'Filtra el período, la búsqueda y las columnas, pulsa «Exportar» y elige Excel o PDF. Se descargan todos los registros del filtro; el PDF lleva el membrete de tus planillas.',
      'video_path', 'school/asistencias-registro/04-exportar.mp4')
  ),
  NULL,
  320
),
(
  'school.asistencias-dashboard',
  'school',
  '/utilidades/asistencias-dashboard',
  'Dashboard de Asistencia',
  'Aquí ves con gráficos cómo va la asistencia del colegio. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo veo la asistencia de un período?',
      'description', 'Elige hoy, esta semana, este mes o «Personalizado» con tus fechas. Arriba ves el total de registros, presentes, inasistencias y la tasa de asistencia.',
      'video_path', 'school/asistencias-dashboard/01-periodo.mp4'),
    jsonb_build_object(
      'title', '¿Qué me dicen los gráficos?',
      'description', 'La tendencia compara presentes y ausentes día a día. Por sección: verde va bien, amarillo y rojo piden atención. Más abajo, la asistencia y las inasistencias por área.',
      'video_path', 'school/asistencias-dashboard/02-graficos.mp4'),
    jsonb_build_object(
      'title', '¿Qué estudiantes faltan más?',
      'description', 'Al final ves los 10 estudiantes con más inasistencias del período, con sus faltas, sus clases y el porcentaje.',
      'video_path', 'school/asistencias-dashboard/03-ausentes.mp4')
  ),
  NULL,
  330
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
