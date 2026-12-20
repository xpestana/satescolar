# Módulo IA (próximo a desarrollar)

> 🧭 Al implementar cambios de este tema, sigue las [Convenciones de desarrollo](CONVENTIONS.md)
> (código en inglés, SOLID, pruebas, formato, una responsabilidad por archivo).

> ⏳ **Estado: idea definida, nada construido.** Ideado el 2026-12-20. Este archivo recoge las
> decisiones, la arquitectura propuesta y lo investigado sobre proveedores, para materializarlo
> por fases. Los precios y condiciones de terceros son de esa fecha: revisarlos antes de construir.

## Resumen
Inteligencia artificial dentro de SAT Escolar, en tres piezas que comparten la misma
infraestructura:

1. **Tutoriales** (`/ayuda`) — guías paso a paso y videos de cada pantalla, por rol.
2. **Chat de ayuda** (gratis) — responde *dónde queda cada área y qué hacer en cada caso*,
   usando las mismas guías de los tutoriales. Solo habla de SAT Escolar.
3. **Asistente IA para docentes y personal** (de pago) — un ayudante de trabajo: planificaciones,
   actividades, observaciones de boletas, comunicados, imágenes para material didáctico. Se vende
   como módulo (`ai_assistant`) o con paquetes de créditos.

**No compite con ChatGPT ni Claude.** No es un chat de propósito general: es un ayudante para el
trabajo escolar, dentro de la app.

## Roles involucrados
- **school** — primer rol del chat de ayuda (el personal es quien más se pierde) y usuario del
  asistente de pago.
- **teacher** — usuario principal del asistente de pago. El chat de ayuda llega después.
- **representative** — más adelante, solo el chat de ayuda.
- **admin** — revisa las preguntas sin respuesta y las conversaciones; activa el módulo de pago.
- **Estudiantes: nunca.** Todo el módulo es para adultos (personal y docentes), para no exponer a
  menores a contenido generado.

## Decisiones tomadas (2026-12-20)
| Tema | Decisión |
|---|---|
| Precio del chat de ayuda | **Gratis** (no es un módulo vendible). |
| Primer rol | **school** (dueño y sub-usuarios). |
| Temas | **Solo SAT Escolar.** Cualquier otro tema se rechaza con amabilidad. |
| Preguntas sin respuesta | Se **guardan en BD**, clasificadas, para escribir las guías que falten. |
| Entrenar un modelo | **No.** Se le da la guía en cada pregunta (contexto). Entrenar inventa más y obliga a reentrenar con cada cambio. |
| Asistente para docentes | **De pago**, como módulo o créditos. |
| Modelo del chat | **Gemma 4 26B en Cloudflare Workers AI** (`@cf/google/gemma-4-26b-a4b-it`). Cloudflare no entrena con los datos ni los guarda, ya se usa Cloudflare y sus términos no excluyen a Venezuela. Reemplaza a gpt-6-luna, descartado porque Venezuela no está en los países de OpenAI (ver *Proveedores*). |
| Respaldo | Un proveedor **distinto** de Cloudflare que atienda Venezuela: **Gemini 2.5 Flash-Lite de pago** (por definir en la fase 3). |
| Guía por partes | Workers AI no tiene caché de prompt: la Edge Function manda **solo las guías relevantes** a la pregunta (~$4/mes), no la guía completa (~$28/mes). |
| Futuro | El mismo Gemma 4 puede correr en un equipo propio (Mac mini 32 GB) sin cambiar de modelo. |
| Proveedor aislado | La Edge Function habla con la IA a través de **un adaptador**: cambiar de proveedor es cambiar un archivo y una key. |

## Casos de uso
- Una secretaria pregunta *"¿cómo registro un pago?"*: el chat explica los pasos y ofrece un botón
  **"Ir a Registro de Pagos"** (`/pagos/registro`).
- Un sub-usuario sin el permiso `payments.register` pregunta lo mismo: el chat no lo manda a una
  pantalla que no puede ver; le dice que pida el permiso al dueño del colegio.
- El colegio no tiene el módulo de Pagos: el chat le dice que está bloqueado y ofrece el WhatsApp de
  ventas, como el overlay de [19-modulos](19-modulos.md).
- *"¿Qué hago aquí?"*: el chat sabe en qué pantalla está el usuario (ruta actual).
- Alguien pregunta algo que la guía no cubre: el chat no inventa, lo dice, y la pregunta queda
  guardada para el admin.
