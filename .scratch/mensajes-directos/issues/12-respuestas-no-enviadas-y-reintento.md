# 12: Respuestas no enviadas y reintento

**What to build:** una Respuesta que no se pudo enviar queda marcada en su Hilo y se puede reintentar.

**Delivers:** `docs/historias/mensajes-directos.md` HU-06 (5) en lo que remite a HU-02 (6, 7)

**Blocked by:** 09 (Responder a un Mensaje en su Hilo), 15 (Los Mensajes no enviados sobreviven al cambio de Conversación)

**Status:** resolved

- [x] Reintentar reenvía la misma Respuesta sin duplicarla
- [x] Ni cerrar y volver a abrir el Hilo ni ir a otra Conversación y volver pierde el texto de una Respuesta no enviada, con el mismo mecanismo de los Mensajes, y esta no aparece en la Conversación ni en otro Hilo
- [x] Feature tests HTTP: el mismo identificador enviado dos veces guarda una sola Respuesta
- [x] Verificación manual cortando la conexión
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- No hizo falta código nuevo: el Hilo ya usaba el mismo almacén de pendientes que los Mensajes, con clave por Usuario, Conversación y Hilo (ticket 09). El test `hu_06_5_retrying_a_reply_does_not_duplicate_it` cubre el envío doble.
- Verificado en Chrome haciendo fallar solo los envíos de Respuestas. La Respuesta quedó «No enviado. Reintentar». Siguió ahí tras abrir otro Hilo, cerrar el Hilo e ir a otra Conversación y volver, y nunca apareció en otro Hilo ni en la Conversación. Al restablecer la red, Reintentar la guardó una sola vez.
- La caída de red se simuló en la página; no se desconectó la red real.
