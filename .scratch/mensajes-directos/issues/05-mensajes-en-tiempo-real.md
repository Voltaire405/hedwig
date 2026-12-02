# 05: Mensajes en tiempo real

**What to build:** los Mensajes nuevos aparecen sin recargar, en menos de 5 segundos, en la Conversación abierta y en la lista; los que llegan con la Conversación abierta no quedan como no leídos.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (4), HU-05 (4, 6)

**Blocked by:** 03 (Lista de Conversaciones con no leídos)

**Status:** ready-for-agent

- [ ] Reverb configurado para desarrollo y Echo instalado y configurado en el frontend, siguiendo la documentación de broadcasting y websockets del framework instalado
- [ ] Evento de Mensaje enviado difundido por canales privados autorizados solo para los participantes; ningún otro Usuario puede suscribirse
- [ ] La Conversación abierta añade el Mensaje recibido y lo marca como leído; la lista lo sube al primer lugar y actualiza extracto y contador
- [ ] Tras una reconexión del websocket la página recupera lo que llegó mientras estaba desconectada
- [ ] Tests: el envío difunde el evento (fake de broadcasting) y la autorización del canal acepta participantes y rechaza a terceros
- [ ] Verificación manual con dos navegadores y dos Usuarios
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
