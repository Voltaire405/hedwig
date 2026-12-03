# 03: Avance, cancelación y reintento de la subida

**What to build:** mientras se envía un Mensaje con Archivos, el remitente ve el avance de cada uno y puede cancelar. Si falla, el Mensaje queda No enviado con sus Archivos y el reintento solo sube lo que faltaba.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (3, 4, 6). Se apoya en HU-02 (6, 7).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] La cola de envío sube con `XMLHttpRequest`, muestra el avance por Archivo, aborta al cancelar y conserva el `client_id` en los reintentos
- [ ] Tests de Vitest de `useOutbox`: avance, cancelación, fallo y reintento sin volver a subir lo que ya terminó
- [ ] Verificación manual en el navegador: avance con un Archivo grande, cancelación, y reintento tras cortar la red
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
