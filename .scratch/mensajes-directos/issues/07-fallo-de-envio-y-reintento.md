# 07: Fallo de envío y reintento

**What to build:** si un Mensaje no se puede enviar, queda marcado como no enviado con su texto intacto y el remitente puede reintentarlo; el destinatario solo lo recibe cuando el reintento tiene éxito, y nunca duplicado.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (6, 7)

**Blocked by:** 02 (Envío y consulta de Mensajes)

**Status:** resolved

- [x] El Mensaje se muestra al enviarlo y pasa a no enviado si la petición falla (sin conexión, error del servidor)
- [x] Reintentar reenvía el mismo Mensaje; un identificador generado por el cliente hace que un reintento de un envío que sí llegó al servidor no cree un segundo Mensaje
- [x] Un error de validación no se presenta como fallo reintentable
- [x] Feature tests HTTP: el mismo identificador enviado dos veces guarda un solo Mensaje
- [x] Verificación manual en el navegador cortando la conexión
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Verificado en Chrome: con la app parada el Mensaje quedó «No enviado. Reintentar» con su texto y no se guardó; al volver a arrancarla, Reintentar lo guardó una sola vez; un Mensaje de 4001 caracteres mostró el error, devolvió el texto al campo y no ofreció reintento.
- Tras la revisión, un rechazo con texto ya escrito en el campo antepone el texto rechazado en lugar de descartarlo; ese caso no se probó en el navegador.
- Un reintento de un Mensaje ya guardado vuelve a avisar a los participantes (sin duplicarlo), para recuperar un aviso que hubiera fallado.
- Pendiente fuera de este ticket: los Mensajes no enviados viven en la pestaña y se pierden al salir de la Conversación o recargar.
