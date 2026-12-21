-- Tutoriales de las 11 pantallas de Ajustes del Colegio: videos cortos, uno por pregunta que suele
-- hacerse el colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los
-- mismos para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.ajustes-anos',
  'school',
  '/school/configuraciones/anos-secciones',
  'Años y Secciones',
  'Aquí creas los años escolares y las secciones de cada grado. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo creo el año escolar nuevo?',
      'description', 'Pulsa «Agregar Año Escolar», escribe solo el rango de años (por ejemplo 2027 - 2028) y guarda. El año nuevo queda inactivo hasta que lo actives.',
      'video_path', 'school/ajustes-anos/01-anio.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cambio el año escolar activo?',
      'description', 'Enciende el interruptor del año que quieres usar: todo el sistema trabaja con el año activo y solo puede haber uno. Con el lápiz corriges su nombre.',
      'video_path', 'school/ajustes-anos/02-activo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo agrego una sección?',
      'description', 'Pulsa el botón del nivel (Primaria, Secundaria…), abre el grado, escribe la letra de la sección y pulsa «+». Haz clic en una sección existente para corregirla.',
      'video_path', 'school/ajustes-anos/03-secciones.mp4')
  ),
  NULL,
  110
),
(
  'school.ajustes-formularios',
  'school',
  '/school/configuraciones/formularios',
  'Formularios',
  'Aquí decides qué datos se piden al registrar representantes, estudiantes y docentes. En videos cortos te mostramos cómo cambiarlos.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué formularios puedo cambiar?',
      'description', 'Hay uno para representantes, otro para estudiantes y otro para docentes. Abre uno para ver sus campos: grupo, tipo, si es obligatorio y si se muestra.',
      'video_path', 'school/ajustes-formularios/01-cuales.mp4'),
    jsonb_build_object(
      'title', '¿Cómo agrego una pregunta al formulario?',
      'description', 'Pulsa «Agregar Campo». Elige uno de la lista o escribe el tuyo, su tipo (texto, número, fecha, lista, archivo…), su grupo y si es requerido, y guarda.',
      'video_path', 'school/ajustes-formularios/02-campo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo hago un campo obligatorio o lo oculto?',
      'description', 'En «Requerido» haz clic en «Sí» o «No»; con «Visible» lo ocultas sin borrarlo y con el lápiz lo editas. Se guarda al momento. Los campos del sistema siempre se piden.',
      'video_path', 'school/ajustes-formularios/03-requerido.mp4'),
    jsonb_build_object(
      'title', '¿Cómo ordeno los campos en grupos?',
      'description', 'Pulsa «Gestionar Grupos» para crear o corregir grupos y arrástralos para ordenarlos. Al editar un campo eliges su grupo.',
      'video_path', 'school/ajustes-formularios/04-grupos.mp4')
  ),
  NULL,
  120
),
(
  'school.ajustes-planilla',
  'school',
  '/school/configuraciones/inscripcion-campos',
  'Planilla de Inscripción',
  'Aquí diseñas la planilla oficial de inscripción: encabezado, secciones, campos y firmas. En videos cortos te mostramos cada parte.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué sale en el encabezado y el pie de la planilla?',
      'description', 'Enciende o apaga el logo, los códigos, la dirección, el RIF y los espacios para fotos. Los datos salen de la información del colegio. Revisa la previsualización y pulsa «Guardar».',
      'video_path', 'school/ajustes-planilla/01-encabezado.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pongo las firmas en la planilla?',
      'description', 'En «Bloques de Firmas» pulsa «Nuevo bloque», ponle nombre, agrega cada firma y guarda. Luego, en la pestaña «Planilla de Inscripción», eliges en qué sección sale.',
      'video_path', 'school/ajustes-planilla/02-firmas.mp4'),
    jsonb_build_object(
      'title', '¿Qué datos del estudiante veo al inscribir?',
      'description', 'En «Modal de Inscripción» enciende los datos del estudiante que quieres ver como referencia en la ventana de inscripción.',
      'video_path', 'school/ajustes-planilla/03-modal.mp4'),
    jsonb_build_object(
      'title', '¿Cómo armo la planilla de inscripción?',
      'description', 'En «Planilla de Inscripción» cambias título y colores, agregas secciones de datos o de texto, y en cada una eliges sus campos, sus firmas y si empieza en página nueva. Puedes descargarla en PDF.',
      'video_path', 'school/ajustes-planilla/04-secciones.mp4')
  ),
  NULL,
  130
),
(
  'school.ajustes-carnet',
  'school',
  '/school/configuraciones/utilidades',
  'Carnet',
  'Aquí diseñas el carnet de los estudiantes. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo pongo los colores del colegio en el carnet?',
      'description', 'Elige el color principal y el secundario. A la derecha ves cómo queda el carnet.',
      'video_path', 'school/ajustes-carnet/01-colores.mp4'),
    jsonb_build_object(
      'title', '¿Cómo acomodo el logo, la foto y el QR?',
      'description', 'Con los controles cambias el tamaño del logo, la foto, el QR y las letras, y la marca de agua. En la vista previa arrastra cada elemento para moverlo.',
      'video_path', 'school/ajustes-carnet/02-disenio.mp4'),
    jsonb_build_object(
      'title', '¿Cómo guardo el carnet o lo dejo como estaba?',
      'description', '«Guardar» deja este diseño para todos los carnets. «Restablecer» vuelve al diseño inicial.',
      'video_path', 'school/ajustes-carnet/03-guardar.mp4')
  ),
  NULL,
  140
),
(
  'school.ajustes-usuarios',
  'school',
  '/school/configuraciones/usuarios',
  'Usuarios y Permisos',
  'Aquí das acceso al sistema a otras personas del colegio y decides qué puede hacer cada una. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo le doy acceso a otra persona del colegio?',
      'description', 'Pulsa «Nuevo Usuario», escribe su nombre y correo y marca sus perfiles de permiso: tendrá la suma de sus permisos. Pulsa «Crear usuario».',
      'video_path', 'school/ajustes-usuarios/01-nuevo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo creo un perfil de permisos?',
      'description', 'En «Perfiles de Permiso» pulsa «Nuevo Perfil», ponle nombre y marca lo que podrá ver y hacer. Algunos permisos se limitan a ciertos grados o años. Pulsa «Guardar Perfil».',
      'video_path', 'school/ajustes-usuarios/02-perfil.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cambio los permisos o la contraseña de un usuario?',
      'description', 'En su fila: el lápiz cambia su nombre y perfiles, la llave le pone una contraseña nueva y la papelera le quita el acceso.',
      'video_path', 'school/ajustes-usuarios/03-editar.mp4')
  ),
  NULL,
  150
),
(
  'school.ajustes-correos',
  'school',
  '/school/configuraciones/correos',
  'Templates de Correo',
  'Aquí personalizas los correos que el sistema envía solo. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué correos envía el sistema?',
      'description', 'Las bienvenidas a representantes, docentes y personal, el aviso de morosidad y el recordatorio de cuotas. Cada uno dice cuándo se envía; «Por defecto» usa el diseño de SAT Escolar.',
      'video_path', 'school/ajustes-correos/01-cuales.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cambio el texto o los colores de un correo?',
      'description', 'Abre el correo, cambia el asunto, los colores y el cuerpo. A la derecha ves cómo le llega a la familia.',
      'video_path', 'school/ajustes-correos/02-editar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pongo el nombre del estudiante o la deuda en el correo?',
      'description', 'Haz clic en un dato de «Datos disponibles» (nombre del estudiante, total adeudado…) y se inserta donde está el cursor. Se llena solo con los datos de cada familia.',
      'video_path', 'school/ajustes-correos/03-snippets.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pruebo el correo antes de guardarlo?',
      'description', '«Enviar prueba» te lo manda a ti para revisarlo. Luego pulsa «Guardar template». «Volver» regresa sin guardar.',
      'video_path', 'school/ajustes-correos/04-probar.mp4')
  ),
  NULL,
  160
),
(
  'school.ajustes-notas',
  'school',
  '/school/configuraciones/ajustes-notas',
  'Ajustes de Notas',
  'Aquí defines cómo se evalúa cada nivel y las firmas del diagnóstico. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo elijo el tipo de boleta de cada nivel?',
      'description', 'En preescolar y primaria eliges si la boleta es descriptiva o por indicadores. En secundaria decides si el plan de evaluación usa porcentajes.',
      'video_path', 'school/ajustes-notas/01-boleta.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cargo los componentes de preescolar?',
      'description', 'Pulsa «Gestionar Componentes», elige el nivel y el momento y escribe sus componentes. Son los que el docente evalúa en la boleta.',
      'video_path', 'school/ajustes-notas/02-componentes.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pongo las firmas del diagnóstico?',
      'description', 'Sube la imagen de la firma y el sello, y escribe nombre y cargo. Hasta tres firmas; con el interruptor dejas de imprimir una sin borrarla. Pulsa «Guardar firmas».',
      'video_path', 'school/ajustes-notas/03-firmas.mp4')
  ),
  'grades',
  170
),
(
  'school.ajustes-formatos',
  'school',
  '/formatos',
  'Formatos',
  'Aquí ajustas la factura a tu talonario y diseñas las boletas. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo ajusto la factura a mi talonario?',
      'description', 'Pulsa «Editar» en tu plantilla, elige el papel, marca los datos que se imprimen y arrástralos en la hoja hasta su lugar. Pulsa «Guardar cambios».',
      'video_path', 'school/ajustes-formatos/01-factura.mp4'),
    jsonb_build_object(
      'title', '¿Cómo hago que caiga justo en la factura?',
      'description', 'Sube una foto de tu factura en blanco para ubicar los datos encima e imprime la hoja de calibración para medir. Con «Preview» la ves con datos de ejemplo.',
      'video_path', 'school/ajustes-formatos/02-calibrar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo cambio el diseño de la boleta?',
      'description', 'En «Formato de Boletas» cada plantilla dice para qué grados se usa. «Editar» cambia colores, secciones y tamaño; «Nueva plantilla» crea otra.',
      'video_path', 'school/ajustes-formatos/03-boleta.mp4')
  ),
  NULL,
  180
),
(
  'school.ajustes-pagos',
  'school',
  '/pagos/configuracion',
  'Config. Pagos',
  'Aquí defines qué cobras, los planes de pago y las cuentas donde te pagan. En videos cortos te mostramos cada parte.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo creo o cambio una cuota?',
      'description', 'Pulsa «Nuevo Concepto» y ponle nombre, tipo, moneda y monto. Con el lápiz cambias el monto: se actualizan las cuotas que aún no tienen pagos.',
      'video_path', 'school/ajustes-pagos/01-conceptos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo preparo las cuotas del año nuevo?',
      'description', 'Los conceptos y planes son de cada año escolar. Elige el año y pulsa «Copiar de otro año»; luego cambias los montos sin afectar el otro año.',
      'video_path', 'school/ajustes-pagos/02-anio.mp4'),
    jsonb_build_object(
      'title', '¿Cómo armo un plan de pago?',
      'description', 'En «Planes» pulsa «Nuevo Plan» y guárdalo. Luego, en su fila, eliges sus conceptos y descuentos. Cada estudiante paga según su plan.',
      'video_path', 'school/ajustes-pagos/03-planes.mp4'),
    jsonb_build_object(
      'title', '¿Cómo pongo las cuentas donde me pagan?',
      'description', 'En «Métodos de Pago» pulsa «Agregar Método», elige el tipo (transferencia, pago móvil, Zelle, efectivo) y llena sus datos. Al registrar un pago eliges a cuál llegó.',
      'video_path', 'school/ajustes-pagos/04-metodos.mp4'),
    jsonb_build_object(
      'title', '¿Cobro por estudiante o por familia?',
      'description', 'En «Configuraciones» eliges el modo: por estudiante (cada pago es de un estudiante) o por familia (una factura cubre a todos sus hijos). Pulsa «Guardar».',
      'video_path', 'school/ajustes-pagos/05-modo.mp4')
  ),
  'payments',
  190
),
(
  'school.ajustes-morosidad',
  'school',
  '/pagos/morosidad',
  'Config. Morosidad',
  'Aquí decides cuándo una familia queda morosa y cada cuánto se le recuerda por correo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Desde qué día una familia queda morosa?',
      'description', 'Escribe el día de corte: si una cuota vencida sigue sin pagar después de ese día, la familia sale en Morosos.',
      'video_path', 'school/ajustes-morosidad/01-corte.mp4'),
    jsonb_build_object(
      'title', '¿Cómo envío recordatorios de pago automáticos?',
      'description', 'Elige la frecuencia: diario, ciertos días de la semana o del mes (con «Nunca» no se envía nada) y pulsa «Guardar Configuración». El texto del aviso se cambia en Templates de Correo.',
      'video_path', 'school/ajustes-morosidad/02-recordatorios.mp4',
      'link_to', '/school/configuraciones/correos',
      'link_label', 'Ir a Templates de Correo')
  ),
  'payments',
  200
),
(
  'school.ajustes-nomina',
  'school',
  '/pagos/nomina/configuracion',
  'Config. Nómina',
  'Aquí preparas la nómina: conceptos, períodos, retenciones y parafiscales. En videos cortos te mostramos cada parte.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo creo el sueldo, los bonos y los descuentos?',
      'description', 'Escribe el nombre, elige Asignación (suma) o Deducción (resta), el monto si suele ser el mismo y pulsa «+». En «Por defecto» eliges a quién le sale ya puesto. Marca «Sueldo base» en el salario.',
      'video_path', 'school/ajustes-nomina/01-conceptos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo creo la quincena o el mes a pagar?',
      'description', 'En «Períodos» crea uno por nómina con nombre, tipo y fechas, y decide si descuenta ISLR y parafiscales. Al registrar los pagos eliges el período.',
      'video_path', 'school/ajustes-nomina/02-periodos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo configuro las retenciones de IVA e ISLR?',
      'description', 'En «Retenciones», revisa los valores con el contador y márcalos como validados. Enciende IVA e ISLR por separado. Para cambiar un valor usa «Guardar nueva versión»; en la tabla de ISLR haz clic en un porcentaje.',
      'video_path', 'school/ajustes-nomina/03-retenciones.mp4'),
    jsonb_build_object(
      'title', '¿Cómo activo el IVSS, el paro forzoso y el FAOV?',
      'description', 'En «Parafiscales» revisa el salario mínimo y el porcentaje, tope y cálculo de cada aporte con el contador, márcalos como validados y enciende «Descontar parafiscales».',
      'video_path', 'school/ajustes-nomina/04-parafiscales.mp4')
  ),
  'payments',
  210
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
