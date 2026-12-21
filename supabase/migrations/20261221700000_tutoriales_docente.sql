-- Tutoriales del docente: uno por pantalla del menú, con videos cortos, uno por pregunta que suele
-- hacerse (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/teacher/), los
-- mismos para dev y prod. En las grabaciones el guardado de notas y asistencias se simuló en el
-- navegador: no se escribió nada en la base.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'teacher.inicio',
  'teacher',
  '/teacher/dashboard',
  'Bienvenido a SAT Escolar',
  'Este es tu panel de docente. En un video corto te mostramos qué puedes hacer en cada sección del menú.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué puedo hacer en SAT Escolar?',
      'description', 'Arriba ves cuántas áreas te asignó el colegio. En el menú: «Áreas» para tu plan de evaluación y las notas, «Aula Virtual» para publicar material y actividades, «Asistencias» para pasar la lista y «Carnet» para descargar tu carnet.',
      'video_path', 'teacher/inicio/01-recorrido.mp4',
      'link_to', '/teacher/materias',
      'link_label', 'Ir a mis áreas')
  ),
  NULL,
  10
),
(
  'teacher.areas',
  'teacher',
  '/teacher/materias',
  'Mis Áreas',
  'Aquí están las áreas que te asignó el colegio. Desde cada tarjeta armas tu plan de evaluación y cargas las notas.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Dónde veo mis áreas?',
      'description', 'Cada tarjeta es un área con su grado y sección, y dice si se evalúa con números o con literales. Arriba eliges el año escolar y el momento en el que estás trabajando.',
      'video_path', 'teacher/areas/01-areas.mp4'),
    jsonb_build_object(
      'title', '¿Cómo armo mi plan de evaluación?',
      'description', 'Pulsa «Plan de Evaluación» en el área. Escribe el nombre de cada actividad que vas a evaluar en el momento y pulsa «+». Con el lápiz la cambias y con la papelera la quitas.',
      'video_path', 'teacher/areas/02-plan.mp4'),
    jsonb_build_object(
      'title', '¿Y en primaria o preescolar?',
      'description', 'Ahí el botón se llama «Plan de Clases» y funciona igual. Además tienes «Diagnóstico», para redactar la ficha de cada estudiante.',
      'video_path', 'teacher/areas/03-plan-primaria.mp4'),
    jsonb_build_object(
      'title', '¿Dónde cargo las notas?',
      'description', 'Elige el momento y pulsa «Registrar Notas» en el área. Se abre la lista de tus estudiantes con una columna por cada actividad de tu plan.',
      'video_path', 'teacher/areas/04-ir-notas.mp4')
  ),
  NULL,
  20
),
(
  'teacher.notas',
  'teacher',
  '/teacher/materias/:assignmentId/notas',
  'Registro de Notas',
  'Aquí cargas las notas de tus estudiantes, una columna por cada actividad de tu plan. Lo que escribes se guarda solo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo cargo las notas?',
      'description', 'Haz clic en la casilla del estudiante y escribe la nota. Al pasar a la siguiente casilla se guarda sola; con la tecla Tab avanzas rápido.',
      'video_path', 'teacher/notas/01-bachillerato.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cargo las notas en primaria?',
      'description', 'En primaria escribes una nota descriptiva: cómo le fue al estudiante en cada actividad. Al salir de la casilla se guarda sola.',
      'video_path', 'teacher/notas/02-primaria.mp4'),
    jsonb_build_object(
      'title', '¿Cómo lleno la boleta de primaria?',
      'description', 'Más abajo está la boleta del momento. Con el botón de informe redactas el de cada estudiante; al lado eliges el literal y anotas asistencias e inasistencias. Arriba decides si tu firma se imprime en la boleta.',
      'video_path', 'teacher/notas/03-boleta.mp4')
  ),
  'grades',
  30
),
(
  'teacher.diagnostico',
  'teacher',
  '/teacher/materias/:assignmentId/diagnostico',
  'Diagnóstico',
  'Aquí redactas la ficha de diagnóstico de cada estudiante: fortalezas, debilidades y aspectos a superar.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo redacto el diagnóstico de un estudiante?',
      'description', 'Pulsa «Redactar» en el estudiante y escribe sus fortalezas, debilidades y lo que se trabajará. A la derecha ves cómo queda la ficha. Con «Guardar y siguiente» lo guardas y pasas al próximo.',
      'video_path', 'teacher/diagnostico/01-redactar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo los diagnósticos?',
      'description', 'Filtra los pendientes o los ya redactados. Con «PDF» descargas el de un estudiante y con «Descargar todos», los de toda la sección. Arriba decides si tu firma se imprime.',
      'video_path', 'teacher/diagnostico/02-descargar.mp4')
  ),
  'grades',
  40
),
(
  'teacher.aulas',
  'teacher',
  '/teacher/aula-virtual',
  'Aula Virtual',
  'Tienes un aula virtual por cada área que das. Entra a una para publicar avisos, crear actividades y revisar entregas.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo entro a mi aula virtual?',
      'description', 'Haz clic en la tarjeta del área para entrar a su aula. Arriba hay una guía rápida que puedes cerrar con «Ocultar».',
      'video_path', 'teacher/aulas/01-entrar.mp4')
  ),
  'virtual_classroom',
  50
),
(
  'teacher.aula',
  'teacher',
  '/teacher/aula-virtual/:assignmentId',
  'Aula Virtual',
  'Esta es el aula de tu área. En videos cortos te mostramos cómo publicar, crear actividades y revisar lo que entregan tus estudiantes.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo publico un anuncio en el muro?',
      'description', 'En «Muro» haz clic en «Publica algo para tu clase...», escribe el anuncio (el título es opcional) y pulsa «Publicar». Tus estudiantes pueden reaccionar y comentar.',
      'video_path', 'teacher/aula/01-muro.mp4'),
    jsonb_build_object(
      'title', '¿Cómo creo una tarea o actividad?',
      'description', 'En «Trabajo» organizas las actividades por temas. Pulsa «Crear actividad», elige el tipo y el tema, escribe el título y las instrucciones, pon la fecha de entrega y el puntaje, y pulsa «Crear». Si quieres, vincúlala a tu plan de evaluación.',
      'video_path', 'teacher/aula/02-actividad.mp4'),
    jsonb_build_object(
      'title', '¿Cómo reviso las entregas?',
      'description', 'En cada actividad, el botón de entregas te muestra cuántos entregaron, cuántos calificaste y cuántos faltan. Con «Calificar» abres la entrega, le pones nota y le dejas un comentario.',
      'video_path', 'teacher/aula/03-entregas.mp4'),
    jsonb_build_object(
      'title', '¿Dónde veo las fechas y a mis estudiantes?',
      'description', 'En «Calendario» ves las fechas de entrega y en «Personas», los estudiantes de la sección. Con «Configurar» cambias el color, la bienvenida y las normas del aula.',
      'video_path', 'teacher/aula/04-calendario.mp4')
  ),
  'virtual_classroom',
  60
),
(
  'teacher.carnet',
  'teacher',
  '/teacher/carnet',
  'Mi Carnet',
  'Aquí descargas tu carnet de docente con el diseño del colegio.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo descargo mi carnet?',
      'description', 'Pulsa «Descargar Carnet en PDF» para imprimirlo o guardarlo. Trae el código QR con el que marcas tu asistencia en la entrada. Si dice que el colegio no ha configurado el carnet, pídeselo a la dirección.',
      'video_path', 'teacher/carnet/01-descargar.mp4')
  ),
  NULL,
  70
),
(
  'teacher.asistencias',
  'teacher',
  '/teacher/asistencias',
  'Asistencia de Clases',
  'Aquí pasas la lista de tus clases, corriges días anteriores y ves quién falta más.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo paso la lista de mi clase?',
      'description', 'Elige la materia y el momento. Sale una tarjeta por estudiante: toca «Asistente» si vino o «Inasistente» si faltó, y confírmalo. Cada marca se guarda sola. Con «Todos presentes» marcas a toda la sección.',
      'video_path', 'teacher/asistencias/01-registrar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo corrijo una asistencia de otro día?',
      'description', 'En «Historial» elige el día en el calendario. Ves la lista de ese día y puedes cambiar presente o ausente.',
      'video_path', 'teacher/asistencias/02-historial.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo quién falta más?',
      'description', 'En «Resumen» ves las inasistencias de cada estudiante, la asistencia por semana y los estudiantes con más inasistencias.',
      'video_path', 'teacher/asistencias/03-resumen.mp4')
  ),
  'attendance',
  80
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
