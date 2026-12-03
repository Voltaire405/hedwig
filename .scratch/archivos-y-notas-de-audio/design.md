# Diseño: Archivos y Notas de audio

Diseño de construcción para implementar HU-10, HU-11 y HU-12 de `docs/historias/mensajes-directos.md` y alinear la aplicación con lo que cambió en HU-02 (2, 3), HU-03 (6), HU-05 (15) y HU-09 (9). El comportamiento esperado está en esas HU, y este documento solo las cita, sin repetirlas.

En resumen, el navegador sube cada Archivo directamente a un bucket privado de Cloudflare R2 con una URL firmada que genera Hedwig. Hedwig registra cada Archivo como pendiente en la tabla `attachments` y, al crear el Mensaje, comprueba en R2 que cada objeto existe y que su tamaño coincide. Las vistas y las descargas pasan por un handler que autoriza con la política de la Conversación y redirige a una URL temporal firmada. Una Nota de audio es una fila más de `attachments`, con `kind = voice_note` y su duración. Una tarea programada borra los Archivos pendientes que nunca se enviaron.

## Términos

- **Archivo**: archivo que un Usuario adjunta a un Mensaje o una Respuesta (HU-10). *Evitar:* adjunto.
- **Nota de audio**: audio que un Usuario graba en Hedwig y envía como Mensaje o Respuesta, sin texto ni Archivos (HU-11). *Evitar:* audio, mensaje de voz.
- **Archivo pendiente**: fila de `attachments` cuya subida ya se firmó pero que aún no pertenece a ningún Mensaje (`message_id` nulo). Es un término de construcción, no del glosario.

## Por qué

El objetivo es implementar las historias nuevas (HU-10, HU-11, HU-12) y alinear la aplicación a las que cambiaron (HU-02, HU-03, HU-05, HU-09). Los Usuarios necesitan enviar archivos y notas de audio en Conversaciones e Hilos, verlos en pantalla y descargarlos. El almacenamiento será Cloudflare R2, compatible con la API de S3.

## Decisiones fijadas

### 1. Los Archivos se suben directamente a R2 con URL firmada (Q1)

**Decisión:** el navegador sube cada Archivo directamente al bucket con `storage::temporary_upload_url`, sin pasar los bytes por el servidor de Hedwig.

| Opción | UX | Corrección | Riesgo | Coste |
|---|---|---|---|---|
| A. Un solo POST multipart por Mensaje, con `LimitUploads` alto | mixed | mixed | poor | good |
| B. Cada Archivo se sube aparte a Hedwig como pendiente y el Mensaje los referencia | good | good | mixed | mixed |
| **C. Subida directa al bucket con `temporary_upload_url`** | good | mixed | mixed | good |

La recomendación inicial era B, porque el disco era `local`. El usuario eligió C porque el almacenamiento será R2. Con R2, C da avance y reintento por Archivo igual que B, y además ahorra al servidor recibir hasta 10 GB por Mensaje.

Su eje más débil es la corrección. El servidor no ve los bytes, así que tamaño y llegada se comprueban después (decisión 3), y el bucket necesita CORS.

**Opciones descartadas:**
- **A:** una petición de hasta 10 GB, que se repite entera si falla, y además pasa el límite de 16 MB que el framework pone por defecto a los formularios.
- **B:** obliga a que los bytes pasen por el servidor de la aplicación.

### 2. Almacenamiento: bucket privado de Cloudflare R2 (Q2)

**Decisión:** un bucket privado de R2 usado como disco `s3`, con la feature `s3` de `laravel-rust` y `AWS_ENDPOINT`. Cada vista o descarga pasa por un handler de Hedwig que autoriza con la política de la Conversación (HU-12 (8)) y responde con una redirección a una URL temporal firmada válida 60 minutos (HU-12 (8)), para que un vídeo largo o una Nota de audio de 15 minutos se reproduzcan enteros.

| Opción | UX | Corrección | Riesgo | Coste |
|---|---|---|---|---|
| A. Disco privado `local` servido por un handler | good | poor | mixed | good |
| **B. Bucket privado de R2 con redirección a URL temporal firmada** | good | good | good | mixed |

Su eje más débil es el coste: el almacenamiento se paga por GB al mes, aunque la salida de datos de R2 es gratuita.

**Opción descartada:**
- **A:** con la subida directa de la decisión 1, solo un bucket puede recibir el `PUT` firmado, así que el disco local ya no encaja. Además se pierde o no se comparte con varias instancias.

### 3. Comprobación de cada Archivo al firmar y al enviar (Q4)

