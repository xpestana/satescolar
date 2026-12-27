# Pagos y administrativo

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).
>
> 📦 **Módulo:** `payments` (Pagos, incluye nómina y morosidad). Ver [19-modulos](19-modulos.md).

## Resumen
Módulo administrativo/financiero: registro de pagos, estados de cuenta, morosidad,
ingresos y configuración de métodos/formatos de pago. El representante consulta y paga.

## Roles involucrados
- **school** — todo el ciclo administrativo (permisos `payments.*`).
- **representative** — ve y realiza sus pagos.

## Casos de uso
- El colegio registra un pago y se actualiza el estado de cuenta de la familia.
- El colegio **elige/diseña el formato de la factura** en `/formatos` → pestaña
  **"Formato de Facturas"**, que se aplica al emitir/imprimir comprobantes.
- Se identifican morosos y se envían recordatorios automáticos.
- El sistema obtiene la tasa BCV para conversión de montos.
- El representante consulta su estado de cuenta y realiza pagos.

## Formato de la factura (`/formatos`)
El **formato de la factura/comprobante se elige/configura en `/formatos`** (pestaña
"Formato de Facturas"). Es el mismo patrón que la **boleta** en notas (ver
[09-notas-y-boletas](09-notas-y-boletas.md)): la config guardada allí es la fuente de verdad
y **debe respetarse al generar/imprimir la factura**.

- Se guarda en `invoice_templates` (`school_id`, `config`, `is_active`, …).
- **Activación:** al activar una plantilla se **desactivan las demás del colegio**
  (una sola factura activa por colegio) — a diferencia de las boletas, que pueden tener
  varias activas segmentadas por grado.

- **Campos disponibles** para arrastrar a la plantilla: catálogo `AVAILABLE_FIELDS` en
  `InvoiceTemplateConfig.tsx` (encabezado, titular, estudiante, conceptos y totales). En el grupo
  *totales* están `total_amount`, **`total_discount`** y **`discount_reason`** (estos dos, del
  descuento ad-hoc de la cuota) y `payment_method_text`. Un campo solo se imprime si el colegio
  lo coloca en su plantilla; las plantillas ya diseñadas no cambian al agregarse campos nuevos.
  Los **recibos PDF** de estado de cuenta sí muestran el descuento siempre (columna + línea de
  motivo), sin depender de la plantilla.

- **Varios hijos en una misma factura:** una factura familiar cubre las mensualidades de 2 o 3
  hermanos y **cada uno debe salir en su línea, con su grado y su sección**. Para eso el catálogo
  trae un **bloque por hijo**: `student_name_1..4`, `student_grade_1..4` y `student_section_1..4`
  (*"Estudiante 2 — Grado"*, etc.), que el colegio coloca en las líneas que tenga su formato. El
  tope es `MAX_INVOICE_STUDENTS` en `src/lib/buildInvoiceData.ts`. Los bloques sobrantes quedan
  vacíos y **no se imprimen** (el overlay descarta los campos sin valor).
  - Los campos antiguos siguen funcionando: `student_name` imprime **todos los nombres en una
    línea** y `student_grade`/`student_section` son los del **primer** hijo, así que las
    plantillas ya diseñadas no cambian de comportamiento.
  - El orden de los hijos es el del pago: primero `payments.student_id` (modo estudiante) y luego
    los `payment_items.student_id` sin repetir. Grado y sección salen de la inscripción del año.
- **Dónde se imprime la factura con la plantilla:** Estado de cuenta por estudiante
  (`StudentLedger`), Estado de cuenta por familia (`FamilyLedgerView`) y **Reporte de Pagos**
  (`/pagos/reporte`, columna *Acciones*). Las tres usan la misma pieza,
  `printInvoiceOverlay(activeTemplate, buildInvoiceData(...))`: abre una ventana con
  `@page size: {paper_width_mm}mm {paper_height_mm}mm; margin: 0` y solo los datos posicionados
  en `x_mm`/`y_mm`, porque los rótulos y recuadros los pone el papel preimpreso.
- **La ventana de impresión ofrece PDF (recomendado) o impresión directa del navegador:**
  - **PDF del tamaño exacto** (`src/lib/invoiceOverlayPdf.ts`, jsPDF con
    `format: [paper_width_mm, paper_height_mm]`): el tamaño de página viaja **dentro del
    archivo**, así que el visor y el driver lo respetan.
  - **Imprimir desde el navegador**: depende del diálogo de impresión, y por eso la ventana
    recuerda en pantalla: *Márgenes: Ninguno*, *Escala: 100%* (no "Ajustar al área de impresión")
    y el papel del tamaño de la plantilla.
  > 🐞 Corregido: imprimiendo desde el navegador, si el papel seleccionado era Carta u Oficio el
  > driver **rotaba y reducía** el contenido (la vista previa del sistema salía con el texto de
  > lado y diminuto), y el overlay dejaba de calzar. El PDF evita eso de raíz.
  - Ambos caminos imprimen exactamente los mismos campos: `printableOverlayFields()` en
    `src/lib/invoiceFieldValue.ts` (los que tienen valor).
  - **Un solo origen para todo: el borde superior izquierdo del campo (`x_mm`, `y_mm`).** El
    editor, la vista previa, la ventana de impresión y el PDF anclan el texto ahí, con altura de
    línea 1; el PDF calcula la línea base con `overlayBaselineY()` (`0,8466 em` bajo el borde,
    que es donde CSS la pone con Arial). Así, lo que se ve al arrastrar es lo que sale impreso.
    > 🐞 Corregido: en el editor la **etiqueta del campo iba dentro de la caja** y empujaba el
    > texto de muestra ~3 mm hacia abajo. El usuario arrastraba hasta ver el texto en su casilla,
    > pero lo que se guardaba (`y_mm`, el borde de la caja) quedaba más arriba: al imprimir todo
    > salía alto y había que bajar los campos "de más" para que medio cuadraran. Ahora la
    > etiqueta va **fuera**, encima de la caja, y la caja mide lo que ocupa el texto impreso.
  - **Calibrar cuando un campo no cuadra:** el fondo del editor es el **escaneo** de la factura y
    se estira (`objectFit: fill`) para llenar el papel configurado; si el escaneo no tiene esa
    misma proporción (recortado con márgenes, otro encuadre), colocar campos "a ojo" sobre él
    descuadra la impresión en unas zonas sí y en otras no. Para eso el editor trae:
    - **Hoja de calibración** (botón sobre el lienzo): PDF del tamaño del papel con cuadrícula
      cada 10 mm numerada (`buildCalibrationSheetPdf`). Se imprime al 100%, se pone sobre la
      factura física y se lee el milímetro exacto de cada casilla.
    - **Campos X / Y / Ancho numéricos** en el panel del campo seleccionado, para escribir esa
      medida en vez de arrastrar.
    - Un **aviso ámbar** cuando la proporción del escaneo no coincide con la del papel.
  - **Cada dato se queda dentro de su campo.** Si el texto no cabe en el `width_mm` configurado
    se **achica la letra** (hasta `MIN_FIT_FONT_PT` = 5pt) y, si aun así no entra, se recorta con
    "…" (`fitTextToField()` en `invoiceOverlayPdf.ts`, y el mismo ajuste por script en la ventana
    HTML).
    > 🐞 Corregido: el PDF ignoraba `width_mm`, así que un valor largo —los tres hermanos en el
    > campo "todos en una línea"— se imprimía **por encima** de los campos vecinos (grado,
    > sección). El overlay HTML sí lo contenía con `overflow: hidden`.
- El **recibo de pago PDF** (comprobante propio del sistema, con sus rótulos) es otra cosa: ver
  **Recibo de pago (PDF y correo)** abajo. Lo comparten esas mismas tres pantallas y el correo que
  sale al registrar el pago.

## Recibo de pago (PDF y correo)
Desde el 18/12/2026 el recibo sigue el modelo que pidieron los colegios (Go For English):
**Carta vertical**, logo arriba a la izquierda, título **RECIBO DE PAGO** azul oscuro con sombra
celeste, nombre y RIF del colegio debajo, **marca de agua** con el logo (16 % de opacidad) y el
nombre del colegio en gris azulado, campos *Estudiante (s)*, *Fecha*, *Representante*, *C.I / RIF*
(y *Factura N°* / *Control N°* si los hay), tabla **Concepto · Monto · Descuento** (con la fila
*Total pagado*) y tabla **Método de Pago · Tasa · Referencia**, ambas con encabezado celeste
(`#8DB4E2`), y al pie *Dirección* y *Correo* (+ teléfono) del colegio. Mismos colores para todos los
colegios por ahora; los datos (logo, nombre, RIF, dirección, correo) son los de cada colegio
(`schools`). Si el pago está anulado lleva el sello **ANULADO**.

- **Qué imprime:** *Representante* y *C.I / RIF* son el titular de la factura (`invoice_name` /
  `invoice_rif`); si no hay titular, el representante principal de la familia. Con varios hijos,
  cada concepto lleva el nombre del estudiante; los abonos dicen *(abono)*; las líneas de "Otros"
  salen como *Otros — nota*. En la tabla de métodos, el método lleva su monto; la **Tasa** es la del
  método si es en divisas, o la tasa USD de la factura (`concept_rates.USD` / `usd_rate_estimated`)
  si es en bolívares. Debajo: el equivalente en USD a la tasa del día del pago y el motivo de los
  descuentos.
- **Piezas:** `src/lib/paymentReceipt/receiptData.ts` (arma los textos, puro y con pruebas),
  `src/lib/paymentReceipt/receiptPdf.ts` (dibuja el PDF; pagina con marca de agua y pie en cada
  hoja), `src/hooks/payments/fetchPaymentReceipt.ts` (lee el pago, sus líneas, métodos, estudiantes,
  representante y el colegio) y `src/hooks/payments/paymentReceiptActions.ts` (descargar / enviar).
  El logo se reduce a 600 px por lado (`src/lib/imageShrink.ts`) antes de ir al PDF: a tamaño completo el
  recibo del Demo pesaba ~1 MB; reducido, ~280 KB.
- **Envío por correo al registrar el pago:** al guardar en `PaymentFormModal` o
  `FamilyPaymentFormModal` la app arma el PDF y llama a la Edge Function **`send-payment-receipt`**,
  que lo **adjunta** y lo manda a la cuenta de la familia y a cada representante con correo (misma
  regla que morosidad, `collectFamilyEmails`). El pago ya quedó guardado: el correo nunca lo deshace;
  un segundo aviso dice a quién se envió, que la familia no tiene correo, o el error.
  > 🐞 "Registraron un pago y nunca llegó el recibo": el envío **no existía** (en el código ni en
  > producción solo había recibo por correo para nómina). Se agregó el 18/12/2026.
- **Reenviar:** en el **Reporte de Pagos**, botón ✉ de la columna *Acciones* (solo con
  `payments.register` y en pagos no anulados).
- **`send-payment-receipt` (seguridad):** valida el JWT; solo admin o personal `school` **del
  colegio del pago** con `payments.register` (el dueño los tiene todos), con el módulo `payments`
  activo. Los destinatarios salen siempre de la base, nunca de la petición. El PDF debe empezar por
  `%PDF` y pesar menos de ~3 MB; el nombre del adjunto se limpia. Un pago anulado responde 409.
- **Remitente:** el correo llega con el **nombre del colegio** como remitente (`fromName` del
  mailer, `senderDisplayName`: sin acentos ni caracteres que rompan la cabecera From). La
  dirección sigue siendo la de la plataforma (`SMTP_FROM_EMAIL`), para no romper SPF/DKIM.
  No hay bitácora de estos correos todavía (la de nómina es solo de nómina).

> ⚠️ Regla clave: cualquier cambio en la generación/impresión de la factura debe leer y
> respetar la configuración de `/formatos` (tabla `invoice_templates`), no valores fijos.

## Operaciones / Funciones
| Operación | Rol | Ruta | Permiso | Descripción |
|---|---|---|---|---|
| Dashboard pagos | school | `/pagos` | `payments.view` | Panel general de pagos. |
| Registro de pagos | school | `/pagos/registro` | `payments.register` | Registrar un pago. |
| Estado de cuenta | school | `/pagos/estado-cuenta` | `payments.view` | Estado de cuenta por familia/estudiante. |
| Morosos | school | `/pagos/morosos` | `payments.delinquency` | Listado de morosos. |
| Ingresos | school | `/pagos/ingresos` | `payments.view` | Reporte de ingresos. |
| Reporte de Pagos | school | `/pagos/reporte` | `payments.view` | Consulta de pagos con búsqueda, filtros avanzados y Excel. |
| Config. pagos | school | `/pagos/configuracion` | `payments.config` | Conceptos, planes, métodos y ajustes (4 pestañas). |
| Formato de Facturas | school | `/formatos` (pestaña Facturas) | `payments.config` | Diseño/elección del formato de factura/comprobante. |
| Config. morosidad | school | `/pagos/morosidad` | `payments.delinquency` | Reglas/avisos de morosidad. |
| Mis pagos | representative | `/representative/pagos` | — | Pagos de la familia. |

