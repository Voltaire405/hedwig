# Spec: Archivos y Notas de audio

Status: resolved
Branch: main (sin rama de integración, como en las specs anteriores)

## Problem Statement

Ver la **Intención** de `docs/historias/mensajes-directos.md`. Hasta ahora un Mensaje solo podía llevar texto; los Usuarios necesitan enviar Archivos y Notas de audio, verlos y descargarlos.

## Solution

El navegador sube cada Archivo y cada Nota de audio directamente a un bucket privado de Cloudflare R2, con una URL firmada que Hedwig genera tras registrar el Archivo como pendiente. Al crear el Mensaje o la Respuesta, Hedwig comprueba en R2 que cada objeto existe y que su tamaño coincide, y lo asocia al Mensaje en la misma operación. Ver o descargar un Archivo pasa por un handler que autoriza con la política de la Conversación y redirige a una URL temporal firmada válida 60 minutos. Una tarea programada borra los pendientes que nunca se enviaron. El diseño completo y sus alternativas descartadas están en `.scratch/archivos-y-notas-de-audio/design.md`.

## User Stories

- **HU file:** `docs/historias/mensajes-directos.md`
- **Delivers:**
  - `HU-02 (2, 3)`, enmendados, y `HU-02 (9)`;
  - `HU-03 (6)`;
  - `HU-05 (15)`;
  - `HU-09 (9)`;
  - `HU-10 (all)`, con el criterio 11 añadido;
  - `HU-11 (all)`, con el criterio 10 añadido;
  - `HU-12 (all)`, con el criterio 8 enmendado.
- **Se apoya en**, sin cambiar su comportamiento: `HU-02 (4, 5, 6, 7)`, `HU-04 (3, 5)`, `HU-06 (5)`.

## Implementation Decisions

### Almacenamiento y configuración

- Se activa la feature `s3` de `laravel-rust`.
- El disco por defecto pasa a ser `s3` y apunta a R2 con `AWS_ENDPOINT` (el endpoint de la cuenta) y `AWS_DEFAULT_REGION=auto`.
- `.env.example` documenta las variables, sin valores. Las credenciales nunca se versionan.
- Todo acceso a los objetos se hace con `laravel::storage` sin nombrar el disco, para que los tests puedan sustituirlo por `storage::fake("s3")`.
- **Buckets:** uno de desarrollo y otro de producción, los dos privados. Su CORS admite `PUT` y `GET` desde los orígenes de Hedwig: en desarrollo, `http://localhost:8000` y `http://127.0.0.1:8000`. El CORS se configura en Cloudflare y no forma parte del código; se documenta en el README.
- **Clave de cada objeto:** mientras está pendiente, `uploads/<conversation_id>/<uuid>`, la única que recibe el navegador para su `PUT`; al enviarse, `attachments/<conversation_id>/<uuid>`, con otro `uuid` que el navegador nunca recibe. Así la URL de subida, que sigue valiendo hasta 30 minutos, no puede reemplazar un Archivo enviado (HU-10 (10)). Nunca se usa el nombre que da el Usuario, para que no pueda sobrescribir otro objeto. El nombre original se guarda solo en la base de datos.

### Esquema

- **Tabla nueva `attachments`:**
  - `id`;
  - `conversation_id`, referencia a `conversations`;
  - `user_id`, quien sube, referencia a `users`;
  - `message_id`, referencia a `messages`, nulo mientras el Archivo está pendiente;
  - `kind`, texto restringido a `file` o `voice_note`;
  - `path`, la clave en R2, única;
  - `name`, el nombre original;
  - `content_type`, el tipo declarado;
  - `size`, en bytes;
  - `position`, el orden dentro del Mensaje (HU-05 (15), HU-12 (1));
  - `duration_ms`, solo en Notas de audio;
  - `created_at` y `updated_at`.
- **Índices de `attachments`:** `(message_id, position)` y `(message_id, created_at)`. Este último sirve para la limpieza.
- **`messages.body`** pasa a admitir nulos, con una migración nueva, forward-only (HU-02 (2)).
- **Modelo `Attachment`:** con `Kind { File, VoiceNote }` en `snake_case`, relaciones con `Message` y `Conversation`, y su factory en el mismo archivo. `Message` gana la relación `has_many` con sus Archivos.

### Rutas y handlers