**Decisión:** al firmar la subida, Hedwig registra un Archivo pendiente con el nombre original, el tipo y el tamaño que declara el navegador, y rechaza enseguida los tamaños de más de 1 GB (HU-10 (8)). Al crear el Mensaje, comprueba con `storage::metadata` que cada objeto existe en R2 y que su tamaño real coincide con el declarado. Si alguno falla, rechaza el Mensaje entero, y así el destinatario nunca recibe un Mensaje incompleto (HU-10 (5)).

| Opción | UX | Corrección | Riesgo | Coste |
|---|---|---|---|---|
| **A. Registrar al firmar y comprobar con `metadata` al enviar** | good | good | good | mixed |
| B. Fiarse del tamaño y el tipo que declara el navegador | good | poor | poor | good |

Su eje más débil es el coste: una petición HEAD a R2 por cada Archivo al enviar, como mucho 10 por Mensaje.

**Opción descartada:**
- **B:** podría publicar Mensajes con Archivos que nunca llegaron o de más de 1 GB, lo que incumple HU-10 (5, 8).

### 4. Una sola tabla `attachments` para Archivos y Notas de audio (Q7)

**Decisión:** una tabla `attachments` con estas columnas:

- el Usuario que sube;
- la Conversación;
- `message_id`, nulo mientras el Archivo está pendiente;
- la clave del objeto en R2;
- el nombre original;
- el tipo;
- el tamaño;
- la posición, que es el orden en que se añadió y fija el «primer» Archivo de HU-05 (15) y el orden de HU-12 (1);
- `duration_ms`, solo en Notas de audio;
- `kind`, con los valores `file` o `voice_note`.

Además, `messages.body` pasa a admitir nulos (HU-02 (2)).

| Opción | UX | Corrección | Riesgo | Coste |
|---|---|---|---|---|
| **A. Una tabla `attachments` con `kind` y `duration_ms`** | — | good | good | good |
| B. Dos tablas, `attachments` y `voice_notes` | — | mixed | mixed | good |

Es la mejor opción en todos los ejes valorados. Lo que cuesta es una columna, `duration_ms`, que queda vacía en los Archivos.

**Opción descartada:**
- **B:** duplica el camino de firmar, comprobar, limpiar, autorizar y mostrar, que es el mismo para Archivos y Notas de audio.

## Otras decisiones

- **Visor de PDF (Q3):** el visor nativo del navegador, en un panel de Hedwig (iframe). El PDF se sirve para mostrarse, no para descargarse. En los navegadores móviles que no lo muestran dentro de la página, se cae al caso de HU-12 (6), descargar.
- **Archivos pendientes nunca enviados (Q5):** una tarea programada de Hedwig borra cada hora, de R2 y de la base de datos, los Archivos pendientes sin Mensaje con más de 24 horas. Ese plazo deja margen de sobra para el reintento de HU-02 (6).
- **Formato de la Nota de audio (Q6):** se guarda tal como la grabe el navegador con `MediaRecorder`: WebM con Opus en Chrome y Firefox, MP4 con AAC en Safari. No se convierte. La duración la mide el navegador al grabar y se guarda en `duration_ms`.
- **Momento de la subida (Q8):** al pulsar enviar. El Mensaje entra en la cola de envío (`useOutbox`), que guarda los objetos `File`; para cada Archivo se firma la subida y se sube mostrando su avance. El Mensaje se crea cuando terminan todos. La cancelación (HU-10 (4)) aborta las subidas y saca el Mensaje de la cola. El reintento (HU-02 (6, 7)) vuelve a subir lo que falte y reutiliza el `client_id` para no duplicar el Mensaje.
- **Bucket de desarrollo (Q9):** un bucket R2 de desarrollo, aparte del de producción. Sus credenciales van en `.env` y nunca en el repositorio. Su CORS admite `PUT` y `GET` desde `http://localhost:8000` y `http://127.0.0.1:8000`, porque el repositorio abre dos sesiones con esos dos orígenes. Los tests de Rust usan el fake de `storage`.
- **Imágenes en tamaño reducido (Q10):** se carga la imagen original, se reduce en pantalla y se carga solo cuando queda a la vista (`loading=lazy`). Al ampliarla se ve la misma imagen. No se generan miniaturas.

## Hechos verificados