## Rutas (frontend)
- `/pagos`, `/pagos/registro`, `/pagos/estado-cuenta`, `/pagos/morosos`, `/pagos/ingresos`,
  `/pagos/reporte`
- `/pagos/configuracion`, `/formatos`, `/pagos/morosidad`
- `/representative/pagos`

## Endpoints / Edge Functions
- `send-delinquency-reminders` — recordatorios de morosidad. **Desplegado y activo.** Se dispara
  por cron diario (`cron.schedule('delinquency-reminders', '0 12 * * *', …)` — 12:00 UTC / 08:00
  VE, después del `delinquency-rebuild` de las 07:00; migración
  `20260713120000_delinquency_reminders_cron.sql`, patrón del cron de nómina, secretos en Vault
  `project_url`/`service_role_key`). La función filtra por colegio según
  `delinquency_config.reminder_mode` (never/daily/weekly/monthly_days) y deduplica por día vía
  `delinquency_notifications`.
  > 🐞 "No se enviaban recordatorios" tenía **dos** causas, ambas corregidas y desplegadas:
  > 1. **No había cron** que ejecutara la función (solo estaba el de nómina). Se agregó
  >    `delinquency-reminders`. *(El cron `delinquency-rebuild` que ya existía solo reconstruye
  >    saldos, no envía.)*
  > 2. **Faltaba la FK** `delinquency_config.school_id → schools`, así que el embed
  >    `schools(...)` de la función fallaba con 500 ("Could not find a relationship…"). Se agregó
  >    la FK + índice único por colegio (migración `20260713110000_delinquency_config_school_fk.sql`)
  >    y se recargó el schema cache de PostgREST.
  > Verificado end-to-end: la función responde `{success:true, sent:0, errors:0}` en un día que no
  > coincide con ninguna config (no envía correos de más).
- `fetch-bcv-rates` — tasa de cambio BCV para conversión de montos.
- **Guardar, editar, anular, eliminar y exonerar** pasan por funciones de Postgres `SECURITY INVOKER`
  (`save_payment`, `reverse_payment`, `exonerate_concepts`; migración
  `20261227120200_payment_writes.sql`). Cada una guarda todo o nada, y rechaza el cambio si los saldos
  o el pago cambiaron desde que se abrió la ventana. Eliminar un pago ya anulado no devuelve el saldo
  otra vez.
- `send-payment-receipt` — envía el recibo PDF de un pago a la familia (ver **Recibo de pago
  (PDF y correo)**).

## Configuración de Pagos (`/pagos/configuracion`)
Pantalla `PaymentConfig` ("Configuración de Pagos") con **4 pestañas**:
- **Conceptos** (`payment_concepts`) — conceptos de cobro (matrícula, mensualidad, etc.).
- **Planes** (`payment_plans` + `payment_plan_concepts`) — planes que agrupan conceptos, **por año
  escolar** (ver abajo). UI en `src/components/payments/PaymentPlansTab.tsx`,
  `PlanConceptsDialog.tsx` y `CopyPaymentPlansDialog.tsx`.
- **Métodos de Pago** — métodos disponibles (ver `PaymentMethodsTab`).
- **Configuraciones** — ajustes generales de facturación (ligado a `useBillingMode`).

### Planes por año escolar
Cada año tiene **sus propios planes y precios**: un mismo nombre ("Plan Base") puede costar 75 USD en
2025-2026 y otra cantidad —o en otra moneda— en 2026-2027 sin que un año toque al otro.

- **Modelo:** `payment_plans.school_year_id` y `payment_concepts.school_year_id` (NOT NULL). Cada
  año tiene sus **conceptos** (pestaña Conceptos, con su monto y moneda) y sus **planes**; una cuota
  de plan (`payment_plan_concepts`) solo puede usar un concepto del mismo año
  (`trg_plan_concept_matches_year`).
- **El precio del concepto manda:** al cambiar monto o moneda de un concepto
  (`trg_propagate_payment_concept_price`) se actualizan las cuotas de los planes de **ese año** que
  tenían el precio anterior, y el sync recalcula sus cuotas sin pagos. Una cuota de plan con un monto
  propio distinto al del concepto no se toca; los descuentos del plan se mantienen.
- **Linaje (`payment_concepts.lineage_id`):** las copias de un concepto en otros años comparten el
  linaje del original (`lineage_id = id` en los originales). La **factura** marca los conceptos por
  linaje (`buildInvoiceData`, campos `concept:{lineage_id}`) y el editor de `/formatos` ofrece un
  campo por linaje (`uniqueConceptLineages`, `src/lib/invoiceConceptOptions.ts`), así que las
  plantillas ya diseñadas imprimen bien en todos los años.
- **Copiar:** pestaña Conceptos → `copy_payment_concepts_to_year`; pestaña Planes →
  `copy_payment_plans_to_year`, que además crea en el año destino los conceptos que falten
  (`ensure_payment_concept_in_year`, por linaje o nombre). Diálogo compartido
  `CopyFromYearDialog.tsx`.
- **Pestaña Planes** tiene el selector de año compartido (`useSchoolYearSelection`) y el botón
  **"Copiar de otro año"**, que llama al RPC `copy_payment_plans_to_year(_school_id, _from_year_id,
  _to_year_id, _plan_ids)` (SECURITY INVOKER, respeta la RLS). Copia planes + cuotas y **omite** los
  que ya existen con el mismo nombre en el año destino. Flujo al pasar de año: elegir 2026-2027 →
  copiar de 2025-2026 → ajustar montos/moneda.
- **Qué recalcula editar una cuota del plan:** el trigger `trg_sync_balances_on_payment_plan_concept`
  → `sync_unpaid_balances_for_plan_concept` actualiza las cuotas **sin pagos** (`paid_amount = 0`) de
  ese plan —o sea, solo de ese año—. Si cambió la **moneda**, la cuota pasa a la nueva moneda con la
  tasa vigente de `exchange_rates`. Las cuotas ya abonadas conservan su precio.
- **Asignar un plan** (Registro de Pagos, inscripción) solo ofrece los planes del año; el trigger
  `trg_student_plan_matches_year` rechaza asignar un plan de otro año, y
  `trg_prevent_assigned_payment_plan_year_change` impide mover de año un plan ya asignado.
- **Borrado protegido:** `payment_items.plan_concept_id` y `concept_exonerations.plan_concept_id`
  son `ON DELETE RESTRICT`. Borrar un concepto, una cuota del plan o un plan que ya tiene cobros o
  exoneraciones **falla** (mensaje: *"desactívelo en lugar de borrarlo"*, `friendlyPaymentConfigError`
  en `src/lib/paymentConfigErrors.ts`); las cuotas pendientes sin pago sí se eliminan.
> 🐞 Corregido (migración `20260911120000_payment_plans_per_school_year.sql`): los planes eran
> compartidos entre años. Editar el precio de una cuota reescribía las cuotas sin pago de **todos**
> los años (en MLK, 715 cuotas pendientes de 2025-2026), cambiar la moneda dejaba montos con la
> moneda vieja, agregar un concepto creaba la cuota a estudiantes de años pasados, y borrar un
> concepto/plan borraba en cascada líneas de facturas y exoneraciones. **Backfill:** cada plan quedó
> en el año más antiguo en que estaba asignado (MLK: los 4 en 2025-2026) y se clonó para los años
> posteriores donde ya se usaba ("Plan Base" en 2026-2027, cuyo único estudiante se movió a la copia;
> sus 15 cuotas no tenían pagos).

## Morosidad (`/pagos/morosos` + `/pagos/morosidad`)
- **Cálculo de morosos:** RPCs autoritativos (mismo criterio en UI y en la edge function):
  `get_delinquent_students` (por estudiante) y `get_delinquent_families` (agrupado por familia,
  lo usa `DelinquentFamiliesView`). Se basan en `student_concept_balances` y el `overdue_after_day`
  del colegio. Antes de calcular se suele llamar `rebuild_student_concept_balances_for_active_year()`.
- **Configuración** (`DelinquencyConfig`, `/pagos/morosidad`): guarda en `delinquency_config`
  el día de corte y la frecuencia de recordatorios (`reminder_mode` + días).
- **Pipeline de recordatorios:** cron diario `delinquency-reminders` (12:00 UTC) → invoca
  `send-delinquency-reminders` → por cada colegio evalúa `reminder_mode` vs. hoy → arma la deuda
  desde el RPC → envía por `send-email` (o SMTP si hay plantilla propia `email_templates`
  `template_type='delinquency'`) → registra en `delinquency_notifications` (dedupe por día).
  Ver detalle y correcciones en **Endpoints / Edge Functions**.
- **La morosidad bloquea notas y boletas:** un estudiante con alguna cuota vencida deja de ver
  sus notas y no puede descargar la boleta desde el portal del representante. La comprobación es
  `student_has_overdue_balance()`, una versión **STABLE** de `_moroso_balance_lines` (mismas
  reglas de vencimiento y `overdue_after_day`) **sin** el `rebuild_...` VOLATILE, para poder
  usarla dentro de las políticas RLS. Ver [09-notas](09-notas-y-boletas.md).
- **Cron `delinquency-rebuild` (`0 7 * * *`):** solo ejecuta
  `rebuild_student_concept_balances_for_active_year()` (reconstruye saldos), **no envía correos**;
  no confundir con `delinquency-reminders`.

> 📌 **Estado operativo (jul 2026):** los **4 colegios** están en `reminder_mode = 'never'` a
> pedido — no se envía ningún recordatorio por ahora. Los 2 que no tenían fila tienen `never`
> explícito. El cron `delinquency-reminders` queda agendado pero inofensivo (envía 0 mientras
> todos estén en `never`); para reactivar, cambiar la frecuencia del colegio en `/pagos/morosidad`.

## Datos / Tablas (Supabase)
- `invoice_templates` — plantillas de formato de factura: `school_id`, `config` (JSON),
  `is_active` (una sola activa por colegio).
**Configuración (catálogo):**
- `payment_concepts` — conceptos de cobro: `concept_type`, `currency`, `default_amount`, `is_active`.
- `payment_plans` — planes; `payment_plan_concepts` — conceptos del plan con
  `amount`, `discount_type`/`discount_value`, `due_day`/`due_month`, `is_recurring`, `is_mandatory`.
  El **descuento** puede ser `percentage` (0–100) o `fixed` (monto absoluto en la moneda del
  concepto); el neto es `calcFinalAmount()` en `PaymentConfig.tsx`
  (`amount·(1−%/100)` o `amount−fijo`, con piso en 0).
- `school_payment_methods` — métodos de pago configurados: `method_type`, `label`,
  `config` (JSON), `is_active`.
- `delinquency_config` — reglas de morosidad **(una fila por colegio)**: `school_id`
  (**FK → `schools`**, con índice único por colegio — ambos agregados en
  `20260713110000_delinquency_config_school_fk.sql`), `overdue_after_day` (día de corte),
  `reminder_mode` (`never`/`daily`/`weekly`/`monthly_days`), `reminder_days_of_week` (jsonb,
  p.ej. `["lunes","jueves"]`), `reminder_days_of_month` (jsonb, p.ej. `[1,15]`).
- `delinquency_notifications` — **bitácora de recordatorios enviados**: `school_id`,
  `student_id`, `family_id`, `email_sent_to`, `total_owed_ves`, `concepts_detail`, `status`
  (`sent`/`failed`), `error_message`, `sent_at`. Sirve de **dedupe por día** (no reenviar al
  mismo estudiante el mismo día) y de auditoría de envíos/fallos.

**Asignación y saldos (estado de cuenta):**
- `student_payment_plans` — plan asignado a un estudiante por año escolar.
- `student_concept_balances` — **el ledger**: saldo por estudiante × `plan_concept` × año:
  `total_amount`, `paid_amount`, `balance`, `status`, `currency`,
  `exchange_rate_snapshot`, `last_payment_date`. Fuente del estado de cuenta y morosidad.
