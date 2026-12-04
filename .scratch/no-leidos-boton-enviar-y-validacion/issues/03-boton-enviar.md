# 03: Botón «Enviar» en el campo de escritura

**What to build:** El Usuario puede enviar un Mensaje o una Respuesta con un botón «Enviar» además de con Enter, en la Conversación y en el Hilo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (10), HU-11 (11); `docs/historias/autenticacion.md` HU-06 (6)

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Botón con nombre accesible «Enviar» e icono de avión de papel, junto al de grabar.
- [x] El botón está inactivo sin texto (tras recortar espacios), sin Archivos y sin Nota de audio; Enter en ese caso no hace nada ni muestra ningún aviso.
- [x] El campo de escritura ya no tiene `required` ni muestra el aviso del navegador.
- [x] Tests de `Composer` con Vitest: botón inactivo y activo con texto o con Archivos, y su envío equivale al de Enter.
- [x] Pasan `npm test`, `npm run types:check` y `npm run check`.
- [x] Se cumplen los criterios de HU citados.