| Recurso | Ruta | HU |
|---|---|---|
| `attachments::store` (nuevo) | `POST /conversations/{conversation}/attachments` | HU-10 (7, 8, 9), HU-11 (4) |
| `messages::store` (existente) | `POST /conversations/{conversation}/messages` | HU-02 (2), HU-10, HU-11 |
| `replies::store` (existente) | `POST /conversations/{conversation}/messages/{message}/replies` | HU-06 (5), HU-10, HU-11 |
| `attachments::show` (nuevo) | `GET /attachments/{attachment}` | HU-12 (2–5, 8) |
| `attachment_downloads::show` (nuevo) | `GET /attachments/{attachment}/download` | HU-12 (7, 8) |

Todas van dentro del grupo `Authenticate`.

- **`attachments::store`** registra un Archivo pendiente y firma su subida.
  - Autoriza con `ConversationPolicy::view`, igual que `StoreMessage`.
  - Valida `kind`, `name`, `content_type`, `size` (de 1 byte a 1 GB, con mensaje en español: HU-10 (8)) y, en las Notas de audio, `duration_ms` (de 1 ms a 15 minutos: HU-11 (4)). No se valida el tipo, porque se admite cualquiera (HU-10 (9)).
  - Responde JSON con el `id` del Archivo y la URL, el método y las cabeceras de `storage::temporary_upload_url(path, 30 minutos)`. Esos 30 minutos cubren el inicio de una subida de 1 GB; la URL solo tiene que seguir válida cuando empieza el `PUT`.
- **`StoreMessage`**, que comparten `messages::store` y `replies::store` a través de `messages::deliver`:
  - `body` pasa a ser `Option<String>`, con los mismos límites de 1 a 4000 caracteres y un texto de solo espacios tratado como vacío.
  - Se añade `attachment_ids: Vec<i64>`, con `max_items(10)` (HU-10 (7)).
  - Una regla en la validación exige texto o al menos un Archivo, y que una Nota de audio vaya sola, sin texto ni otros Archivos (HU-02 (2), HU-11 (5)).
- **`messages::deliver`**, una función de dominio fuera del handler:
  1. **Sin transacción:** si ya hay un Mensaje del remitente con ese `client_id` (HU-02 (7)), responde con él. Si no, comprueba que cada Archivo pedido es del propio Usuario, de esta Conversación y está pendiente.
  Desde la copia del paso 2 hasta el borrado de los pendientes, la entrega corre en una tarea independiente de la petición (`laravel::task::spawn`), y el handler espera su resultado. Si la petición se descarta, por el tiempo límite de la ruta o porque el cliente se desconecta, la tarea termina igual: guarda el Mensaje o borra sus copias. `messages::store` y `replies::store` tienen un `Timeout` de 10 minutos, porque la copia de 1 GB dentro de R2 tarda entre 26 y 35 s y el límite por defecto es de 30 s.
  2. **Sin transacción:** copia cada objeto, en paralelo, de su clave pendiente a su clave final con `storage::copy`, y comprueba con `storage::metadata` en la clave final que existe y que su tamaño coincide con el registrado (HU-10 (5)).
  3. **En una transacción corta:**
     - bloquea con `FOR UPDATE` los Archivos y repite las comprobaciones del paso 1;
     - crea el Mensaje;
     - asigna `message_id`, `position` según el orden de `attachment_ids`, y `path` con la clave final.
  4. **Si algo falla o pierde la carrera** con otro reintento, borra las copias de este intento y deja los pendientes intactos. Tras el commit, transmite el evento y después borra los objetos pendientes.

  **Errores por Archivo:** cada Archivo rechazado da su error en `attachment_ids.<índice>`, para que el cliente vuelva a subir solo esos (HU-10 (6)).

  **Por qué copiar y no mover dentro de la transacción:** la transacción no retiene una conexión mientras R2 copia hasta 10 GB, y un rollback no deja objetos en claves que ninguna fila registra. La tarea independiente extiende esa garantía a una petición cortada a mitad del envío.

- **`attachments::show`** autoriza que quien pide sea participante de la Conversación del Archivo, que no debe estar pendiente salvo para quien lo subió. Después redirige a `storage::temporary_url(path, 60 minutos)` con `Content-Disposition: inline` y el `content_type` guardado (HU-12 (8)). Así funcionan la imagen reducida y la ampliada, el PDF en el iframe, el vídeo y el audio.
- **`attachment_downloads::show`** aplica la misma autorización y redirige a una URL temporal de 60 minutos con `Content-Disposition: attachment`.
  - Nombre del Archivo descargado: el original (HU-10 (10)).
  - Nombre de una Nota de audio: «Nota de audio AAAA-MM-DD HH.MM» con la fecha y hora de envío, más la extensión que corresponda a su tipo. La hora es la local de quien descarga: el enlace de descarga lleva la zona horaria IANA del navegador (`Intl.DateTimeFormat().resolvedOptions().timeZone`) en un parámetro `tz`; sin él, o si no es válido, se usa UTC.
  - Si `temporary_url` no admite cabeceras de respuesta en esta versión del framework, se firma con los parámetros `response-content-disposition` y `response-content-type` de la API de S3. Se verifica al implementar, leyendo los docs y el código de `laravel-rust` 0.1.4.
