# 03: Avance, cancelación y reintento de la subida

**What to build:** mientras se envía un Mensaje con Archivos, el remitente ve el avance de cada uno y puede cancelar. Si falla, el Mensaje queda No enviado con sus Archivos y el reintento solo sube lo que faltaba.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (3, 4, 6). Se apoya en HU-02 (6, 7).

**Blocked by:** 01

**Status:** resolved

- [x] La cola de envío sube con `XMLHttpRequest`, muestra el avance por Archivo, aborta al cancelar y conserva el `client_id` en los reintentos
- [x] Tests de Vitest de `useOutbox`: avance, cancelación, fallo y reintento sin volver a subir lo que ya terminó
- [x] Verificación manual en el navegador: avance con un Archivo grande, cancelación, y reintento tras cortar la red
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Verificado en Chrome contra R2: avance de 5 % a 23 % con un Archivo de 200 MB, cancelación sin entrega al destinatario, y reintento que sube solo el Archivo que falló. El fallo se provocó redirigiendo su `PUT` a un puerto cerrado, sin cortar la red del equipo.

Repetido en Chrome sobre el código final (`cf243e1`), con clics reales: avance y cancelación con 200 MB, y reintento que solo sube el Archivo que falló. El fallo se simuló redirigiendo su `PUT` a un puerto cerrado, no cortando la red del equipo.
