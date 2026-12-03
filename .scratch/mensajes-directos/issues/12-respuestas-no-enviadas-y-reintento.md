# 12: Respuestas no enviadas y reintento

**What to build:** una Respuesta que no se pudo enviar queda marcada en su Hilo y se puede reintentar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-06 (5) en lo que remite a HU-02 (6, 7)

**Blocked by:** 09 (Responder a un Mensaje en su Hilo), 15 (Los Mensajes no enviados sobreviven al cambio de Conversación)

**Status:** ready-for-agent

- [ ] Reintentar reenvía la misma Respuesta sin duplicarla
- [ ] Ni cerrar y volver a abrir el Hilo ni ir a otra Conversación y volver pierde el texto de una Respuesta no enviada, con el mismo mecanismo de los Mensajes, y esta no aparece en la Conversación ni en otro Hilo
- [ ] Feature tests HTTP: el mismo identificador enviado dos veces guarda una sola Respuesta
- [ ] Verificación manual cortando la conexión
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