- **Un Archivo de otra Conversación o inexistente** se responde con 404, el mismo criterio que HU-04 usa para no revelar que existe.

### Vista de los Mensajes y extracto

- `MessageView` gana `attachments`: una lista ordenada por `position` con `id`, `kind`, `name`, `content_type`, `size`, `duration_ms`, `url` (la de `attachments::show`) y `download_url`.
  - Se carga con eager loading en `History`, `Thread` y la vista de Conversación.
  - `body` pasa a ser opcional.
- `Message::excerpt` recibe el Mensaje con sus Archivos y devuelve:
  - el texto, si lo hay;
  - si no, el nombre del Archivo, o «<primero> y N archivos más»;
  - o «Nota de audio (m:ss)».

  Ese único cálculo alimenta la lista de Conversaciones (HU-05 (15)) y el evento `MessageSent`, y con él el aviso del navegador (HU-09 (9)). La consulta del último Mensaje de cada Conversación en la lista tiene que traer también sus Archivos, o el dato agregado necesario para el extracto.

### Limpieza de pendientes

- Una tarea programada cada hora, en el `#[schedule::tasks]` existente, borra de R2 y de la base de datos los Archivos con `message_id` nulo y `created_at` de hace más de 24 horas. Si el objeto ya no existe en R2, borra igualmente la fila.

### Cliente (Inertia + React)

- **`Composer`:**
  - añadir Archivos con el selector (`multiple`), arrastrando sobre la Conversación o el Hilo, o pegando;
  - lista de Archivos con nombre, tamaño y opción de quitarlos;
  - antes de añadir, rechaza cualquier Archivo vacío (HU-10 (11)) o de más de 1 GB y la tanda que superaría 10, con un aviso en español; si una tanda no cabe, no se añade ninguno;
  - el contador de caracteres no cambia (HU-02 (8));
  - el botón de enviar se habilita con texto o con Archivos.
- **Grabación (HU-11)**, con `MediaRecorder` y `getUserMedia` dentro del `Composer`:
  - empezar, mostrar el tiempo transcurrido, cancelar y detener;
  - después de detener, escuchar la Nota de audio, enviarla o descartarla;
  - la grabación se detiene sola a los 15 minutos;
  - la duración la mide el cliente;
  - estados del permiso: se pide solo al empezar (HU-11 (7)); si está bloqueado, se muestra el aviso (HU-11 (8)); si falla por otra causa, el aviso de que no se pudo usar (HU-11 (10)); si no hay soporte, el botón de grabar no aparece (HU-11 (9));
  - al salir de la Conversación o del Hilo, la grabación o la Nota de audio sin enviar se descartan.
- **`useOutbox`:**
  - cada Mensaje saliente lleva sus `File` o el `Blob` de la Nota de audio y un estado de avance por Archivo;
  - `deliver` firma cada Archivo con `attachments::store`, lo sube con `XMLHttpRequest`, que da eventos de avance (HU-10 (3)), y, cuando todos han subido, hace el POST del Mensaje con `attachment_ids`;
  - **cancelar** aborta las subidas y saca el Mensaje de la cola (HU-10 (4));
  - **descartar** saca de la cola un Mensaje No enviado, sin reintentarlo (HU-02 (9));
  - **si algo falla**, el Mensaje queda No enviado (HU-10 (6)), y el reintento vuelve a firmar y subir solo los Archivos que no terminaron;
  - el `client_id` se conserva en todos los reintentos (HU-02 (7));
  - la cola sigue viviendo en memoria, así que se pierde al recargar (HU-02 (6)).
- **`MessageItem`**, según `content_type` y `kind`:
  - imagen: miniatura con `loading="lazy"`, que se amplía en un panel superpuesto (HU-12 (2));
  - PDF: panel con iframe hacia `url` (HU-12 (3));
  - vídeo y audio: `<video>` y `<audio>` con controles (HU-12 (4));
  - Nota de audio: reproductor con su duración (HU-12 (5));
  - si el navegador no puede reproducir el elemento (`canPlayType` vacío o evento `error`), o el tipo no es ninguno de los anteriores: tarjeta con nombre, tipo, tamaño y descarga (HU-12 (6));
  - el texto, si lo hay, va encima de los Archivos (HU-12 (1)).