- `family_credits` — **ledger de "saldo a favor" por familia** (append-only): filas `entry_type`
  `credit` (genera saldo) o `debit` (lo consume), `amount_ves`, `source_payment_id` (factura que
  generó el crédito), `applied_payment_id` (factura donde se aplicó), `note`. El saldo disponible
  es `SUM(credit) - SUM(debit)` (RPC `get_family_credit_balance(_family_id)`). Se usa cuando un
  pago deja un sobrante que el representante quiere abonar a una cuota futura, en vez de
  registrarlo como ingreso realizado en "Otros".
  > 🐞 Bug corregido (migración `20260714130000_create_family_credits.sql`): antes, un sobrante
  > sin marcar "Agregar a Otros" solo quedaba como texto libre en `payments.observations` — no
  > existía ninguna tabla que lo registrara, así que no aparecía en el historial, el dashboard ni
  > el estado de cuenta (caso real: factura 016836, 20,43 VES de sobrante documentados solo en la
  > nota). La migración crea `family_credits` y hace un backfill retroactivo de ese caso.

**Pagos / factura:**
- `payments` — comprobante/factura emitida: `control_number`, `invoice_number`,
  `invoice_name`/`invoice_rif`/`invoice_address`/`invoice_phone`, `total_amount_ves`,
  `status`, anulación (`voided_at`/`voided_by`/`void_reason`), `student_id`, `school_year_id`.
- `payment_items` — líneas del pago por concepto del plan: `plan_concept_id`, `student_id`
  (**clave para resolver el/los estudiante(s) en modo familia**, donde `payments.student_id`
  es null), `amount_ves`, `is_partial`, y el **descuento ad-hoc** de esa cuota
  (`discount_amount_ves`, `discount_original_amount`, `discount_type`, `discount_value`,
  `discount_reason` — ver "Descuento ad-hoc por cuota"). El **tipo** del concepto se obtiene vía
  `payment_plan_concepts → payment_concepts.concept_type` (`mensualidad`, `inscripcion`,
  `seguro_escolar`, …).
- `payment_others` — líneas de ingresos que **no** cuelgan de un concepto del plan (categoría
  **"Otros"** en Ingresos): `payment_id`, `amount_ves`.
- `payment_method_entries` — pago **multi-método**: por entrada `method`, `currency`,
  `amount_original`, `amount_ves`, `exchange_rate`, `bank_name`, `reference_code`.
  > **Autocompletado del banco:** al elegir un método del colegio que tenga banco configurado
  > en su `config`, el campo **Banco** de esa línea se rellena solo con ese banco
  > (`src/lib/paymentMethodBank.ts`, usado por `PaymentFormModal`, `FamilyPaymentFormModal` y
  > `EditPaymentModal`). Si el usuario escribió un banco a mano no se sobrescribe: solo se
  > reemplaza el valor que había puesto el método anterior.
- `payment_reports` — pagos **reportados por la familia** pendientes de confirmar
  (`confirmed_at`/`confirmed_payment_id`).
- `payment_edit_log` — **auditoría de ediciones de pagos**: `payment_id`, `school_id`,
  `edited_by`, `reason` (motivo, obligatorio en la UI), `before_snapshot`/`after_snapshot` (jsonb
  con el pago + items + métodos + créditos antes/después de editar). Una fila por cada vez que se
  usa **"Editar pago"** en el historial familiar.

**Tasas de cambio:** `bcv_rates`, `exchange_rates` (alimentan la conversión a VES).

## Tasas de cambio (`ExchangeRateWidget`)
Widget flotante (`src/components/payments/ExchangeRateWidget.tsx`) presente en Registro de
Pagos y Registro de Nómina. Muestra USD/EUR/COP en VES.

**Dos capas de tasa:**
- **Oficial (BCV):** `bcv_rates` (global por `published_date`) → se propaga a `exchange_rates`
  (por `school_id`) vía la edge function `fetch-bcv-rates`. **Es la fuente para conversiones.**
- **Override personal (temporal):** cuando un usuario **edita** una tasa en el widget, NO se
  escribe en la DB (eso la cambiaría para todos los colegios y además la sobrescribe el
  auto-refresco BCV). Se guarda en **`localStorage`** por `school_id`+`currency` con **TTL de
  3 horas** (`src/lib/exchangeRateOverride.ts`); al expirar se elimina y vuelve la tasa BCV.
  Es **solo para ese usuario/navegador**.

**Auto-refresco:** al montar, el widget llama `ensureFreshBcvRates()` (solo trae de BCV si la
fecha en DB no es la de hoy en Caracas). El botón **"Actualizar hoy"** fuerza la descarga
llamando directo a `fetch-bcv-rates` aunque ya sea la fecha de hoy.
> Antes el widget del **colegio** nunca refrescaba (solo lo hacían flujos del representante en
> `RepPayments`/`PaymentReportModal`), por eso la tasa se quedaba con la fecha vieja.

**El override alcanza las conversiones del mismo usuario:** `PaymentFormModal`,
`FamilyPaymentFormModal` (`getRate`) y `usePayrollUsdRate` aplican `applyRateOverride(...)`
encima de la tasa de `exchange_rates`. `PaymentReportModal` (representante) NO lo usa: las
familias siempre convierten con la tasa oficial.

## Ver en USD o Bs (switch, desde el 16/12/2026)
Las cuotas se fijan en USD (o EUR) y se cobran en bolívares a la tasa BCV del día; cada factura
congela esa tasa en `payments.concept_rates` (`{"USD": 156.37}`). En la esquina del encabezado de
Dashboard, Registro, Estado de cuenta, Morosos, Ingresos, Reporte de Pagos y Dashboard de Nómina
hay un switch **USD | Bs** (`CurrencySwitch`), recordado por colegio en `localStorage`
(`payments-display-currency:<school_id>`) y compartido por todas esas pantallas. Arranca en Bs.
COP no se ofrece: el BCV no lo publica y en la base no hay tasa real de pesos.

**Reglas (`src/lib/displayCurrency.ts`, con pruebas):**
- **Lo cobrado o pagado** se pasa a USD con la **tasa del día de la operación**, nunca la de hoy
  (`invoiceUsdRate`: `concept_rates.USD`, o la calculada de las facturas viejas). Las tablas
  muestran siempre la **Tasa BCV** de cada factura y el total en la otra moneda.
- **Lo que se debe** va en sus **dólares reales** (`balance / exchange_rate_snapshot`) y, en Bs,
  a la **tasa de hoy** (`useTodayRates`, misma fuente y override que el formulario de pago).
  > Cambio de comportamiento: antes "Deuda total"/"Saldo pendiente" sumaban `balance`, que son
  > bolívares a la tasa del último movimiento de cada cuota (en el Demo, 15,21 M Bs guardados
  > contra 15,89 M Bs a la tasa del 16/12/2026 por los mismos 16.915 $).
- **Estado de cuenta:** Pagado = lo cubierto tal como se cobró (Bs) o en sus dólares; Cargos =
  Pagado + Pendiente; lo exonerado sigue fuera de Pagado. El saldo a favor (en Bs) se pasa a USD
  con la tasa de hoy.
- **Morosos:** los RPC devuelven el pendiente en Bs guardados; `useOwedInCurrency` lo convierte
  con la moneda y la tasa de cada cuota del ledger.
- **Nómina:** un pago en USD usa su `exchange_rate` y su neto exacto en dólares; uno hecho en Bs
  no tiene tasa propia y no se cuenta en dólares (se avisa).
- **Excel** de Ingresos y Reporte de Pagos: las columnas de siempre quedan en su lugar y se
  agregan **al final** Tasa BCV y los montos en USD.

**Facturas viejas sin tasa** (anteriores a `concept_rates`; 66, jul 2025 – jul 2026):
`payments.usd_rate_estimated` (migración `20261216140000_payments_usd_rate_estimated.sql`) guarda
una tasa **calculada**, solo para mostrar (editar un pago sigue usando `concept_rates`). En orden:
los bolívares cobrados (+ descuento) entre el monto en USD de sus cuotas completas; la tasa de su
propio método en dólares; la tasa BCV de esa fecha (hasta 4 días antes); la más usada ese día. 65 de
66 quedaron con tasa; la que no, sale como "sin tasa" y no se suma en dólares. En pantalla la tasa
calculada lleva un asterisco con su explicación (`RateCell`). Las facturas nuevas guardan siempre
la tasa USD, aunque el concepto sea en euros.

## Dashboard de Pagos (`/pagos`)

### Tarjetas (KPIs)
`PaymentDashboard.tsx` muestra, para el **año escolar activo**: *Hoy* / *Registrados hoy* /
*Este mes* (suma de `payments.total_amount_ves`), *Total recaudado*, *Deuda total*,
*Morosos* (o *Familias morosas* según `billingMode`), *Créditos disponibles*,
**Descuentos otorgados** y **Cuotas exoneradas**.

> 💡 **Total recaudado = Σ `paid_amount` − descuentos ad-hoc − exoneraciones.** El ledger
> mantiene `paid_amount + balance = total_amount`, así que `paid_amount` **incluye** lo
> descontado y lo exonerado; ninguno de los dos entró en caja, por eso se restan y se muestran
> en sus propias tarjetas (con el subtexto *"sin contar X en descuentos y exoneraciones"*).
> *Deuda total* y *Morosos* salen de `balance`, que ya quedó en 0 en esas cuotas.

### "Últimos Pagos"
Tabla con los últimos pagos `completed`. La columna
**Estudiante / Familia** se resuelve así (un pago puede no traer `student_id`):
- **Estudiante(s):** en **modo estudiante** el pago trae `student_id` → `students.form_data`.
  En **modo familia** el pago trae `student_id = null` y `family_id` set; los estudiantes se
  obtienen de **`payment_items.student_id`** (embebido `payment_items(student_id, students(form_data))`),
  admitiendo varios hijos por pago.
- **Titular/Familia:** `Flia. [father_last_name] [mother_last_name]`; si la familia no tiene
  apellidos, se usa **`payments.invoice_name`** (titular de la factura, siempre capturado al
  registrar). El nombre del estudiante va arriba y el titular/familia debajo.
> 🐞 Bug corregido: antes solo se leía `students`/`families`; en modo familia (sin `student_id`
> y con apellidos vacíos) la columna quedaba en "—". Ahora resuelve por `payment_items` y cae
> a `invoice_name`.

### Nombre de familia en las listas (`familyDisplayName.ts`)
La columna **Familia** muestra `father_last_name`+`mother_last_name`; como suelen venir vacíos,
si no hay apellidos propios se toman los del **representante principal**
(`representatives.is_primary`, fallback: primer representante) desde su `form_data`
(`primer_apellido`/`segundo_apellido`). **No** se usan los apellidos del estudiante. El sort y la
búsqueda usan el mismo apellido de respaldo. Helper compartido en `src/lib/familyDisplayName.ts`
(`familySurname` + `buildPrimaryRepMap`), usado por **Registro de Pagos**
(`FamilyPaymentRegistrationTab`), **Estado de cuenta por familia** (`FamilyLedgerView`) y
**Morosos por familia** (`DelinquentFamiliesView`).
> 🐞 Antes las tres listas mostraban "Sin apellidos" para casi todas las familias aunque
> hubiera representante.

En **Morosos por familia** (`DelinquentFamiliesView`) la columna **"Estudiantes con Deuda"**
lista los **nombres** de los estudiantes morosos (no solo el contador). Los nombres se resuelven
con una consulta directa a `students` (`studentInfoMap`), para cubrir también a los morosos **no
inscritos** en el año activo (que no aparecen en `enrollments`).

## Reporte de Ingresos (`/pagos/ingresos`)
Pantalla `IncomesReport` con la tabla **"Detalle de Pagos"** (pagos con `status <> 'voided'` del
año/mes; `N°` de operación **estable por mes**, asignado por `created_at` ASC antes de filtrar) y
tarjetas de totales (Total Ingresos / Mensualidad / Inscripción / Seguro Escolar / Otros).

**Columnas por tipo de concepto:** cada pago se descompone sumando sus `payment_items` por
`payment_plan_concepts → payment_concepts.concept_type`:
- **Mensualidad** = items con `concept_type = 'mensualidad'`.
- **Inscripción** = `'inscripcion'`.
- **Seguro Escolar** = `'seguro_escolar'`.
- **Otros** = items de cualquier otro tipo (cuotas especiales, laboratorio…) + `payment_others`.
  Lo reparte la base (`get_income_report_page`): cada línea va a una sola columna. Hasta el 2026-12-27 las cuotas especiales no salían en ninguna.
- **Total Ingresos** = `payments.total_amount_ves`. Puede superar la suma de columnas por lo pagado
  de más que quedó como saldo a favor. Nombre/RIF salen de `invoice_name`/`invoice_rif`.