- `laravel-rust` 0.1.4 (`docs/filesystem.md`) admite Cloudflare R2 como disco `s3` mediante `AWS_ENDPOINT`. `Cargo.toml` todavía no activa la feature `s3`: hoy tiene `database-postgres`, `redis`, `sqs` y `reverb`.
- `.env` y `.env.example` tienen `FILESYSTEM_DISK=local` y las variables `AWS_*` vacías.
- Por defecto, el framework acepta como máximo 16 MB y 20 archivos por formulario (`docs/requests.md`). Con la subida directa, esos límites no afectan a los Archivos.
- `storage::temporary_url` y `storage::temporary_upload_url` existen y se exportan en `src/storage.rs` del framework.
- `storage::metadata` devuelve tamaño, tipo y fecha de modificación. Según la documentación, el tipo MIME que devuelve no sirve para validar seguridad.
- Hoy un Mensaje es `body: String` obligatorio, de 1 a 4000 caracteres, validado en `StoreMessage` (`src/http/handlers/messages.rs`). Se envía con `router.post` de Inertia desde `useOutbox`, con `body` y `client_id`.
- El evento `MessageSent` (`src/events/mod.rs`) solo transmite `excerpt`, `sender_name`, `conversation_id`, `sender_id` y el resumen del Hilo; el contenido del Mensaje se carga desde `MessageView`. Por eso el extracto de HU-05 (15) y HU-09 (9) se calcula en el servidor (`Message::excerpt`), y los Archivos se añaden a `MessageView`.
- El repositorio no usa Docker. `npm run dev` levanta la app, el worker de la cola, Reverb y Vite, y `npm run dev:check` comprueba que estén corriendo.

## Lo que hay que cambiar

Es una lista orientativa para escribir la spec y los tickets, no una partición en tickets.

- **Configuración:** añadir la feature `s3`; poner en `.env` y `.env.example` `FILESYSTEM_DISK=s3`, `AWS_ENDPOINT` y el resto de variables de R2, con `AWS_DEFAULT_REGION=auto`; configurar CORS en los buckets.
- **Migración:** crear `attachments`; dejar que `messages.body` admita nulos.
- **Modelo:** `Attachment`, con su `kind` y su relación con `Message` y `Conversation`.
- **Firma de subidas:** un recurso para los Archivos pendientes de una Conversación. Autoriza con la política de la Conversación, valida que el tamaño no pase de 1 GB y que la duración no pase de 15 minutos (HU-11 (4)), registra la fila y devuelve URL, método y cabeceras.
- **Envío:** `StoreMessage` y el handler de Respuestas aceptan el texto como opcional y una lista de hasta 10 ids de Archivos pendientes del propio Usuario en esa Conversación. Exigen texto, Archivos o una Nota de audio, y una Nota de audio va sola, sin texto ni Archivos (HU-02 (2), HU-11 (5)). Comprueban cada objeto con `metadata` (decisión 3) y asignan `message_id` en la misma transacción que crea el Mensaje.
- **Vista y descarga:** handler que autoriza (HU-12 (8)) y redirige a una URL temporal firmada. Para mostrar, el archivo se sirve en línea; para descargar, con el nombre original (HU-10 (10)), o con la fecha y hora en el caso de una Nota de audio, según los Supuestos de las HU.
- **Extracto:** `Message::excerpt` cubre los casos sin texto (HU-05 (15)). El aviso del navegador ya usa ese mismo extracto (HU-09 (9)).
- **Indicador «está grabando» (HU-03 (6)):** se extiende `useTypingIndicator` con un estado de grabación.
- **Interfaz:**
  - `Composer`: selector, arrastrar y pegar; lista de Archivos con opción de quitarlos; avisos de máximo; grabación con tiempo transcurrido, cancelar, escuchar, enviar y descartar; estados del permiso del micrófono (HU-11 (7, 8, 9)).
  - `useOutbox`: subida con avance, cancelación y reintento.
  - `MessageItem`: imagen, PDF, vídeo, audio, Nota de audio y Archivo genérico.
- **Tarea programada:** limpieza de los Archivos pendientes (Q5).
- **Tests:** feature tests con el fake de `storage`, test directo de la tarea programada y tests de los componentes React.

## Riesgos

- **CORS del bucket:** si falta o está mal configurado, la subida falla solo en el navegador, y los tests de Rust no lo detectan. Hay que verificarlo en el navegador contra el bucket de desarrollo.
- **Formato de las Notas de audio:** un navegador antiguo podría no reproducir el formato que grabó el otro (Q6). HU-12 (6) cubre ese caso con la descarga.
- **Vídeos y peticiones parciales:** que se pueda avanzar en un vídeo depende de que R2 atienda peticiones *Range* con una URL firmada. No está comprobado.
- **Caducidad de las URL firmadas:** si caducan mientras la página sigue abierta, una imagen o un vídeo pueden dejar de cargarse. El handler de vista firma en cada petición, así que basta con volver a pedirla.
- **Coste de almacenamiento:** con hasta 1 GB por Archivo y conservación indefinida (HU-04 (3)), el almacenamiento crece sin límite.
- **Límite de subida con URL firmada:** que R2 acepte un `PUT` firmado de 1 GB es un dato de la documentación de Cloudflare que no se probó contra un bucket.

## Aplazado

Nada.

## Hilos abiertos

Ninguno.
