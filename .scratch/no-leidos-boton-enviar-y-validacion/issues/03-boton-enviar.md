# 03: Botón «Enviar» en el campo de escritura

**What to build:** El Usuario puede enviar un Mensaje o una Respuesta con un botón «Enviar» además de con Enter, en la Conversación y en el Hilo.

**Delivers:** `docs/historias/mensajes-directos.md` HU-02 (10); `docs/historias/autenticacion.md` HU-06 (6)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Botón con nombre accesible «Enviar» e icono de avión de papel, junto al de grabar.
- [ ] El botón está inactivo sin texto (tras recortar espacios), sin Archivos y sin Nota de audio; Enter en ese caso no hace nada ni muestra ningún aviso.
- [ ] El campo de escritura ya no tiene `required` ni muestra el aviso del navegador.
- [ ] Tests de `Composer` con Vitest: botón inactivo y activo con texto o con Archivos, y su envío equivale al de Enter.
- [ ] Pasan `npm test`, `npm run types:check` y `npm run check`.
- [ ] Se cumplen los criterios de HU citados.