- **`useTypingIndicator`:** el whisper gana un estado `recording` junto a `typing`. Muestra «<nombre> está grabando una nota de audio…» y lo retira al detener o cancelar la grabación (HU-03 (6)), con las mismas reglas de canal, Hilo y Conversación consigo mismo.

## Testing Decisions

- **Qué es un buen test aquí:** comportamiento observable a través de la interfaz más alta disponible, la petición HTTP y su respuesta (estado, redirección, props de Inertia, filas creadas, objetos en el disco fake, eventos transmitidos), y nunca detalles internos. No se prueba el framework.
- **Tests HTTP de Rust** con `storage::fake("s3")`. Una subida se simula con `storage::put` en la clave devuelta por `attachments::store`.
  - **Firma:** límites de tamaño y de duración, Usuario que no es participante, respuesta con `id` y URL.
  - **Envío:** con Archivos y sin texto; con más de 10 Archivos; con un objeto ausente o de tamaño distinto; con Archivos de otro Usuario o de otra Conversación; Nota de audio acompañada de texto o de Archivos, que se rechaza; reintento con el mismo `client_id`; las Respuestas con Archivos, por `replies::store`.
  - **Vista y descarga:** redirección para participantes, 404 para cualquier otro y redirección al inicio de sesión sin sesión. Si el fake no puede generar URLs temporales, se comprueba la autorización y que la respuesta es una redirección.
  - **Extracto:** en la lista de Conversaciones y en el payload de `MessageSent`.
  - **Prior art:** `tests/messages.rs`, `tests/threads.rs`, `tests/conversation_list.rs`, `tests/realtime.rs`, `tests/message_notices.rs` y el helper de `tests/support/mod.rs`.
- **Tarea de limpieza**, probada directamente: borra los pendientes de más de 24 horas, con su fila y su objeto, y respeta los recientes y los ya asignados.
- **Vitest** con Testing Library y jsdom:
  - `Composer`: añadir, quitar y los límites de cantidad y tamaño; grabación con `MediaRecorder` y `getUserMedia` simulados, incluidos el permiso bloqueado y la falta de soporte.
  - `useOutbox`: avance, cancelación, fallo y reintento, con `XMLHttpRequest` simulado.
  - `useTypingIndicator`: el estado de grabación.
  - Prior art: `Composer.test.tsx`, `useOutbox.test.ts`, `useTypingIndicator.test.ts`.
- **Verificación manual en el navegador**, contra el bucket R2 de desarrollo, con dos sesiones (`localhost` y `127.0.0.1`):
  - subida real y CORS;
  - avance y cancelación;
  - ver imagen, PDF, vídeo y Nota de audio;
  - avanzar en un vídeo, que depende de que R2 atienda peticiones *Range*;
  - descargar con el nombre correcto;
  - el indicador «está grabando».

  Los tests automatizados no cubren nada de esto.

## Out of Scope

- Generar miniaturas o convertir los vídeos y las Notas de audio: las imágenes se reducen en pantalla y las Notas de audio se guardan en el formato del navegador.
- MinIO, Docker o cualquier servicio de almacenamiento local: el desarrollo usa un bucket R2 de desarrollo.
- Tests de extremo a extremo con navegador automatizado y tests de integración contra R2.
- Subida por partes (*multipart upload*) de S3: un `PUT` firmado cubre 1 GB.
- Migrar los Mensajes existentes: solo cambia la posibilidad de que `body` sea nulo.

## Further Notes

- **Antes de implementar:** el Responsable crea los buckets R2 de desarrollo y producción, con su CORS, y pone las credenciales en su `.env`. Sin eso, la verificación en el navegador no es posible.
- **Riesgos por confirmar al implementar:**
  - que R2 acepta un `PUT` firmado de 1 GB;
  - que atiende peticiones *Range* con una URL firmada;
  - que Safari reproduce WebM con Opus.

  Si alguno falla, se vuelve a esta spec antes de continuar (ver *Riesgos* en `design.md`).
- **Seams** confirmados con el usuario: tests HTTP de Rust con el fake de `storage`, test directo de la tarea programada, y Vitest para `Composer`, `useOutbox` y `useTypingIndicator`.