> 💰 **Descuentos y exoneraciones no aparecen aquí, y es a propósito:** este reporte cuenta
> **dinero cobrado**. `payment_items.amount_ves` es solo efectivo (el descuento vive en
> `discount_amount_ves`) y las exoneraciones no generan líneas de pago, así que las columnas
> siguen cuadrando con `total_amount_ves` sin ajustes. Lo condonado se consulta en el
> **Dashboard** (KPIs *Descuentos otorgados* / *Cuotas exoneradas*).

**Exportar a Excel** (botón "Descargar Excel", helper `src/lib/incomesExcel.ts`):
- Usa **`xlsx-js-style`** (fork de SheetJS con estilos; el `xlsx` community no colorea celdas).
- Encabezado y filas del detalle, y **una fila TOTALES** con el total impreso bajo cada columna
  numérica, coloreada.
- Debajo, un **resumen vertical centrado** (título + los 5 totales, uno debajo del otro),
  también coloreado. Montos como número real con formato `#,##0.00`.
- Respeta los filtros/mes activos: al pulsar pide a la base todas las filas que cumplen, no solo la
  página. Fechas con `formatDateOnly`.

**Por páginas desde la base** (`get_income_report_page`, `SECURITY INVOKER`,
`20261227120400_payment_report_pages.sql`): 20 facturas por página. La base numera, filtra y suma;
las tarjetas son el total de **todo lo filtrado**, no de la página. Los filtros de texto no miran
acentos, la fecha se puede escribir como se ve (`1/7/2026`) y los "≥ monto" comparan en la moneda en
pantalla. Piezas: `src/lib/incomeReportPage.ts` (con pruebas),
`src/hooks/payments/useIncomeReportPage.ts` y `src/components/payments/IncomeReportTable.tsx`.

## Reporte de Pagos (`/pagos/reporte`)
Consulta transversal de **todo lo cobrado, descontado y exonerado** en un año escolar
(`PaymentsReport.tsx`). Complementa a **Ingresos**, que es un cuadre fiscal de columnas fijas y
no se debe alterar: este reporte es de búsqueda y auditoría, y ahí sí se agregan datos libremente.

**Grano: una fila por FACTURA.** Una factura familiar cubre cuotas de varios hijos; todo eso se
agrega en la misma fila (estudiantes, grados, planes, conceptos y montos) y se **despliega** con
el chevrón para ver el detalle línea por línea, igual que el historial de pagos. Cada línea del
detalle es una **cuota cobrada** (`payment_items`), un **ingreso de "Otros"** (`payment_others`)
o una **cuota exonerada** (`concept_exonerations`), con su etiqueta de tipo.
> 🐞 Corregido: la primera versión ponía una fila por cuota, así que una factura de tres
> hermanos aparecía tres veces. El reporte es **por factura**; el desglose va dentro.

**Columnas:** acciones, chevrón de detalle, N° de factura (+ control), fecha, familia (+ titular),
estudiantes (+ sus grados/secciones), conceptos (+ cuántos y si hay parciales), plan, total de la
factura, descuento, exonerado, métodos (+ referencia) y estado. Al desplegar: cada concepto con
su estudiante, grado, monto (y monto en moneda original), descuento o exoneración con su motivo,
más las formas de pago, banco, referencia, titular y observaciones.

Las **exoneraciones sin factura** (aplicadas sin cobrar nada) forman su propia fila, sin N° de
factura ni acciones de impresión.

**Orden:** por defecto **N° de factura ascendente**, tratando el número como número aunque traiga
ceros a la izquierda (`016836` va después de `9836`) y dejando las vacías al final. Se puede
ordenar por fecha, estudiantes, familia, plan, conceptos, total o estado haciendo clic en la
cabecera (segundo clic invierte). El desempate siempre es por factura, para que dos corridas den
el mismo orden.

**Filtros:** búsqueda libre (factura, control, estudiante, cédula, familia, titular, concepto,
plan, referencia, banco, observaciones y motivos, **sin acentos**) más un panel avanzado con:
rango de fechas, estado (completado/anulado), tipo de línea (la factura entra si CUALQUIERA de
sus líneas es de ese tipo), plan, tipo de concepto, método de
pago, moneda del concepto, rango de monto y tres interruptores (*solo con descuento*, *solo
exoneradas*, *solo abonos parciales*). El botón muestra cuántos filtros hay activos y permite
limpiarlos.

**Año escolar:** mismo selector compartido que Registro de Pagos y Morosos
(`useSchoolYearSelection` + `SchoolYearSelect`), con el aviso ámbar cuando no es el año en curso.

**Paginación:** 20 facturas por página, sobre el resultado ya filtrado y ordenado.

**Columna "Acciones" (primera de la tabla):** cada factura tiene dos botones:
- 🖨 **Imprimir factura** — abre la **factura sobre el formato preimpreso** usando la plantilla
  **activa de `/formatos`** (`printInvoiceOverlay` + `buildInvoiceData`). El papel sale con el
  tamaño exacto de la plantilla (`@page size: {paper_width_mm}mm {paper_height_mm}mm; margin: 0`)
  y cada dato en las coordenadas `x_mm`/`y_mm`, `font_size_pt` y `bold` configuradas, para que
  **calce** sobre la factura física — es lo mismo que muestra la vista previa del editor de
  formatos. Si el colegio no tiene plantilla activa, avisa y no imprime nada.
- ⬇ **Descargar recibo PDF** — el comprobante **propio del sistema**, no la factura fiscal (ver
  **Recibo de pago (PDF y correo)**).
- ✉ **Enviar recibo por correo** — lo reenvía a la familia (solo con `payments.register`, no en
  pagos anulados).
Las exoneraciones sin factura no tienen botones (no hay factura que imprimir).

**Excel:** el botón *Descargar Excel* exporta **lo que esté filtrado en ese momento**; si no hay
filtros, exporta todas las facturas del año. Salen **dos hojas**: *"Facturas"* (una fila por
factura, lo mismo que la pantalla, con fila de TOTALES) y *"Detalle por cuota"* (una fila por
concepto/estudiante, para tabular sin perder el desglose). Encabezado congelado y el mismo estilo
que el Excel de Ingresos (`xlsx-js-style`). El nombre del archivo indica el año y si venía
filtrado.

**Piezas:** `get_payments_report_page` (la base filtra, ordena, suma y elige la página),
`src/lib/paymentsReportPage.ts` (argumentos y armado de la página) y `src/lib/paymentsReportRows.ts`
(una fila por factura a partir de sus datos), las dos con pruebas; datos en
`src/hooks/payments/usePaymentsReportPage.ts`, exportación en `src/lib/paymentsReportExcel.ts`, y
UI en `PaymentsReportFilters.tsx` + `PaymentsReportTable.tsx`.

**Qué refleja del registro de pagos:** todo lo que escribe el modal al guardar — la factura
(`payments`), sus cuotas con **descuento ad-hoc** y su motivo (`payment_items`), las **formas de
pago** con banco y referencia (`payment_method_entries`), los ingresos de **"Otros"**
(`payment_others`), las **cuotas exoneradas** (`concept_exonerations`) y el **saldo a favor**
que la factura generó o consumió (`family_credits`), que aparece en el detalle desplegable y en
el Excel.

**Por páginas desde la base (rendimiento, 2026-12-27):** `get_payments_report_page`
(`SECURITY INVOKER`, `20261227120400_payment_report_pages.sql`) devuelve los totales de todo lo
filtrado, las opciones de los filtros y los datos crudos de 20 facturas; `buildPaymentReportRows` arma
cada fila. Un cambio en qué se busca, cómo se ordena o qué se suma va en esa función, no en el
navegador. Buscar espera 300 ms al escribir. El Excel pide todo lo filtrado al pulsar el botón. Antes
se bajaba el año completo en 10 consultas y se filtraba en el navegador.

> 🐞 **Timeout corregido (`57014`)**: la primera versión pedía un solo `select` con
> `payments → payment_items → payment_plan_concepts → payment_plans/payment_concepts`
> embebidos. Cada nivel de anidamiento **vuelve a evaluar las políticas RLS del nivel anterior**,
> y esas políticas llamaban `auth.uid()`/`is_admin()` **por fila**: medido con
> `EXPLAIN (ANALYZE, BUFFERS)` como rol `authenticated`, 587 líneas leían ~190.000 buffers y
> tardaban 1,1 s solo en esa pieza; con los embebidos completos se pasaba del límite de 8 s y el
> año 2025-2026 (405 facturas) no cargaba. Se corrigió por los dos lados —consultas planas y
> políticas RLS optimizadas (ver **Rendimiento de RLS**)—: las cuatro consultas del reporte
> tardan ahora **menos de 6 ms cada una**.

## Registro de Pagos por año escolar (`/pagos/registro`)
La pestaña **Registro de Pagos** tiene un **selector de año escolar** (arriba de la lista, en
ambos modos de facturación). Antes la pantalla quedaba fija en el año con `is_active = true`, así
que no se podían cobrar cuotas de un año distinto (caso real: cobrar la matrícula de 2026-2027
mientras 2025-2026 sigue siendo el año en curso).

- El selector lista **todos** los `school_years` del colegio (`year_range` DESC) y arranca en el
  activo; si ninguno lo está, en el más reciente. El activo se marca "(activo)" y, cuando el año
  elegido **no** es el activo, aparece un aviso ámbar para que nadie cobre en el año equivocado.
- **Todo** lo que cuelga del año se recarga con el año elegido: inscripciones (grado/sección),
  `student_payment_plans`, `student_concept_balances` (columna "Saldo Pendiente"), el modal de
  registro (`PaymentFormModal` / `FamilyPaymentFormModal` reciben `schoolYearId`) y el historial.
  El pago se inserta con `school_year_id` = **el año elegido**.
- Al cambiar de año se cierran los modales y se limpia la selección; en modo familia la pestaña
  se **remonta** (`key={selectedYear.id}`) para no arrastrar estado del año anterior.
- **Asignar plan en un año no activo funciona:** `student_payment_plans` es único por
  (`student_id`, `school_id`, `school_year_id`) y el trigger de alta llama a
  `create_missing_student_concept_balances_for_assignment`, que siembra los saldos con el
  `school_year_id` **de la fila**, no con el año activo.
- En modo familia la lista sale de `student_schools` (no de `enrollments`), así que las familias
  aparecen aunque todavía no haya inscripciones en el año nuevo (los hijos salen "No inscrito").

**Morosos (`/pagos/morosos`) tiene el mismo selector**, en los dos modos (Estudiantes Morosos y
Familias Morosas). No hizo falta tocar la BD: `get_delinquent_students` y `get_delinquent_families`
ya reciben `_school_year_id` y delegan en `_moroso_balance_lines(_school_id, _school_year_id)`,
que filtra `student_concept_balances` por ese año **y deriva el rango de años
(`v_start_year`/`v_end_year`) del `year_range` del año pedido**, no del activo — por eso los
vencimientos por `due_month` se calculan bien en cualquier año.

> El `PERFORM rebuild_student_concept_balances_for_active_year()` que hace
> `_moroso_balance_lines` sigue apuntando al año activo, pero solo **inserta** cuotas faltantes
> (nunca modifica las existentes), así que consultar otro año no altera nada.

**Pieza compartida:** `src/hooks/useSchoolYearSelection.ts` (años del colegio + año elegido) y
`src/components/payments/SchoolYearSelect.tsx` (el combo + el aviso ámbar). La usan **Registro de
Pagos, Morosos, Reporte de Pagos, Estado de cuenta (estudiante y familia) e Ingresos**; el texto
del aviso se pasa por prop (`inactiveWarning`).

**El año elegido se recuerda** (`src/lib/schoolYearPreference.ts`, con pruebas): se guarda en
`localStorage` por colegio (`payments-school-year:<school_id>`) y lo comparten todas esas
pantallas, así que recargar o pasar de Registro a Estado de cuenta/Reporte **no rebota al año
activo**. Solo se guarda un año **no activo**: elegir el activo borra la preferencia, para que al
activarse un año nuevo todos lo sigan por defecto. Si el año guardado ya no existe, se usa el
activo. Mientras el año elegido no sea el activo se muestra un **banner ámbar** con el botón
*"Volver a {año activo}"*.
> 🐞 Corregido (caso Martin Luther King, sep 2026): al activarse 2026-2027 la contadora elegía
> 2025-2026 para cobrar deudas, pero la selección vivía solo en memoria y al recargar o volver a
> la pantalla quedaba otra vez en 2026-2027; además el Estado de cuenta estaba fijo en el año
> activo y no mostraba lo recién cobrado. Las facturas **sí** se guardaban en 2025-2026
> (verificado en BD: 0 pagos y 0 saldos tocados en 2026-2027).

