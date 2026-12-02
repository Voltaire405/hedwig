# 07: Fallo de envío y reintento

**What to build:** si un Mensaje no se puede enviar, queda marcado como no enviado con su texto intacto y el remitente puede reintentarlo; el destinatario solo lo recibe cuando el reintento tiene éxito, y nunca duplicado.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (6, 7)

**Blocked by:** 02 (Envío y consulta de Mensajes)

**Status:** ready-for-agent

- [ ] El Mensaje se muestra al enviarlo y pasa a no enviado si la petición falla (sin conexión, error del servidor)
- [ ] Reintentar reenvía el mismo Mensaje; un identificador generado por el cliente hace que un reintento de un envío que sí llegó al servidor no cree un segundo Mensaje
- [ ] Un error de validación no se presenta como fallo reintentable
- [ ] Feature tests HTTP: el mismo identificador enviado dos veces guarda un solo Mensaje
- [ ] Verificación manual en el navegador cortando la conexión
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
