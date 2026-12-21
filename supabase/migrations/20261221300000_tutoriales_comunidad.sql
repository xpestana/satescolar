-- Tutoriales de las 4 pantallas de Comunidad Escolar: videos cortos, uno por pregunta que suele
-- hacerse el colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los
-- mismos para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.comunidad-familias',
  'school',
  '/registros/familias',
  'Familias',
  'Aquí registras las familias del colegio con sus representantes y estudiantes. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo registro una familia nueva?',
      'description', 'Pulsa «Agregar Familia» y escribe su correo: con él entra al sistema. Si marcas «Enviar correo de bienvenida» le llegan su usuario y contraseña. Pulsa «Guardar».',
      'video_path', 'school/comunidad-familias/01-agregar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo agrego un representante o un estudiante?',
      'description', 'En la fila de la familia, un botón agrega un representante y otro un estudiante. Llenas su ficha y pulsas «Guardar Y Continuar».',
      'video_path', 'school/comunidad-familias/02-miembros.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo o corrijo los datos de una familia?',
      'description', 'Con el ojo ves la familia completa. «Editar Familia» corrige sus datos; en cada estudiante, el lápiz corrige su ficha y la lista cambia su estado. «Marcar» elige al representante principal.',
      'video_path', 'school/comunidad-familias/03-ver.mp4'),
    jsonb_build_object(
      'title', '¿La familia no puede entrar al sistema?',
      'description', 'El sobre le reenvía el correo de bienvenida. Con la llave le pones una contraseña nueva (o generas una sencilla) y se la das a la familia.',
      'video_path', 'school/comunidad-familias/04-acceso.mp4'),
    jsonb_build_object(
      'title', '¿Cómo le bloqueo las notas a una familia?',
      'description', 'Si usas notas en el sistema, el candado de la fila abre sus estudiantes: enciende el interruptor de uno y su representante deja de ver sus notas y su boleta. Apágalo para quitar el bloqueo.',
      'video_path', 'school/comunidad-familias/05-notas.mp4'),
    jsonb_build_object(
      'title', '¿Cómo encuentro una familia?',
      'description', 'Pulsa «Búsqueda Avanzada» y escribe un apellido o el nombre de un miembro. También buscas por correo o ves solo las familias suspendidas.',
      'video_path', 'school/comunidad-familias/06-buscar.mp4')
  ),
  NULL,
  220
),
(
  'school.comunidad-inscripciones',
  'school',
  '/inscripciones',
  'Inscripciones',
  'Aquí inscribes a los estudiantes en el año escolar activo y ves quién falta. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo inscribo a un estudiante en el año escolar?',
      'description', 'Pulsa «Inscribir» en su fila, elige la sección, el tipo de inscripción y su plan de pago, y pulsa «Inscribir». En los ya inscritos, «Cambiar» corrige su inscripción.',
      'video_path', 'school/comunidad-inscripciones/01-inscribir.mp4'),
    jsonb_build_object(
      'title', '¿Por qué no me deja inscribirlo?',
      'description', 'Le faltan datos en su ficha. Al abrirlo te dice cuáles y de quién son; complétalos con «Modificar Estudiante», «Modificar Representante» o «Modificar Familia» y vuelve a inscribirlo. Los datos que se piden se eligen en la Planilla de Inscripción.',
      'video_path', 'school/comunidad-inscripciones/02-faltan.mp4',
      'link_to', '/school/configuraciones/inscripcion-campos',
      'link_label', 'Ir a Planilla de Inscripción'),
    jsonb_build_object(
      'title', '¿Cómo veo quién falta por inscribir?',
      'description', 'Arriba ves cuántos faltan. El color de cada fila dice si falta inscribirlo o completar sus datos. En el filtro elige «Pendientes» para ver solo los que faltan.',
      'video_path', 'school/comunidad-inscripciones/03-pendientes.mp4'),
    jsonb_build_object(
      'title', '¿Cómo corrijo sus datos o descargo la planilla?',
      'description', 'Los tres puntos de la fila corrigen la ficha del estudiante, de su familia o de su representante principal, descargan su planilla en PDF o eliminan la inscripción.',
      'video_path', 'school/comunidad-inscripciones/04-menu.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco la lista de inscritos de un grado?',
      'description', 'Elige el grado, marca en «Columnas» los datos que quieres y descárgala con «Exportar» en PDF o Excel.',
      'video_path', 'school/comunidad-inscripciones/05-lista.mp4')
  ),
  NULL,
  230
),
(
  'school.comunidad-docentes',
  'school',
  '/registros/docentes',
  'Docentes',
  'Aquí registras a los docentes y manejas su acceso al sistema. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo registro un docente?',
      'description', 'Pulsa «Agregar Docente», llena su ficha y pulsa «Guardar». Con su correo entra al sistema para cargar notas y ver sus clases.',
      'video_path', 'school/comunidad-docentes/01-agregar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo o corrijo los datos de un docente?',
      'description', 'En su fila: el ojo muestra su ficha, el lápiz corrige sus datos y el carnet lo descarga.',
      'video_path', 'school/comunidad-docentes/02-ver.mp4'),
    jsonb_build_object(
      'title', '¿El docente no puede entrar al sistema?',
      'description', 'El sobre le reenvía el correo de bienvenida. Con la llave le pones una contraseña nueva (o generas una) y se la das.',
      'video_path', 'school/comunidad-docentes/03-acceso.mp4'),
    jsonb_build_object(
      'title', '¿Qué hago si un docente deja el colegio?',
      'description', 'Pulsa el botón naranja de su fila para suspenderlo: ya no entra al sistema, pero su ficha se guarda. Con el mismo botón lo reactivas.',
      'video_path', 'school/comunidad-docentes/04-suspender.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco la lista de docentes?',
      'description', 'Busca por cualquier dato, elige en «Columnas» qué se ve y descárgala con «Exportar» en CSV, Excel o PDF.',
      'video_path', 'school/comunidad-docentes/05-lista.mp4')
  ),
  NULL,
  240
),
(
  'school.comunidad-consultas',
  'school',
  '/registros/centro-consultas',
  'Centro de Consultas',
  'Aquí encuentras cualquier dato de estudiantes, representantes y docentes, y sacas la matrícula. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo encuentro cualquier dato de un estudiante?',
      'description', 'Escribe lo que buscas (un nombre, una cédula, un municipio…) y salen los que lo tienen. También filtras por año escolar y por grado.',
      'video_path', 'school/comunidad-consultas/01-buscar.mp4'),
    jsonb_build_object(
      'title', '¿Qué puedo hacer desde cada fila?',
      'description', 'El ojo muestra su ficha, el lápiz la corrige, el carnet lo descarga y el candado bloquea sus notas para el representante.',
      'video_path', 'school/comunidad-consultas/02-fichas.mp4'),
    jsonb_build_object(
      'title', '¿Puedo consultar representantes y docentes?',
      'description', 'Sí: arriba eliges Estudiantes, Representantes o Docentes. En representantes ves solo los principales o los demás; la estrella marca al principal.',
      'video_path', 'school/comunidad-consultas/03-tipos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco un listado con solo los datos que necesito?',
      'description', 'En «Columnas» marcas los datos, arrastras los encabezados para ordenarlos y con «Exportar» lo descargas en CSV, Excel o PDF.',
      'video_path', 'school/comunidad-consultas/04-exportar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco la matrícula por edad y sexo?',
      'description', 'En «Estadística de matrícula» eliges el año, el grado o la sección y ves los estudiantes por edad, sexo y documento. Si falta un dato te avisa. Descárgala en PDF.',
      'video_path', 'school/comunidad-consultas/05-matricula.mp4')
  ),
  NULL,
  250
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