### Columnas del modal por cuota
En la tabla de conceptos del modal (estudiante y familia), además del checkbox y el
*Monto a pagar*, cada cuota tiene dos acciones (detalle en **Reglas de negocio**):
- **Descuento** — rebaja puntual de esa cuota en esa factura (monto fijo o % del pendiente,
  motivo obligatorio). El monto a pagar se ajusta solo y la cuota queda saldada.
- **Exonerar** — el estudiante **no paga** esa cuota: se cierra el saldo, no se cobra ni se
  factura. Se puede cobrar unas cuotas y exonerar otras en el mismo registro.

> ⚠️ Lo que **sigue** atado al año activo (por diseño, no cambió): el **dashboard** `/pagos`, el
> **portal del representante** (`RepPayments`) y los **recordatorios automáticos** de morosidad (`send-delinquency-reminders`, que resuelve el
> año con `is_active = true`). Un pago registrado en un año futuro no aparece en "Últimos Pagos"
> hasta que ese año se active, y el cron nunca manda correos por deudas de un año que no está en
> curso. Para ver los ingresos de otro año, usar **Ingresos** (`/pagos/ingresos`), que ya tiene su
> propio selector.

## Rendimiento de RLS (módulo de pagos)
Las políticas de las tablas de pago llamaban `auth.uid()` / `is_admin()` **directamente**, y
Postgres las evalúa **una vez por fila**. Como el reporte y el estado de cuenta encadenan tablas
(`payments → payment_items → payment_plan_concepts → payment_plans/payment_concepts`), cada nivel
volvía a evaluar la política del anterior, y `user_roles` —que aparece dentro de casi todas—
tiene a su vez su propia política. El resultado eran cientos de miles de buffers por consulta.

**Regla:** en toda política nueva o editada, envolver esas llamadas en un **subselect escalar**:
`ur.user_id = (select auth.uid())`, `(select public.is_admin())`. El planificador las evalúa
entonces una sola vez por consulta (InitPlan) y la condición sigue siendo idéntica: no cambia
quién ve qué, solo cuándo se evalúa.

Aplicado en `20260909120000_optimize_payments_rls_and_indexes.sql` a `user_roles`, `payments`,
`payment_items`, `payment_method_entries`, `payment_others`, `payment_plans`, `payment_concepts`,
`payment_plan_concepts`, `student_concept_balances` y `concept_exonerations`. Medido antes/después
sobre el mismo plan: **1.096 ms → 6,1 ms** y 190.000 → 4.471 buffers.

La misma migración repara **drift de esquema** detectado en producción: faltaban las PRIMARY KEY
de `payments`, `payment_items`, `payment_method_entries`, `payment_plan_concepts`, `payment_plans`
y `payment_concepts` (existían solo índices únicos sobre `id`), e índices por
`payment_items(plan_concept_id)`, `payment_others(payment_id)` y
`payments(school_id, school_year_id, payment_date DESC)`.

## Reglas de negocio
- **Fechas calendario (`payment_date`, etc.):** mostrar SIEMPRE con `formatDateOnly()` de
  `src/lib/dateUtils.ts` (extrae `YYYY-MM-DD` sin conversión de zona). **Nunca**
  `new Date(fecha).toLocaleDateString(...)` sobre una fecha "solo fecha": `new Date("2026-07-03")`
  se interpreta como UTC y en Venezuela (UTC-4) retrocede al día 2.
  > 🐞 Corregido en el historial familiar (`FamilyPaymentHistoryModal`) y en el estado de cuenta
  > por familia + su PDF (`FamilyLedgerView`), que mostraban un día antes. El dashboard y
  > `PaymentHistoryModal` ya usaban `formatDateOnly`.
- **El formato de factura se define en `/formatos` (tabla `invoice_templates`) y la
  emisión/impresión debe respetarlo** — mismo patrón que la boleta en notas.
- Solo una plantilla de factura activa por colegio.
- **Estado de cuenta / morosidad** se calculan sobre `student_concept_balances`
  (`total_amount` − `paid_amount` = `balance`), no sobre `payments` directamente.
- Al asignar un plan (`student_payment_plans`) se generan los balances por concepto
  (ver funciones `create_missing_student_concept_balances_*`,
  `rebuild_student_concept_balances_for_active_year`).
- **Planes por año:** cada plan es de un año escolar; editar sus cuotas solo recalcula las cuotas
  sin pagos de ese año (ver **Planes por año escolar**).
- **Descuento del plan aplicado al ledger:** el `discount_type`/`discount_value` del
  `payment_plan_concepts` se descuenta al **sembrar** el balance, no en la UI. Las funciones
  generadoras usan el helper SQL `discounted_plan_concept_amount(amount, type, value)` para
  fijar `original_amount` (neto, en moneda del concepto) y `total_amount = neto · tasa`. Así el
  descuento se refleja por igual en el **modal de registro** (`PaymentFormModal`, que solo
  muestra el ledger), en el **estado de cuenta** y en **morosidad/ingresos**.
  > 🐞 Bug corregido (migración `20260714120000_apply_plan_concept_discount_to_balances.sql`):
  > las funciones de saldo eran anteriores a la columna de descuento (`20260610160000`), así que
  > sembraban el **monto bruto** y la cuota salía sin descuento en el registro. La migración
  > reescribe las 3 funciones generadoras, agrega `sync_unpaid_balances_for_plan_concept` +
  > trigger para resincronizar cuotas **no pagadas** cuando se edita `amount`/descuento, y hace
  > **backfill** de los balances no pagados ya creados. Solo toca cuotas con `paid_amount = 0`
  > para no alterar pagos ya registrados.
- **Descuento ad-hoc por cuota (al registrar el pago):** además del descuento del plan, en los
  modales de registro (`PaymentFormModal`, `FamilyPaymentFormModal`) y de edición
  (`EditPaymentModal`) cada cuota seleccionada tiene una columna **Descuento** que aplica una
  rebaja **solo a ese pago** — el caso típico es un alumno que ingresa a mitad de mes y paga
  media mensualidad, sin tener que crearle un plan aparte. Se captura como **monto fijo** (en la
  moneda del concepto) o **porcentaje del pendiente**, con **motivo obligatorio**.
  - Regla de cobertura: **`cuota saldada = amount_ves (efectivo) + discount_amount_ves`**. El
    descuento cierra la cuota (`balance = 0`, estado *Pagado*, fuera de morosos) pero **no es
    ingreso**: `payments.total_amount_ves` y `payment_items.amount_ves` siguen siendo solo
    efectivo, así que el reporte de **Ingresos** y su Excel cuadran sin cambios.
  - Columnas en `payment_items` (migración `20260902120000_add_adhoc_discount_to_payment_items.sql`):
    `discount_amount_ves`, `discount_original_amount` (moneda del concepto), `discount_type`
    (`none`/`fixed`/`percentage`), `discount_value` (lo tecleado) y `discount_reason`
    (CHECK: obligatorio si hay descuento). El cálculo vive en `src/lib/paymentItemDiscount.ts`
    (con pruebas) y la UI en `src/components/payments/ConceptDiscountCell.tsx`.
  - En el ledger, `paid_amount` **absorbe** el descuento para conservar el invariante
    `paid_amount + balance = total_amount` (lo asumen las reversiones y el trigger
    `sync_unpaid_balances_for_plan_concept`, que solo resincroniza filas con `paid_amount = 0`).
    Por eso el Dashboard resta los descuentos a **"Total recaudado"** y los muestra aparte en el
    KPI **"Descuentos otorgados"**.
  - Anular o borrar un pago devuelve la **cobertura completa** (efectivo + descuento) con
    `itemCoverageVes()`; editarlo reabre la cuota completa vía `oldContributionByBalance`.
  - Comprobante/factura: los recibos PDF llevan columna **Descuento** y la línea
    *"Descuentos otorgados"* con el motivo; las plantillas de factura ganan los campos
    `total_discount` y `discount_reason` (opcionales, no cambian las plantillas existentes).
- **Exoneración de una cuota (`concept_exonerations`):** el colegio **perdona el pendiente
  completo** de una cuota concreta (hijo de personal, beca, caso social) porque el estudiante
  **no la va a pagar**.
  - **Dónde se aplica:** en el **registro de pago**, en la columna *Exonerar* — justo al lado de
    *Descuento* — de `PaymentFormModal` y `FamilyPaymentFormModal`. Al marcarla, la cuota se
    deselecciona (no se cobra) y deja de admitir descuento. Se puede registrar un pago que cobra
    unas cuotas y exonera otras, o **solo exonerar**: si no hay nada por cobrar no se emite
    factura (el botón pasa a decir *"Exonerar cuotas"*) y la exoneración queda con
    `payment_id = NULL`.
  - El **Estado de cuenta** (`StudentLedger`, `FamilyLedgerView`) solo la **muestra** en la
    columna *Exoneración* y permite **quitarla**; no se exonera desde ahí.
  - Tabla `concept_exonerations` (migraciones `20260903120000_create_concept_exonerations.sql`
    y `20260903140000_link_exoneration_to_payment.sql`, esta última agrega `payment_id`):
    `school_id`, `school_year_id`, `student_id`, `balance_id`, `plan_concept_id`, `payment_id`
    (pago en cuyo registro se aplicó, NULL si no hubo cobro), `amount_ves`,
    `original_amount`/`currency`/`exchange_rate` (congelados al aplicar, para revertir exacto),
    `reason` (**obligatorio**, CHECK), `created_by`/`created_at` y `reverted_at`/`reverted_by`.
    Índice único parcial: **una sola exoneración vigente por cuota**.
  - Efecto en el ledger: `paid_amount` absorbe lo exonerado (mismo invariante que el descuento),
    `balance = 0` y `status = 'exonerated'` — **nuevo estado** admitido por el CHECK de
    `student_concept_balances`. Como morosidad filtra `balance > 0`, la cuota sale sola de
    morosos; `rebuild_student_concept_balances_for_active_year` solo inserta filas faltantes,
    así que no reabre exoneraciones.
  - **Se perdona en moneda original, congelado a la tasa del día — igual que un cobro.** El
    pendiente de una cuota en USD/EUR vive en `balance / exchange_rate_snapshot`; al exonerar se
    toman esos dólares y se convierten con la tasa vigente (`getRate`, la misma del modal), y la
    fila del ledger se **revalúa**: `total_amount = original_amount × tasa`,
    `paid_amount = total_amount`, `balance = 0` y `exchange_rate_snapshot = tasa`. Así cobrar y
    exonerar la misma cuota quedan registrados en los mismos bolívares, y el KPI *Cuotas
    exoneradas* es comparable con *Total recaudado* al restarlo. Aritmética pura y probada en
    `src/lib/conceptExonerationMath.ts` (`exonerablePendingVes`, `computeExonerationSettlement`);
    el acceso a datos en `conceptExonerations.ts`.
  - **Se exonera la cuota, no un monto en bolívares:** en un concepto en USD/EUR la celda y el
    diálogo dicen *"Exonerado 75,00 USD"* (los VES van en el tooltip como referencia del día);
    solo las cuotas en VES se muestran en bolívares. Así se lee lo que realmente se perdona —
    la cuota completa — sin depender de la tasa con que se convierta.
    > 🐞 Corregido: la exoneración usaba el `balance` **crudo** del ledger mientras todas las
    > demás columnas del modal (Total, Pendiente, Descuento, Monto a pagar) se revaluaban a la
    > tasa de hoy. Con una cuota sembrada a una tasa distinta de la vigente, la fila decía
    > *Pendiente 26.244,75* (75 USD @ 349,93) y la insignia *"Exonerado 61.030,21"* (los mismos
    > 75 USD @ 813,74 congelados). Ese monto era además el que se guardaba en
    > `concept_exonerations.amount_ves` y alimentaba el dashboard y el Reporte de Pagos.
    > El estado de cuenta (`StudentLedger`), que muestra bolívares almacenados, no cambió:
    > `exonerablePendingVes` sin tasa conserva el comportamiento anterior.
  - **Revertir**: no se borra la fila, se marca `reverted_at`/`reverted_by`; el saldo vuelve al
    pendiente exonerado y el estado se recalcula (`pending`/`partial`/`paid`).
  - **Dashboard**: KPI *"Cuotas exoneradas"* y resta en *"Total recaudado"* junto con los
    descuentos. En el estado de cuenta, *"Total Pagado"* también descuenta lo exonerado.
  - Acceso a datos en `src/lib/conceptExonerations.ts` (`applyConceptExoneration` /
    `revertConceptExoneration`, compartidos por los modales y el estado de cuenta); consulta y
    reversa en `src/hooks/payments/useConceptExonerations.ts`; UI en
    `src/components/payments/ExonerateConceptCell.tsx`; etiquetas de estado en
    `src/lib/paymentStatus.ts` (`conceptStatusLabel`/`conceptStatusVariant`).
  > Nota de esquema: al crear la FK se detectó que en producción `student_concept_balances`
  > había quedado **sin PRIMARY KEY** (drift respecto a `20260512155200`). La migración la
  > restituye sobre `id` antes de crear la tabla.
