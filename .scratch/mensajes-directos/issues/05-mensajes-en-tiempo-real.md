# 05: Mensajes en tiempo real

**What to build:** los Mensajes nuevos aparecen sin recargar, en menos de 5 segundos, en la Conversación abierta y en la lista; los que llegan con la Conversación abierta no quedan como no leídos.

**Delivers:** `docs/historias/mensajes-directos.md` HU-04 (4), HU-05 (4, 6)

**Blocked by:** 03 (Lista de Conversaciones con no leídos)

**Status:** resolved

- [x] Reverb configurado para desarrollo y Echo instalado y configurado en el frontend, siguiendo la documentación de broadcasting y websockets del framework instalado
- [x] Evento de Mensaje enviado difundido por canales privados autorizados solo para los participantes; ningún otro Usuario puede suscribirse
- [x] La Conversación abierta añade el Mensaje recibido y lo marca como leído; la lista lo sube al primer lugar y actualiza extracto y contador
- [x] Tras una reconexión del websocket la página recupera lo que llegó mientras estaba desconectada
- [x] Tests: el envío difunde el evento (fake de broadcasting) y la autorización del canal acepta participantes y rechaza a terceros
- [x] Verificación manual con dos navegadores y dos Usuarios
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- Verificado en Chrome con dos Usuarios (sesiones en `localhost` y `127.0.0.1`): la lista se actualizó en ~1,2 s con el contador en 1; con la Conversación abierta el Mensaje apareció en ~0,5 s sin quedar como no leído; un Mensaje enviado con Reverb caído llegó ~4,5 s después de reiniciarlo.
- La reconexión no tiene test automático: depende del refresco de las props live que hace Inertia al reconectar el websocket.
