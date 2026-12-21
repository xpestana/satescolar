# Videos de tutorial (grabador automático)

Graba los videos cortos de los tutoriales de la app (docs/desc/22-tutoriales.md) contra **dev**
(`https://dev.app.satescolar.com`) con la sesión del colegio demo (`school@email.com`).

- **Sin voz:** tarjeta de título con la mascota, cursor visible, resaltado de lo que se toca, zoom y
  subtítulos numerados. Salida: MP4 1920×1080 H.264 en `out/`.
- **Datos inventados:** el demo de dev es copia de datos reales. `anonymize.mjs` reescribe en el
  navegador de grabación nombres, correos, cédulas, teléfonos, direcciones, notas y fotos (y traduce
  las búsquedas escritas con nombres inventados). La base no se toca. **Revisa cada video antes de
  subirlo**: si aparece un dato real, agrega su campo en `anonymize.mjs`.
- **No guarda nada:** los guiones llegan hasta el botón final (Registrar Pago, Guardar…) y no lo
  pulsan, para no crear pagos ni mandar correos desde dev.
- La sesión se pide con la clave service_role de dev a través de la Management API (`.env.dev`), solo
  en memoria. Nunca se imprime ni se guarda.

## Uso

```
cd scripts/tutorial-videos
npm install                      # una vez (playwright-core, ffmpeg-static, sharp); usa Microsoft Edge instalado
node make.mjs videos/pagos-registro.mjs                    # todos los videos de la pantalla
node make.mjs videos/pagos-registro.mjs abono descuento    # solo algunos
MODE=student node make.mjs videos/pagos-registro.mjs       # versión para colegios que cobran por estudiante (-est)
node explore.mjs /pagos/registro captura.png               # captura para planear un guion
```

En Git Bash antepón `MSYS_NO_PATHCONV=1` a los comandos que reciben una ruta como `/pagos/registro`.

`MODE=student` necesita el colegio demo de dev en modo por estudiante mientras graba
(`school_payment_settings.billing_mode`); devuélvelo a `family` al terminar.

Luego se suben a S3 con `node scripts/supabase-api/upload-tutorial-media.mjs --env=<ruta al .env> <mp4> school/<pantalla>/<nombre>.mp4`.
Es un solo upload: dev y prod leen el mismo archivo.

## Guiones (`videos/<pantalla>.mjs`)
Exportan `SCREEN` (chip de la tarjeta de título), `PATH` (ruta) y `VIDEOS`: `{ id: { title, subtitle,
run(r) } }`. En `run`, `r` ofrece `caption(texto)`, `click(objetivo)`, `type(objetivo, texto)`,
`fill(...)`, `point(objetivo)`, `focus(objetivo, zoom)` / `camera(null)` y `sleep(ms)`. El objetivo es
un selector o un locator de Playwright.

## Opciones de un guion

- `STORAGE` (módulo) o `storage` (video): claves de `localStorage` puestas antes de cargar, p. ej. guías
  ocultas o el cuadro de tasas recogido (`videos/nomina-storage.mjs`).
- `prepare(context, { ref })`: rutas propias antes de cargar la página; tienen prioridad sobre el
  anonimizador. Úsalas para datos de ejemplo que dev no tiene (`videos/fake-email-log.mjs`).
- El grabador oculta el aviso «Error BCV» (en dev falta la llave del BCV).

## Seguro de escritura

Durante la grabación y la exploración (`anonymize.mjs`) se bloquea toda escritura a tablas y las
funciones o RPC con nombre de acción (`create`, `update`, `pay`, `send`…); se registra como
`BLOQUEADO`. Solo pasa `user_tutorial_status`. Así un clic de más nunca cambia datos de dev.