- Montos se manejan en **VES** con `exchange_rate` por entrada; la conversión usa
  `bcv_rates`/`exchange_rates` (función `fetch-bcv-rates`).
- **Abonos de cuotas en moneda extranjera (USD/EUR) a tasas de días distintos:** cada abono
  liquida su porción en la **moneda original** del concepto a la **tasa del día en que se paga**.
  El remanente en moneda original vive en `balance / exchange_rate_snapshot` (así lo leen los
  RPC de morosidad/estado de cuenta); el registro deduce `amount_ves / tasaHoy` en USD y
  reescribe `balance`/`total_amount`/`paid_amount`/`snapshot` de forma coherente. Cada
  `payment_items.original_amount` guarda la porción liquidada en moneda original (para revert
  exacto en `EditPaymentModal`; legacy cae a `amount_ves / snapshot`).
  > 🐞 Bug corregido (migración `20260729120000_add_original_amount_to_payment_items.sql`): el
  > write path acumulaba `paid_amount` como **suma de Bs a tasas históricas** y recalculaba
  > `total_amount = original × tasa_actual`, mezclando bolívares de tasas distintas. Una cuota
  > USD abonada en 2 días (p. ej. 25$ @124,51 + 50$ @156,37 = 75$) quedaba con un **saldo
  > fantasma** `= 25 × (156,37−124,51) = 796,50 Bs` (≈5,09$) en vez de pagada. Se corrigieron
  > los 3 modales (`PaymentFormModal`, `FamilyPaymentFormModal`, `EditPaymentModal`) para operar
  > en moneda original y se ajustó en BD la única cuota afectada (factura 016273 + 016315,
  > estudiante Andrés Salas). *La otra cara — pagos únicos parciales — nunca tuvo drift.*
- Un pago puede **anularse** (`voided_*`) y admite **múltiples métodos** por comprobante.
- Las familias pueden **reportar** pagos (`payment_reports`) que el colegio confirma,
  generando el `payments` definitivo.
- **Saldo a favor (`family_credits`):** cuando un pago deja un sobrante (`Total Pagado` >
  `Total Conceptos`), el colegio elige en el modal de registro entre **"+ Agregar a Otros"**
  (ingreso realizado, va a `payment_others`) o **"+ Guardar como saldo a favor"** (crédito para
  la familia, va a `family_credits` con `entry_type = 'credit'`). El saldo a favor se **consume**
  en un pago futuro seleccionándolo como una forma de pago más ("Saldo a favor (crédito)"), que
  inserta una fila `entry_type = 'debit'`; el monto se descuenta en VES contra el `balance` de la
  cuota igual que cualquier otro método, por lo que si la cuota es en USD, el descuento efectivo
  en dólares depende de la **tasa BCV vigente el día en que se aplica** (mismo mecanismo de
  `getDisplayTotal`/`exchange_rates` que ya usan las demás formas de pago). Visible en el
  **historial de pagos por familia** (`FamilyPaymentHistoryModal`, sección "Movimientos de saldo
  a favor"), en el **dashboard** (card "Créditos disponibles" + indicador por fila en "Últimos
  Pagos") y en el **estado de cuenta** (`FamilyLedgerView` para el colegio, alerta en
  `RepPayments` para el representante).
- **Editar pago (`EditPaymentModal`):** desde el **historial de pagos por familia**
  (`FamilyPaymentHistoryModal`, ícono lápiz junto a Eliminar) se puede corregir un pago ya
  registrado — conceptos/montos, formas de pago, N° de factura/control, datos de facturación y
  observaciones — para casos de error (p. ej. un descuento aplicado mal, un sobrante mal
  clasificado). Requiere un **motivo obligatorio**. Al guardar: revierte el efecto del pago viejo
  sobre `student_concept_balances` y sobre los `family_credits`/`payment_others` que hubiera
  generado, reemplaza `payment_items`/`payment_method_entries`, reaplica los saldos con los
  valores nuevos y **actualiza el mismo registro de `payments`** (no crea uno nuevo, conserva
  N° de factura/control salvo que se cambien a propósito). Cada edición queda en
  `payment_edit_log` con snapshot antes/después y el motivo, para auditoría.

## Archivos clave (código)
- `src/pages/school/FormatsConfig.tsx` (contenedor de pestañas Facturas/Boletas)
- `src/components/payments/InvoiceFormatTab.tsx` (editor de formato de factura)
- `src/lib/buildInvoiceData.ts`, `src/hooks/useBillingMode.ts`
- `src/components/payments/PaymentMethodsTab.tsx`, `src/components/payments/...`
- `src/hooks/payments/useFamilyCredits.ts` (balance + movimientos de saldo a favor por familia),
  `src/lib/familyCredit.ts` (constante del método `saldo_a_favor`)
- `src/components/payments/EditPaymentModal.tsx` (edición de un pago ya registrado: revierte y
  reaplica saldos/crédito, exige motivo, audita en `payment_edit_log`)
- `src/lib/paymentBalances.ts` (saldos que deja cada cambio, con pruebas), `src/lib/paymentPayload.ts`
  (lo que se envía, con pruebas) y `src/lib/paymentWrites.ts` (llamadas a la base)
- `src/lib/paymentItemDiscount.ts` (descuento ad-hoc por cuota) y
  `src/lib/conceptExonerationMath.ts` (aritmética pura, con pruebas) +
  `src/lib/conceptExonerations.ts` + `src/hooks/payments/useConceptExonerations.ts` (exoneraciones)
- `src/lib/paymentReceipt/*` + `src/hooks/payments/fetchPaymentReceipt.ts` /
  `paymentReceiptActions.ts` (recibo PDF compartido y su envío por correo) y
  `src/components/payments/InvoiceOverlayPrint.tsx` (factura sobre el formato preimpreso)
- **Reporte de Pagos:** `src/pages/school/PaymentsReport.tsx`,
  `src/lib/paymentsReport.ts`, `paymentsReportPage.ts` y `paymentsReportRows.ts` (con pruebas),
  `src/hooks/payments/usePaymentsReportPage.ts`, `src/lib/paymentsReportExcel.ts` y los
  componentes `PaymentsReportFilters.tsx` / `PaymentsReportTable.tsx`

## Nómina (Pagos de Nóminas)
Submódulo dentro del área de Pagos para registrar, aprobar y controlar los pagos al
**personal del colegio** (docentes, administrativos, obreros y "otros": proveedores,
suplentes, honorarios). Reutiliza el patrón UX del selector de cuotas y el sistema de
permisos existente; **no** cuelga de `student_id` (tiene su propio esquema `payroll_*`).

### Permisos (module "Pagos", tabla `permission_keys`)
| Permiso | Para qué |
|---|---|
| `payroll.view` | Ver dashboard, beneficiarios y consultas de nómina + export Excel. |
| `payroll.register` | Elaborar pagos, beneficiarios y métodos (quien **elabora**). |
| `payroll.approve` | Aprobar / marcar pagado / anular, y editar o eliminar pagos (quien **aprueba** → segregación de funciones). |
| `payroll.config` | Configurar conceptos, períodos y retenciones de nómina. |
| `payroll.withholdings` | Gestionar comprobantes, declaraciones y enteramientos de retenciones. |

El gating es el mismo del resto: `permission` en `AppSidebar.tsx`, `ProtectedRoute` (rol
`school`) y `usePermissions().has()`. RLS acota por `school_id` (patrón del módulo de pagos).

### Operaciones / Rutas (frontend)
| Operación | Ruta | Permiso |
|---|---|---|
| Dashboard de Nómina (indicadores + export Excel) | `/pagos/nomina` | `payroll.view` |
| Registro de Nómina (selector por período: registrar→aprobar→pagar→anular) | `/pagos/nomina/registro` | `payroll.register` / `payroll.approve` |
| Beneficiarios (alta, métodos de pago, ficha/historial + recibo PDF) | `/pagos/nomina/beneficiarios` | `payroll.view` / `payroll.register` |
| Retenciones (IVA, ISLR y comprobante anual) | `/pagos/nomina/retenciones` | `payroll.withholdings` |
| Correos enviados (registro de correos de nómina + Excel con logo) | `/pagos/nomina/correos` | `payroll.view` |
| Configuración de Nómina (conceptos, períodos, retenciones, parafiscales y redondeo) | `/pagos/nomina/configuracion` | `payroll.config` |

### Datos / Tablas (Supabase, todas con RLS por `school_id`)
- `payroll_beneficiaries` — beneficiario: `category` (`teacher`/`admin`/`worker`/`other`),
  `teacher_id` (FK a **`teachers`** cuando es docente, para no duplicar), `full_name`,
  `document_id`, `email`, `phone`, `is_active`. **UNIQUE parcial (`school_id`,`document_id`)**
  → dedupe por cédula.
- `payroll_payment_methods` — uno o varios por beneficiario: `method_type`
  (`transfer`/`mobile_payment`/`cash`/`check`), `config` JSONB (banco/cuenta/teléfono/titular),
  `is_default`.
- `payroll_periods` — `period_type` (`biweekly`/`monthly`), `start_date`/`end_date`, `status`.
- `payroll_concepts` — `concept_kind` (`earning`/`deduction`), `default_amount`, `currency`;
  el **neto se calcula**, no se escribe a mano.
- `payroll_payments` — `status` (`draft→approved→paid→voided`), `currency`+`exchange_rate`+
  `net_amount_ves` (multimoneda Bs/USD, reutiliza `bcv_rates`), `payment_method_id`, columnas
  de auditoría. **UNIQUE parcial (`period_id`,`beneficiary_id`) WHERE status<>'voided'** →
  no pagar dos veces el mismo período.
- `payroll_payment_items` — líneas por concepto (earnings/deductions).
- `payroll_audit_log` — quién creó/aprobó/pagó/anuló y cuándo.
- `payroll_settings` — ajustes generales por colegio (una fila, se crea al elegir): `rounding_mode`
  (`line`/`net`, ver *Redondeo de los bolívares*). Sin fila, `line`.
- `payroll_email_log` — un registro por cada correo de nómina (ver *Correos enviados*). Solo lo
  escriben las Edge Functions (service role); el colegio solo lo lee (`payroll.view`).

### Endpoints / Edge Functions
- `send-payroll-receipt` — envía el recibo de un pago **pagado** por correo al beneficiario solo
  cuando el colegio pulsa el **sobre** del pago en el Registro. Desde el 16/12/2026 marcar pagado ya
  no lo envía, para revisarlo antes y que no salga con errores; tampoco se reenvía al editar. Autoriza
  al llamador contra el `school_id` del pago. En los **sueldos** la app arma el recibo
  en PDF (el mismo de la descarga) y lo manda como `pdf_base64`; la función lo valida (que empiece
  por `%PDF`, máx. ~3 MB) y lo **adjunta** con un mensaje corto. Sin PDF (proveedores o una
  versión vieja de la app) manda el resumen en HTML de siempre.

### Correos enviados (`/pagos/nomina/correos`)
Registro de los correos de nómina, desde el 11/12/2026 (lo anterior no quedó guardado):
- **Qué se registra:** el recibo de pago (`send-payroll-receipt`, sobre del pago pagado: empleados y
  proveedores), el comprobante de retención (`send-withholding-voucher`, botón del sobre) y el
  reporte mensual (`send-payroll-monthly-report`, cron o manual). Los demás correos de la
  plataforma (Gestión de Correos, morosidad, bienvenida…) **no** se registran aquí.
- **Cómo:** las tres funciones envían con `sendAndLogPayrollEmail` / `logSkippedPayrollEmail`
  (`supabase/functions/_shared/payroll/emailLog.ts`), que usan el mismo `mailer` de siempre y
  guardan la fila; la fila la arma `emailLogCore.ts` (puro, con pruebas). Si falla el registro,
  el correo igual sale.
- **Estados:** `sent` (enviado), `failed` (el servidor de correo dio error, se guarda el error) y
  `skipped` (no se envió: el beneficiario o el dueño no tiene correo, se guarda el motivo).