- Alguien pide una receta o la tarea de matemática: el chat lo rechaza.
- Un docente pide *"sugiéreme la observación de la boleta de este estudiante"* o *"una actividad
  sobre fracciones para 4to grado"* (asistente de pago).

## Pieza 1 — Guía de usuario (base de todo)
`docs/desc` **no sirve** para el chat: está escrito para programadores (tablas, RLS, migraciones).
Hace falta una guía para el usuario final, **una sola fuente** para tutoriales y chat:

- Un archivo por tarea: `docs/ayuda/<rol>/<tarea>.md` (ej. `docs/ayuda/school/registrar-pago.md`).
- Cabecera con metadatos que usan el chat y los tutoriales:
  ```yaml
  rol: school
  modulo: payments
  permiso: payments.register
  ruta: /pagos/registro
  video: registrar-pago.mp4
  ```
- Cuerpo: pasos en lenguaje sencillo, sin términos técnicos.
- Borrador inicial: se redacta desde `docs/desc`, `AppSidebar.tsx` y las pantallas; lo revisa el
  dueño del producto.
- Regla a sumar a [CONVENTIONS](CONVENTIONS.md) cuando exista: **si cambias una pantalla, actualizas
  su guía.**
- Tamaño estimado de toda la guía: 30–60 mil tokens. Cuanto más corta, más barato el chat.

## Pieza 2 — Tutoriales (`/ayuda`)
- Lee los mismos archivos de `docs/ayuda` (empaquetados en el build), con buscador y filtro por rol.
- Muestra los videos que ya se están produciendo (`tmp-videos-demo`, Remotion).
- El chat enlaza a la guía o al video que corresponde.

## Pieza 3 — Chat de ayuda (gratis)

### Arquitectura
```
Usuario ──► Widget de chat (en DashboardLayout, todas las pantallas)
              │  pregunta + ruta actual
              ▼
        Edge Function `help-assistant`   ◄── key del proveedor en secrets de Supabase
              │  1. get_my_context → rol, owner, permisos, módulos activos
              │  2. arma el prompt: reglas + guías del rol + contexto del usuario + ruta
              │  3. llama al proveedor por el adaptador (respuesta en streaming)
              │  4. registra la conversación y las preguntas sin respuesta
              ▼
        Respuesta con pasos + botón "Ir a …"
```
- La key **nunca** va al navegador (igual que `send-email`); usar `invokeEdgeFunction`.
- Fijar la región de la Edge Function cerca de la BD (`x-region`; prod está en `us-east-2`). Por
  defecto corre en la región más cercana al usuario.
- **En la primera versión no consulta datos reales** (saldos, notas): solo explica la app. Así no
  hay riesgo de mostrar datos de otra familia.
- Proveedor con caché de prompt: la guía va completa. Proveedor sin caché o modelo local: mandar
  **solo la parte relevante** de la guía (búsqueda por tema).

### Solo temas de SAT Escolar (requisito)
Para que no lo usen como IA general a costa del proyecto, en capas:
1. Instrucciones: su único trabajo es explicar SAT Escolar. Fuera de tema responde *"Solo puedo
   ayudarte con el uso de SAT Escolar. ¿Tienes alguna duda sobre la plataforma?"*.
2. Sin herramientas generales (ni búsqueda web): solo la guía.
3. Respuestas cortas (`max_tokens` bajo).
4. Límites: ~30 preguntas por usuario al día y un máximo de caracteres por mensaje.
5. Los intentos fuera de tema se registran; si alguien insiste, el admin le pausa el chat.
6. Cada ruta que sugiera se compara con la lista de rutas reales de la guía; si inventa una, no se
   muestra el botón y queda anotado.

### Cuando no sabe la respuesta
Responde solo con lo que está en la guía. Si no está cubierto, no improvisa, y marca la pregunta
(con una herramienta que la Edge Function recibe y guarda; el usuario no la ve):

| Categoría | Ejemplo | Qué responde |
|---|---|---|
| `guide_missing` (la función existe) | "¿Cómo exonero un mes?" | "Todavía no tengo una guía para eso. Ya lo anoté. Si es urgente, escríbenos por WhatsApp." |
| `feature_request` (no existe) | "¿Puedo mandar las boletas por WhatsApp?" | "SAT Escolar aún no tiene esa función. Registré tu sugerencia." |
| `bug` (falla) | "Me sale un error al guardar" | "Parece un problema técnico. Escríbenos por WhatsApp con una captura." |
| `out_of_scope` | "Hazme un examen" | "Solo puedo ayudarte con el uso de SAT Escolar." |
| `partial` | Sabe una parte | Responde lo que sabe y dice qué no cubre. |

