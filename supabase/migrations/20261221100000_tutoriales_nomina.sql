-- Tutoriales de las 5 pantallas de Nómina: videos cortos, uno por pregunta que suele hacerse el
-- colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los mismos
-- para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.nomina-dashboard',
  'school',
  '/pagos/nomina',
  'Nómina',
  'Aquí ves los totales de la nómina y sacas sus planillas y el Excel. '
  || 'En videos cortos te mostramos por dónde empezar y qué hay en esta pantalla.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Por dónde empiezo con Nómina?',
      'description', 'El orden es: Configuración (conceptos y períodos), Beneficiarios (personal y proveedores), Registro (registrar, aprobar y pagar) y Retenciones. Los botones de esta pantalla te llevan a cada parte.',
      'video_path', 'school/nomina-dashboard/01-pasos.mp4',
      'link_to', '/pagos/nomina/configuracion',
      'link_label', 'Ir a Config. Nómina'),
    jsonb_build_object(
      'title', '¿Qué muestra el dashboard de nómina?',
      'description', 'Elige un período o deja «Todos los períodos». Ves lo pagado, cuántos pagos se hicieron, los pendientes (borrador o aprobado), el personal activo y lo pagado por categoría.',
      'video_path', 'school/nomina-dashboard/02-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo la nómina en dólares?',
      'description', 'Con «USD» y «Bs», arriba a la derecha, cambias la moneda de todos los montos.',
      'video_path', 'school/nomina-dashboard/03-moneda.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco la planilla o el Excel de la nómina?',
      'description', '«Exportar Excel» descarga los pagos. Para «Planilla de nómina» (imprimir o PDF) y «Planilla en Excel» primero elige un período.',
      'video_path', 'school/nomina-dashboard/04-exportar.mp4')
  ),
  'payments',
  60
),
(
  'school.nomina-registro',
  'school',
  '/pagos/nomina/registro',
  'Registro de Nómina',
  'Aquí pagas al personal y a los proveedores de cada período: registras el pago, lo apruebas y lo marcas pagado. '
  || 'En videos cortos te mostramos cada paso.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo elijo la quincena o el mes a pagar?',
      'description', 'Elige el período arriba (los cerrados ya no se cambian). Busca por nombre o cédula, o filtra por categoría. Los períodos se crean en Config. Nómina.',
      'video_path', 'school/nomina-registro/01-periodo.mp4',
      'link_to', '/pagos/nomina/configuracion',
      'link_label', 'Ir a Config. Nómina'),
    jsonb_build_object(
      'title', '¿Cómo registro el pago de una persona?',
      'description', 'Pulsa «Registrar» en su fila. Revisa moneda, tasa y método; sus conceptos ya salen puestos y las retenciones y parafiscales se calculan solos. Revisa el neto y pulsa «Registrar pago»: queda en borrador.',
      'video_path', 'school/nomina-registro/02-registrar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo copio los datos para hacer la transferencia?',
      'description', 'En «Método principal» está la cuenta de la persona. Cada dato (banco, cuenta, titular, cédula, teléfono) tiene su botón para copiarlo y pegarlo en tu banco.',
      'video_path', 'school/nomina-registro/03-datos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo apruebo un pago y lo marco como pagado?',
      'description', 'Un pago en borrador se aprueba con «Aprobar». Cuando hagas la transferencia, pulsa «Pagar» y anota la referencia. «Pagar» deja constancia en el sistema: no mueve dinero.',
      'video_path', 'school/nomina-registro/04-aprobar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo le envío el recibo de pago?',
      'description', 'Cuando el pago está «Pagado» aparece el sobre: púlsalo para enviarle el recibo en PDF por correo. Lo enviado queda en «Correos enviados».',
      'video_path', 'school/nomina-registro/05-recibo.mp4',
      'link_to', '/pagos/nomina/correos',
      'link_label', 'Ir a Correos enviados'),
    jsonb_build_object(
      'title', '¿Cómo corrijo o anulo un pago?',
      'description', 'Con el lápiz corriges los montos, con el ícono rojo lo anulas indicando el motivo (mientras no esté pagado) y con la papelera lo eliminas si lo registraste por error.',
      'video_path', 'school/nomina-registro/06-corregir.mp4'),
    jsonb_build_object(
      'title', '¿Cómo le pago a un proveedor?',
      'description', 'En la pestaña «Proveedores y honorarios», «Registrar factura» carga la factura del proveedor y «Nuevo proveedor» lo registra. Se aprueba y se paga igual que al personal.',
      'video_path', 'school/nomina-registro/07-proveedores.mp4')
  ),
  'payments',
  70
),
(
  'school.nomina-beneficiarios',
  'school',
  '/pagos/nomina/beneficiarios',
  'Beneficiarios',
  'Aquí registras al personal y a los proveedores que pagas, con sus cuentas y lo que se les paga normalmente. '
  || 'En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo registro a un trabajador o a un proveedor?',
      'description', 'Pulsa «Nuevo beneficiario», elige la categoría y cómo se le paga (nómina, o factura u honorarios) y completa los campos con *. Con su correo podrás enviarle el recibo.',
      'video_path', 'school/nomina-beneficiarios/01-nuevo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo guardo la cuenta bancaria de una persona?',
      'description', 'Con «Métodos» ves sus cuentas guardadas y agregas otra: elige el tipo, el banco, la cuenta y el titular. La predeterminada sale en el registro de pagos.',
      'video_path', 'school/nomina-beneficiarios/02-metodos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo le pongo un sueldo o un bono fijo?',
      'description', 'Con «Conceptos» marcas lo que se le paga o descuenta normalmente y, si hace falta, su monto propio. Saldrá ya puesto al registrar su pago. Los conceptos se crean en Config. Nómina.',
      'video_path', 'school/nomina-beneficiarios/03-conceptos.mp4',
      'link_to', '/pagos/nomina/configuracion',
      'link_label', 'Ir a Config. Nómina'),
    jsonb_build_object(
      'title', '¿Cómo veo lo que se le ha pagado y descargo su recibo?',
      'description', 'El reloj abre su historial: cada período, su estado y el neto, con el total pagado. «Descargar recibo» baja el recibo de ese pago en PDF.',
      'video_path', 'school/nomina-beneficiarios/04-historial.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco o corrijo los datos de un beneficiario?',
      'description', 'Busca por nombre, cédula o RIF, o filtra por categoría. «Datos incompletos» indica que le falta un dato obligatorio (pasa el cursor para verlo). Con el lápiz corriges sus datos.',
      'video_path', 'school/nomina-beneficiarios/05-buscar.mp4')
  ),
  'payments',
  80
),
(
  'school.nomina-retenciones',
  'school',
  '/pagos/nomina/retenciones',
  'Retenciones',
  'Aquí llevas las retenciones de IVA e ISLR: los comprobantes, el Excel para declarar y el control de lo declarado y enterado. '
  || 'En videos cortos te mostramos cada parte.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué muestran las retenciones de IVA?',
      'description', 'Elige la quincena. «Total a enterar» es lo que debes pagar al SENIAT; cada fila muestra el comprobante, a quién se le retuvo, la factura, el monto y su estado.',
      'video_path', 'school/nomina-retenciones/01-iva.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo o envío un comprobante de retención?',
      'description', 'Con la flecha descargas el comprobante en PDF y con el sobre se lo envías por correo al proveedor.',
      'video_path', 'school/nomina-retenciones/02-comprobante.mp4'),
    jsonb_build_object(
      'title', '¿Cómo declaro y marco lo enterado?',
      'description', 'Descarga el «Excel de la declaración» y declara en el portal del SENIAT. Luego selecciona las retenciones y pulsa «Marcar declaradas» (con el N° de declaración) y, al pagar, «Marcar enteradas». «Deshacer estado» vuelve un paso atrás.',
      'video_path', 'school/nomina-retenciones/03-declarar.mp4'),
    jsonb_build_object(
      'title', '¿Dónde veo las retenciones de ISLR?',
      'description', 'En la pestaña «ISLR», por mes. Salen los proveedores y también el personal, según el % de su AR-I. Se declaran y marcan igual que el IVA.',
      'video_path', 'school/nomina-retenciones/04-islr.mp4'),
    jsonb_build_object(
      'title', '¿Cómo saco el comprobante anual de ISLR?',
      'description', 'En la pestaña «Comprobante anual» eliges el año y descargas el de cada trabajador, con lo pagado y lo retenido.',
      'video_path', 'school/nomina-retenciones/05-anual.mp4')
  ),
  'payments',
  90
),
(
  'school.nomina-correos',
  'school',
  '/pagos/nomina/correos',
  'Correos enviados',
  'Aquí quedan los correos de nómina: recibos de pago, comprobantes de retención y reportes mensuales. '
  || 'En videos cortos te mostramos cómo revisarlos.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué correos de nómina se registran?',
      'description', 'Arriba, cuántos se enviaron, cuántos fallaron (error del servidor de correo) y cuántos no se enviaron (la persona no tenía correo). Abajo, cada correo con su fecha, tipo, destinatario y estado.',
      'video_path', 'school/nomina-correos/01-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco un correo enviado?',
      'description', 'Busca por nombre, correo, asunto o N° de comprobante, elige las fechas (por defecto el mes actual) o filtra por tipo, estado, categoría u origen. «Limpiar filtros» vuelve a mostrar todo.',
      'video_path', 'school/nomina-correos/02-buscar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo un correo tal como se envió?',
      'description', 'Pulsa un correo: ves a quién se envió, cuándo, quién lo envió, los adjuntos y el mensaje tal como le llegó.',
      'video_path', 'school/nomina-correos/03-detalle.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo el reporte de correos?',
      'description', '«Descargar Excel» baja el reporte con el logo del colegio, los filtros que elegiste y el total por estado.',
      'video_path', 'school/nomina-correos/04-excel.mp4')
  ),
  'payments',
  100
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