- **Datos guardados:** destinatarios, CCO, remitente, asunto tal como salió (ASCII), el mensaje
  HTML, nombre/tipo/tamaño de los adjuntos (no el archivo), beneficiario y categoría (copia,
  sobrevive si se borra), pago y retención, referencia (período, N° de comprobante o mes), quién
  lo envió y el origen (`manual`/`on_payment`/`cron`; `on_payment` solo en recibos enviados al
  pagar hasta el 16/12/2026), duración y metadatos (montos, impuesto…).
- **Pantalla:** filtros por fechas (mes actual por defecto, hora de Venezuela), búsqueda por
  nombre/correo/asunto/referencia (columna `search_text`, llenada por trigger), tipo, estado,
  categoría y origen; resumen por estado; detalle con todos los datos y el mensaje en un
  `iframe sandbox` (no ejecuta scripts). Paginado de 50 en el servidor.
- **Excel:** `src/lib/payroll/emailLogExcel.ts` con `exceljs` (cargado al descargar, es la única
  librería instalada que inserta imágenes): logo y membrete del colegio (`usePdfSchoolBranding`),
  título, filtros aplicados, quién y cuándo lo generó, tabla con autofiltro y totales por estado.
  Máximo 5.000 correos por reporte.
- **Índices:** `(school_id, created_at desc)` para la pantalla, y uno por cada FK con
  `ON DELETE SET NULL` (beneficiario, pago, retención).

### Recibo de pago de sueldos (Art. 106 LOTTT)
- Formato de los colegios: encabezado (nombre, dirección fiscal, RIF, teléfono de `schools`),
  "NÓMINA OBREROS" para obreros y "NÓMINA EMPLEADOS" para el resto, cuadrícula con trabajador,
  fecha de ingreso, C.I., período (`16.08 AL 31.08.2026`), cargo, nombre del período, banco y
  cuenta del método de pago, **salario mensual** (líneas de `is_base_salary` en Bs × 2 si el
  período es quincenal), Asignaciones y Deducciones con su subtotal, "He recibido…", total
  neto, firma del trabajador y observaciones con la nota de sello y firma. Todo en Bs, línea
  por línea (`amount_ves`). Carta vertical, solo la mitad de arriba (media carta). Sin columna
  de aportes patronales: el sistema no los calcula.
- Deducciones fijas primero, aunque estén en 0,00: SSO, RPE y FAOV (si el colegio tiene
  parafiscales), FALTAS (horas no trabajadas) y RETENCIÓN ISLR % (si es agente); luego las demás.
- **Texto en el recibo** (`payroll_concepts.receipt_text`): una fila por línea
  `Etiqueta | detalle | monto` con variables `{monto}`, `{dias}` (15 o 30), `{valor_dia}`
  (salario mensual ÷ 30), `{salario_mensual}` y `{horas}`. Al registrar el pago se copia a
  `payroll_payment_items.receipt_text` y se puede ajustar solo para ese pago (una quincena de
  vacaciones). Pagos viejos sin texto propio usan el del concepto. Código:
  `src/lib/payroll/salaryReceipt.ts`, `generateSalaryReceiptPdf.ts` y
  `src/hooks/payroll/fetchSalaryReceipt.ts`.
- Horas no trabajadas: el valor de la hora es **salario mensual** ÷ horas al mes (en quincenas,
  la línea del sueldo base × 2).
- `send-payroll-monthly-report` — resumen mensual por colegio (totales por categoría y
  método + gráfico SVG) al **owner** del colegio; modo sistema/cron por clave `service_role`
  **verificada** (`verifyServiceRoleToken` en `_shared/serviceRole.ts`: la función tiene
  `verify_jwt = false`, así que leer el claim no basta), omite colegios sin pagos ese mes. Ambas reutilizan `supabase/functions/_shared/smtp-client.ts`
  (SMTP/Mailgun) y `_shared/payrollEmail.ts`. Los **asuntos van en ASCII** (`asciiSubject`)
  para evitar corrupción RFC 2047 del cliente SMTP compartido.
- Cron `payroll-monthly-report` (`0 6 1 * *`, pg_cron + pg_net): invoca el reporte mensual;
  lee `service_role_key` y `project_url` de **Supabase Vault** (sin secretos en el repo).

### Lista de bancos (reutilizada)
El campo **Banco** de los métodos de pago usa la lista canónica **`src/lib/venezuelan-banks.ts`**
(`VENEZUELAN_BANKS`, código + nombre), la misma que usa el registro de pagos de familias
(`PaymentReportModal`). El valor guardado es el **nombre** del banco.

### Datos del método copiables (copiar/pegar)
Para facilitar registrar el pago en la banca del colegio, los datos del método se muestran
**un dato por línea, cada uno con su ícono de copiar al portapapeles** (no todo junto):
- En **Registro de Nómina** hay una columna **"Método principal"** que muestra el método
  predeterminado de cada beneficiario (banco, N° de cuenta, titular…) y además la **cédula**
  y el **teléfono** del beneficiario, cada campo con su botón de copiar.
- En el **modal de registro de pago**, al seleccionar un método aparece un bloque
  "Datos para el pago" con los mismos campos copiables.
- En el **modal de métodos** cada método guardado lista sus datos igual.

Piezas de código: `src/lib/payroll/methodFields.ts` (`METHOD_FIELDS` + `methodLabeledValues`,
define qué campos guarda cada tipo de método), `src/components/payroll/MethodDetails.tsx`
(vista de datos copiables + `CopyableField` reutilizable), `src/components/payroll/CopyButton.tsx` (botón de copiar),
`src/hooks/payroll/usePayrollDefaultMethods.ts` (método principal por beneficiario para la tabla).

### Reglas de negocio (nómina)
- Segregación: `payroll.register` elabora, `payroll.approve` aprueba/paga (más `payroll_audit_log`).
- Un beneficiario solo puede tener **un pago vivo por período** (los anulados no cuentan).
- Multimoneda VES/USD con tasa por pago; el neto en VES sale de `net_amount * exchange_rate`.
- Docentes se reutilizan desde `teachers` (categoría "Docente"); el resto se registra a mano.

### Proveedores y retenciones de IVA e ISLR
Las retenciones viven dentro de Nómina, sin módulo aparte. **Están apagadas por defecto y se activan
por colegio** (IVA e ISLR por separado) en Configuración de Nómina → **Retenciones**. Con ambas
apagadas, un colegio sigue registrando, aprobando y pagando como siempre.

> ⚠️ Los valores iniciales son un punto de partida. El contador del colegio debe validarlos antes de
> activar. Quedan pendientes los archivos reales del portal del SENIAT (hoy se exporta un Excel
> provisional), el comprobante actual del colegio y los códigos de concepto de ISLR. Fuera de esta
> versión: abonos parciales y notas de crédito.

**Cómo se le paga** se separa de la categoría (`payroll_beneficiaries.payment_regime`):
- **Nómina** (`payroll`): personal. Un pago por período y, con ISLR activo, retención por % de AR-I.
  El RIF y el AR-I son **opcionales** en la ficha del personal (desde el 16/12/2026; el comprobante
  anual también lleva la cédula). Sin AR-I vigente el pago se registra con
  la retención de ISLR en 0 % (`no_withholding_reason` "Sin % de AR-I registrado", `ari_rate_id` nulo)
  en vez de bloquearse. Si se carga el AR-I después de registrar el pago, hay que recalcularlo a mano:
  `mark_payroll_payment_paid` solo detecta cambios cuando el pago ya tenía un AR-I.
- **Factura u honorarios** (`invoice`): varias facturas por período; un pago puede cubrir varias
  facturas. La categoría **Proveedor** siempre va por aquí; un docente puede estar en cualquiera.

**Beneficiarios y docentes.** Los campos obligatorios dependen del tipo y salen de una sola regla
(`beneficiaryRules.ts`), compartida por el formulario, su validación y la insignia "Datos
incompletos". Un docente se puede **vincular** a uno registrado o **registrar solo en Nómina**: esto
último no crea fila en `teachers` ni cuenta de acceso, para colegios sin docentes activos o que solo
usan Nómina. El botón "Agregar Docente" de `/registros/docentes` no cambia. Si luego se agrega el
docente con la misma cédula, el trigger `trg_link_payroll_beneficiary_to_teacher` los vincula sin
tocar los datos del beneficiario.

**Tablas nuevas:**
- `payroll_tax_settings` — activación y próximo consecutivo de cada comprobante.
- `payroll_tax_parameters` — versiones (`valid_from`) de % de IVA, UT y límite de caja chica.
- `payroll_islr_concepts` + `payroll_islr_rate_versions` — tabla de ISLR por concepto y tipo de persona.
- `payroll_beneficiary_ari_rates` — % de AR-I por trabajador, con `valid_from`.
- `payroll_purchase_documents` — facturas y notas de débito. No se repite la misma factura de un
  proveedor (salvo que su pago se anule).
- `payroll_withholdings` — cada retención con **su propia copia** de porcentaje, base, UT, tasa y
  datos del proveedor y del colegio. Es el historial fiscal.

**Reglas clave:**
- **Los porcentajes no se sobrescriben:** cada cambio agrega una versión con fecha; solo se pueden
  borrar las futuras. Cambiar un porcentaje no altera pagos anteriores.
- **Si el porcentaje cambia antes de pagar**, `mark_payroll_payment_paid` rechaza el pago
  (`WITHHOLDING_RATE_CHANGED`). Al recalcular, el pago vuelve a borrador porque cambia el neto
  aprobado. Las excepciones hechas a mano se conservan.
- **La retención es una línea de deducción normal** (`withholding_id`), así que neto, recibo y Excel
  no cambian. En pagos en USD se calcula en bolívares con la tasa del pago y se deduce su equivalente.
- **El comprobante se numera al pagar**, de forma atómica, con formato `AAAAMMSSSSSSSS`. El período
  fiscal sale de la fecha de pago: IVA por quincena, ISLR por mes.
- **Número elegido por el colegio:** al registrar la factura, cada retención con monto tiene su campo
  "N° comprobante IVA/ISLR", lleno con el siguiente disponible (`suggestVoucherNumbers`) y editable
  (14 dígitos). Se guarda en `payroll_withholdings.requested_voucher_number` y pasa a `voucher_number`
  al pagar; vacío = se asigna al pagar. No se repite en el colegio por impuesto: ni entre los emitidos
  (anulados incluidos) ni entre los apartados en pagos sin pagar (`payroll_voucher_number_taken`,
  trigger `trg_check_payroll_requested_voucher`, error `VOUCHER_NUMBER_TAKEN`). El consecutivo sigue
  después del número elegido, el automático salta los ocupados, y recalcular conserva los números.
  Migración `20261208120000_payroll_manual_voucher_number.sql`.
- **Deshacer estado (desde el 16/12/2026):** en Retenciones se seleccionan declaradas o enteradas y
  "Deshacer estado" las vuelve un paso atrás (enterada → declarada, declarada → emitida), borrando la
  fecha y referencia de ese paso. Pide un motivo; `undo_payroll_withholdings_status(_school_id,
  _withholding_ids, _reason)` con `payroll.withholdings`, y deja `withholdings_status_undone` en
  `payroll_audit_log` con lo que tenía cada una. Al volver a emitida, su pago se puede editar o eliminar.
  Solo cambia el registro aquí, no lo presentado en el SENIAT. Migración
  `20261216130000_payroll_undo_withholding_status.sql`.
- **Anular:** bloqueado si la retención ya se declaró o enteró. Un comprobante anulado no reutiliza
  su número. El trigger `guard_payroll_withholding` impide cambiar una retención emitida.
- **Permisos:** `payroll.withholdings` para la pantalla Retenciones; los ajustes siguen en
  `payroll.config`. Las funciones de base de datos comprueban el permiso, no solo la pantalla.
- **Datos del colegio:** los comprobantes salen con el nombre, RIF y dirección de `schools`. Ajustes
  los muestra, y no deja activar un impuesto si falta el RIF o la dirección.
- **Formato:** los comprobantes de IVA e ISLR van en carta vertical usando solo la mitad de arriba
  (media carta), igual que el recibo de sueldo.
- **Firma y sello impresos (opcional, por colegio):** en Configuración de Nómina → Retenciones →
  "Firma y sello en los comprobantes" se sube una imagen (`payroll_tax_settings.signature_stamp_url`,
  en S3). Si es una foto de la hoja, se le quita el fondo en el navegador (`cleanSignaturePixels`,
  `prepareSignatureStampImage`) y se recorta a la tinta. Al descargar, el comprobante la imprime sobre la
  línea "FIRMA Y SELLO DEL AGENTE DE RETENCIÓN"; sin imagen, sale para firmar a mano.