Las respuestas con 👎 también entran a la lista como *respondió mal*: cubren el caso que la IA no
detecta (cree que acertó).

### Datos / Tablas (propuestas)
- `help_conversations` (`id`, `user_id`, `school_id`, `created_at`)
- `help_messages` (`conversation_id`, `role`, `content`, `route`, `feedback`, `created_at`)
- `help_gaps` (`id`, `school_id`, `user_id`, `question`, `route`, `category`, `topic`,
  `status`: `new` | `reviewed` | `documented` | `discarded`, `resolved_article`, `created_at`)
- Solo la Edge Function escribe (`service_role`); solo el admin SAT lee. Un colegio nunca ve las
  preguntas de otro. **Son datos sensibles:** los usuarios escriben nombres de estudiantes.

### Ciclo de mejora (pantalla de admin `/admin/ayuda/preguntas`)
1. La pregunta sin respuesta queda en `help_gaps`.
2. El admin las ve **agrupadas por tema y con conteo** ("Exonerar meses: 14 preguntas, 6
   colegios"). La IA puede agruparlas.
3. Se escriben primero las guías más pedidas.
4. Se publica y se marca el grupo como `documented`, con enlace a la guía.
5. La próxima vez el chat ya responde, y los tutoriales también ganan ese contenido.
- Extra: avisar a quien preguntó ("ya agregamos la guía que pediste").
- Cada pregunta resuelta pasa al set de prueba (unas 30 preguntas reales: normales, sin cobertura,
  fuera de tema y con trampa) para comprobar que el chat no empeora al cambiar la guía o el modelo.

## Pieza 4 — Asistente IA para docentes y personal (de pago)
Ideas de funciones (a priorizar):
- Sugerir la **observación de la boleta** de cada estudiante a partir de sus notas (el docente la
  revisa antes de guardar).
- **Planificaciones y actividades** por grado y tema.
- **Resumen de un estudiante** (notas, asistencia, pagos) en un párrafo, para el colegio.
- **Borradores de comunicados** para Gestión de Correos.
- **Imágenes para material didáctico.**
- Más adelante: leer documentos escaneados (cédulas, comprobantes); requiere modelos con visión.

Cobro: módulo `ai_assistant` en [19-modulos](19-modulos.md) y/o paquetes de **créditos** (no
"tokens": la gente no entiende qué es un token). Límite de créditos por colegio y por usuario.

Por ser una app con valor propio (no acceso directo a un modelo), encaja en los términos de
Cloudflare (ver *Riesgos*).

## Proveedores investigados (2026-12-20)
Costos para el chat con ~6.600 preguntas al mes (100 usuarios × 3 preguntas por día hábil).

| Opción | Precio (entrada / salida, por M tokens) | Chat al mes | Datos | Venezuela |
|---|---|---|---|---|
| **gpt-6-luna** (OpenAI) | $0,10 / $0,50 (caché $0,01) | ~$5–7 | No entrena por defecto; guarda hasta 30 días | ❌ No está en sus países soportados: *"offering access"* fuera de la lista puede suspender la cuenta |
| **Gemma 4 26B en Cloudflare Workers AI** | $0,10 / $0,30 (10.000 neurons/día gratis) | ~$4 con guía parcial; ~$28 con guía completa (sin caché) | **No entrena y no retiene** (ZDR); corre en servidores de Cloudflare | No nombrada; solo prohíbe partes en listas de sancionados |
| Gemma 4 / gpt-oss-20b en **OpenRouter** | desde ~$0,04 / $0,15 y ~$0,02 / $0,09 | ~$1–11 | Activar `data_collection: deny` y ZDR | Sin lista de países en sus términos |
| Gemini 2.5 / 3.1 Flash-Lite (pago) | $0,10 / $0,40 y $0,25 / $1,50 | ~$5 y ~$13–17 | De pago no se usa para mejorar productos | ✅ Venezuela soportada |
| Gemini gratis | $0 | $0 | ❌ Google usa los datos y personas pueden leerlos | ✅ |
| DeepSeek flash | $0,15–0,30 / $0,60–1,20 | ~$7–10 | ❌ Datos en China, pueden entrenar | — |
| Claude (Anthropic) | Sonnet 5.5 $2 / $10 | ~$75–95 | — | ❌ No soportada |
| **Modelo local** (Mac mini M4 **32 GB**, Ollama + Gemma 4) | ~€1.000 de equipo + pocos €/mes de luz | — | Los datos no salen | Sin restricción (Apache 2.0) |

Notas:
- **Gemma 4 26B A4B**: licencia **Apache 2.0** (uso comercial libre, mundial), contexto 256K,
  admite herramientas. En Workers AI: `@cf/google/gemma-4-26b-a4b-it`, *Cloudflare-hosted*.
- **Mac mini de 16 GB no alcanza** para Gemma 4: solo modelos de 8B, que obedecen peor las reglas.
- El equipo propio se paga solo cuando el gasto en API de **todas** las funciones pase de ~€50 al
  mes. Antes, alquilar el mismo modelo sale más barato. Con el adaptador, pasar de Workers AI al
  Mac es cambiar a dónde apunta la Edge Function, con el mismo modelo.
- Gemini: evitar la caché *explícita* (cobra almacenamiento por hora); usar la automática.
- Imágenes en Workers AI: FLUX.1 schnell ~$0,0005 por imagen, FLUX.2 klein 4B ~$0,001 (1024×1024),
  Leonardo ~$0,02–0,03. **No hay modelos de video.** Voz a texto (Whisper) $0,0005 por minuto.

## Riesgos y reglas
- **Región OpenAI y Anthropic:** Venezuela no está soportada; ofrecer acceso allá puede suspender la
  cuenta. Por eso se descartó gpt-6-luna. El adaptador permite cambiar de proveedor en horas si
  cambian las condiciones de Cloudflare.
- **Reventa en Cloudflare:** su contrato (§2.2.1) prohíbe *"sell access to the Services"* sin
  permiso escrito. Una app con valor propio (este módulo) está contemplada; un chat genérico cobrado
  por uso sería zona gris → pedir permiso escrito antes.
- **Responsabilidad por lo generado:** Cloudflare no responde por las salidas. Hacen falta términos
  de uso propios con las mismas prohibiciones de su política de IA, avisar que es IA y etiquetar
  imágenes que imiten a personas reales.
- **Filtros de imágenes obligatorios:** prohibido generar abuso infantil e imágenes íntimas de
  personas reales sin consentimiento. Gemma prohíbe además chatbots sexuales y hacerse pasar por
  expertos.
- **Sanciones:** los términos de Cloudflare prohíben dar servicio a partes en listas de sancionados.
  Para **colegios públicos** (dependen del Estado venezolano) conviene consultarlo; aplica también a
  la infraestructura actual (Cloudflare, Supabase).
- **Datos personales:** las preguntas tendrán nombres de estudiantes; solo el admin las lee y nunca
  se envían a proveedores que entrenen con ellas.
- Que un abogado revise los términos antes de vender el módulo de pago.

## Fases propuestas
| Fase | Contenido | Estado |
|---|---|---|
| 0 | Decisiones y diseño (este archivo) | ✅ 2026-12-20 |
| 1 | Guía de usuario `docs/ayuda/school/*` (borrador + revisión) | ⏳ |
| 2 | Área de tutoriales `/ayuda` | ⏳ |
| 3 | Prueba con ~30 preguntas inventadas: Gemma 4 en Workers AI, y como respaldo Gemini 2.5 Flash-Lite (y gpt-oss-20b si Gemma falla) | ⏳ |
| 4 | Edge Function `help-assistant` con adaptador de proveedor, límites y registro | ⏳ |
| 5 | Widget de chat en `DashboardLayout` | ⏳ |
| 6 | `help_gaps` + 👍/👎 + pantalla `/admin/ayuda/preguntas` | ⏳ |
| 7 | Asistente IA para docentes y personal (módulo de pago / créditos) | ⏳ |
| 8 | Evaluar equipo propio cuando el gasto mensual lo justifique | ⏳ |

## Por decidir
- Confirmar con la prueba de la fase 3 que Gemma 4 responde bien en español y respeta las reglas;
  si no, probar gpt-oss-20b en Workers AI.
- Proveedor de respaldo (Gemini 2.5 Flash-Lite de pago u otro que atienda Venezuela).
- Precio del módulo de pago: módulo fijo, créditos, o ambos.
- Qué funciones del asistente van primero.
- Si el chat de ayuda llega a docentes y representantes, y cuándo.
