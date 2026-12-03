# 01: Enviar un Archivo y descargarlo

**What to build:** un participante adjunta un Archivo a un Mensaje o a una Respuesta, con o sin texto. Al enviarlo, el Archivo sube directo a R2 y el otro participante lo ve como una tarjeta con nombre, tipo y tamaño, y lo puede descargar. Es el camino completo, de punta a punta, sobre el que se apoyan los demás tickets.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (2, 3); HU-10 (5, 9, 10); HU-12 (1, 6, 7, 8). Se apoya en HU-06 (5).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] La feature `s3` de `laravel-rust` está activa; `.env.example` documenta las variables de R2 sin valores, y el README explica el CORS de los buckets
- [ ] La migración de `attachments` y la que deja `messages.body` admitir nulos están aplicadas, y existe el modelo `Attachment` con su factory
- [ ] La firma de un Archivo pendiente registra la fila y devuelve `id` y URL de subida, y solo la puede pedir un participante
- [ ] Enviar un Mensaje o una Respuesta con `attachment_ids` comprueba en R2 cada objeto (existencia y tamaño) y lo asigna en la misma transacción; un reintento con el mismo `client_id` no duplica nada
- [ ] Ver y descargar autorizan como la Conversación, responden 404 a quien no es participante y redirigen a una URL firmada de 60 minutos; la descarga conserva el nombre original
- [ ] Feature tests HTTP con `storage::fake("s3")` que cubren el envío, el rechazo de un objeto ausente o de tamaño distinto, los Archivos ajenos y la autorización de ver y descargar
- [ ] Test de Vitest del `Composer` que envía un Archivo sin texto
- [ ] Verificación manual en el navegador, contra el bucket R2 de desarrollo, con dos sesiones: subida real, CORS y descarga
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