- **Correo del proveedor opcional:** sin correo, la pestaña no ofrece "Enviar por correo" y
  `send-withholding-voucher` lee el correo actual del beneficiario (no la copia del comprobante).

**Editar y eliminar pagos (desde el 16/12/2026).** Quien tiene `payroll.approve` puede corregir o
borrar cualquier pago (sueldos y facturas con sus retenciones), en Registro de Nómina (lápiz y papelera
de cada fila) y en Retenciones (en cada comprobante emitido o anulado). Migración
`20261216120000_payroll_edit_delete_payments.sql`.
- **Editar** (`edit_payroll_payment(_payment_id, _payload)`): abre el mismo formulario con lo guardado
  (líneas escritas, horas, facturas, excepciones de %, N° de comprobante). Al guardar se reemplazan
  líneas, facturas, retenciones y parafiscales en una transacción. Un pago **pagado sigue pagado**: pasa
  un instante por aprobado y lo vuelve a pagar `mark_payroll_payment_paid` con la referencia y fecha del
  formulario (mismas comprobaciones y numeración), y se le devuelven sus sellos de aprobación y pago.
  Se calcula con los porcentajes vigentes en la fecha del pago. No reenvía el recibo. Los anulados no se
  editan.
- **Eliminar** (`delete_payroll_payment(_payment_id, _confirmation)`): dos pasos en pantalla (qué se
  borra, con los N° de comprobante; luego escribir ELIMINAR), y la base vuelve a exigir `ELIMINAR`.
  Borra el pago con sus líneas, facturas, retenciones y parafiscales; los números quedan libres y, si el
  borrado era el último del consecutivo, el consecutivo retrocede. Sirve también para pagos anulados.
- **Bloqueo:** ninguno de los dos se permite si alguna retención del pago está declarada o enterada.
- **Rastro:** cada edición deja en `payroll_audit_log` la acción `edited` con `detail.before` y cada
  borrado la acción `deleted` (sin `payment_id`, que ya no existe) con `detail.payment_id` y
  `detail.snapshot`: la copia completa (`payroll_payment_snapshot`) para restaurarlo si hiciera falta.
- **Guardia:** `guard_payroll_withholding` sigue impidiendo borrar una retención emitida, salvo dentro de
  estas dos funciones (variable de transacción `payroll.unlock_withholdings`).

**Pagar exige referencia.** Al pulsar Pagar se piden la referencia de la transferencia (obligatoria,
hasta 100 caracteres) y la fecha del pago (hoy por defecto, nunca futura). Lo valida también
`mark_payroll_payment_paid(_payment_id, _reference, _payment_date)`; la referencia queda en
`payroll_payments.payment_reference` y sale en las listas, el historial, el recibo (PDF y correo) y el
Excel. Si el beneficiario no tiene correo, el aviso lo dice en vez de dar el recibo por enviado.

### Descuento por período y parafiscales
Cada período decide si sus **sueldos** descuentan (`payroll_periods.apply_deductions`, casilla
"Descontar retenciones y deducciones"; por defecto sí). Así un colegio que paga por quincena puede
pagar la 1ra completa y descontar todo en la 2da. Las retenciones de **proveedores** se descuentan
siempre, sin importar el período.

- **Período que no descuenta:** el sueldo va completo, sin AR-I ni parafiscales. La base de datos
  rechaza un pago así con retenciones o parafiscales.
- **Período que descuenta:** suma los pagos vivos del mismo trabajador en los períodos del mismo mes
  (por `end_date`) que terminan antes. El AR-I se calcula sobre lo suyo más lo de los períodos que no
  descontaron. Los parafiscales calculan lo que debe el mes completo y restan lo ya descontado en ese
  mes, así los topes aplican al mes.
- **Pagos del mes que cambian:** el pago guarda qué pagos sumó (`payroll_payments.month_base_payment_ids`).
  Si después se registra o anula otro pago anterior del mes, `mark_payroll_payment_paid` pide
  recalcular (`WITHHOLDING_RATE_CHANGED`), y registrar con una lista vieja da `MONTH_BASE_CHANGED`. El
  formulario avisa si un pago posterior del mes ya se calculó sin el que se está registrando.
- **Bloqueo:** el trigger `guard_payroll_period_deductions` no deja cambiar si un período descuenta, ni
  pasarlo a otro mes, mientras tenga pagos vivos.

**Parafiscales (IVSS, paro forzoso / RPE y FAOV, parte del trabajador).** Apagados por defecto, se
activan por colegio en Configuración de Nómina → **Parafiscales**, aparte de las retenciones del
SENIAT. Cada aporte se descuenta como una línea de deducción (`payroll_payment_items.contribution_id`),
así que sale en el recibo, el correo y el Excel.

- `payroll_contribution_settings` — activación y validación por el contador.
- `payroll_contribution_parameters` — versiones (`valid_from`) del salario mínimo y, por aporte, %,
  tope en salarios mínimos (0 = sin tope) y forma de cálculo: `mondays` = salario del mes × 12 ÷ 52 ×
  % × lunes del mes; `monthly` = salario del mes × %. Valores iniciales **por validar**: salario mínimo
  130 Bs; IVSS 4 % tope 5, lunes; paro forzoso 0,5 % tope 10, lunes; FAOV 1 % sin tope, mes.
- `payroll_contributions` — lo descontado en cada pago con su copia del cálculo (base del mes, base con
  tope, lunes, total del mes, lo ya descontado y la versión usada). Base para reportes de IVSS y FAOV.
- `payroll_concepts.is_contribution_base` — si la asignación entra en la base (apagar, por ejemplo, en
  el bono de alimentación).
- Si cambian los valores antes de pagar, `mark_payroll_payment_paid` pide recalcular.
- Fuera de esta versión: aportes del patrono y archivos para TIUNA y BANAVIH.

**Pagos en dólares que cuadran en bolívares.** Cada línea guarda su monto exacto en bolívares
(`payroll_payment_items.amount_ves`): las líneas escritas se convierten con la tasa del pago y se
redondean a 2 decimales; las retenciones y los parafiscales se calculan sobre esos bolívares (también
a 2 decimales, 0,125 → 0,13) y en dólares guardan 4 decimales (30 Bs ≈ 0,0338 $). El neto en
bolívares (`net_amount_ves`) es la suma de las líneas, no neto en $ × tasa. La tasa acepta todos los
decimales del BCV. El recibo (PDF y correo) muestra cada línea en dólares y en bolívares. Las líneas
anteriores, sin `amount_ves`, se convierten como antes. Migración `20261106120000_payroll_item_amount_ves.sql`;
prueba en `src/lib/payroll/contributions/usdSheet.test.ts`.

**Líneas en bolívares dentro de un pago en dólares (desde el 22/12/2026).** En un pago en USD cada línea
tiene un botón **$ / Bs** al lado del monto. Una línea en Bs (por ejemplo el SSO fijo de 16,88 Bs, o un
concepto en VES que sale puesto) guarda sus bolívares exactos en `amount_ves` y en dólares lleva 4
decimales (0,0182 $), igual que los parafiscales. Antes se convertía a dólares con 2 decimales y se volvía
a pasar a Bs: 16,88 Bs quedaban en 0,02 $ = 18,53 Bs. Al cambiar de $ a Bs (o al revés) el monto se
convierte con la tasa del pago. Al editar, una línea cuyos Bs no son sus $ × tasa abre en Bs. Recalcular
conserva los Bs guardados. El pago abre en la moneda de las **asignaciones** que salen puestas: un sueldo
en dólares con deducciones en Bs abre en dólares. Código: `src/lib/payroll/lineAmounts.ts` (con pruebas),
`itemVes` en `buildPaymentDraft.ts` y `linesFromPayment` en `paymentEditForm.ts`.

**Redondeo de los bolívares (Configuración de Nómina → Redondeo, desde el 22/12/2026).** Cada colegio elige:
- **Cada línea** (`line`, por defecto, como siempre): cada línea se redondea a 2 decimales en Bs y el neto
  es su suma. SSO 16,88 + LPH 3,66 = 20,54. Así trabaja El Buen Maestro.
- **Solo el neto** (`net`): las líneas guardan sus Bs con 6 decimales y solo se redondea el neto, como en
  una hoja de cálculo. SSO 16,875 + LPH 3,65625 = 20,53. Así trabaja Pastor Cortes Vásquez.

`write_payroll_payment_lines` redondea cada `amount_ves` a 2 o 6 decimales según
`payroll_rounding_mode(school_id)`; `net_amount_ves` siempre se redondea a 2. En la app,
`buildSalaryPaymentDraft` recibe `rounding` (`roundVes` en `calculateNet.ts`). Las retenciones y los
parafiscales siguen a 2 decimales. El recibo, el correo y la planilla muestran cada línea con 2 decimales y
calculan el neto desde las líneas sin redondear, así coincide con el guardado. Cambiar la opción no toca
pagos registrados: aplica a los que se registren, editen o recalculen después. Migración
`20261222130000_payroll_rounding_mode.sql`.

**Permiso no justificado por horas.** No es un concepto: al registrar el pago se escriben las horas
no trabajadas y el sistema agrega la línea "Permiso no justificado (N h)" = horas × (sueldo base del
pago en Bs ÷ horas al mes del trabajador), redondeando solo al final. Las horas al mes van en la ficha
(`payroll_beneficiaries.monthly_hours`) y el sueldo base es el concepto marcado como tal
(`payroll_concepts.is_base_salary`). La línea guarda sus horas (`payroll_payment_items.unpaid_hours`)
y no cambia la base de los parafiscales. Migración `20261109120000_payroll_unpaid_hours.sql`.

**Planilla de nómina** (Dashboard → período → "Planilla de nómina" en PDF o "Planilla en Excel"):
una hoja por categoría con sueldo base en $ y Bs, una columna por cada otra asignación (bono, cesta
ticket…), IVSS, FAOV, paro forzoso, permiso no justificado, ISLR, otros descuentos, total a pagar y
referencia (`payrollSheet.ts`, `payrollSheetPdf.ts`).

Cálculo en `src/lib/payroll/contributions/*` (`calculateContributions`, `monthBase`) y
`buildSalaryPaymentDraft`; migración `20261105130000_payroll_period_deductions_contributions.sql`.

**Instrucciones en pantalla.** Cada pantalla y pestaña de Nómina tiene un recuadro con sus pasos
(`PayrollGuide`; textos en `payrollGuides.tsx`). Se adaptan a lo que el colegio tiene activo, y cada
persona puede ocultarlos: la preferencia queda en su navegador.

**Funciones de base de datos:** `register_payroll_payment_with_withholdings` (guarda todo en una
transacción), `mark_payroll_payment_paid`, `recalculate_payroll_payment_withholdings`,
`void_payroll_payment`, `set_payroll_withholdings_status`, `ensure_payroll_tax_defaults`.

**Pantallas:** Registro de Nómina (pestañas Personal y Proveedores y honorarios) y
`/pagos/nomina/retenciones` (IVA, ISLR y comprobante anual). **Edge Function:**
`send-withholding-voucher` envía el comprobante al correo del proveedor.

**Normas de referencia:** Providencia SNAT/2025/000054 (retención de IVA), Decreto 1.808 (ISLR),
SNAT/2026/00093 (comprobantes, vigente desde el 19/04/2027) y SNAT/2026/00099 (sujetos pasivos
especiales).

### Archivos clave (nómina)
- `src/lib/payroll/withholdings/*` (cálculos, reglas de formularios y exportación, con pruebas)
- `src/pages/school/PayrollDashboard.tsx`, `PayrollRegistration.tsx`, `PayrollBeneficiaries.tsx`, `PayrollConfig.tsx`, `PayrollWithholdings.tsx`, `PayrollEmailLog.tsx`
- `src/components/payroll/*` (modales de pago, beneficiario, métodos, historial; tabs de conceptos/períodos)
- `src/hooks/payroll/*` (React Query: beneficiarios, métodos, períodos, conceptos, pagos, etc.)
- `src/lib/payroll/*` (`calculateNet`, `buildPayrollReceiptData`, `payrollExcel`, `generatePayrollReceiptPdf`, con tests)
- `supabase/migrations/20260709120000_create_payroll_module_schema.sql`, `20260709130000_payroll_monthly_report_cron.sql`

## Por documentar
- Modelo de conceptos de cobro y cuotas, y cálculo de saldo (`student_concept_balances`).
  *(La detección de morosos y el pipeline de recordatorios ya están documentados arriba.)*
